import './App.css'
import { registerUser } from './routes/auth'

function App() {
  return (
    <>
      <button onClick={async () => registerUser({email: "willdomine@outlook.com", username: "specdomino", password: "abcd1234", first_name: "Will", last_name: "Domine"})}>Click to register</button>
    </>
  )
}

export default App
