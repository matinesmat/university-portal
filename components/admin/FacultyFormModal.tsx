'use client'

import { useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import type { Faculty } from '@/lib/supabase/types'
import { X } from 'lucide-react'

type Props = {
  open: boolean
  faculty: Faculty | null
  onClose: () => void
  onSaved: () => void
}

export default function FacultyFormModal({ open, faculty, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    deanName: '',
    deanEmail: '',
  })

  useEffect(() => {
    if (!open) return
    if (faculty) {
      setForm({
        name: faculty.name,
        code: faculty.code,
        description: faculty.description || '',
        deanName: faculty.dean_name || '',
        deanEmail: faculty.dean_email || '',
      })
    } else {
      setForm({ name: '', code: '', description: '', deanName: '', deanEmail: '' })
    }
    setError(null)
  }, [open, faculty])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload = {
        name: form.name,
        code: form.code,
        description: form.description,
        deanName: form.deanName,
        deanEmail: form.deanEmail,
      }
      const res = faculty
        ? await adminFetch(`/api/admin/faculties/${faculty.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await adminFetch('/api/admin/faculties', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save faculty')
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
        className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{faculty ? 'Edit faculty' : 'New faculty'}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <input
          required
          placeholder="Faculty name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg"
        />
        <input
          required
          placeholder="Code (e.g. ENG)"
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
        <input
          placeholder="Dean name"
          value={form.deanName}
          onChange={(e) => setForm({ ...form, deanName: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg"
        />
        <input
          type="email"
          placeholder="Dean email"
          value={form.deanEmail}
          onChange={(e) => setForm({ ...form, deanEmail: e.target.value })}
          className="w-full px-3 py-2 border rounded-lg"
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
