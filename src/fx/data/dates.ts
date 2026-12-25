// Dates as 'YYYY-MM-DD' and in UTC, so that no time zone can move them by a day.
// Only weekends are skipped. A real desk also needs the holidays of both currencies.

const DAY = 86_400_000
const toTime = (date: string): number => Date.parse(`${date}T00:00:00Z`)
const toDate = (time: number): string => new Date(time).toISOString().slice(0, 10)

export function isWeekend(date: string): boolean {
  const day = new Date(toTime(date)).getUTCDay()
  return day === 0 || day === 6
}

/** The calendar day of this computer. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export const addDays = (date: string, days: number): string => toDate(toTime(date) + days * DAY)
export const daysBetween = (from: string, to: string): number => (toTime(to) - toTime(from)) / DAY

export function addBusinessDays(date: string, days: number): string {
  let next = date
  for (let left = days; left > 0;) {
    next = addDays(next, 1)
    if (!isWeekend(next)) left--
  }
  return next
}

/** The next working day, or this one. If that is in the next month, the last one of this month. */
export function adjust(date: string): string {
  let next = date
  while (isWeekend(next)) next = addDays(next, 1)
  if (next.slice(0, 7) === date.slice(0, 7)) return next
  next = date
  while (isWeekend(next)) next = addDays(next, -1)
  return next
}

export const FORWARD_TENORS = ['1W', '1M', '2M', '3M', '6M', '9M', '1Y', '2Y'] as const
export type Tenor = 'Spot' | (typeof FORWARD_TENORS)[number]

/** The day both amounts are paid: two working days after the deal, one for US and Canadian
 * dollars, and forwards count from there. */
export function valueDate(pair: string, traded: string, tenor: Tenor = 'Spot'): string {
  const spot = addBusinessDays(traded, pair === 'USDCAD' ? 1 : 2)
  if (tenor === 'Spot') return spot
  const count = parseInt(tenor)
  if (tenor.endsWith('W')) return adjust(addDays(spot, 7 * count))
  const months = tenor.endsWith('Y') ? 12 * count : count
  const [year, month, day] = spot.split('-').map(Number)
  // Day 0 of the month after is the last one: 31 January plus one month is 28 February.
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return adjust(toDate(Date.UTC(year, month - 1 + months, Math.min(day, last))))
}
