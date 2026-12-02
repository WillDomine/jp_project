import './App.css'
import { client } from './client'

function App() {

  async function registerUser(email:string, username: string, password: string) {
    let res = await client.api.auth.register.$post({
      json: {
        username: username,
        email: email,
        password: password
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
      <button onClick={async () => registerUser("willdomine@outlook.com", "specdomino", "abcd1234")}>Click to register</button>
    </>
  )
}

export default App
