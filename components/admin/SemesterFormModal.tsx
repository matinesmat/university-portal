'use client'

import { useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import type { AcademicSemester, SemesterType } from '@/lib/supabase/types'
import { X } from 'lucide-react'

type Props = {
  open: boolean
  semester: AcademicSemester | null
  onClose: () => void
  onSaved: () => void
}

function toDateInput(iso?: string): string {
  if (!iso) return ''
  return iso.slice(0, 10)
}

function toDatetimeLocal(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromDatetimeLocal(value: string): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

export default function SemesterFormModal({ open, semester, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    academicYear: new Date().getFullYear(),
    semesterType: 'fall' as SemesterType,
    semesterNumber: 1,
    termStart: '',
    termEnd: '',
    registrationStart: '',
    registrationEnd: '',
    isCurrent: false,
    notes: '',
  })

  useEffect(() => {
    if (!open) return
    if (semester) {
      setForm({
        name: semester.name,
        academicYear: semester.academic_year,
        semesterType: semester.semester_type,
        semesterNumber: semester.semester_number,
        termStart: toDateInput(semester.term_start),
        termEnd: toDateInput(semester.term_end),
        registrationStart: toDatetimeLocal(semester.registration_start),
        registrationEnd: toDatetimeLocal(semester.registration_end),
        isCurrent: semester.is_current,
        notes: semester.notes || '',
      })
    } else {
      const year = new Date().getFullYear()
      setForm({
        name: `Fall ${year}`,
        academicYear: year,
        semesterType: 'fall',
        semesterNumber: 1,
        termStart: '',
        termEnd: '',
        registrationStart: '',
        registrationEnd: '',
        isCurrent: false,
        notes: '',
      })
    }
    setError(null)
  }, [open, semester])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload = {
        name: form.name,
        academicYear: form.academicYear,
        semesterType: form.semesterType,
        semesterNumber: form.semesterNumber,
        termStart: form.termStart || null,
        termEnd: form.termEnd || null,
        registrationStart: fromDatetimeLocal(form.registrationStart),
        registrationEnd: fromDatetimeLocal(form.registrationEnd),
        isCurrent: form.isCurrent,
        notes: form.notes,
      }
      const res = semester
        ? await adminFetch(`/api/admin/semesters/${semester.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await adminFetch('/api/admin/semesters', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save semester')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{semester ? 'Edit semester' : 'New semester'}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <input
          required
          placeholder="Display name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg"
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-600">Academic year</label>
            <input
              type="number"
              required
              min={2000}
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs text-slate-600">Semester #</label>
            <input
              type="number"
              min={1}
              value={form.semesterNumber}
              onChange={(e) => setForm({ ...form, semesterNumber: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 border rounded-lg"
            />
          </div>
        </div>
        <select
          value={form.semesterType}
          onChange={(e) => setForm({ ...form, semesterType: e.target.value as SemesterType })}
          className="w-full px-3 py-2 border rounded-lg"
        >
          <option value="fall">Fall</option>
          <option value="spring">Spring</option>
          <option value="summer">Summer</option>
        </select>
        <div className="border-t pt-3">
          <p className="text-sm font-medium text-slate-800 mb-2">Academic calendar</p>
          <div className="grid grid-cols-2 gap-3">
              <div>
              <label className="text-xs text-slate-600">Term starts</label>
              <input
                type="date"
                value={form.termStart}
                onChange={(e) => setForm({ ...form, termStart: e.target.value })}
                className="w-full mt-1 px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs text-slate-600">Term ends</label>
              <input
                type="date"
                value={form.termEnd}
                onChange={(e) => setForm({ ...form, termEnd: e.target.value })}
                className="w-full mt-1 px-3 py-2 border rounded-lg"
              />
            </div>
          </div>
        </div>
        <div className="border-t pt-3">
          <p className="text-sm font-medium text-slate-800 mb-2">Registration deadlines</p>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="text-xs text-slate-600">Registration opens</label>
              <input
                type="datetime-local"
                value={form.registrationStart}
                onChange={(e) => setForm({ ...form, registrationStart: e.target.value })}
                className="w-full mt-1 px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs text-slate-600">Registration closes</label>
              <input
                type="datetime-local"
                value={form.registrationEnd}
                onChange={(e) => setForm({ ...form, registrationEnd: e.target.value })}
                className="w-full mt-1 px-3 py-2 border rounded-lg"
              />
            </div>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isCurrent}
            onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })}
          />
          Mark as current academic semester
        </label>
        <textarea
          placeholder="Notes"
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg min-h-[60px]"
        />
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2 border rounded-lg">
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-2 bg-primary-600 text-white rounded-lg disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}
