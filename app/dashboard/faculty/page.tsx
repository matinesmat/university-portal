'use client'

import { useEffect, useMemo, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import { canAssignAdvisees } from '@/lib/auth/faculty-roles'
import type { UserProfile } from '@/lib/supabase/types'
import DashboardContent from '@/components/dashboard/DashboardContent'
import {
  BookOpen,
  Calendar,
  FileText,
  GraduationCap,
  ClipboardCheck,
  Megaphone,
  BarChart3,
  UserCheck,
} from 'lucide-react'

export default function FacultyDashboardPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    createSupabaseClient()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (!session) return
        return createSupabaseClient()
          .from('user_profiles')
          .select('faculty_role')
          .eq('id', session.user.id)
          .single()
      })
      .then((res) => {
        if (res?.data) setProfile(res.data as UserProfile)
      })
  }, [])

  const quickActions = useMemo(() => {
    const actions = [
      { name: 'My Courses', href: '/dashboard/faculty/courses', icon: BookOpen },
      { name: 'Class Roster', href: '/dashboard/faculty/students', icon: GraduationCap },
      { name: 'Grades', href: '/dashboard/faculty/grades', icon: FileText },
      { name: 'Attendance', href: '/dashboard/faculty/attendance', icon: ClipboardCheck },
      { name: 'Schedule', href: '/dashboard/schedule', icon: Calendar },
      { name: 'Announcements', href: '/dashboard/faculty/announcements', icon: Megaphone },
      { name: 'Reports', href: '/dashboard/faculty/reports', icon: BarChart3 },
    ]
    if (canAssignAdvisees(profile?.faculty_role)) {
      actions.push({ name: 'My Advisees', href: '/dashboard/faculty/advising', icon: UserCheck })
    }
    return actions
  }, [profile?.faculty_role])

  return <DashboardContent expectedRole="faculty" quickActions={quickActions} />
}
