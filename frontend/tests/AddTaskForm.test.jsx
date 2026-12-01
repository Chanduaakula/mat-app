import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AddTaskForm from '../src/components/AddTaskForm.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  createTask: vi.fn(),
}))

function setup(attendees = ['Sheba', 'Rahul', 'John']) {
  const onAdded = vi.fn()
  const onCancel = vi.fn()
  render(<AddTaskForm meetingId="m1" attendees={attendees} onAdded={onAdded} onCancel={onCancel} />)
  return { onAdded, onCancel }
}

const title = () => screen.getByLabelText('Task title')
const assignee = () => screen.getByLabelText('Assignee')
const save = () => screen.getByRole('button', { name: 'Save task' })

beforeEach(() => {
  client.createTask.mockReset()
})

describe('AddTaskForm', () => {
  it('offers exactly the meeting attendees as assignee choices', () => {
    setup()
    const options = within(assignee()).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Select an assignee', 'Sheba', 'Rahul', 'John'])
  })

  it('requires a task title and an assignee and sends nothing when missing', async () => {
    setup()
    await userEvent.click(save())
    expect(screen.getByText('Task title is required.')).toBeInTheDocument()
    expect(screen.getByText('Assignee is required.')).toBeInTheDocument()
    expect(client.createTask).not.toHaveBeenCalled()
  })

  it('treats a whitespace-only title as missing', async () => {
    setup()
    await userEvent.type(title(), '   ')
    await userEvent.selectOptions(assignee(), 'Rahul')
    await userEvent.click(save())
    expect(screen.getByText('Task title is required.')).toBeInTheDocument()
    expect(client.createTask).not.toHaveBeenCalled()
  })

  it('submits the title as typed and the chosen attendee exactly', async () => {
    client.createTask.mockResolvedValue({ id: 't1' })
    const { onAdded } = setup()
    await userEvent.type(title(), 'Prepare presentation')
    await userEvent.selectOptions(assignee(), 'Rahul')
    await userEvent.click(save())
    expect(client.createTask).toHaveBeenCalledWith('m1', {
      title: 'Prepare presentation',
      assignee: 'Rahul',
    })
    expect(onAdded).toHaveBeenCalledTimes(1)
  })

  it('keeps names that differ only by case as separate choices', () => {
    setup(['Rahul', 'rahul'])
    const options = within(assignee()).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Select an assignee', 'Rahul', 'rahul'])
  })

  it('shows a server error and stays open', async () => {
    client.createTask.mockRejectedValue(
      new client.ApiError("Assignee must be one of the meeting's attendees", { field: 'assignee' }),
    )
    const { onAdded } = setup()
    await userEvent.type(title(), 'X')
    await userEvent.selectOptions(assignee(), 'Sheba')
    await userEvent.click(save())
    expect(await screen.findByText(/must be one of the meeting's attendees/)).toBeInTheDocument()
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('explains that an attendee is needed when the meeting has none', () => {
    setup([])
    expect(screen.getByText(/no attendees/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save task' })).not.toBeInTheDocument()
  })

  it('Cancel closes the form without saving', async () => {
    const { onCancel } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(client.createTask).not.toHaveBeenCalled()
  })
})
