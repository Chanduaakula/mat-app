import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../context/UserContext.jsx'

export default function NameEntryPage() {
  const { setName } = useUser()
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    if (!value.trim()) {
      setError('Name is required.')
      return
    }
    setName(value) // kept exactly as typed
    navigate('/calendar')
  }

  return (
    <section className="name-entry card-panel">
      <h1>Welcome to MAT</h1>
      <p className="meta">Enter your name to continue. There is no password.</p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input
            id="name"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setError('')
            }}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? 'name-error' : undefined}
            autoComplete="off"
            autoFocus
          />
          {error && (
            <p id="name-error" className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="primary">
          Continue
        </button>
      </form>
    </section>
  )
}
