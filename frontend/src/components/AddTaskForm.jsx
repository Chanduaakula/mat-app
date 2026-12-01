import { useState } from 'react'
import { createTask } from '../api/client.js'

// Anyone can add a task to a meeting; the assignee is chosen from the meeting's attendees.
export default function AddTaskForm({ meetingId, attendees, onAdded, onCancel }) {
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (attendees.length === 0) {
    return (
      <div className="card-panel">
        <p>
          This meeting has no attendees, so a task cannot be assigned. Create the meeting with at
          least one attendee.
        </p>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    if (!title.trim()) found.title = 'Task title is required.'
    if (!assignee) found.assignee = 'Assignee is required.'
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      await createTask(meetingId, { title, assignee })
      onAdded()
    } catch (err) {
      if (err.field === 'title' || err.field === 'assignee') setErrors({ [err.field]: err.message })
      else setErrors({ form: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card-panel" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="task-title">Task title</label>
        <input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={errors.title ? 'true' : 'false'}
          autoFocus
        />
        {errors.title && <p className="field-error">{errors.title}</p>}
      </div>

      <div className="field">
        <label htmlFor="task-assignee">Assignee</label>
        <select
          id="task-assignee"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          aria-invalid={errors.assignee ? 'true' : 'false'}
        >
          <option value="">Select an assignee</option>
          {attendees.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {errors.assignee && <p className="field-error">{errors.assignee}</p>}
      </div>

      {errors.form && (
        <p className="field-error" role="alert">
          {errors.form}
        </p>
      )}

      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          Save task
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
