import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listPreviousMeetings } from '../api/client.js'
import StatusMessage from '../components/StatusMessage.jsx'
import { formatDisplayDate, todayLocalISO } from '../utils/dates.js'

const taskCountLabel = (count) => `${count} ${count === 1 ? 'task' : 'tasks'}`

// Meetings dated before the viewer's own local calendar date, most recent first.
// The backend does the filtering and ordering; the browser only says what "today" is here.
export default function PreviousMeetingsPage() {
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setMeetings(await listPreviousMeetings(todayLocalISO()))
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
      <h1>Previous Meetings</h1>
      <StatusMessage loading={loading} error={error} onRetry={load} />
      {!loading && !error && meetings.length === 0 && <p className="empty">No previous meetings.</p>}
      {!loading && !error && meetings.length > 0 && (
        <ul className="list">
          {meetings.map((meeting) => (
            <li key={meeting.id}>
              <Link to={`/meetings/${meeting.id}`}>{meeting.title}</Link>
              <div className="meta">
                {formatDisplayDate(meeting.date)} · {taskCountLabel(meeting.task_count)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
