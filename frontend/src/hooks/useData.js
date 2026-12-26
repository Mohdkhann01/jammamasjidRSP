import { useState, useEffect } from 'react'
import { api } from '@/api/client.js'
import { isStaff, url } from '@/utils/display.js'

export function useData(path, revision = 0) {
  const [state, set] = useState({ loading: true })
  useEffect(() => {
    let active = true
    set((v) => ({ ...v, loading: true, error: '' }))
    api(path)
      .then((data) => {
        if (active) set({ data, loading: false })
      })
      .catch((err) => {
        if (!active) return
        if (err.status === 403 && isStaff) {
          location.replace('/')
          return
        }
        if (err.status === 401 && isStaff) {
          location.replace(url('login'))
          return
        }
        set({ error: err.message, loading: false })
      })
    return () => {
      active = false
    }
  }, [path, revision])
  return state
}
