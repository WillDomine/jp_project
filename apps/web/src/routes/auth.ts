import type { Login, Register } from "@jp_project/shared"
import { client } from "../client"

export async function registerUser(input: Register) {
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

export async function loginUser(input: Login) {
  let res = await client.api.auth.login.$post({
    json: {
      email: input.email,
      password: input.password
    }
  })
}