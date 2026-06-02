'use client'

import { useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import { getUsersByRole } from '@/lib/supabase/queries'
import type { Department, Faculty, UserProfile } from '@/lib/supabase/types'
import { X } from 'lucide-react'

type Props = {
  open: boolean
  department: Department | null
  faculties: Faculty[]
  onClose: () => void
  onSaved: () => void
}

export default function DepartmentFormModal({
  open,
  department,
  faculties,
  onClose,
  onSaved,
}: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [teachers, setTeachers] = useState<UserProfile[]>([])
  const [form, setForm] = useState({
    facultyId: '',
    name: '',
    code: '',
    description: '',
    headUserId: '',
  })

  useEffect(() => {
    if (open) getUsersByRole('faculty').then(setTeachers)
  }, [open])

  useEffect(() => {
    if (!open) return
    if (department) {
      setForm({
        facultyId: department.faculty_id,
        name: department.name,
        code: department.code,
        description: department.description || '',
        headUserId: department.head_user_id || '',
      })
    } else {
      setForm({
        facultyId: faculties[0]?.id || '',
        name: '',
        code: '',
        description: '',
        headUserId: '',
      })
    }
    setError(null)
  }, [open, department, faculties])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload = {
        facultyId: form.facultyId,
        name: form.name,
        code: form.code,
        description: form.description,
        headUserId: form.headUserId || null,
      }
      const res = department
        ? await adminFetch(`/api/admin/departments/${department.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await adminFetch('/api/admin/departments', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save department')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setLoading(false)
    }
  }

  const facultyTeachers = teachers.filter(
    (t) => !form.facultyId || t.department_id === form.facultyId || !t.department_id
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {department ? 'Edit department' : 'New department'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <select
          required
          value={form.facultyId}
          onChange={(e) => setForm({ ...form, facultyId: e.target.value, headUserId: '' })}
          className="w-full px-3 py-2 border rounded-lg"
        >
          <option value="">Select faculty</option>
          {faculties.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} ({f.code})
            </option>
          ))}
        </select>
        <input
          required
          placeholder="Department name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg"
        />
        <input
          required
          placeholder="Code (e.g. CS)"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg font-mono"
        />
        <textarea
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg min-h-[72px]"
        />
        <div>
          <label className="text-xs text-slate-600 block mb-1">Department head</label>
          <select
            value={form.headUserId}
            onChange={(e) => setForm({ ...form, headUserId: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">No head assigned</option>
            {facultyTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.first_name} {t.last_name} ({t.email})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1">
            Assigns faculty role &quot;Department Head&quot; and links them to this department.
          </p>
        </div>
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
