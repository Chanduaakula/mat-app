import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MonthGrid from '../src/components/MonthGrid.jsx'

const meeting = (id, title, date) => ({ id, title, date, attendees: [], task_count: 0 })

function renderGrid(meetings) {
  return render(
    <MemoryRouter>
      <MonthGrid year={2026} month={8} meetings={meetings} />
    </MemoryRouter>,
  )
}

const cell = (container, iso) => container.querySelector(`[data-date="${iso}"]`)

describe('MonthGrid', () => {
  it('shows the weekday header and every day of September 2026', () => {
    const { container } = renderGrid([])
    for (const day of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
      expect(screen.getByText(day)).toBeInTheDocument()
    }
    expect(cell(container, '2026-09-01')).toBeInTheDocument()
    expect(cell(container, '2026-09-30')).toBeInTheDocument()
  })

  it('shows a meeting only on its own date', () => {
    const { container } = renderGrid([meeting('m1', 'Project Discussion', '2026-09-10')])
    expect(within(cell(container, '2026-09-10')).getByText('Project Discussion')).toBeInTheDocument()
    expect(within(cell(container, '2026-09-11')).queryByText('Project Discussion')).toBeNull()
    expect(screen.getAllByText('Project Discussion')).toHaveLength(1)
  })

  it('shows several meetings on the same day, in the given order', () => {
    const { container } = renderGrid([
      meeting('m1', 'First', '2026-09-10'),
      meeting('m2', 'Second', '2026-09-10'),
    ])
    const links = within(cell(container, '2026-09-10')).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['First', 'Second'])
  })

  it('links each meeting to its details page', () => {
    renderGrid([meeting('abc-123', 'Project Discussion', '2026-09-10')])
    expect(screen.getByRole('link', { name: 'Project Discussion' })).toHaveAttribute(
      'href',
      '/meetings/abc-123',
    )
  })

  it('marks days outside the month and does not move a meeting to another day', () => {
    const { container } = renderGrid([meeting('m1', 'Edge', '2026-09-30')])
    expect(cell(container, '2026-08-30')).toHaveClass('outside')
    expect(cell(container, '2026-09-30')).not.toHaveClass('outside')
    expect(within(cell(container, '2026-09-30')).getByText('Edge')).toBeInTheDocument()
  })
})
