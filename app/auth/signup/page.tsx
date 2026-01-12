'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getFaculties, getDepartmentsByFaculty } from '@/lib/supabase/queries'
import type { Faculty, Department } from '@/lib/supabase/types'

export default function SignUpPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    role: 'student' as 'student' | 'faculty' | 'admin',
    studentId: '',
    employeeId: '',
    facultyId: '',
    departmentId: '',
    academicLevel: 'undergraduate' as 'undergraduate' | 'graduate' | 'doctoral',
    currentSemester: 1,
    admissionYear: new Date().getFullYear(),
  })

  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loadingFaculties, setLoadingFaculties] = useState(true)

  useEffect(() => {
    // Load faculties on mount
    const loadFaculties = async () => {
      try {
        const data = await getFaculties()
        console.log('Loaded faculties:', data)
        setFaculties(data)
        if (data.length === 0) {
          setError('No faculties found in database. Please ensure the database is set up correctly.')
        }
      } catch (error: any) {
        console.error('Failed to load faculties:', error)
        const errorMessage = error?.message || 'Failed to load faculties'
        if (errorMessage.includes('relation') || errorMessage.includes('does not exist')) {
          setError('Database tables not found. Please run the database schema setup first.')
        } else if (errorMessage.includes('permission') || errorMessage.includes('policy')) {
          setError('Permission denied. Please check Row Level Security policies.')
        } else {
          setError(`Failed to load faculties: ${errorMessage}`)
        }
      } finally {
        setLoadingFaculties(false)
      }
    }
    loadFaculties()
  }, [])

  useEffect(() => {
    // Load departments when faculty is selected
    const loadDepartments = async () => {
      if (formData.facultyId) {
        try {
          const data = await getDepartmentsByFaculty(formData.facultyId)
          setDepartments(data)
        } catch (error) {
          console.error('Failed to load departments:', error)
          setDepartments([])
        }
        // Reset department selection when faculty changes
        setFormData(prev => ({ ...prev, departmentId: '' }))
      } else {
        setDepartments([])
      }
    }
    loadDepartments()
  }, [formData.facultyId])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      // Validate passwords match
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match')
        setLoading(false)
        return
      }

      // Validate password strength
      if (formData.password.length < 8) {
        setError('Password must be at least 8 characters long')
        setLoading(false)
        return
      }

      // Create auth user
      const supabase = createSupabaseClient()
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
      })

      if (authError) throw authError

      if (!authData.user) {
        throw new Error('Failed to create user')
      }

      // Create user profile
      const profileData: any = {
        id: authData.user.id,
        email: formData.email,
        first_name: formData.firstName,
        last_name: formData.lastName,
        role: formData.role,
        phone: formData.phone || null,
        academic_level: formData.role === 'student' ? formData.academicLevel : null,
        current_semester: formData.role === 'student' ? formData.currentSemester : null,
        admission_year: formData.role === 'student' ? formData.admissionYear : null,
      }

      if (formData.role === 'student') {
        profileData.student_id = formData.studentId
        profileData.department_id = formData.departmentId || null
      } else if (formData.role === 'faculty') {
        profileData.employee_id = formData.employeeId
        profileData.department_id = formData.departmentId || null
      }

      const { error: profileError } = await createSupabaseClient()
        .from('user_profiles')
        .insert([profileData])

      if (profileError) throw profileError

      // Success - redirect to login or dashboard
      router.push('/auth/login?message=Account created successfully. Please check your email to verify your account.')
    } catch (err: any) {
      setError(err.message || 'An error occurred during signup')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Account</h1>
        <p className="text-gray-600 mb-6">Get started with your university portal account</p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSignUp} className="space-y-4">
          {/* Step 1: Basic Information */}
          {step === 1 && (
            <>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="your.email@university.edu"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  id="password"
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="At least 8 characters"
                />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  required
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  required
                  value={formData.firstName}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  required
                  value={formData.lastName}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-1">
                  I am a
                </label>
                <select
                  id="role"
                  name="role"
                  required
                  value={formData.role}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty Member</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full bg-primary-600 text-white py-2 rounded-lg font-semibold hover:bg-primary-700 transition-colors"
              >
                Continue
              </button>
            </>
          )}

          {/* Step 2: Academic Information */}
          {step === 2 && (
            <>
              {/* Faculty Selection - for both students and faculty */}
              {(formData.role === 'student' || formData.role === 'faculty') && (
                <>
                  <div>
                    <label htmlFor="facultyId" className="block text-sm font-medium text-gray-700 mb-1">
                      Faculty
                    </label>
                    <select
                      id="facultyId"
                      name="facultyId"
                      required
                      value={formData.facultyId}
                      onChange={handleInputChange}
                      disabled={loadingFaculties}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {loadingFaculties ? 'Loading faculties...' : 'Select a faculty'}
                      </option>
                      {faculties.map((faculty) => (
                        <option key={faculty.id} value={faculty.id}>
                          {faculty.name}
                        </option>
                      ))}
                    </select>
                    {!loadingFaculties && faculties.length === 0 && (
                      <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <p className="text-sm text-yellow-800 font-semibold mb-1">
                          No faculties available
                        </p>
                        <p className="text-xs text-yellow-700">
                          This usually means the database hasn't been set up yet. Please:
                        </p>
                        <ol className="text-xs text-yellow-700 mt-1 ml-4 list-decimal">
                          <li>Run the database schema in Supabase SQL Editor</li>
                          <li>Insert the 9 faculties (see database/setup-instructions.md)</li>
                          <li>Run the RLS policies (database/rls-policies.sql)</li>
                        </ol>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="departmentId" className="block text-sm font-medium text-gray-700 mb-1">
                      Department
                    </label>
                    <select
                      id="departmentId"
                      name="departmentId"
                      required
                      value={formData.departmentId}
                      onChange={handleInputChange}
                      disabled={!formData.facultyId || departments.length === 0}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-gray-100"
                    >
                      <option value="">
                        {!formData.facultyId 
                          ? 'Select a faculty first' 
                          : departments.length === 0 
                          ? 'Loading departments...' 
                          : 'Select a department'}
                      </option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {formData.role === 'student' && (
                <>
                  <div>
                    <label htmlFor="studentId" className="block text-sm font-medium text-gray-700 mb-1">
                      Student ID
                    </label>
                    <input
                      type="text"
                      id="studentId"
                      name="studentId"
                      required
                      value={formData.studentId}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="e.g., 2024-001234"
                    />
                  </div>

                  <div>
                    <label htmlFor="academicLevel" className="block text-sm font-medium text-gray-700 mb-1">
                      Academic Level
                    </label>
                    <select
                      id="academicLevel"
                      name="academicLevel"
                      required
                      value={formData.academicLevel}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                      <option value="undergraduate">Undergraduate</option>
                      <option value="graduate">Graduate</option>
                      <option value="doctoral">Doctoral</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="currentSemester" className="block text-sm font-medium text-gray-700 mb-1">
                      Current Semester
                    </label>
                    <input
                      type="number"
                      id="currentSemester"
                      name="currentSemester"
                      required
                      min="1"
                      max="8"
                      value={formData.currentSemester}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label htmlFor="admissionYear" className="block text-sm font-medium text-gray-700 mb-1">
                      Admission Year
                    </label>
                    <input
                      type="number"
                      id="admissionYear"
                      name="admissionYear"
                      required
                      min="2000"
                      max={new Date().getFullYear()}
                      value={formData.admissionYear}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                </>
              )}

              {formData.role === 'faculty' && (
                <div>
                  <label htmlFor="employeeId" className="block text-sm font-medium text-gray-700 mb-1">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    id="employeeId"
                    name="employeeId"
                    required
                    value={formData.employeeId}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="e.g., EMP-001234"
                  />
                </div>
              )}

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg font-semibold hover:bg-gray-300 transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-primary-600 text-white py-2 rounded-lg font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </>
          )}

          <div className="text-center mt-4">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link href="/auth/login" className="text-primary-600 hover:underline font-semibold">
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}

