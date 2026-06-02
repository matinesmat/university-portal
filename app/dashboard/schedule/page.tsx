'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getFacultyTimetable } from '@/lib/supabase/queries'
import type { Course } from '@/lib/supabase/types'
import { Calendar, Loader2 } from 'lucide-react'

export default function FacultySchedulePage() {
  const [entries, setEntries] = useState<
    Array<{ timetable: Record<string, unknown>; course: Course }>
  >([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const supabase = createSupabaseClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) return
      setEntries(await getFacultyTimetable(session.user.id))
      setLoading(false)
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Calendar className="w-8 h-8 text-slate-700" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Teaching Schedule</h1>
          <p className="text-slate-600 text-sm mt-1">
            Your classes as assigned by the registration office
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="text-slate-600">No schedule entries for your courses.</p>
      ) : (
        <div className="space-y-4">
          {entries.map((entry, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900">
                {entry.course.code} — {entry.course.name}
              </h3>
              <p className="text-sm text-slate-600 mt-2 capitalize">
                {(entry.timetable.day_of_week as string) || '—'}{' '}
                {entry.timetable.start_time as string} – {entry.timetable.end_time as string}
              </p>
              {Boolean(entry.timetable.room_number || entry.timetable.building) && (
                <p className="text-sm text-slate-500 mt-1">
                  {[entry.timetable.building, entry.timetable.room_number]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
