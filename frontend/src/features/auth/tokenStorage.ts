const KEY = 'arendahub.token'

// Used when localStorage is blocked, for example in some private windows.
let memoryToken: string | null = null

export const tokenStorage = {
  get(): string | null {
    try {
      return localStorage.getItem(KEY) ?? memoryToken
    } catch {
      return memoryToken
    }
  },
  set(token: string) {
    memoryToken = token
    try {
      localStorage.setItem(KEY, token)
    } catch {
      // The in-memory copy keeps the session until the tab is closed.
    }
  },
  clear() {
    memoryToken = null
    try {
      localStorage.removeItem(KEY)
    } catch {
      // Nothing was persisted.
    }
  },
}
