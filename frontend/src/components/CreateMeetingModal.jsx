import { useEffect, useState } from 'react'
import { createMeeting } from '../api/client.js'

// Pop-up to create a meeting. The date stays a "YYYY-MM-DD" string (that is what a date input
// provides) and is never converted through a Date object.
export default function CreateMeetingModal({ onClose, onCreated }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [attendees, setAttendees] = useState([])
  const [pending, setPending] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Names are kept exactly as typed; blank names and exact duplicates are ignored.
  function withPending(list) {
    if (!pending.trim() || list.includes(pending)) return list
    return [...list, pending]
  }

  function addAttendee() {
    setAttendees(withPending(attendees))
    setPending('')
  }

  function removeAttendee(name) {
    setAttendees(attendees.filter((a) => a !== name))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    if (!title.trim()) found.title = 'Title is required.'
    if (!date) found.date = 'Date is required.'
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    const finalAttendees = withPending(attendees)
    setAttendees(finalAttendees)
    setPending('')
    setErrors({})
    setBusy(true)
    try {
      const created = await createMeeting({ title, date, attendees: finalAttendees })
      onCreated(created)
      onClose()
    } catch (err) {
      if (err.field === 'title' || err.field === 'date') setErrors({ [err.field]: err.message })
      else setErrors({ form: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-meeting-heading">
        <h2 id="new-meeting-heading">New Meeting</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="meeting-title">Meeting title</label>
            <input
              id="meeting-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={errors.title ? 'true' : 'false'}
              autoFocus
            />
            {errors.title && <p className="field-error">{errors.title}</p>}
          </div>

          <div className="field">
            <label htmlFor="meeting-date">Meeting date</label>
            <input
              id="meeting-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={errors.date ? 'true' : 'false'}
            />
            {errors.date && <p className="field-error">{errors.date}</p>}
          </div>

          <div className="field">
            <label htmlFor="attendee-name">Attendee name</label>
            <div className="inline-add">
              <input
                id="attendee-name"
                value={pending}
                onChange={(e) => setPending(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addAttendee()
                  }
                }}
                autoComplete="off"
              />
              <button type="button" onClick={addAttendee}>
                Add
              </button>
            </div>
            {attendees.length > 0 && (
              <ul className="tags" aria-label="Attendees">
                {attendees.map((name) => (
                  <li key={name} className="tag">
                    <span>{name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${name}`}
                      onClick={() => removeAttendee(name)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {errors.form && (
            <p className="field-error" role="alert">
              {errors.form}
            </p>
          )}

          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>
              Create
            </button>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
