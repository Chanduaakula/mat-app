import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { UserProvider } from '../src/context/UserContext.jsx'
import MyTasksPage from '../src/pages/MyTasksPage.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  listTasksByAssignee: vi.fn(),
  updateTaskStatus: vi.fn(),
}))

// A stand-in board: each task gets buttons that report a "drop" on a column, the same call the
// real board makes after a drag. (The drag gesture itself is verified manually.)
vi.mock('../src/components/KanbanBoard.jsx', () => ({
  default: ({ tasks, onMove }) => (
    <div>
      {tasks.map((t) => (
        <div key={t.id} data-testid={`task-${t.id}`} data-status={t.status}>
          {t.title}
          <button onClick={() => onMove(t.id, 'in_progress')}>progress {t.id}</button>
          <button onClick={() => onMove(t.id, 'completed')}>complete {t.id}</button>
          <button onClick={() => onMove(t.id, t.status)}>same {t.id}</button>
        </div>
      ))}
    </div>
  ),
}))

const mine = (status = 'todo') => ({
  id: 't1',
  meeting_id: 'm1',
  meeting_title: 'Project Discussion',
  meeting_date: '2026-09-10',
  title: 'Prepare presentation',
  assignee: 'Rahul',
  status,
})

function renderPage(name = 'Rahul') {
  window.localStorage.setItem('mat.currentName', name)
  return render(
    <MemoryRouter>
      <UserProvider>
        <MyTasksPage />
      </UserProvider>
    </MemoryRouter>,
  )
}

const status = () => screen.getByTestId('task-t1').getAttribute('data-status')

beforeEach(() => {
  client.listTasksByAssignee.mockReset()
  client.updateTaskStatus.mockReset()
})

describe('MyTasksPage', () => {
  it('loads the tasks of the current name only (name sent exactly as typed)', async () => {
    client.listTasksByAssignee.mockResolvedValue([mine()])
    renderPage('Rahul')
    expect(await screen.findByText('Prepare presentation')).toBeInTheDocument()
    expect(client.listTasksByAssignee).toHaveBeenCalledWith('Rahul')
  })

  it('sends names with spaces and case exactly', async () => {
    client.listTasksByAssignee.mockResolvedValue([])
    renderPage('Mary Ann')
    await waitFor(() => expect(client.listTasksByAssignee).toHaveBeenCalledWith('Mary Ann'))
  })

  it('moves the card at once, then saves the new status once', async () => {
    client.listTasksByAssignee.mockResolvedValue([mine()])
    let finish
    client.updateTaskStatus.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderPage()
    await screen.findByText('Prepare presentation')

    await userEvent.click(screen.getByRole('button', { name: 'progress t1' }))
    expect(status()).toBe('in_progress') // optimistic: moved before the server answered
    expect(client.updateTaskStatus).toHaveBeenCalledTimes(1)
    expect(client.updateTaskStatus).toHaveBeenCalledWith('t1', 'in_progress')

    await act(async () => finish({ ...mine('in_progress') }))
    expect(status()).toBe('in_progress')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('supports To Do to In Progress and then In Progress to Completed', async () => {
    client.listTasksByAssignee.mockResolvedValue([mine()])
    client.updateTaskStatus.mockResolvedValue({})
    renderPage()
    await screen.findByText('Prepare presentation')
    await userEvent.click(screen.getByRole('button', { name: 'progress t1' }))
    await userEvent.click(screen.getByRole('button', { name: 'complete t1' }))
    expect(status()).toBe('completed')
    expect(client.updateTaskStatus.mock.calls).toEqual([
      ['t1', 'in_progress'],
      ['t1', 'completed'],
    ])
  })

  it('makes no request when a card is dropped on its own column', async () => {
    client.listTasksByAssignee.mockResolvedValue([mine()])
    renderPage()
    await screen.findByText('Prepare presentation')
    await userEvent.click(screen.getByRole('button', { name: 'same t1' }))
    expect(client.updateTaskStatus).not.toHaveBeenCalled()
  })

  it('puts the card back and shows an error when saving fails', async () => {
    client.listTasksByAssignee.mockResolvedValue([mine()])
    client.updateTaskStatus.mockRejectedValue(new client.ApiError('Cannot reach the server.', { network: true }))
    renderPage()
    await screen.findByText('Prepare presentation')
    await userEvent.click(screen.getByRole('button', { name: 'complete t1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
    expect(status()).toBe('todo') // back in its original column
  })

  it('shows a message when the user has no assigned tasks', async () => {
    client.listTasksByAssignee.mockResolvedValue([])
    renderPage('Nobody')
    expect(await screen.findByText(/no tasks assigned to you/i)).toBeInTheDocument()
  })

  it('shows an error with Retry when loading fails', async () => {
    client.listTasksByAssignee.mockRejectedValueOnce(new client.ApiError('Cannot reach the server.', { network: true }))
    client.listTasksByAssignee.mockResolvedValueOnce([mine()])
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Prepare presentation')).toBeInTheDocument()
  })
})
