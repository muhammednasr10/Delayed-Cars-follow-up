function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function printQualityStudy(input: { title: string; lines: { code: string; label: string; text: string }[] }) {
  const popup = window.open('', '_blank', 'noopener,noreferrer')
  if (!popup) return
  const body = input.lines
    .map(
      line =>
        `<section><h2>${escapeHtml(line.code)} — ${escapeHtml(line.label)}</h2><p>${escapeHtml(line.text.trim()) || '—'}</p></section>`
    )
    .join('')
  popup.document.write(`<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(input.title)}</title>
    <style>body{font-family:Tahoma,sans-serif;padding:24px;color:#111}h1{font-size:20px}h2{font-size:14px;margin:16px 0 4px}p{white-space:pre-wrap;margin:0}</style>
    </head><body><h1>${escapeHtml(input.title)}</h1>${body}<script>window.onload=function(){window.print()}</script></body></html>`)
  popup.document.close()
}
