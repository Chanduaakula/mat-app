import { render, screen, within } from '@testing-library/react'
import KanbanBoard, { resolveMove } from '../src/components/KanbanBoard.jsx'

const task = (id, title, status, meeting_title = 'Project Discussion') => ({
  id,
  meeting_id: 'm1',
  meeting_title,
  title,
  assignee: 'Rahul',
  status,
})

describe('KanbanBoard', () => {
  it('shows exactly three columns named To Do, In Progress, and Completed', () => {
    render(<KanbanBoard tasks={[]} onMove={() => {}} />)
    const columns = screen.getAllByRole('region')
    expect(columns.map((c) => c.getAttribute('aria-label'))).toEqual([
      'To Do',
      'In Progress',
      'Completed',
    ])
  })

  it('puts each task in the column of its status and shows task and meeting titles', () => {
    render(
      <KanbanBoard
        tasks={[
          task('t1', 'Prepare presentation', 'todo'),
          task('t2', 'Write notes', 'in_progress', 'Weekly sync'),
          task('t3', 'Send invite', 'completed'),
        ]}
        onMove={() => {}}
      />,
    )
    const todo = screen.getByRole('region', { name: 'To Do' })
    const progress = screen.getByRole('region', { name: 'In Progress' })
    const done = screen.getByRole('region', { name: 'Completed' })
    expect(within(todo).getByText('Prepare presentation')).toBeInTheDocument()
    expect(within(todo).getByText('Project Discussion')).toBeInTheDocument()
    expect(within(progress).getByText('Write notes')).toBeInTheDocument()
    expect(within(progress).getByText('Weekly sync')).toBeInTheDocument()
    expect(within(done).getByText('Send invite')).toBeInTheDocument()
    expect(within(todo).queryByText('Write notes')).not.toBeInTheDocument()
  })

  it('renders empty columns without error', () => {
    render(<KanbanBoard tasks={[]} onMove={() => {}} />)
    expect(screen.queryByText(/Prepare/)).not.toBeInTheDocument()
  })
})

describe('KanbanBoard drag and drop wiring', () => {
  // jsdom has no layout, so give the columns and the card fixed rectangles: three columns side
  // by side (300px each) with the card inside the first one.
  const rect = (left, top, width, height) => ({
    left, top, width, height, right: left + width, bottom: top + height, x: left, y: top,
    toJSON: () => ({}),
  })

  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'To Do') return rect(0, 0, 300, 400)
      if (label === 'In Progress') return rect(300, 0, 300, 400)
      if (label === 'Completed') return rect(600, 0, 300, 400)
      if (this.classList?.contains('task-card')) {
        const moved = Number(this.dataset.moved || 0)
        return rect(20 + moved, 60, 260, 60)
      }
      return rect(0, 0, 0, 0)
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports a move to the other column when a card is dragged there with the keyboard', async () => {
    const userEvent = (await import('@testing-library/user-event')).default
    const onMove = vi.fn()
    render(<KanbanBoard tasks={[task('t1', 'Prepare presentation', 'todo')]} onMove={onMove} />)
    const card = screen.getByText('Prepare presentation').closest('.task-card')
    card.focus()
    await userEvent.keyboard(' ') // pick the card up
    for (let i = 0; i < 12; i += 1) await userEvent.keyboard('{ArrowRight}') // 12 x 25px = 300px
    await userEvent.keyboard(' ') // drop it
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith('t1', 'in_progress')
  })

  it('does not report a move when the card is picked up and dropped where it was', async () => {
    const userEvent = (await import('@testing-library/user-event')).default
    const onMove = vi.fn()
    render(<KanbanBoard tasks={[task('t1', 'Prepare presentation', 'todo')]} onMove={onMove} />)
    const card = screen.getByText('Prepare presentation').closest('.task-card')
    card.focus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard(' ')
    expect(onMove).not.toHaveBeenCalled()
  })
})

// The real mouse/touch drag gesture cannot be simulated in jsdom (no layout), so the decision
// made when a card is dropped is a pure function that is tested here; the gesture itself is
// checked in the manual two-browser demonstration.
describe('resolveMove (what happens when a card is dropped)', () => {
  const tasks = [task('t1', 'Prepare presentation', 'todo')]

  it('moves the task when it is dropped on a different column', () => {
    expect(resolveMove({ active: { id: 't1' }, over: { id: 'in_progress' } }, tasks)).toEqual({
      taskId: 't1',
      status: 'in_progress',
    })
    expect(resolveMove({ active: { id: 't1' }, over: { id: 'completed' } }, tasks)).toEqual({
      taskId: 't1',
      status: 'completed',
    })
  })

  it('does nothing when dropped on the column it is already in', () => {
    expect(resolveMove({ active: { id: 't1' }, over: { id: 'todo' } }, tasks)).toBeNull()
  })

  it('does nothing when dropped outside any column', () => {
    expect(resolveMove({ active: { id: 't1' }, over: null }, tasks)).toBeNull()
  })

  it('ignores unknown tasks and unknown drop targets', () => {
    expect(resolveMove({ active: { id: 'zzz' }, over: { id: 'completed' } }, tasks)).toBeNull()
    expect(resolveMove({ active: { id: 't1' }, over: { id: 'banana' } }, tasks)).toBeNull()
  })
})
