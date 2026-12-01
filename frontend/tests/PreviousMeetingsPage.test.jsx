import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import PreviousMeetingsPage from '../src/pages/PreviousMeetingsPage.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  listPreviousMeetings: vi.fn(),
}))

const meeting = (id, title, date, task_count) => ({ id, title, date, attendees: [], task_count })

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/previous']}>
      <Routes>
        <Route path="/previous" element={<PreviousMeetingsPage />} />
        <Route path="/meetings/:id" element={<p>Details destination</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

const originalTZ = process.env.TZ

beforeEach(() => {
  client.listPreviousMeetings.mockReset()
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  vi.useRealTimers()
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

describe('PreviousMeetingsPage', () => {
  it('asks for meetings before the viewer\'s local date', async () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 30)) // 1 December 2026, local
    client.listPreviousMeetings.mockResolvedValue([])
    renderPage()
    await waitFor(() => expect(client.listPreviousMeetings).toHaveBeenCalledWith('2026-12-01'))
  })

  it.each([
    ['Pacific/Auckland', 0, 15], // 12:15 am local: it is still the previous day in UTC
    ['America/Los_Angeles', 23, 30], // 11:30 pm local: it is already the next day in UTC
    ['Asia/Kolkata', 0, 5],
    ['UTC', 12, 0],
  ])('uses the local date, not UTC, in %s', async (zone, hour, minute) => {
    process.env.TZ = zone
    vi.setSystemTime(new Date(2026, 8, 10, hour, minute)) // 10 September, local to that zone
    client.listPreviousMeetings.mockResolvedValue([])
    renderPage()
    await waitFor(() => expect(client.listPreviousMeetings).toHaveBeenCalledWith('2026-09-10'))
  })

  it('lists title, date, and task count for each meeting, in the order received', async () => {
    vi.setSystemTime(new Date(2026, 11, 1))
    client.listPreviousMeetings.mockResolvedValue([
      meeting('m2', 'Weekly sync', '2026-11-01', 1),
      meeting('m1', 'Project Discussion', '2026-09-10', 3),
      meeting('m0', 'Kickoff', '2026-01-05', 0),
    ])
    renderPage()
    const rows = await screen.findAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(within(rows[0]).getByRole('link', { name: 'Weekly sync' })).toBeInTheDocument()
    expect(rows[0]).toHaveTextContent('1 task')
    expect(rows[0]).not.toHaveTextContent('1 tasks')
    expect(rows[1]).toHaveTextContent('Project Discussion')
    expect(rows[1]).toHaveTextContent('3 tasks')
    expect(rows[1].textContent).toMatch(/10/)
    expect(rows[1].textContent).toMatch(/2026/)
    expect(rows[2]).toHaveTextContent('0 tasks')
  })

  it('opens the meeting details when a meeting is selected', async () => {
    vi.setSystemTime(new Date(2026, 11, 1))
    client.listPreviousMeetings.mockResolvedValue([meeting('m1', 'Project Discussion', '2026-09-10', 3)])
    renderPage()
    const link = await screen.findByRole('link', { name: 'Project Discussion' })
    expect(link).toHaveAttribute('href', '/meetings/m1')
    await userEvent.click(link)
    expect(screen.getByText('Details destination')).toBeInTheDocument()
  })

  it('shows an empty state when there are no previous meetings', async () => {
    vi.setSystemTime(new Date(2026, 11, 1))
    client.listPreviousMeetings.mockResolvedValue([])
    renderPage()
    expect(await screen.findByText('No previous meetings.')).toBeInTheDocument()
  })

  it('shows an error with Retry when loading fails', async () => {
    vi.setSystemTime(new Date(2026, 11, 1))
    client.listPreviousMeetings.mockRejectedValueOnce(new client.ApiError('Cannot reach the server.', { network: true }))
    client.listPreviousMeetings.mockResolvedValueOnce([meeting('m1', 'Project Discussion', '2026-09-10', 3)])
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Project Discussion')).toBeInTheDocument()
  })
})
