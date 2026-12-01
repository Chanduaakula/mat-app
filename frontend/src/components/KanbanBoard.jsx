import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { STATUSES, STATUS_LABELS } from '../utils/status.js'

// Decide what a drop means: a different, known column means "move"; anything else is ignored.
export function resolveMove({ active, over }, tasks) {
  if (!over) return null
  const task = tasks.find((t) => t.id === active.id)
  if (!task || !STATUSES.includes(over.id) || task.status === over.id) return null
  return { taskId: task.id, status: over.id }
}

function TaskCard({ task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, position: 'relative', zIndex: 5 }
    : undefined
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? 'task-card dragging' : 'task-card'}
      {...listeners}
      {...attributes}
    >
      <strong>{task.title}</strong>
      <div className="meta">{task.meeting_title}</div>
    </div>
  )
}

function Column({ status, tasks }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section
      ref={setNodeRef}
      className={isOver ? 'column over' : 'column'}
      aria-label={STATUS_LABELS[status]}
    >
      <h2>
        <span>{STATUS_LABELS[status]}</span>
        <span className="badge">{tasks.length}</span>
      </h2>
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} />
      ))}
    </section>
  )
}

// Three columns; drag a card into another column to change its status (mouse, touch, or keyboard).
export default function KanbanBoard({ tasks, onMove }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  function handleDragEnd(event) {
    const move = resolveMove(event, tasks)
    if (move) onMove(move.taskId, move.status)
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="kanban">
        {STATUSES.map((status) => (
          <Column key={status} status={status} tasks={tasks.filter((t) => t.status === status)} />
        ))}
      </div>
    </DndContext>
  )
}
