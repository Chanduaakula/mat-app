import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getMeeting } from '../api/client.js'
import AddTaskForm from '../components/AddTaskForm.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import { formatDisplayDate } from '../utils/dates.js'
import { STATUS_LABELS } from '../utils/status.js'

export default function MeetingDetailsPage() {
  const { id } = useParams()
  const [meeting, setMeeting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setMeeting(await getMeeting(id))
    } catch (err) {
      setMeeting(null)
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const back = <Link to="/calendar">← Back to calendar</Link>

  if (loading) {
    return (
      <section>
        {back}
        <StatusMessage loading />
      </section>
    )
  }

  if (error) {
    const notFound = error.status === 404
    return (
      <section>
        {back}
        <StatusMessage error={error} onRetry={notFound ? undefined : load} />
      </section>
    )
  }

  return (
    <section>
      {back}
      <h1>{meeting.title}</h1>
      <p className="meta" data-testid="meeting-date">
        {formatDisplayDate(meeting.date)}
      </p>

      <h2>Attendees</h2>
      {meeting.attendees.length === 0 ? (
        <p className="empty">No attendees.</p>
      ) : (
        <ul className="tags" aria-label="Attendees">
          {meeting.attendees.map((name) => (
            <li key={name} className="tag">
              {name}
            </li>
          ))}
        </ul>
      )}

      <div className="cal-toolbar">
        <h2>Tasks</h2>
        <button type="button" className="primary" onClick={() => setAdding(true)}>
          + Add Task
        </button>
      </div>

      {adding && (
        <AddTaskForm
          meetingId={meeting.id}
          attendees={meeting.attendees}
          onCancel={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            load()
          }}
        />
      )}

      {meeting.tasks.length === 0 ? (
        <p className="empty">No tasks yet.</p>
      ) : (
        <ul className="list" aria-label="Tasks">
          {meeting.tasks.map((task) => (
            <li key={task.id}>
              <strong>{task.title}</strong>
              <div className="meta">
                Assigned to {task.assignee}{' '}
                <span className={`badge badge-${task.status}`}>{STATUS_LABELS[task.status]}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
