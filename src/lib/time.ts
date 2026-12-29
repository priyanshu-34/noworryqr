export const now = () => new Date().toISOString()

export const HOUR = 3600
export const DAY = 24 * HOUR

/** The last days as YYYY-MM-DD in UTC, oldest first. */
export const lastDays = (days: number) =>
  Array.from({ length: days }, (_, i) => new Date(Date.now() - (days - 1 - i) * DAY * 1000).toISOString().slice(0, 10))
