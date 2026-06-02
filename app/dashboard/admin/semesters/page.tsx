'use client'

import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import { isSemesterRegistrationActive } from '@/lib/semester/registration-window'
import type { AcademicSemester } from '@/lib/supabase/types'
import SemesterFormModal from '@/components/admin/SemesterFormModal'
import {
  CalendarRange,
  Loader2,
  Plus,
  Pencil,
  Trash2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'

function fmtDate(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString()
}

function fmtDateTime(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

export default function AdminSemestersPage() {
  const [semesters, setSemesters] = useState<AcademicSemester[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editSemester, setEditSemester] = useState<AcademicSemester | null>(null)

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const load = useCallback(async () => {
    const res = await adminFetch('/api/admin/semesters')
    const data = await res.json()
    if (res.ok) setSemesters(data.semesters || [])
    else showMsg('error', data.error || 'Failed to load semesters')
  }, [])

  useEffect(() => {
    load().finally(() => setLoading(false))
  }, [load])

  const patchSemester = async (id: string, body: Record<string, unknown>) => {
    setActingId(id)
    try {
      const res = await adminFetch(`/api/admin/semesters/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Update failed')
      showMsg('success', 'Semester updated.')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Update failed')
    } finally {
      setActingId(null)
    }
  }

  const openRegistration = (s: AcademicSemester) => patchSemester(s.id, { openRegistration: true })
  const closeRegistration = (s: AcademicSemester) => patchSemester(s.id, { closeRegistration: true })

  const deleteSemester = async (s: AcademicSemester) => {
    if (!confirm(`Delete "${s.name}"?`)) return
    setActingId(s.id)
    try {
      const res = await adminFetch(`/api/admin/semesters/${s.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      showMsg('success', 'Semester deleted.')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setActingId(null)
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  const openCount = semesters.filter(isSemesterRegistrationActive).length

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <CalendarRange className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Semester Management</h1>
            <p className="text-slate-600">
              Academic calendar, registration deadlines, open and close student registration
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditSemester(null)
            setShowModal(true)
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
        >
          <Plus className="w-5 h-5" />
          New semester
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 text-sm">
        <span className="font-medium">{openCount}</span> semester(s) accepting registration now
        {openCount === 0 && (
          <span className="text-slate-600"> — use Open registration on a semester to allow student enrollments.</span>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left p-4">Semester</th>
                <th className="text-left p-4">Academic calendar</th>
                <th className="text-left p-4">Registration window</th>
                <th className="text-left p-4">Status</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {semesters.map((s) => {
                const busy = actingId === s.id
                const live = isSemesterRegistrationActive(s)
                return (
                  <tr key={s.id} className="border-b hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-medium">{s.name}</div>
                      <div className="text-xs text-slate-500 capitalize">
                        {s.semester_type} {s.academic_year} · #{s.semester_number}
                        {s.is_current && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                            Current
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-xs text-slate-600">
                      {fmtDate(s.term_start)} → {fmtDate(s.term_end)}
                    </td>
                    <td className="p-4 text-xs text-slate-600">
                      {fmtDateTime(s.registration_start)}
                      <br />
                      to {fmtDateTime(s.registration_end)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                          live
                            ? 'bg-green-100 text-green-800'
                            : s.registration_open
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {live ? (
                          <>
                            <ToggleRight className="w-3.5 h-3.5" /> Open
                          </>
                        ) : (
                          <>
                            <ToggleLeft className="w-3.5 h-3.5" /> Closed
                          </>
                        )}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap justify-end gap-1">
                        {!s.registration_open ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openRegistration(s)}
                            className="px-2 py-1 text-xs border border-green-200 text-green-800 rounded-lg hover:bg-green-50 disabled:opacity-50"
                          >
                            Open registration
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => closeRegistration(s)}
                            className="px-2 py-1 text-xs border border-amber-200 text-amber-800 rounded-lg hover:bg-amber-50 disabled:opacity-50"
                          >
                            Close registration
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditSemester(s)
                            setShowModal(true)
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded-lg"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => deleteSemester(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-red-200 text-red-700 rounded-lg disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {semesters.length === 0 && (
          <p className="p-8 text-center text-slate-500">No semesters configured. Create one to set the academic calendar.</p>
        )}
      </div>

      <SemesterFormModal
        open={showModal}
        semester={editSemester}
        onClose={() => setShowModal(false)}
        onSaved={() => {
          showMsg('success', 'Semester saved.')
          load()
        }}
      />
    </div>
  )
}
