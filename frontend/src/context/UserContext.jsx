import { createContext, useCallback, useContext, useMemo, useState } from 'react'

// The current user's name is the only thing kept in the browser. It is not authentication:
// it is just the name typed on the Name Entry screen, kept exactly as typed.
const STORAGE_KEY = 'mat.currentName'

function readStoredName() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

const UserContext = createContext(null)

export function UserProvider({ children }) {
  const [name, setNameState] = useState(readStoredName)

  const setName = useCallback((value) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // storage unavailable: keep the name in memory for this visit
    }
    setNameState(value)
  }, [])

  const clearName = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // storage unavailable: nothing to remove
    }
    setNameState('')
  }, [])

  const value = useMemo(() => ({ name, setName, clearName }), [name, setName, clearName])
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}

export function useUser() {
  const context = useContext(UserContext)
  if (!context) throw new Error('useUser must be used inside a UserProvider')
  return context
}
