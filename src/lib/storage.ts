/**
 * Guest mode storage.
 * - Transactions: sessionStorage, so a refresh keeps them but closing the tab clears them.
 * - Preferences (learned categories, remembered column layouts, theme): localStorage. These hold no amounts.
 * Every access is wrapped: private windows and blocked storage must not break the app.
 */

function read<T>(store: () => Storage, key: string, fallback: T): T {
  try {
    const v = store().getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

function write(store: () => Storage, key: string, value: unknown) {
  try {
    store().setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

const local = () => localStorage
const session = () => sessionStorage

export const prefs = {
  get: <T,>(key: string, fallback: T) => read(local, `kharcha:${key}`, fallback),
  set: (key: string, value: unknown) => write(local, `kharcha:${key}`, value),
}

export const sessionData = {
  get: <T,>(key: string, fallback: T) => read(session, `kharcha:${key}`, fallback),
  set: (key: string, value: unknown) => write(session, `kharcha:${key}`, value),
  clear: () => {
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('kharcha:'))
        .forEach((k) => sessionStorage.removeItem(k))
    } catch {
      /* ignore */
    }
  },
}
