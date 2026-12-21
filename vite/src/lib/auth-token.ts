const STORAGE_KEY = 'kartika_access_token'

let memoryToken: string | null = null

export function getAccessToken(): string | null {
  if (memoryToken) return memoryToken
  try {
    memoryToken = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage bisa diblok (mis. mode privat); token tetap hidup di memori.
  }
  return memoryToken
}

export function setAccessToken(token: string | null): void {
  memoryToken = token
  try {
    if (token) window.localStorage.setItem(STORAGE_KEY, token)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // abaikan
  }
}
