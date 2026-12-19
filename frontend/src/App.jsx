import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Landing from './pages/Landing'
import LoginForm from './components/LoginForm'
import RegisterForm from './components/RegisterForm'
import AppLayout from './pages/AppLayout'
import SessionList from './components/SessionList'
import PublishSessionForm from './components/PublishSessionForm'
import MyRegistrations from './components/MyRegistrations'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />

        {/* Pages below need a logged-in user */}
        <Route element={<AppLayout />}>
          <Route path="/sessions" element={<SessionList />} />
          <Route path="/publish" element={<PublishSessionForm />} />
          <Route path="/my-registrations" element={<MyRegistrations />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
