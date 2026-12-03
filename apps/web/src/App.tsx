import type { Register } from '@jp_project/shared'
import './App.css'
import { client } from './client'

function App() {

  async function registerUser(input: Register) {
    let res = await client.api.auth.register.$post({
      json: {
        username: input.username,
        email: input.email,
        password: input.password,
        first_name: input.first_name,
        last_name: input.last_name
      }
    })
    if (res.status === 409) {
      console.log("Error")
      return
    }
    console.log("Created")
    return
  }

  return (
    <>
      <button onClick={async () => registerUser({email: "willdomine@outlook.com", username: "specdomino", password: "abcd1234", first_name: "Will", last_name: "Domine"})}>Click to register</button>
    </>
  )
}

export default App
