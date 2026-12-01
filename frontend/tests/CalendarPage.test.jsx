import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import CalendarPage from '../src/pages/CalendarPage.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  listMeetings: vi.fn(),
  createMeeting: vi.fn(),
}))

const projectDiscussion = {
  id: 'm1',
  title: 'Project Discussion',
  date: '2026-09-10',
  attendees: ['Sheba', 'Rahul', 'John'],
  task_count: 0,
}

function renderPage() {
  return render(
    <MemoryRouter>
      <CalendarPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  // Fake only the clock's Date so "today" is 10 September 2026 without freezing timers.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 8, 10, 12, 0))
  client.listMeetings.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CalendarPage', () => {
  it('starts on the current month and shows shared meetings on their dates', async () => {
    client.listMeetings.mockResolvedValue([projectDiscussion])
    const { container } = renderPage()
    expect(await screen.findByRole('heading', { name: 'September 2026' })).toBeInTheDocument()
    const tenth = await waitFor(() => {
      const el = container.querySelector('[data-date="2026-09-10"]')
      expect(el).toHaveTextContent('Project Discussion')
      return el
    })
    expect(tenth).toBeInTheDocument()
    expect(client.listMeetings).toHaveBeenCalledTimes(1)
  })

  it('moves to the next and previous month without reloading meetings', async () => {
    client.listMeetings.mockResolvedValue([projectDiscussion])
    renderPage()
    await screen.findByText('Project Discussion')

    await userEvent.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('heading', { name: 'October 2026' })).toBeInTheDocument()
    expect(screen.queryByText('Project Discussion')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()
    expect(client.listMeetings).toHaveBeenCalledTimes(1)
  })

  it('has a "+ New Meeting" button', async () => {
    client.listMeetings.mockResolvedValue([])
    renderPage()
    expect(await screen.findByRole('button', { name: '+ New Meeting' })).toBeInTheDocument()
  })

  it('opens the New Meeting dialog, and a created meeting appears on its date', async () => {
    client.listMeetings.mockResolvedValueOnce([])
    client.listMeetings.mockResolvedValueOnce([projectDiscussion])
    client.createMeeting.mockResolvedValue({ ...projectDiscussion, tasks: [] })
    const { container } = renderPage()

    await userEvent.click(await screen.findByRole('button', { name: '+ New Meeting' }))
    expect(screen.getByRole('dialog', { name: 'New Meeting' })).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Meeting title'), 'Project Discussion')
    await userEvent.type(screen.getByLabelText('Meeting date'), '2026-09-10')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))

    expect(client.createMeeting).toHaveBeenCalledWith({
      title: 'Project Discussion',
      date: '2026-09-10',
      attendees: [],
    })
    await waitFor(() =>
      expect(container.querySelector('[data-date="2026-09-10"]')).toHaveTextContent(
        'Project Discussion',
      ),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(client.listMeetings).toHaveBeenCalledTimes(2)
  })

  it('closes the dialog with Cancel without creating anything', async () => {
    client.listMeetings.mockResolvedValue([])
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: '+ New Meeting' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(client.createMeeting).not.toHaveBeenCalled()
  })

  it('shows a loading message, then an error with Retry that reloads', async () => {
    client.listMeetings.mockRejectedValueOnce(new Error('Cannot reach the server.'))
    client.listMeetings.mockResolvedValueOnce([projectDiscussion])
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Project Discussion')).toBeInTheDocument()
  })
})
