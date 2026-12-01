import {
  buildMonthGrid,
  compareISO,
  currentMonth,
  formatDisplayDate,
  formatISODate,
  parseISODate,
  shiftMonth,
  todayLocalISO,
} from '../src/utils/dates.js'

// January UTC offsets in minutes (what Date#getTimezoneOffset returns), used to prove the
// time zone really changed so these tests cannot pass by accident.
const ZONES = {
  UTC: 0,
  'America/Los_Angeles': 480,
  'Pacific/Auckland': -780,
  'Asia/Kolkata': -330,
}

const originalTZ = process.env.TZ

afterEach(() => {
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

describe.each(Object.entries(ZONES))('time zone %s', (zone, januaryOffset) => {
  beforeEach(() => {
    process.env.TZ = zone
  })

  it('is really in effect', () => {
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(januaryOffset)
  })

  it('round-trips a date-only string without shifting the day', () => {
    for (const iso of ['2026-09-10', '2026-09-30', '2026-10-01', '2026-01-01', '2026-12-31']) {
      expect(formatISODate(parseISODate(iso))).toBe(iso)
    }
  })

  it('shows the same calendar day in the month grid', () => {
    const weeks = buildMonthGrid(2026, 8) // September 2026
    const cell = weeks.flat().find((c) => c.iso === '2026-09-10')
    expect(cell).toMatchObject({ day: 10, inMonth: true })
  })

  it('todayLocalISO uses local date parts, not UTC', () => {
    const lateEvening = new Date(2026, 8, 10, 23, 30) // 11:30 pm local on 10 Sep
    const earlyMorning = new Date(2026, 8, 10, 0, 15) // 12:15 am local on 10 Sep
    expect(todayLocalISO(lateEvening)).toBe('2026-09-10')
    expect(todayLocalISO(earlyMorning)).toBe('2026-09-10')
  })

  it('display date keeps the same day number', () => {
    expect(formatDisplayDate('2026-09-10')).toMatch(/10/)
  })
})

describe('parseISODate', () => {
  it('rejects anything but a real YYYY-MM-DD date', () => {
    expect(() => parseISODate('2026-02-30')).toThrow()
    expect(() => parseISODate('2026-9-10')).toThrow()
    expect(() => parseISODate('2026-09-10T00:00:00Z')).toThrow()
    expect(() => parseISODate('')).toThrow()
  })
})

describe('buildMonthGrid', () => {
  it('lays out September 2026 (starts on a Tuesday) in whole weeks', () => {
    const weeks = buildMonthGrid(2026, 8)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    const first = weeks[0]
    expect(first[0]).toMatchObject({ iso: '2026-08-30', inMonth: false })
    expect(first[2]).toMatchObject({ iso: '2026-09-01', inMonth: true })
    const inMonth = weeks.flat().filter((c) => c.inMonth)
    expect(inMonth).toHaveLength(30)
  })

  it('handles a month that fits exactly in four weeks (February 2026)', () => {
    const weeks = buildMonthGrid(2026, 1)
    expect(weeks).toHaveLength(4)
    expect(weeks.flat().every((c) => c.inMonth)).toBe(true)
  })
})

describe('shiftMonth and currentMonth', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 })
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 })
  })

  it('currentMonth reads local year and month', () => {
    expect(currentMonth(new Date(2026, 8, 10))).toEqual({ year: 2026, month: 8 })
  })
})

describe('compareISO', () => {
  it('orders ISO strings chronologically', () => {
    expect(compareISO('2026-09-10', '2026-10-01')).toBe(-1)
    expect(compareISO('2026-10-01', '2026-09-10')).toBe(1)
    expect(compareISO('2026-09-10', '2026-09-10')).toBe(0)
  })
})
