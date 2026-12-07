import './App.css'
import { useNavigate } from 'react-router'

function App() {
  const navigate = useNavigate()

  return (
    <>
      <button onClick={() => navigate('/signin')}>Click to register</button>
    </>
  )
}

export default App