export function saveBlob(blob, name) {
  const href = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}

export function csv(title, rows) {
  const cell = (v) =>
    '"' +
    String(v ?? '')
      .replace(/^\s*[=+@-]/, (s) => "'" + s)
      .replaceAll('"', '""') +
    '"'
  saveBlob(
    new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }),
    title + '.csv'
  )
}
