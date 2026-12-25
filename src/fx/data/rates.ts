// Yield curves, the forward points that follow from them, and the central banks. All made up.
import { addDays, adjust } from './dates.ts'

export const CURRENCIES = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'NOK', 'SEK', 'JPY'] as const
export type Currency = (typeof CURRENCIES)[number]

export const CURVE_TENORS = ['1M', '3M', '6M', '1Y', '2Y', '3Y', '5Y', '7Y', '10Y', '20Y', '30Y'] as const
export type CurveTenor = (typeof CURVE_TENORS)[number]
export type When = 'today' | 'week' | 'month'

/** The rate for a day, for ever, and how much the middle leaves the line between them. */
type Shape = [short: number, long: number, middle: number]
const CURVES: Record<Currency, Record<When, Shape>> = {
  EUR: { today: [1.93, 3.42, -0.7], week: [1.94, 3.33, -0.75], month: [1.99, 3.12, -0.6] },
  GBP: { today: [3.74, 5.24, -1.3], week: [3.76, 5.31, -1.2], month: [3.97, 5.38, -1.1] },
  AUD: { today: [3.62, 5.28, -0.6], week: [3.61, 5.16, -0.7], month: [3.6, 4.92, -0.9] },
  NZD: { today: [2.27, 5.14, -0.4], week: [2.27, 5.08, -0.5], month: [2.49, 4.86, -1] },
  USD: { today: [3.68, 4.94, -1.7], week: [3.72, 4.87, -1.5], month: [3.92, 4.79, -1.3] },
  CAD: { today: [2.26, 4.02, -0.5], week: [2.26, 3.96, -0.6], month: [2.28, 3.78, -0.7] },
  CHF: { today: [0.02, 0.74, -0.4], week: [0.01, 0.68, -0.4], month: [-0.03, 0.56, -0.5] },
  NOK: { today: [4.05, 4.24, -0.3], week: [4.07, 4.2, -0.3], month: [4.12, 4.13, -0.4] },
  SEK: { today: [1.78, 3.44, -0.5], week: [1.78, 3.36, -0.6], month: [1.8, 3.2, -0.7] },
  JPY: { today: [0.72, 3.62, -0.6], week: [0.68, 3.54, -0.6], month: [0.55, 3.31, -0.7] },
}

export const yearsOf = (tenor: string): number => parseInt(tenor) / (tenor.endsWith('W') ? 52 : tenor.endsWith('M') ? 12 : 1)

/** The yearly rate in percent, on a Nelson-Siegel curve. */
export function yieldOf(currency: Currency, years: number, when: When = 'today'): number {
  const [short, long, middle] = CURVES[currency][when]
  const x = years / 2.2
  const falling = (1 - Math.exp(-x)) / x
  return long + (short - long) * falling + middle * (falling - Math.exp(-x))
}

/** What a forward costs more than spot. The currency with the higher rate gets cheaper. */
export function forwardPoints(spot: number, base: Currency, quote: Currency, years: number): number {
  return spot * (((1 + yieldOf(quote, years) / 100) / (1 + yieldOf(base, years) / 100)) ** years - 1)
}

export interface Meeting { currency: Currency; bank: string; date: string; rate: number; cut: number; hold: number; hike: number }

type MeetingSeed = [currency: Currency, bank: string, days: number, rate: number, cut: number, hike: number]
const MEETINGS: MeetingSeed[] = [
  ['NOK', 'Norges Bank', 6, 4, 22, 0],
  ['JPY', 'Bank of Japan', 13, 0.75, 0, 41],
  ['CAD', 'Bank of Canada', 20, 2.25, 9, 3],
  ['USD', 'Federal Reserve', 21, 3.75, 34, 0],
  ['SEK', 'Riksbank', 27, 1.75, 2, 7],
  ['GBP', 'Bank of England', 34, 3.75, 58, 0],
  ['EUR', 'European Central Bank', 35, 2, 4, 6],
  ['AUD', 'Reserve Bank of Australia', 40, 3.6, 0, 27],
  ['NZD', 'Reserve Bank of New Zealand', 55, 2.25, 5, 12],
  ['CHF', 'Swiss National Bank', 83, 0, 18, 0],
]

/** The next meeting of each central bank, with the odds in percent. */
export const meetings = (from: string): Meeting[] =>
  MEETINGS.map(([currency, bank, days, rate, cut, hike]) => ({ currency, bank, date: adjust(addDays(from, days)), rate, cut, hold: 100 - cut - hike, hike }))
