import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { LOCAL_MODE } from './db'

const LOCAL_USER = { id: '00000000-0000-4000-8000-000000000001', email: 'local-dev@example.test' }

/** Returns undefined while loading, null when signed out, or the user. */
export function useAuthUser() {
  const [user, setUser] = useState(LOCAL_MODE ? LOCAL_USER : undefined)
  useEffect(() => {
    if (LOCAL_MODE) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  return user
}

export async function signOut() {
  if (!LOCAL_MODE) await supabase.auth.signOut()
}
