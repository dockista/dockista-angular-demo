// A simulated dealing desk: prices, deals, quotes and exposure. No network, and plain objects, so
// every window and every framework can read it. Nothing is changed in place: what is new is a new
// object, so signals see it.
import { today, valueDate } from './dates.ts'
import type { Tenor } from './dates.ts'
import { settle } from './quotes.ts'
import type { Quote, Side } from './quotes.ts'
import { CURRENCIES, forwardPoints, meetings, yearsOf } from './rates.ts'
import type { Currency, Meeting } from './rates.ts'

export interface Pair {
  id: string
  base: Currency
  quote: Currency
  digits: number
  pip: number
  mid: number
  open: number
  /** The prices of the day, one for every five minutes, oldest first. */
  trail: number[]
}

export interface Price { bid: number; ask: number; pips: number }

export interface Deal {
  id: number
  time: number
  pair: string
  side: Side
  /** In the base currency. */
  amount: number
  rate: number
  tenor: Tenor
  valueDate: string
  client: string
  source: 'Tile' | 'Quote' | 'Hedge' | 'Client'
}

export type Exposure = Record<Currency, number>

/** In US dollars, how much a step moves it, and half of what a deal costs, in basis points. */
const SEEDS: Record<Currency, [usd: number, vol: number, cost: number]> = {
  EUR: [1.1742, 1, 0.42], GBP: [1.3388, 1.1, 0.62], AUD: [0.6617, 1.35, 1.1], NZD: [0.5832, 1.4, 1.7], USD: [1, 0, 0],
  CAD: [1 / 1.3784, 0.85, 0.8], CHF: [1 / 0.7954, 1.05, 0.9], NOK: [1 / 10.063, 1.7, 3.2], SEK: [1 / 9.284, 1.6, 2.8], JPY: [1 / 156.218, 1.25, 0.55],
}

export const TILES = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD', 'EURGBP', 'EURJPY', 'EURCHF', 'USDSEK', 'USDNOK']
/** In millions. Above the last tradable size a bank has to be asked. */
export const LADDER = [1, 5, 10, 25, 50, 100]
export const TRADABLE = 25
export const QUOTE_TIME = 12_000
/** In US dollars. */
export const LIMITS: Exposure = { EUR: 70e6, GBP: 40e6, AUD: 30e6, NZD: 20e6, USD: 120e6, CAD: 30e6, CHF: 30e6, NOK: 15e6, SEK: 15e6, JPY: 65e6 }

const BANKS = ['Corvane Bank', 'Aldwater Bank', 'Tessaro Markets', 'Norrvik Bank']
const CLIENTS = ['Halcyra Funds', 'Bluepeak Energy', 'Orrin Motors', 'Velmar Pension', 'Castellane Foods', 'Istrava Shipping']
const TRAIL = 97
export const TRAIL_STEP = 300_000

/** Repeatable random numbers, so that the first picture is the same after every reload. */
export function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The pair of two currencies as the market writes it: EURUSD, never USDEUR. */
export const pairOf = (a: Currency, b: Currency): string => (CURRENCIES.indexOf(a) < CURRENCIES.indexOf(b) ? a + b : b + a)
export const baseOf = (pair: string): Currency => pair.slice(0, 3) as Currency
export const quoteOf = (pair: string): Currency => pair.slice(3) as Currency
const digitsOf = (pair: string): number => (quoteOf(pair) === 'JPY' ? 3 : 5)
const round = (value: number, digits: number): number => Number(value.toFixed(digits))

/** How much wider a price is for a larger amount. */
export const widening = (millions: number): number => 1 + 0.6 * Math.log10(Math.max(1, millions)) + millions / 90

/** What the deals add up to in each currency: what was bought minus what was paid for it. */
export function netExposure(deals: readonly Pick<Deal, 'pair' | 'side' | 'amount' | 'rate'>[]): Exposure {
  const net = Object.fromEntries(CURRENCIES.map((c) => [c, 0])) as Exposure
  for (const { pair, side, amount, rate } of deals) {
    const sign = side === 'buy' ? 1 : -1
    net[baseOf(pair)] += sign * amount
    net[quoteOf(pair)] -= sign * amount * rate
  }
  return net
}

export type Market = ReturnType<typeof createMarket>

export function createMarket(seed = 33, clock: () => number = Date.now) {
  const rnd = random(seed)
  const normal = (): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]
  const listeners = new Set<() => void>()
  let version = 0
  let nextId = 1
  let timer: ReturnType<typeof setInterval> | undefined

  let selected = 'EURUSD'
  let currency: Currency = 'EUR'
  let tenor = '1Y'
  let deals: Deal[] = []
  let quotes: Quote[] = []

  // Every pair follows from the value of its two currencies, so no way around makes a profit.
  let trails = Object.fromEntries(CURRENCIES.map((c) => {
    const [usd, vol] = SEEDS[c]
    const drift = normal() * vol * 0.00003
    const trail = [usd]
    while (trail.length < TRAIL) trail.unshift(trail[0] / (1 + drift + normal() * vol * 0.00022))
    return [c, trail]
  })) as Record<Currency, number[]>
  /** The five minutes the last point of the trails stands for. */
  let slot = Math.floor(clock() / TRAIL_STEP)
  const pairs = new Map<string, Pair>()

  const usd = (c: Currency): number => trails[c][TRAIL - 1]

  function get(id: string): Pair {
    let pair = pairs.get(id)
    if (!pair) {
      const [base, quote] = [baseOf(id), quoteOf(id)]
      const trail = trails[base].map((value, i) => value / trails[quote][i])
      pairs.set(id, (pair = { id, base, quote, digits: digitsOf(id), pip: quote === 'JPY' ? 0.01 : 0.0001, mid: trail[TRAIL - 1], open: trail[0], trail }))
    }
    return pair
  }

  /** The price for an amount in millions of the base currency. */
  function price(id: string, millions: number, at: Tenor = 'Spot'): Price {
    const { base, quote, mid, digits, pip } = get(id)
    const years = at === 'Spot' ? 0 : yearsOf(at)
    const middle = mid + (years ? forwardPoints(mid, base, quote, years) : 0)
    const tick = 10 ** -digits
    // In whole ticks. Rounding both sides would make some larger amounts as cheap as smaller ones.
    const spread = Math.max(tick, round((mid * (SEEDS[base][2] + SEEDS[quote][2]) * widening(millions) * (1 + years * 0.8)) / 10_000, digits))
    const bid = round(middle - spread / 2, digits)
    return { bid, ask: round(bid + spread, digits), pips: round(spread / pip, 1) }
  }

  function book(deal: Omit<Deal, 'id' | 'time' | 'valueDate' | 'tenor'> & Partial<Deal>): Deal {
    const time = deal.time ?? clock()
    const at = deal.tenor ?? 'Spot'
    const booked: Deal = { ...deal, id: 4000 + nextId++, time, tenor: at, valueDate: deal.valueDate ?? valueDate(deal.pair, today(new Date(time)), at) }
    deals = [booked, ...deals].slice(0, 300)
    return booked
  }

  /** Deals at the price on the screen. The desk pays the spread at a bank, and a client pays it to the desk. */
  function deal(pair: string, side: Side, millions: number, source: 'Tile' | 'Client' = 'Tile'): Deal {
    const { bid, ask } = price(pair, millions)
    const isTile = source === 'Tile'
    const done = book({ pair, side, amount: millions * 1e6, rate: (side === 'buy') === isTile ? ask : bid, client: pick(isTile ? BANKS : CLIENTS), source })
    notify()
    return done
  }

  /** `shift` is how far the price was from the one now. */
  function createQuote(pair: string, millions: number, at: Tenor, now: number, shift = 0): Quote {
    const { bid, ask } = price(pair, millions, at)
    const digits = digitsOf(pair)
    return {
      id: nextId++, pair, amount: millions * 1e6, tenor: at, valueDate: valueDate(pair, today(new Date(now)), at), bank: pick(BANKS),
      bid: round(bid + shift, digits), ask: round(ask + shift, digits), requestedAt: now, expiresAt: now + QUOTE_TIME, status: 'live',
    }
  }

  function requestQuote(pair: string, millions: number, at: Tenor = 'Spot'): Quote {
    const now = clock()
    const quote = createQuote(pair, millions, at, now)
    // One at a time: asking again turns the last one down.
    quotes = [quote, ...quotes.map((q) => settle(q, now, 'reject'))].slice(0, 30)
    notify()
    return quote
  }

  /** A dealt quote becomes a deal. */
  function bookQuote({ pair, side, amount, bid, ask, tenor: at, valueDate: date, bank: client, requestedAt }: Quote, time = requestedAt): void {
    if (side) book({ pair, side, amount, rate: side === 'buy' ? ask : bid, tenor: at, valueDate: date, client, source: 'Quote', time })
  }

  function answerQuote(id: number, answer: Side | 'reject'): void {
    const before = quotes.find((q) => q.id === id)
    if (!before) return
    const after = settle(before, clock(), answer)
    if (after === before) return
    quotes = quotes.map((q) => (q === before ? after : q))
    bookQuote(after, clock())
    notify()
  }

  /** Brings a currency back to zero with one deal against the US dollar. */
  function hedge(c: Currency): Deal | null {
    const net = netExposure(deals)[c]
    if (c === 'USD' || Math.abs(net) < 1) return null
    const pair = pairOf(c, 'USD')
    const isBase = baseOf(pair) === c
    const side: Side = isBase === net > 0 ? 'sell' : 'buy'
    const { bid, ask } = price(pair, Math.abs(net * usd(c)) / 1e6)
    const rate = side === 'buy' ? ask : bid
    const done = book({ pair, side, amount: Math.abs(isBase ? net : net / rate), rate, client: pick(BANKS), source: 'Hedge' })
    notify()
    return done
  }

  /** In US dollars, against the middle price for the same day. */
  function profitOf({ pair, side, amount, rate, tenor: at }: Deal): number {
    const { base, quote, mid } = get(pair)
    const now = mid + (at === 'Spot' ? 0 : forwardPoints(mid, base, quote, yearsOf(at)))
    return (side === 'buy' ? 1 : -1) * amount * (now - rate) * usd(quote)
  }

  function step(): void {
    const now = clock()
    const next = Math.floor(now / TRAIL_STEP)
    trails = Object.fromEntries(CURRENCIES.map((c) => {
      const last = usd(c) * (rnd() < 0.5 ? 1 : 1 + normal() * SEEDS[c][1] * 0.000014)
      return [c, next > slot ? [...trails[c].slice(1), last] : [...trails[c].slice(0, -1), last]]
    })) as typeof trails
    slot = next
    pairs.clear()
    quotes = quotes.map((q) => settle(q, now))
    if (rnd() < 0.03) deal(pick(TILES), rnd() < 0.5 ? 'buy' : 'sell', pick([1, 1, 2, 3, 5]), 'Client')
    else notify()
  }

  function notify(): void {
    version++
    for (const listener of [...listeners]) listener()
  }

  // A morning's work, dealt at the prices of its time, so that nothing is empty at the start.
  const morning: [pair: string, side: Side, millions: number, at: number, tenor?: Tenor][] = [
    ['EURUSD', 'buy', 25, 5], ['USDJPY', 'sell', 10, 9], ['GBPUSD', 'sell', 12, 14], ['EURUSD', 'buy', 15, 19, '3M'], ['AUDUSD', 'buy', 20, 23],
    ['EURCHF', 'buy', 10, 28], ['USDCAD', 'buy', 8, 33], ['EURUSD', 'sell', 10, 37], ['USDNOK', 'sell', 12, 42], ['NZDUSD', 'sell', 6, 47],
    ['EURGBP', 'buy', 15, 52], ['EURJPY', 'sell', 20, 57], ['USDSEK', 'buy', 5, 61, '1M'], ['EURUSD', 'buy', 30, 66], ['AUDUSD', 'buy', 15, 70],
    ['USDCHF', 'sell', 9, 74], ['GBPUSD', 'buy', 5, 78], ['EURUSD', 'sell', 5, 84], ['USDCAD', 'buy', 10, 87, '6M'],
    ['EURGBP', 'sell', 3, 90], ['AUDUSD', 'sell', 5, 92], ['EURUSD', 'buy', 10, 94],
  ]
  for (const [pair, side, millions, at, dealt] of morning) {
    const { trail, base, quote, digits } = get(pair)
    const points = dealt ? forwardPoints(trail[at], base, quote, yearsOf(dealt)) : 0
    // The desk earns a little on most of them.
    const margin = trail[at] * (rnd() - 0.2) * 0.00012 * (side === 'buy' ? -1 : 1)
    const source = rnd() < 0.55 ? 'Client' : 'Tile'
    book({
      pair, side, amount: millions * 1e6, rate: round(trail[at] + points + margin, digits), tenor: dealt,
      time: clock() - (TRAIL - 1 - at) * TRAIL_STEP + Math.round(rnd() * 200_000), client: pick(source === 'Client' ? CLIENTS : BANKS), source,
    })
  }
  const asked: [pair: string, millions: number, at: number, answer?: Side | 'reject'][] = [['EURUSD', 50, 68], ['GBPUSD', 40, 77, 'reject'], ['USDJPY', 25, 91, 'sell']]
  for (const [pair, millions, at, answer] of asked) {
    const { trail, mid } = get(pair)
    const quote = createQuote(pair, millions, 'Spot', clock() - (TRAIL - 1 - at) * TRAIL_STEP, trail[at] - mid)
    const settled = settle(quote, answer ? quote.requestedAt : quote.expiresAt, answer)
    quotes = [settled, ...quotes]
    bookQuote(settled)
  }
  deals.sort((a, b) => b.time - a.time)

  return {
    get, price, deal, requestQuote, answerQuote, hedge, profitOf, step,
    deals: (): readonly Deal[] => deals,
    /** The newest first. Only that one can be live. */
    quotes: (): readonly Quote[] => quotes,
    meetings: (): Meeting[] => meetings(today(new Date(clock()))),
    /** When the last point of the trails was. */
    time: (): number => slot * TRAIL_STEP,
    now: clock,
    exposure(): { currency: Currency; amount: number; usd: number }[] {
      const net = netExposure(deals)
      return CURRENCIES.map((c) => ({ currency: c, amount: net[c], usd: net[c] * usd(c) }))
    },
    /** How each currency did against the average of all since the start of the day. */
    strength(): { currency: Currency; change: number; trail: number[] }[] {
      const moves = CURRENCIES.map((c) => trails[c].map((v) => Math.log(v / trails[c][0])))
      const average = moves[0].map((_, i) => moves.reduce((sum, m) => sum + m[i], 0) / moves.length)
      return CURRENCIES.map((c, n) => {
        const trail = moves[n].map((v, i) => v - average[i])
        return { currency: c, change: trail[TRAIL - 1], trail }
      })
    },
    totals(): { profit: number; turnover: number } {
      let [profit, turnover] = [0, 0]
      for (const d of deals) {
        profit += profitOf(d)
        turnover += d.amount * usd(baseOf(d.pair))
      }
      return { profit, turnover }
    },
    selected: (): string => selected,
    /** One of the two currencies of the selected pair. */
    currency: (): Currency => currency,
    tenor: (): string => tenor,
    select(pair: string): void {
      selected = pair
      if (!pair.includes(currency)) currency = baseOf(pair) === 'USD' ? quoteOf(pair) : baseOf(pair)
      notify()
    },
    selectCurrency(c: Currency): void {
      currency = c
      if (!selected.includes(c)) selected = pairOf(c, c === 'USD' ? 'EUR' : 'USD')
      notify()
    },
    selectTenor(next: string): void {
      tenor = next
      notify()
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    start(ms = 450): void { timer ??= setInterval(step, ms) },
    stop(): void {
      clearInterval(timer)
      timer = undefined
    },
  }
}
