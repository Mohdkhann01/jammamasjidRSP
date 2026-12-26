export async function api(path, body) {
  const response = await fetch(
    '/api/' + path,
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-SJM': '1' },
          body: JSON.stringify(body),
        }
  )
  if (
    response.ok &&
    (path.startsWith('export?') ||
      path.includes('/pdf') ||
      path.startsWith('report/csv?') ||
      path === 'payments/receipt')
  )
    return response.blob()
  const data = await response.json().catch(() => ({ error: 'Server returned an invalid response.' }))
  if (!response.ok || data.error)
    throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status })
  return data
}
