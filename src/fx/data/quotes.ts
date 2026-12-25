// The life of a quote: it is live until it is dealt, turned down or too old.
import type { Tenor } from './dates.ts'

export type Side = 'buy' | 'sell'

export interface Quote {
  id: number
  pair: string
  amount: number
  tenor: Tenor
  valueDate: string
  bank: string
  bid: number
  ask: number
  requestedAt: number
  expiresAt: number
  status: 'live' | 'dealt' | 'rejected' | 'expired'
  /** Only of a quote that was dealt. */
  side?: Side
}

/** A quote after an answer, or without one just at a later time. Only a live quote changes, and no
 * answer counts once the time is up. */
export function settle(quote: Quote, now: number, answer?: Side | 'reject'): Quote {
  if (quote.status !== 'live') return quote
  if (now >= quote.expiresAt) return { ...quote, status: 'expired' }
  if (!answer) return quote
  return answer === 'reject' ? { ...quote, status: 'rejected' } : { ...quote, status: 'dealt', side: answer }
}
