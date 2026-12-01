import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import NavBar from './components/NavBar.jsx'
import { useUser } from './context/UserContext.jsx'
import CalendarPage from './pages/CalendarPage.jsx'
import MeetingDetailsPage from './pages/MeetingDetailsPage.jsx'
import MyTasksPage from './pages/MyTasksPage.jsx'
import NameEntryPage from './pages/NameEntryPage.jsx'
import PreviousMeetingsPage from './pages/PreviousMeetingsPage.jsx'

function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>That page does not exist.</p>
    </section>
  )
}

// Every screen except Name Entry needs a current name.
function RequireName() {
  const { name } = useUser()
  if (!name) return <Navigate to="/" replace />
  return <Outlet />
}

function Home() {
  const { name } = useUser()
  return name ? <Navigate to="/calendar" replace /> : <NameEntryPage />
}

function UserArea() {
  const { name, clearName } = useUser()
  return (
    <>
      <span>
        Signed in as <strong>{name}</strong>
      </span>
      <Link to="/" onClick={clearName}>
        Not you? Switch
      </Link>
    </>
  )
}

export default function App() {
  const { name } = useUser()
  return (
    <div className="app">
      {name && (
        <NavBar>
          <UserArea />
        </NavBar>
      )}
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route element={<RequireName />}>
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/meetings/:id" element={<MeetingDetailsPage />} />
            <Route path="/my-tasks" element={<MyTasksPage />} />
            <Route path="/previous" element={<PreviousMeetingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </main>
    </div>
  )
}
