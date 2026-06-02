import { REPORT_LABELS, type ReportType } from './constants'

function escapeCsv(value: unknown): string {
  const s = String(value ?? '')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function reportToCsv(type: ReportType, data: Record<string, unknown>): string {
  const title = REPORT_LABELS[type]
  const lines: string[] = [`# ${title}`, `# Generated: ${data.generatedAt || new Date().toISOString()}`, '']

  const rows = data.rows as Array<Record<string, unknown>> | undefined
  if (rows && rows.length > 0) {
    const headers = Object.keys(rows[0])
    lines.push(headers.map(escapeCsv).join(','))
    rows.forEach((row) => {
      lines.push(headers.map((h) => escapeCsv(row[h])).join(','))
    })
    return lines.join('\n')
  }

  if (data.summary) {
    lines.push('Metric,Value')
    const flatten = (obj: Record<string, unknown>, prefix = '') => {
      Object.entries(obj).forEach(([k, v]) => {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          flatten(v as Record<string, unknown>, `${prefix}${k}.`)
        } else if (Array.isArray(v)) {
          lines.push(`${escapeCsv(prefix + k)},${escapeCsv(JSON.stringify(v))}`)
        } else {
          lines.push(`${escapeCsv(prefix + k)},${escapeCsv(v)}`)
        }
      })
    }
    flatten(data.summary as Record<string, unknown>)
  }

  return lines.join('\n')
}

export function reportToHtml(type: ReportType, data: Record<string, unknown>): string {
  const title = REPORT_LABELS[type]
  const generatedAt = data.generatedAt
    ? new Date(String(data.generatedAt)).toLocaleString()
    : new Date().toLocaleString()

  const summaryHtml = data.summary
    ? `<pre class="summary">${JSON.stringify(data.summary, null, 2)}</pre>`
    : ''

  const rows = data.rows as Array<Record<string, unknown>> | undefined
  let tableHtml = ''
  if (rows && rows.length > 0) {
    const headers = Object.keys(rows[0])
    tableHtml = `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
      .map(
        (row) =>
          `<tr>${headers.map((h) => `<td>${row[h] ?? '—'}</td>`).join('')}</tr>`
      )
      .join('')}</tbody></table>`
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 32px auto; padding: 0 16px; color: #111; }
    h1 { font-size: 1.35rem; margin-bottom: 0.25rem; }
    .meta { color: #666; font-size: 0.875rem; margin-bottom: 24px; }
    .summary { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; font-size: 0.8rem; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.85rem; margin-top: 16px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
    th { background: #f1f5f9; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p class="meta">University Portal — Registration Office · Generated ${generatedAt}</p>
  ${summaryHtml}
  ${tableHtml}
</body>
</html>`
}
