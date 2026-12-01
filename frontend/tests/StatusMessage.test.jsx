import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StatusMessage from '../src/components/StatusMessage.jsx'

describe('StatusMessage', () => {
  it('shows loading, then a waking-up note after the slow delay', () => {
    vi.useFakeTimers()
    render(<StatusMessage loading slowAfterMs={3000} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    expect(screen.queryByText(/Waking up the server/)).not.toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(3100)
    })
    expect(screen.getByText(/Waking up the server/)).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('shows an error with a working Retry button', async () => {
    const onRetry = vi.fn()
    render(<StatusMessage error={new Error('Cannot reach the server.')} onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders nothing when idle', () => {
    const { container } = render(<StatusMessage />)
    expect(container).toBeEmptyDOMElement()
  })
})
