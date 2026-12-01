// Date-only helpers. Meeting dates are "YYYY-MM-DD" strings everywhere.
// Never pass such a string to `new Date(string)`: it is read as UTC and can shift the day.
// Local dates are built from year, month, and day numbers and formatted from local parts.

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n, width = 2) => String(n).padStart(width, '0')

export function formatISODate(date) {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseISODate(iso) {
  const match = ISO_RE.exec(iso)
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${iso}`)
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  if (formatISODate(date) !== iso) throw new Error(`Not a real calendar date: ${iso}`)
  return date
}

// The viewer's local calendar date (not UTC).
export function todayLocalISO(now = new Date()) {
  return formatISODate(now)
}

// Weeks (Sunday first) covering the month; each cell is { iso, day, inMonth }.
// `month` is 0-11.
export function buildMonthGrid(year, month) {
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7
  const weeks = []
  for (let i = 0; i < totalCells; i += 7) {
    const week = []
    for (let j = i; j < i + 7; j += 1) {
      const date = new Date(year, month, 1 - firstWeekday + j)
      week.push({
        iso: formatISODate(date),
        day: date.getDate(),
        inMonth: date.getMonth() === month,
      })
    }
    weeks.push(week)
  }
  return weeks
}

export function shiftMonth({ year, month }, delta) {
  const date = new Date(year, month + delta, 1)
  return { year: date.getFullYear(), month: date.getMonth() }
}

export function currentMonth(now = new Date()) {
  return { year: now.getFullYear(), month: now.getMonth() }
}

export function monthLabel({ year, month }) {
  return new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
}

// Human-readable date from a "YYYY-MM-DD" string, with no time-zone shift.
export function formatDisplayDate(iso) {
  return parseISODate(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function compareISO(a, b) {
  if (a === b) return 0
  return a < b ? -1 : 1
}
