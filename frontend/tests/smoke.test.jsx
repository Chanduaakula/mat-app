import { render, screen } from '@testing-library/react'
import App from '../src/App.jsx'

describe('test setup', () => {
  it('renders the placeholder app', () => {
    render(<App />)
    expect(screen.getByText(/MAT/)).toBeInTheDocument()
  })
})
