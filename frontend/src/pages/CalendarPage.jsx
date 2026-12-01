import { useCallback, useEffect, useState } from 'react'
import { listMeetings } from '../api/client.js'
import MonthGrid from '../components/MonthGrid.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import { currentMonth, monthLabel, shiftMonth } from '../utils/dates.js'

export default function CalendarPage() {
  const [month, setMonth] = useState(() => currentMonth())
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setMeetings(await listMeetings())
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section>
      <div className="cal-toolbar">
        <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          Previous month
        </button>
        <h1>{monthLabel(month)}</h1>
        <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          Next month
        </button>
        <button type="button" className="primary">
          + New Meeting
        </button>
      </div>
      <StatusMessage loading={loading} error={error} onRetry={load} />
      {!loading && !error && (
        <MonthGrid year={month.year} month={month.month} meetings={meetings} />
      )}
    </section>
  )
}
