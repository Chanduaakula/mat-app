import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import App from '../src/App.jsx'
import { UserProvider } from '../src/context/UserContext.jsx'
import NameEntryPage from '../src/pages/NameEntryPage.jsx'

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UserProvider>
        <App />
      </UserProvider>
    </MemoryRouter>,
  )
}

function renderPageOnly() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <UserProvider>
        <Routes>
          <Route path="/" element={<NameEntryPage />} />
          <Route path="/calendar" element={<p>Calendar destination</p>} />
        </Routes>
      </UserProvider>
    </MemoryRouter>,
  )
}

describe('NameEntryPage', () => {
  it('shows a name field and a Continue button when no name is set', () => {
    renderApp('/')
    expect(screen.getByLabelText('Your name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })

  it('rejects an empty name and stays on the page', async () => {
    renderPageOnly()
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/name is required/i)
    expect(screen.queryByText('Calendar destination')).not.toBeInTheDocument()
  })

  it('rejects a whitespace-only name', async () => {
    renderPageOnly()
    await userEvent.type(screen.getByLabelText('Your name'), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/name is required/i)
    expect(window.localStorage.getItem('mat.currentName')).toBeNull()
  })

  it('goes to the calendar route after Continue with a valid name', async () => {
    renderPageOnly()
    await userEvent.type(screen.getByLabelText('Your name'), 'Sheba')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Calendar destination')).toBeInTheDocument()
    expect(window.localStorage.getItem('mat.currentName')).toBe('Sheba')
  })

  it('keeps the name exactly as typed (lower case stays lower case)', async () => {
    renderPageOnly()
    await userEvent.type(screen.getByLabelText('Your name'), 'rahul')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(window.localStorage.getItem('mat.currentName')).toBe('rahul')
  })

  it('shows the current name and a "Not you? Switch" link once a name is set', async () => {
    renderApp('/')
    await userEvent.type(screen.getByLabelText('Your name'), 'Sheba')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Sheba')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Not you? Switch' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('"Not you? Switch" returns to Name Entry and clears the name', async () => {
    window.localStorage.setItem('mat.currentName', 'Sheba')
    renderApp('/calendar')
    await userEvent.click(screen.getByRole('link', { name: 'Not you? Switch' }))
    expect(screen.getByLabelText('Your name')).toBeInTheDocument()
    expect(window.localStorage.getItem('mat.currentName')).toBeNull()
  })

  it('redirects any other route to Name Entry when no name is set', () => {
    renderApp('/my-tasks')
    expect(screen.getByLabelText('Your name')).toBeInTheDocument()
  })

  it('skips Name Entry when a name already exists', () => {
    window.localStorage.setItem('mat.currentName', 'Sheba')
    renderApp('/')
    expect(screen.queryByLabelText('Your name')).not.toBeInTheDocument()
  })
})
