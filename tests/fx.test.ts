import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addBusinessDays, adjust, isWeekend, valueDate } from '../src/fx/data/dates.ts'
import { LADDER, QUOTE_TIME, createMarket, netExposure, pairOf } from '../src/fx/data/market.ts'
import { settle } from '../src/fx/data/quotes.ts'
import type { Quote } from '../src/fx/data/quotes.ts'
import { CURRENCIES, forwardPoints, meetings } from '../src/fx/data/rates.ts'

/** A market with a clock that only moves when told to. */
function setup() {
  let now = Date.UTC(2026, 5, 10, 14)
  const market = createMarket(11, () => now)
  return { market, wait: (ms: number) => { now += ms } }
}

test('value dates skip weekends', () => {
  // Thursday and Friday.
  assert.equal(valueDate('EURUSD', '2026-06-11'), '2026-06-15')
  assert.equal(valueDate('EURUSD', '2026-06-12'), '2026-06-16')
  assert.equal(valueDate('USDCAD', '2026-06-12'), '2026-06-15')
  assert.equal(addBusinessDays('2026-06-13', 1), '2026-06-15')
  assert.equal(adjust('2026-06-13'), '2026-06-15')
})

test('forward dates stay in their month and know how long it is', () => {
  // Spot is 30 January. February has 28 days, and the 28th is a Saturday: back to Friday.
  assert.equal(valueDate('EURUSD', '2026-01-28', '1M'), '2026-02-27')
  assert.equal(valueDate('EURUSD', '2026-06-10', '1W'), '2026-06-19')
  assert.equal(valueDate('EURUSD', '2026-06-10', '1Y'), '2027-06-14')
  assert.ok(meetings('2026-06-10').every((m) => !isWeekend(m.date) && m.cut + m.hold + m.hike === 100))
})

test('the spread grows with the size, around the same middle', () => {
  const { market } = setup()
  for (const pair of ['EURUSD', 'USDJPY', 'NOKSEK']) {
    const prices = LADDER.map((size) => market.price(pair, size))
    prices.forEach(({ bid, ask, pips }, i) => {
      assert.ok(bid < ask)
      assert.ok(Math.abs((bid + ask) / 2 - market.get(pair).mid) <= market.get(pair).pip / 10)
      if (i > 0) assert.ok(pips > prices[i - 1].pips, `${pair} ${LADDER[i]}`)
    })
  }
})

test('the currency with the higher rate is cheaper forward', () => {
  assert.ok(forwardPoints(1.17, 'EUR', 'USD', 1) > 0)
  assert.ok(forwardPoints(156, 'USD', 'JPY', 1) < 0)
  assert.equal(forwardPoints(1.17, 'EUR', 'EUR', 1), 0)
})

test('a quote is answered once, and not after its time', () => {
  const quote: Quote = { id: 1, pair: 'EURUSD', amount: 1e6, tenor: 'Spot', valueDate: '2026-06-12', bank: 'X', bid: 1, ask: 2, requestedAt: 0, expiresAt: 100, status: 'live' }
  assert.equal(settle(quote, 99), quote)
  assert.equal(settle(quote, 100).status, 'expired')
  assert.equal(settle(quote, 100, 'buy').status, 'expired')
  assert.equal(settle(quote, 50, 'reject').status, 'rejected')
  const dealt = settle(quote, 50, 'sell')
  assert.deepEqual([dealt.status, dealt.side], ['dealt', 'sell'])
  assert.equal(settle(dealt, 60, 'buy'), dealt)
})

test('only a dealt quote becomes a deal, at the price that was quoted', () => {
  const { market, wait } = setup()
  const dealt = (): number => market.deals().filter((d) => d.source === 'Quote').length
  const before = dealt()
  const first = market.requestQuote('EURUSD', 50, '3M')
  wait(1000)
  market.step()
  const second = market.requestQuote('GBPUSD', 50)
  assert.equal(market.quotes()[1].status, 'rejected')
  wait(QUOTE_TIME)
  market.answerQuote(second.id, 'buy')
  market.answerQuote(first.id, 'buy')
  assert.equal(dealt(), before)
  const third = market.requestQuote('EURUSD', 50, '3M')
  market.answerQuote(third.id, 'buy')
  market.answerQuote(third.id, 'buy')
  const [deal] = market.deals()
  assert.deepEqual([deal.source, deal.rate, deal.tenor, deal.valueDate], ['Quote', third.ask, '3M', third.valueDate])
  assert.equal(dealt(), before + 1)
})

test('exposure is what was bought minus what was paid', () => {
  const net = netExposure([
    { pair: 'EURUSD', side: 'buy', amount: 100, rate: 1.2 },
    { pair: 'USDJPY', side: 'sell', amount: 50, rate: 150 },
    { pair: 'EURUSD', side: 'sell', amount: 40, rate: 1.25 },
  ])
  assert.equal(net.EUR, 60)
  assert.equal(net.JPY, 7500)
  assert.ok(Math.abs(net.USD - (-120 - 50 + 50)) < 1e-9)
  assert.equal(net.GBP, 0)
})

test('a hedge brings a currency to zero and leaves the others alone', () => {
  const { market } = setup()
  for (const currency of CURRENCIES.filter((c) => c !== 'USD')) {
    const before = netExposure(market.deals())
    if (Math.abs(before[currency]) < 1) continue
    assert.equal(market.hedge(currency)?.source, 'Hedge')
    const after = netExposure(market.deals())
    assert.ok(Math.abs(after[currency]) < 0.01, currency)
    for (const other of CURRENCIES) if (other !== currency && other !== 'USD') assert.ok(Math.abs(after[other] - before[other]) < 0.01)
    assert.equal(market.hedge(currency), null)
  }
})

test('the desk pays the spread at a bank, and a client pays it to the desk', () => {
  const { market } = setup()
  const { bid, ask } = market.price('EURUSD', 5)
  assert.deepEqual([market.deal('EURUSD', 'buy', 5).rate, market.deal('EURUSD', 'sell', 5).rate], [ask, bid])
  assert.deepEqual([market.deal('EURUSD', 'buy', 5, 'Client').rate, market.deal('EURUSD', 'sell', 5, 'Client').rate], [bid, ask])
})

test('a pair and its currency are always chosen together, and crosses have no way around', () => {
  const { market } = setup()
  market.selectCurrency('JPY')
  assert.equal(market.selected(), 'USDJPY')
  market.select('EURGBP')
  assert.equal(market.currency(), 'EUR')
  assert.equal(pairOf('USD', 'EUR'), 'EURUSD')
  const { mid } = market.get('EURJPY')
  assert.ok(Math.abs(mid - market.get('EURUSD').mid * market.get('USDJPY').mid) < 1e-9)
})
