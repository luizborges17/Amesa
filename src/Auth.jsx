import React, { useEffect, useState } from 'react'
import { supabase } from './data'

export function useSession() {
  const [session, setSession] = useState(undefined)
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, next) => setSession(next))
    return () => subscription.unsubscribe()
  }, [])
  return session
}

export function Login({ master = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = form.get('email').trim()
    setBusy(true)
    setError('')
    setSent(false)
    try {
      const result = master
        ? await supabase.auth.signInWithPassword({ email, password: form.get('password') })
        : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
      if (result.error) setError(master ? 'Não foi possível entrar. Confira o e-mail e a senha.' : 'Não foi possível enviar o link. Tente novamente.')
      else if (!master) setSent(true)
    } finally { setBusy(false) }
  }

  return <form className="admin-card login" onSubmit={submit}>
    <h1>{master ? 'Acesso master' : 'Acesso do restaurante'}</h1>
    {!master && <p>Use o e-mail cadastrado para receber um link de acesso.</p>}
    <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
    {master && <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>}
    {error && <p className="error" role="alert">{error}</p>}
    {sent && <p role="status">Confira sua caixa de entrada para continuar.</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Aguarde…' : master ? 'Entrar' : 'Enviar link de acesso'}</button>
  </form>
}
