import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import MeetingDetailsPage from '../src/pages/MeetingDetailsPage.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getMeeting: vi.fn(),
  createTask: vi.fn(),
}))

const task = (id, title, assignee, status = 'todo') => ({
  id,
  meeting_id: 'm1',
  title,
  assignee,
  status,
})

const meeting = (tasks = []) => ({
  id: 'm1',
  title: 'Project Discussion',
  date: '2026-09-10',
  attendees: ['Sheba', 'Rahul', 'John'],
  task_count: tasks.length,
  tasks,
})

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/meetings/m1']}>
      <Routes>
        <Route path="/meetings/:id" element={<MeetingDetailsPage />} />
        <Route path="/calendar" element={<p>Calendar destination</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  client.getMeeting.mockReset()
  client.createTask.mockReset()
})

describe('MeetingDetailsPage', () => {
  it('shows title, date, attendees, and tasks with title, assignee, and status', async () => {
    client.getMeeting.mockResolvedValue(
      meeting([
        task('t1', 'Prepare presentation', 'Rahul'),
        task('t2', 'Design document', 'Sheba', 'in_progress'),
        task('t3', 'Review presentation', 'John', 'completed'),
      ]),
    )
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Project Discussion' })).toBeInTheDocument()
    expect(client.getMeeting).toHaveBeenCalledWith('m1')

    // the date shows the 10th of September 2026, with no time-zone shift
    const dateText = screen.getByTestId('meeting-date').textContent
    expect(dateText).toMatch(/10/)
    expect(dateText).toMatch(/2026/)

    const attendees = screen.getByLabelText('Attendees')
    expect(within(attendees).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Sheba',
      'Rahul',
      'John',
    ])

    const rows = within(screen.getByLabelText('Tasks')).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('Prepare presentation')
    expect(rows[0]).toHaveTextContent('Rahul')
    expect(rows[0]).toHaveTextContent('To Do')
    expect(rows[1]).toHaveTextContent('In Progress')
    expect(rows[2]).toHaveTextContent('Completed')
  })

  it('shows an empty state when there are no tasks', async () => {
    client.getMeeting.mockResolvedValue(meeting([]))
    renderPage()
    expect(await screen.findByText('No tasks yet.')).toBeInTheDocument()
  })

  it('has a Back link that returns to the calendar', async () => {
    client.getMeeting.mockResolvedValue(meeting([]))
    renderPage()
    await userEvent.click(await screen.findByRole('link', { name: /Back/ }))
    expect(screen.getByText('Calendar destination')).toBeInTheDocument()
  })

  it('"+ Add Task" opens a form whose assignee choices are the attendees', async () => {
    client.getMeeting.mockResolvedValue(meeting([]))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: '+ Add Task' }))
    const options = within(screen.getByLabelText('Assignee')).getAllByRole('option')
    expect(options.map((o) => o.textContent).slice(1)).toEqual(['Sheba', 'Rahul', 'John'])
  })

  it('adds a task and shows it in the list', async () => {
    client.getMeeting.mockResolvedValueOnce(meeting([]))
    client.getMeeting.mockResolvedValueOnce(meeting([task('t1', 'Prepare presentation', 'Rahul')]))
    client.createTask.mockResolvedValue(task('t1', 'Prepare presentation', 'Rahul'))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: '+ Add Task' }))
    await userEvent.type(screen.getByLabelText('Task title'), 'Prepare presentation')
    await userEvent.selectOptions(screen.getByLabelText('Assignee'), 'Rahul')
    await userEvent.click(screen.getByRole('button', { name: 'Save task' }))

    await waitFor(() =>
      expect(within(screen.getByLabelText('Tasks')).getByText('Prepare presentation')).toBeInTheDocument(),
    )
    expect(client.createTask).toHaveBeenCalledWith('m1', {
      title: 'Prepare presentation',
      assignee: 'Rahul',
    })
    expect(screen.queryByLabelText('Task title')).not.toBeInTheDocument() // form closed
  })

  it('offers no edit or delete controls for tasks', async () => {
    client.getMeeting.mockResolvedValue(meeting([task('t1', 'Prepare presentation', 'Rahul')]))
    renderPage()
    await screen.findByText('Prepare presentation')
    expect(screen.queryByRole('button', { name: /edit|delete|remove/i })).not.toBeInTheDocument()
  })

  it('shows a not-found message with a way back when the meeting does not exist', async () => {
    client.getMeeting.mockRejectedValue(new client.ApiError('Meeting not found', { status: 404 }))
    renderPage()
    expect(await screen.findByText('Meeting not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to calendar/ })).toBeInTheDocument()
  })

  it('shows an error with Retry for other failures', async () => {
    client.getMeeting.mockRejectedValueOnce(new client.ApiError('Cannot reach the server.', { network: true }))
    client.getMeeting.mockResolvedValueOnce(meeting([]))
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Project Discussion' })).toBeInTheDocument()
  })
})
