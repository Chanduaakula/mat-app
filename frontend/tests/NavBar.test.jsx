import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../src/App.jsx'
import { UserProvider } from '../src/context/UserContext.jsx'

// The screens call the backend; give them harmless answers so only the navigation is under test.
vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  listMeetings: vi.fn().mockResolvedValue([]),
  listPreviousMeetings: vi.fn().mockResolvedValue([]),
  listTasksByAssignee: vi.fn().mockResolvedValue([]),
  getMeeting: vi.fn().mockResolvedValue({
    id: 'm1',
    title: 'M',
    date: '2026-09-10',
    attendees: [],
    task_count: 0,
    tasks: [],
  }),
}))

function renderAt(path) {
  window.localStorage.setItem('mat.currentName', 'Sheba')
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UserProvider>
        <App />
      </UserProvider>
    </MemoryRouter>,
  )
}

describe('main navigation', () => {
  it.each(['/calendar', '/my-tasks', '/previous', '/meetings/m1', '/nowhere'])(
    'contains exactly Calendar, My Tasks, and Previous Meetings on %s',
    async (path) => {
      renderAt(path)
      const nav = screen.getByRole('navigation', { name: 'Main' })
      const links = within(nav).getAllByRole('link')
      expect(links.map((l) => l.textContent)).toEqual(['Calendar', 'My Tasks', 'Previous Meetings'])
      expect(links.map((l) => l.getAttribute('href'))).toEqual(['/calendar', '/my-tasks', '/previous'])
      expect(await screen.findByRole('main')).toBeInTheDocument()
    },
  )

  it('marks the current screen', async () => {
    renderAt('/my-tasks')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: 'My Tasks' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Calendar' })).not.toHaveAttribute('aria-current')
    await screen.findByRole('heading', { name: 'My Tasks' })
  })

  it('has only three items: no extra navigation links for other screens', () => {
    renderAt('/calendar')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link')).toHaveLength(3)
    // the name area is outside the main navigation
    expect(within(nav).queryByText(/Not you/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Not you? Switch' })).toBeInTheDocument()
  })
})
