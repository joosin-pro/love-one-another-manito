import Papa from 'papaparse'
import type { NewParticipant } from './types'

const HEADER_NAME = /^(이름|성명|name)$/i
const HEADER_LABEL = /^(구분|소속|메모|비고|label|group|memo)$/i

function rowsToParticipants(rows: string[][]): NewParticipant[] {
  const clean = rows.map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean))
  if (!clean.length) return []
  let nameCol = 0
  let labelCol = 1
  let start = 0
  const head = clean[0]
  const hn = head.findIndex((c) => HEADER_NAME.test(c))
  if (hn >= 0) {
    nameCol = hn
    const hl = head.findIndex((c) => HEADER_LABEL.test(c))
    labelCol = hl
    start = 1
  } else if (head.length > 1 && /^\d+$/.test(head[0])) {
    // "번호, 이름, 구분" style without header
    nameCol = 1
    labelCol = 2
  }
  return clean
    .slice(start)
    .map((r) => ({ name: r[nameCol] ?? '', label: labelCol >= 0 ? r[labelCol] || null : null }))
    .filter((p) => p.name)
}

/** "이름" or "이름, 구분" per line. */
export function parsePasted(text: string): NewParticipant[] {
  const rows = text
    .split(/\r?\n/)
    .map((l) => l.split(/[,\t]/))
  return rowsToParticipants(rows)
}

export async function parseFile(file: File): Promise<NewParticipant[]> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const XLSX = await import('xlsx')
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '' })
    return rowsToParticipants(rows)
  }
  const text = await file.text()
  const parsed = Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: true })
  return rowsToParticipants(parsed.data)
}

export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const body = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
