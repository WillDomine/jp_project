import type { DeleteUser, Login, Register, UpdateUser } from "@jp_project/shared"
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
  });
  if (res.status === 401) {
    console.log("Invalid Credentials")
    return
  }
  console.log("Logged In")
  return
}

export async function meGet() {
  let res = await client.api.auth.me.$get()
  if (res.status === 401) {
    console.log("Invalid Credentials")
    return
  }
  console.log(res.json())
  return
}

export async function meDelete(input: DeleteUser) {
  let res = await client.api.auth.me.$delete({
    json: {
      password:input.password
    }
  })
  if (res.status === 401) {
    console.log("Invalid Credentials")
    return
  }
  console.log(res.json())
  return
}

export async function mePatch(input: UpdateUser) {
  let res = await client.api.auth.me.$patch({
    json: {
      username: input.username,
      first_name: input.first_name,
      last_name: input.last_name
    }
  })
  if (res.status === 401) {
    console.log("Invalid Credentials")
    return
  }
  console.log(res.json())
  return
}

export async function signOut() {
  let res = await client.api.auth.signout.$delete()
  if (res.status === 204) {
    console.log("Signed out")
    return
  }
  console.log("Not Logged Out")
  return
}

export async function signOutEverywhere() {
  let res = await client.api.auth.sessions.$delete()
  if (res.status === 204) {
    console.log("Signed out everywhere")
    return
  }
  console.log("Not Logged Out Everywhere")
  return
}