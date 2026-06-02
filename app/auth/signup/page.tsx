'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { getAllDepartments } from '@/lib/supabase/queries'
import type { Department } from '@/lib/supabase/types'
import PublicPageBackground from '@/components/layout/PublicPageBackground'
import { Loader2, UserPlus, ArrowLeft, CheckCircle2 } from 'lucide-react'

export default function RequestAccessPage() {
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [departments, setDepartments] = useState<Department[]>([])
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    requestedRole: 'student' as 'student' | 'faculty',
    departmentId: '',
    message: '',
  })

  useEffect(() => {
    getAllDepartments().then(setDepartments)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/access-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          requestedRole: form.requestedRole,
          departmentId: form.departmentId || undefined,
          message: form.message || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit request')
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <PublicPageBackground centered>
        <div className="max-w-md w-full bg-white/95 backdrop-blur-sm rounded-xl shadow-2xl p-8 text-center border border-white/20">
          <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Request submitted</h1>
          <p className="text-gray-600 mb-6">
            The registration office will review your request. You will be contacted when your portal
            account is ready.
          </p>
          <Link
            href="/auth/login"
            className="inline-block w-full bg-primary-600 text-white py-2.5 rounded-lg font-semibold hover:bg-primary-700 transition-colors"
          >
            Back to Sign In
          </Link>
        </div>
      </PublicPageBackground>
    )
  }

  return (
    <PublicPageBackground centered>
      <div className="max-w-lg w-full bg-white/95 backdrop-blur-sm rounded-xl shadow-2xl p-8 border border-white/20">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="flex items-center gap-2 mb-2">
          <UserPlus className="w-7 h-7 text-primary-600" />
          <h1 className="text-3xl font-bold text-gray-900">Request Portal Access</h1>
        </div>
        <p className="text-gray-600 mb-6">
          Accounts are created by the registration office. Submit your details and we will review
          your request.
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
                First name
              </label>
              <input
                id="firstName"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
            <div>
              <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
                Last name
              </label>
              <input
                id="lastName"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email address
            </label>
            <input
              type="email"
              id="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="your.email@university.edu"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          <div>
            <label htmlFor="requestedRole" className="block text-sm font-medium text-gray-700 mb-1">
              I am requesting access as
            </label>
            <select
              id="requestedRole"
              value={form.requestedRole}
              onChange={(e) =>
                setForm({ ...form, requestedRole: e.target.value as 'student' | 'faculty' })
              }
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="student">Student</option>
              <option value="faculty">Faculty / Teacher</option>
            </select>
          </div>

          <div>
            <label htmlFor="departmentId" className="block text-sm font-medium text-gray-700 mb-1">
              Department <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <select
              id="departmentId"
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Select department (optional)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
              Message <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="message"
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Student ID, employee ID, or any note for the registration office..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-600 text-white py-2.5 rounded-lg font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Submitting...
              </>
            ) : (
              'Submit Request'
            )}
          </button>

          <p className="text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-primary-600 hover:underline font-semibold">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </PublicPageBackground>
  )
}
