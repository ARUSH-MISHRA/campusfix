import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'

const MetaContext = createContext(null)

/** Loads categories, statuses, locations, departments etc. once from /api/meta. */
export function MetaProvider({ children }) {
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(false)

  const load = useCallback(() => {
    setError(false)
    api
      .get('/api/meta')
      .then(({ data }) => setMeta(data))
      .catch(() => setError(true))
  }, [])

  useEffect(load, [load])

  return <MetaContext.Provider value={{ meta, error, reload: load }}>{children}</MetaContext.Provider>
}

export const useMeta = () => useContext(MetaContext)
