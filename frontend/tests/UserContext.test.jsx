import { act, render, screen } from '@testing-library/react'
import { UserProvider, useUser } from '../src/context/UserContext.jsx'

let api
function Probe() {
  api = useUser()
  return <p data-testid="name">{api.name}</p>
}

const mount = () =>
  render(
    <UserProvider>
      <Probe />
    </UserProvider>,
  )

describe('UserContext', () => {
  it('saves the name exactly as typed (case and spaces kept)', () => {
    mount()
    act(() => api.setName('  Mary  Ann '))
    expect(screen.getByTestId('name').textContent).toBe('  Mary  Ann ')
    expect(window.localStorage.getItem('mat.currentName')).toBe('  Mary  Ann ')
    act(() => api.setName('rahul'))
    expect(window.localStorage.getItem('mat.currentName')).toBe('rahul')
  })

  it('remembers the name after a reload (new mount)', () => {
    window.localStorage.setItem('mat.currentName', 'Sheba')
    mount()
    expect(screen.getByTestId('name').textContent).toBe('Sheba')
  })

  it('clearing removes the name', () => {
    mount()
    act(() => api.setName('Sheba'))
    act(() => api.clearName())
    expect(screen.getByTestId('name').textContent).toBe('')
    expect(window.localStorage.getItem('mat.currentName')).toBeNull()
  })

  it('keeps only the name key in browser storage (no meeting or task data)', () => {
    mount()
    act(() => api.setName('Sheba'))
    expect(window.localStorage.length).toBe(1)
    expect(window.localStorage.key(0)).toBe('mat.currentName')
  })

  it('does not crash when storage is unavailable', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    mount()
    act(() => api.setName('Sheba'))
    expect(screen.getByTestId('name').textContent).toBe('Sheba')
    getItem.mockRestore()
    setItem.mockRestore()
  })
})
