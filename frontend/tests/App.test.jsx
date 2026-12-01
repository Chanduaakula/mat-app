import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../src/App.jsx'
import { UserProvider } from '../src/context/UserContext.jsx'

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

describe('app shell', () => {
  it('shows the three main navigation links once a name is set', () => {
    renderAt('/nowhere')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toHaveTextContent('Calendar')
    expect(nav).toHaveTextContent('My Tasks')
    expect(nav).toHaveTextContent('Previous Meetings')
  })

  it('shows a not-found page for unknown routes', () => {
    renderAt('/nowhere')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
