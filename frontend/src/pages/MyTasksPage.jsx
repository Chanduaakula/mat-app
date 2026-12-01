import { useCallback, useEffect, useState } from 'react'
import { listTasksByAssignee, updateTaskStatus } from '../api/client.js'
import KanbanBoard from '../components/KanbanBoard.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import { useUser } from '../context/UserContext.jsx'

export default function MyTasksPage() {
  const { name } = useUser()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [moveError, setMoveError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setTasks(await listTasksByAssignee(name))
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [name])

  useEffect(() => {
    load()
  }, [load])

  // Move the card at once, then save it for everyone; if saving fails, put the card back.
  async function handleMove(taskId, status) {
    const task = tasks.find((t) => t.id === taskId)
    if (!task || task.status === status) return
    const original = task.status
    setMoveError(null)
    setTasks((current) => current.map((t) => (t.id === taskId ? { ...t, status } : t)))
    try {
      await updateTaskStatus(taskId, status)
    } catch (err) {
      setTasks((current) => current.map((t) => (t.id === taskId ? { ...t, status: original } : t)))
      setMoveError(err)
    }
  }

  return (
    <section>
      <h1>My Tasks</h1>
      <p className="meta">Tasks assigned to {name}. Drag a card to another column to change its status.</p>
      <StatusMessage loading={loading} error={error} onRetry={load} />
      {moveError && <StatusMessage error={moveError} />}
      {!loading && !error && (
        <>
          {tasks.length === 0 && <p className="empty">You have no tasks assigned to you.</p>}
          <KanbanBoard tasks={tasks} onMove={handleMove} />
        </>
      )}
    </section>
  )
}
