export async function request(path, { method = 'GET', body } = {}) {
  const input = body instanceof FormData
    ? { body }
    : body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  try {
    const response = await fetch(`/api${path}`, { method, ...input })
    const data = await response.json()
    return response.ok
      ? { data, error: null }
      : { data: null, error: { message: data.error, status: response.status } }
  } catch {
    return { data: null, error: { message: 'Não foi possível conectar ao servidor local.' } }
  }
}

export async function signOut() {
  const result = await request('/logout', { method: 'POST' })
  if (!result.error) window.dispatchEvent(new Event('amesa-session'))
  return result
}
