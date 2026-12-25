const cache = new Map<string, Intl.NumberFormat>()
function formatter(digits: number, extra: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = digits + JSON.stringify(extra)
  let found = cache.get(key)
  if (!found) cache.set(key, (found = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, ...extra })))
  return found
}

export const num = (value: number, digits = 2): string => formatter(digits).format(value)
/** With a sign, and a real minus. */
export const signed = (value: number, digits = 2): string => formatter(digits, { signDisplay: 'exceptZero' }).format(value).replace('-', '−')
export const percent = (value: number, digits = 2): string => `${signed(value * 100, digits)} %`
/** 1.2M, 340K */
export const short = (value: number, digits = 1): string => formatter(digits, { notation: 'compact', minimumFractionDigits: 0 }).format(value).replace('-', '−')
export const clock = (time: number, seconds = true): string =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) })
export const tone = (value: number): 'up' | 'down' => (value < 0 ? 'down' : 'up')
