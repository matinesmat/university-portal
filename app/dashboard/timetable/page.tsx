'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getStudentTimetable } from '@/lib/supabase/queries'
import type { Course, DayOfWeek } from '@/lib/supabase/types'
import {
  Calendar,
  Clock,
  MapPin,
  BookOpen,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

interface TimetableEntry {
  timetable: {
    id: string
    course_id: string
    day_of_week: DayOfWeek
    start_time: string
    end_time: string
    room_number?: string
    building?: string
  }
  course: Course
}

const DAYS_OF_WEEK: DayOfWeek[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function TimetablePage() {
  const router = useRouter()
  const [timetableData, setTimetableData] = useState<TimetableEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [currentWeek, setCurrentWeek] = useState(new Date())

  useEffect(() => {
    const loadTimetable = async () => {
      const supabase = createSupabaseClient()
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      const data = await getStudentTimetable(session.user.id)
      setTimetableData(data)
      setLoading(false)
    }

    loadTimetable()
  }, [router])

  const formatTime = (timeString: string) => {
    try {
      // Handle both HH:MM:SS and HH:MM formats
      const [hours, minutes] = timeString.split(':').map(Number)
      const date = new Date()
      date.setHours(hours, minutes || 0, 0)
      return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      })
    } catch {
      return timeString
    }
  }

  const getTimetableForDay = (day: DayOfWeek) => {
    return timetableData.filter(entry => entry.timetable.day_of_week === day)
  }

  const getTimeSlotPosition = (startTime: string, endTime: string) => {
    try {
      const [startHours, startMinutes] = startTime.split(':').map(Number)
      const [endHours, endMinutes] = endTime.split(':').map(Number)
      
      const startTotalMinutes = startHours * 60 + (startMinutes || 0)
      const endTotalMinutes = endHours * 60 + (endMinutes || 0)
      
      // Assuming 8 AM to 6 PM (480 to 1080 minutes)
      const dayStart = 8 * 60 // 8:00 AM
      const dayEnd = 18 * 60 // 6:00 PM
      const dayDuration = dayEnd - dayStart
      
      const top = ((startTotalMinutes - dayStart) / dayDuration) * 100
      const height = ((endTotalMinutes - startTotalMinutes) / dayDuration) * 100
      
      return { top: Math.max(0, top), height: Math.min(100, height) }
    } catch {
      return { top: 0, height: 10 }
    }
  }

  const getCourseColor = (courseId: string) => {
    // Generate a consistent color based on course ID
    const colors = [
      'bg-blue-100 border-blue-300 text-blue-900',
      'bg-green-100 border-green-300 text-green-900',
      'bg-purple-100 border-purple-300 text-purple-900',
      'bg-amber-100 border-amber-300 text-amber-900',
      'bg-pink-100 border-pink-300 text-pink-900',
      'bg-indigo-100 border-indigo-300 text-indigo-900',
      'bg-teal-100 border-teal-300 text-teal-900',
      'bg-orange-100 border-orange-300 text-orange-900',
    ]
    const index = parseInt(courseId.slice(-1) || '0', 16) % colors.length
    return colors[index]
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your timetable...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">My Timetable</h1>
            <p className="text-slate-600">Weekly schedule for your enrolled courses</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentWeek(new Date(currentWeek.getTime() - 7 * 24 * 60 * 60 * 1000))}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-slate-600" />
            </button>
            <button
              onClick={() => setCurrentWeek(new Date())}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Today
            </button>
            <button
              onClick={() => setCurrentWeek(new Date(currentWeek.getTime() + 7 * 24 * 60 * 60 * 1000))}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {new Set(timetableData.map(t => t.course.id)).size}
          </h3>
          <p className="text-sm text-slate-600">Scheduled Courses</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-green-100 rounded-lg">
              <Calendar className="w-5 h-5 text-green-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {timetableData.length}
          </h3>
          <p className="text-sm text-slate-600">Total Sessions</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Clock className="w-5 h-5 text-purple-600" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mb-1">
            {timetableData.reduce((sum, entry) => {
              const [startHours, startMinutes] = entry.timetable.start_time.split(':').map(Number)
              const [endHours, endMinutes] = entry.timetable.end_time.split(':').map(Number)
              const start = startHours * 60 + (startMinutes || 0)
              const end = endHours * 60 + (endMinutes || 0)
              return sum + (end - start) / 60
            }, 0).toFixed(1)}
          </h3>
          <p className="text-sm text-slate-600">Hours per Week</p>
        </div>
      </div>

      {/* Timetable */}
      {timetableData.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Calendar className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No timetable available</h3>
          <p className="text-slate-600 mb-6">
            You don't have any scheduled classes yet. Once you enroll in courses with assigned schedules, they will appear here.
          </p>
          <button
            onClick={() => router.push('/dashboard/courses')}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
          >
            Browse Courses
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Desktop Calendar View */}
          <div className="hidden lg:block">
            <div className="grid grid-cols-8 border-b border-slate-200">
              <div className="p-4 border-r border-slate-200 bg-slate-50">
                <div className="text-sm font-semibold text-slate-700">Time</div>
              </div>
              {DAYS_OF_WEEK.map((day, index) => (
                <div key={day} className="p-4 border-r border-slate-200 last:border-r-0 bg-slate-50">
                  <div className="text-sm font-semibold text-slate-700 text-center">{DAY_LABELS[index]}</div>
                </div>
              ))}
            </div>

            <div className="relative" style={{ minHeight: '600px' }}>
              {/* Time slots background */}
              <div className="absolute inset-0 grid grid-cols-8">
                <div className="border-r border-slate-200"></div>
                {DAYS_OF_WEEK.map((day) => (
                  <div key={day} className="border-r border-slate-200 last:border-r-0 relative">
                    {/* Hour markers */}
                    {Array.from({ length: 10 }, (_, i) => {
                      const hour = 8 + i
                      const top = (i / 10) * 100
                      return (
                        <div
                          key={hour}
                          className="absolute left-0 right-0 border-t border-slate-100"
                          style={{ top: `${top}%` }}
                        >
                          <span className="absolute left-2 text-xs text-slate-400 -mt-2">
                            {hour}:00
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>

              {/* Course blocks */}
              {DAYS_OF_WEEK.map((day) => {
                const dayEntries = getTimetableForDay(day)
                return (
                  <div
                    key={day}
                    className="absolute top-0 bottom-0"
                    style={{
                      left: `${(DAYS_OF_WEEK.indexOf(day) + 1) * (100 / 8)}%`,
                      width: `${100 / 8}%`,
                    }}
                  >
                    {dayEntries.map((entry) => {
                      const position = getTimeSlotPosition(
                        entry.timetable.start_time,
                        entry.timetable.end_time
                      )
                      return (
                        <div
                          key={entry.timetable.id}
                          className={`absolute left-1 right-1 rounded-lg border-2 p-2 shadow-sm ${getCourseColor(entry.course.id)}`}
                          style={{
                            top: `${position.top}%`,
                            height: `${position.height}%`,
                            minHeight: '60px',
                          }}
                        >
                          <div className="text-xs font-semibold mb-1">{entry.course.code}</div>
                          <div className="text-xs font-medium mb-1 line-clamp-1">{entry.course.name}</div>
                          <div className="text-xs opacity-75">
                            {formatTime(entry.timetable.start_time)} - {formatTime(entry.timetable.end_time)}
                          </div>
                          {(entry.timetable.room_number || entry.timetable.building) && (
                            <div className="text-xs opacity-75 mt-1 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {entry.timetable.building && entry.timetable.room_number
                                ? `${entry.timetable.building} ${entry.timetable.room_number}`
                                : entry.timetable.room_number || entry.timetable.building}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Mobile/Tablet List View */}
          <div className="lg:hidden">
            {DAYS_OF_WEEK.map((day, dayIndex) => {
              const dayEntries = getTimetableForDay(day)
              if (dayEntries.length === 0) return null

              return (
                <div key={day} className="border-b border-slate-200 last:border-b-0">
                  <div className="p-4 bg-slate-50 border-b border-slate-200">
                    <h3 className="font-semibold text-slate-900">{DAY_LABELS[dayIndex]}</h3>
                  </div>
                  <div className="p-4 space-y-4">
                    {dayEntries
                      .sort((a, b) => {
                        const [aHours, aMinutes] = a.timetable.start_time.split(':').map(Number)
                        const [bHours, bMinutes] = b.timetable.start_time.split(':').map(Number)
                        return aHours * 60 + (aMinutes || 0) - (bHours * 60 + (bMinutes || 0))
                      })
                      .map((entry) => (
                        <div
                          key={entry.timetable.id}
                          className={`rounded-lg border-2 p-4 ${getCourseColor(entry.course.id)}`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <div className="text-sm font-semibold mb-1">{entry.course.code}</div>
                              <div className="text-sm font-medium mb-2">{entry.course.name}</div>
                            </div>
                          </div>
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center gap-2">
                              <Clock className="w-3 h-3 opacity-75" />
                              <span>
                                {formatTime(entry.timetable.start_time)} - {formatTime(entry.timetable.end_time)}
                              </span>
                            </div>
                            {(entry.timetable.room_number || entry.timetable.building) && (
                              <div className="flex items-center gap-2">
                                <MapPin className="w-3 h-3 opacity-75" />
                                <span>
                                  {entry.timetable.building && entry.timetable.room_number
                                    ? `${entry.timetable.building} ${entry.timetable.room_number}`
                                    : entry.timetable.room_number || entry.timetable.building}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Course Legend */}
      {timetableData.length > 0 && (
        <div className="mt-6 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Course Legend</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from(new Set(timetableData.map(t => t.course.id))).map((courseId) => {
              const course = timetableData.find(t => t.course.id === courseId)?.course
              if (!course) return null
              return (
                <div key={courseId} className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded border-2 ${getCourseColor(courseId)}`}></div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{course.code}</div>
                    <div className="text-xs text-slate-600 line-clamp-1">{course.name}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}










