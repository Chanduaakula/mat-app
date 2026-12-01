import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CreateMeetingModal from '../src/components/CreateMeetingModal.jsx'
import * as client from '../src/api/client.js'

vi.mock('../src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  createMeeting: vi.fn(),
}))

function setup() {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  render(<CreateMeetingModal onClose={onClose} onCreated={onCreated} />)
  return { onClose, onCreated }
}

const titleField = () => screen.getByLabelText('Meeting title')
const dateField = () => screen.getByLabelText('Meeting date')
const attendeeField = () => screen.getByLabelText('Attendee name')
const addAttendee = async (name) => {
  await userEvent.type(attendeeField(), name)
  await userEvent.click(screen.getByRole('button', { name: 'Add' }))
}
const tagTexts = () =>
  screen.queryAllByRole('listitem').map((li) => li.textContent.replace('×', '').trim())

beforeEach(() => {
  client.createMeeting.mockReset()
})

describe('CreateMeetingModal', () => {
  it('is a dialog with title, date, attendee tags, Create and Cancel', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'New Meeting' })).toBeInTheDocument()
    expect(titleField()).toBeInTheDocument()
    expect(dateField()).toBeInTheDocument()
    expect(attendeeField()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('requires title and date: shows messages, keeps the modal open, sends nothing', async () => {
    const { onClose } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(screen.getByText('Title is required.')).toBeInTheDocument()
    expect(screen.getByText('Date is required.')).toBeInTheDocument()
    expect(client.createMeeting).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('treats a whitespace-only title as missing', async () => {
    setup()
    await userEvent.type(titleField(), '   ')
    await userEvent.type(dateField(), '2026-09-10')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(screen.getByText('Title is required.')).toBeInTheDocument()
    expect(screen.queryByText('Date is required.')).not.toBeInTheDocument()
    expect(client.createMeeting).not.toHaveBeenCalled()
  })

  it('adds attendee names as tags and can remove one', async () => {
    setup()
    await addAttendee('Sheba')
    await addAttendee('Rahul')
    await addAttendee('John')
    expect(tagTexts()).toEqual(['Sheba', 'Rahul', 'John'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove Rahul' }))
    expect(tagTexts()).toEqual(['Sheba', 'John'])
  })

  it('pressing Enter in the attendee field adds a tag without submitting', async () => {
    setup()
    await userEvent.type(attendeeField(), 'Sheba{Enter}')
    expect(tagTexts()).toEqual(['Sheba'])
    expect(client.createMeeting).not.toHaveBeenCalled()
  })

  it('ignores empty attendee names and exact duplicates, but keeps names that differ by case', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    await addAttendee('   ')
    expect(tagTexts()).toEqual([])
    await addAttendee('Rahul')
    await addAttendee('Rahul')
    await addAttendee('rahul')
    expect(tagTexts()).toEqual(['Rahul', 'rahul'])
  })

  it('Cancel closes without saving anything', async () => {
    const { onClose } = setup()
    await userEvent.type(titleField(), 'Something')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(client.createMeeting).not.toHaveBeenCalled()
  })

  it('Escape closes the dialog', async () => {
    const { onClose } = setup()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Create sends the title as typed, a YYYY-MM-DD date string, and the attendees', async () => {
    const created = { id: 'm1', title: 'Project Discussion' }
    client.createMeeting.mockResolvedValue(created)
    const { onClose, onCreated } = setup()
    await userEvent.type(titleField(), 'Project Discussion')
    await userEvent.type(dateField(), '2026-09-10')
    await addAttendee('Sheba')
    await addAttendee('Rahul')
    await addAttendee('John')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))

    expect(client.createMeeting).toHaveBeenCalledWith({
      title: 'Project Discussion',
      date: '2026-09-10',
      attendees: ['Sheba', 'Rahul', 'John'],
    })
    expect(onCreated).toHaveBeenCalledWith(created)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('adds attendee text that was typed but not yet added when Create is pressed', async () => {
    client.createMeeting.mockResolvedValue({ id: 'm1' })
    setup()
    await userEvent.type(titleField(), 'Standup')
    await userEvent.type(dateField(), '2026-09-11')
    await userEvent.type(attendeeField(), 'Sheba')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(client.createMeeting).toHaveBeenCalledWith({
      title: 'Standup',
      date: '2026-09-11',
      attendees: ['Sheba'],
    })
  })

  it('shows a server error and stays open', async () => {
    client.createMeeting.mockRejectedValue(new client.ApiError('Date must be a real calendar date', { field: 'date' }))
    const { onClose } = setup()
    await userEvent.type(titleField(), 'X')
    await userEvent.type(dateField(), '2026-09-10')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Date must be a real calendar date')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows a general error when the server cannot be reached', async () => {
    client.createMeeting.mockRejectedValue(new client.ApiError('Cannot reach the server.', { network: true }))
    setup()
    await userEvent.type(titleField(), 'X')
    await userEvent.type(dateField(), '2026-09-10')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.')
  })
})
