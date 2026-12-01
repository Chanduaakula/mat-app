import { Route, Routes } from 'react-router-dom'
import NavBar from './components/NavBar.jsx'

function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>That page does not exist.</p>
    </section>
  )
}

export default function App() {
  return (
    <div className="app">
      <NavBar />
      <main className="content">
        <Routes>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}
