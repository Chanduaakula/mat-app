import { NavLink } from 'react-router-dom'

// The main navigation contains exactly three items. `children` is the user-name area.
export default function NavBar({ children }) {
  return (
    <header className="topbar">
      <span className="brand">MAT</span>
      <nav aria-label="Main">
        <NavLink to="/calendar">Calendar</NavLink>
        <NavLink to="/my-tasks">My Tasks</NavLink>
        <NavLink to="/previous">Previous Meetings</NavLink>
      </nav>
      <div className="user-area">{children}</div>
    </header>
  )
}
