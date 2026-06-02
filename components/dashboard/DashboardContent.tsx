'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import {
  getUnreadNotificationsCount,
  getStudentActiveCoursesCount,
  getStudentWeeklyHours,
  getStudentGPA,
  getFacultyActiveCoursesCount,
  getFacultyTotalStudents,
  getFacultyWeeklyClasses,
  getFacultyGradingTasks,
  getActiveUsersCount,
  getAvailableCoursesCount,
  getSemesterEnrollmentsCount,
} from '@/lib/supabase/queries'
import type { UserProfile, UserRole } from '@/lib/supabase/types'
import { getRoleLabel } from '@/lib/auth/roles'
import {
  ChevronRight,
  Clock,
  Award,
  BookOpen,
  Users,
  Calendar,
  FileText,
  BarChart3,
  ClipboardList,
} from 'lucide-react'

type QuickAction = { name: string; href: string; icon: typeof BookOpen }

export default function DashboardContent({
  expectedRole,
  quickActions,
}: {
  expectedRole: UserRole
  quickActions: QuickAction[]
}) {
  const router = useRouter()
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notificationCount, setNotificationCount] = useState(0)
  const [activeCourses, setActiveCourses] = useState(0)
  const [weeklyHours, setWeeklyHours] = useState(0)
  const [gpa, setGpa] = useState<number | null>(null)
  const [facultyCourses, setFacultyCourses] = useState(0)
  const [totalStudents, setTotalStudents] = useState(0)
  const [weeklyClasses, setWeeklyClasses] = useState(0)
  const [gradingTasks, setGradingTasks] = useState(0)
  const [activeUsers, setActiveUsers] = useState(0)
  const [availableCourses, setAvailableCourses] = useState(0)
  const [enrollments, setEnrollments] = useState(0)

  useEffect(() => {
    const load = async () => {
      const supabase = createSupabaseClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (!profileData || profileData.role !== expectedRole) {
        router.push('/dashboard')
        return
      }

      setUser(session.user)
      setProfile(profileData)
      setNotificationCount(await getUnreadNotificationsCount(session.user.id))

      if (expectedRole === 'student') {
        const [coursesCount, hours, studentGPA] = await Promise.all([
          getStudentActiveCoursesCount(session.user.id),
          getStudentWeeklyHours(session.user.id),
          getStudentGPA(session.user.id),
        ])
        setActiveCourses(coursesCount)
        setWeeklyHours(hours)
        setGpa(studentGPA)
      } else if (expectedRole === 'faculty') {
        const [coursesCount, students, classes, tasks] = await Promise.all([
          getFacultyActiveCoursesCount(session.user.id),
          getFacultyTotalStudents(session.user.id),
          getFacultyWeeklyClasses(session.user.id),
          getFacultyGradingTasks(session.user.id),
        ])
        setFacultyCourses(coursesCount)
        setTotalStudents(students)
        setWeeklyClasses(classes)
        setGradingTasks(tasks)
      } else {
        const [users, courses, enrolls] = await Promise.all([
          getActiveUsersCount(),
          getAvailableCoursesCount(),
          getSemesterEnrollmentsCount(),
        ])
        setActiveUsers(users)
        setAvailableCourses(courses)
        setEnrollments(enrolls)
      }

      setLoading(false)
    }
    load()
  }, [router, expectedRole])

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-slate-800" />
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {getRoleLabel(expectedRole)} Dashboard
        </h1>
        <p className="text-slate-600 mt-1">Welcome back, {profile?.first_name}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {expectedRole === 'student' && (
          <>
            <StatCard icon={BookOpen} iconBg="bg-blue-100" iconColor="text-blue-600" label="Enrolled" value={String(activeCourses)} sub="Active Courses" />
            <StatCard icon={Clock} iconBg="bg-amber-100" iconColor="text-amber-600" label="This Week" value={weeklyHours.toFixed(1)} sub="Hours Scheduled" />
            <StatCard icon={Award} iconBg="bg-green-100" iconColor="text-green-600" label="GPA" value={gpa !== null ? gpa.toFixed(2) : '-'} sub="Cumulative GPA" />
            <StatCard icon={Calendar} iconBg="bg-purple-100" iconColor="text-purple-600" label="Pending" value={String(notificationCount)} sub="Notifications" />
          </>
        )}
        {expectedRole === 'faculty' && (
          <>
            <StatCard icon={BookOpen} iconBg="bg-blue-100" iconColor="text-blue-600" label="Teaching" value={String(facultyCourses)} sub="Active Courses" />
            <StatCard icon={Users} iconBg="bg-amber-100" iconColor="text-amber-600" label="Total" value={String(totalStudents)} sub="Students" />
            <StatCard icon={Calendar} iconBg="bg-green-100" iconColor="text-green-600" label="This Week" value={String(weeklyClasses)} sub="Classes Scheduled" />
            <StatCard icon={FileText} iconBg="bg-purple-100" iconColor="text-purple-600" label="Pending" value={String(gradingTasks)} sub="Grading Tasks" />
          </>
        )}
        {expectedRole === 'admin' && (
          <>
            <StatCard icon={Users} iconBg="bg-blue-100" iconColor="text-blue-600" label="Total" value={String(activeUsers)} sub="Active Users" />
            <StatCard icon={BookOpen} iconBg="bg-amber-100" iconColor="text-amber-600" label="Available" value={String(availableCourses)} sub="Courses" />
            <StatCard icon={ClipboardList} iconBg="bg-green-100" iconColor="text-green-600" label="This Semester" value={String(enrollments)} sub="Enrollments" />
            <StatCard icon={BarChart3} iconBg="bg-purple-100" iconColor="text-purple-600" label="System" value="OK" sub="Status" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900">Profile</h3>
            <button
              onClick={() => router.push('/dashboard/profile')}
              className="text-sm text-slate-600 hover:text-slate-900 flex items-center gap-1"
            >
              Edit <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white text-xl font-semibold">
              {profile?.first_name?.[0]}
              {profile?.last_name?.[0]}
            </div>
            <div>
              <h4 className="text-lg font-semibold text-slate-900">
                {profile?.first_name} {profile?.last_name}
              </h4>
              <p className="text-sm text-slate-600">{getRoleLabel(profile?.role)}</p>
              <p className="text-sm text-slate-500 mt-1">{profile?.email || user?.email}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {quickActions.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.name}
                  onClick={() => router.push(item.href)}
                  className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 group"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-5 h-5 text-slate-600" />
                    <span className="text-sm font-medium text-slate-700">{item.name}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  value,
  sub,
}: {
  icon: typeof BookOpen
  iconBg: string
  iconColor: string
  label: string
  value: string
  sub: string
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 ${iconBg} rounded-lg`}>
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
        <span className="text-sm text-slate-500">{label}</span>
      </div>
      <h3 className="text-3xl font-bold text-slate-900 mb-1">{value}</h3>
      <p className="text-sm text-slate-600">{sub}</p>
    </div>
  )
}
