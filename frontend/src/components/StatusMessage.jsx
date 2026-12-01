import { useEffect, useState } from 'react'

// Shows a loading message (with a longer "waking up" note after a few seconds, because a
// sleeping Render instance can take a long time to answer) or an error with a Retry button.
export default function StatusMessage({ loading = false, error = null, onRetry, slowAfterMs = 3000 }) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!loading) {
      setSlow(false)
      return undefined
    }
    const timer = setTimeout(() => setSlow(true), slowAfterMs)
    return () => clearTimeout(timer)
  }, [loading, slowAfterMs])

  if (loading) {
    return (
      <div className="status" role="status">
        <p>Loading...</p>
        {slow && (
          <p className="status-slow">
            Waking up the server, this can take up to a minute the first time.
          </p>
        )}
      </div>
    )
  }

  if (error) {
    const message = typeof error === 'string' ? error : error.message
    return (
      <div className="status status-error" role="alert">
        <p>{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    )
  }

  return null
}
