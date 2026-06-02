'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getAllDepartments, getFaculties } from '@/lib/supabase/queries'
import type { UserProfile, Department, Faculty, AcademicLevel } from '@/lib/supabase/types'
import {
  User,
  Mail,
  Phone,
  Calendar,
  GraduationCap,
  Building2,
  MapPin,
  Clock,
  Edit2,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Shield,
  Award,
  Briefcase,
  BookOpen,
  Camera,
  Upload,
  FileText,
  Home,
  Globe
} from 'lucide-react'

export default function ProfilePage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [department, setDepartment] = useState<Department | null>(null)
  const [faculty, setFaculty] = useState<Faculty | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  
  const [formData, setFormData] = useState({
    phone: '',
    date_of_birth: '',
    office_location: '',
    office_hours: '',
    passport_no: '',
    mother_name: '',
    father_name: '',
    place_of_birth: '',
    status: '',
    military_service_deferment_history: '',
    trnc_mobile_phone: '',
    trnc_address: '',
    district: '',
    postal_code: '',
    option: '',
    class: '',
    registration_season: '',
    education_year: '',
    education_semester: '',
  })

  useEffect(() => {
    const loadProfile = async () => {
      const supabase = createSupabaseClient()
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }

      // Load profile
      const { data: profileData, error: profileError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (profileError) {
        console.error('Error loading profile:', profileError)
        setError('Failed to load profile')
        setLoading(false)
        return
      }

      setProfile(profileData)
      setFormData({
        phone: profileData.phone || '',
        date_of_birth: profileData.date_of_birth || '',
        office_location: profileData.office_location || '',
        office_hours: profileData.office_hours || '',
        passport_no: profileData.passport_no || '',
        mother_name: profileData.mother_name || '',
        father_name: profileData.father_name || '',
        place_of_birth: profileData.place_of_birth || '',
        status: profileData.status || '',
        military_service_deferment_history: profileData.military_service_deferment_history || '',
        trnc_mobile_phone: profileData.trnc_mobile_phone || '',
        trnc_address: profileData.trnc_address || '',
        district: profileData.district || '',
        postal_code: profileData.postal_code || '',
        option: profileData.option || '',
        class: profileData.class || '',
        registration_season: profileData.registration_season || '',
        education_year: profileData.education_year?.toString() || '',
        education_semester: profileData.education_semester?.toString() || '',
      })

      // Load department if exists
      if (profileData.department_id) {
        const departments = await getAllDepartments()
        const userDept = departments.find(d => d.id === profileData.department_id)
        if (userDept) {
          setDepartment(userDept)
          
          // Load faculty
          const faculties = await getFaculties()
          const userFaculty = faculties.find(f => f.id === userDept.faculty_id)
          if (userFaculty) {
            setFaculty(userFaculty)
          }
        }
      }

      setLoading(false)
    }

    loadProfile()
  }, [router])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !profile) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file')
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB')
      return
    }

    setUploadingPhoto(true)
    setError(null)

    try {
      const supabase = createSupabaseClient()
      
      // Delete old photo if exists
      if (profile.photo_url) {
        const oldPath = profile.photo_url.split('/').pop()
        if (oldPath) {
          await supabase.storage.from('profile-photos').remove([oldPath])
        }
      }

      // Upload new photo
      const fileExt = file.name.split('.').pop()
      const fileName = `${profile.id}-${Date.now()}.${fileExt}`
      const filePath = fileName

      const { error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('profile-photos')
        .getPublicUrl(filePath)

      // Update profile with photo URL
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ photo_url: publicUrl })
        .eq('id', profile.id)

      if (updateError) throw updateError

      // Reload profile
      const { data: updatedProfile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', profile.id)
        .single()

      if (updatedProfile) {
        setProfile(updatedProfile)
      }

      setSuccess('Photo uploaded successfully')
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      setError(err.message || 'Failed to upload photo')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleSave = async () => {
    if (!profile) return

    setSaving(true)
    setError(null)
    setSuccess(null)

    try {
      const supabase = createSupabaseClient()
      
      const updateData: any = {
        phone: formData.phone || null,
        date_of_birth: formData.date_of_birth || null,
        office_location: formData.office_location || null,
        office_hours: formData.office_hours || null,
        passport_no: formData.passport_no || null,
        mother_name: formData.mother_name || null,
        father_name: formData.father_name || null,
        place_of_birth: formData.place_of_birth || null,
        status: formData.status || null,
        military_service_deferment_history: formData.military_service_deferment_history || null,
        trnc_mobile_phone: formData.trnc_mobile_phone || null,
        trnc_address: formData.trnc_address || null,
        district: formData.district || null,
        postal_code: formData.postal_code || null,
        option: formData.option || null,
        class: formData.class || null,
        registration_season: formData.registration_season || null,
        education_year: formData.education_year ? parseInt(formData.education_year) : null,
        education_semester: formData.education_semester ? parseInt(formData.education_semester) : null,
        updated_at: new Date().toISOString()
      }

      const { error: updateError } = await supabase
        .from('user_profiles')
        .update(updateData)
        .eq('id', profile.id)

      if (updateError) {
        throw updateError
      }

      // Reload profile
      const { data: updatedProfile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', profile.id)
        .single()

      if (updatedProfile) {
        setProfile(updatedProfile)
      }

      setSuccess('Profile updated successfully')
      setEditing(false)
      
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      setError(err.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    if (profile) {
      setFormData({
        phone: profile.phone || '',
        date_of_birth: profile.date_of_birth || '',
        office_location: profile.office_location || '',
        office_hours: profile.office_hours || '',
        passport_no: profile.passport_no || '',
        mother_name: profile.mother_name || '',
        father_name: profile.father_name || '',
        place_of_birth: profile.place_of_birth || '',
        status: profile.status || '',
        military_service_deferment_history: profile.military_service_deferment_history || '',
        trnc_mobile_phone: profile.trnc_mobile_phone || '',
        trnc_address: profile.trnc_address || '',
        district: profile.district || '',
        postal_code: profile.postal_code || '',
        option: profile.option || '',
        class: profile.class || '',
        registration_season: profile.registration_season || '',
        education_year: profile.education_year?.toString() || '',
        education_semester: profile.education_semester?.toString() || '',
      })
    }
    setEditing(false)
    setError(null)
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Not set'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    } catch {
      return dateString
    }
  }

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'student':
        return 'bg-blue-100 text-blue-700'
      case 'faculty':
        return 'bg-purple-100 text-purple-700'
      case 'admin':
        return 'bg-amber-100 text-amber-700'
      default:
        return 'bg-slate-100 text-slate-700'
    }
  }

  const getAcademicLevelLabel = (level?: AcademicLevel) => {
    if (!level) return 'Not set'
    return level.charAt(0).toUpperCase() + level.slice(1)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-slate-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your profile...</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="p-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">Profile not found</h3>
          <p className="text-slate-600">Unable to load your profile information.</p>
        </div>
      </div>
    )
  }

  const canEditOwnProfile = profile.role === 'admin'

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">My Profile</h1>
            <p className="text-slate-600">
              {canEditOwnProfile
                ? 'View and manage your account information'
                : 'View your account information. Contact the registration office to update your profile.'}
            </p>
          </div>
          {canEditOwnProfile && !editing ? (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
            >
              <Edit2 className="w-4 h-4" />
              Edit Profile
            </button>
          ) : canEditOwnProfile ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-4 py-2 bg-slate-200 text-slate-700 rounded-lg font-medium hover:bg-slate-300 transition-colors"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      {success && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Profile Photo Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 sticky top-6">
            <div className="text-center mb-6">
              <div className="relative inline-block mb-4">
                {profile.photo_url ? (
                  <img
                    src={profile.photo_url}
                    alt={`${profile.first_name} ${profile.last_name}`}
                    className="w-32 h-32 rounded-full object-cover border-4 border-slate-200"
                  />
                ) : (
                  <div className="w-32 h-32 bg-gradient-to-br from-primary-500 to-primary-600 rounded-full flex items-center justify-center border-4 border-slate-200">
                    <User className="w-16 h-16 text-white" />
                  </div>
                )}
                {canEditOwnProfile && editing && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="absolute bottom-0 right-0 bg-primary-600 text-white p-2 rounded-full shadow-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-1">
                {profile.first_name} {profile.last_name}
              </h2>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${getRoleBadge(profile.role)}`}>
                {profile.role?.charAt(0).toUpperCase() + profile.role?.slice(1)}
              </span>
            </div>

            {/* Account Status */}
            <div className="space-y-3 border-t border-slate-200 pt-6">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Account Status</span>
                <span className={`flex items-center gap-1 text-sm font-medium ${
                  profile.is_active ? 'text-green-600' : 'text-red-600'
                }`}>
                  {profile.is_active ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Active
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4" />
                      Inactive
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Verification</span>
                <span className={`flex items-center gap-1 text-sm font-medium ${
                  profile.is_verified ? 'text-green-600' : 'text-amber-600'
                }`}>
                  {profile.is_verified ? (
                    <>
                      <Shield className="w-4 h-4" />
                      Verified
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4" />
                      Pending
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3 space-y-6">
          {/* Personal Information */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <User className="w-5 h-5" />
              Personal Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                <div className="text-slate-900 font-medium">{profile.first_name}</div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Surname</label>
                <div className="text-slate-900 font-medium">{profile.last_name}</div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Passport No</label>
                {editing ? (
                  <input
                    type="text"
                    name="passport_no"
                    value={formData.passport_no}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter passport number"
                  />
                ) : (
                  <div className="text-slate-900">{profile.passport_no || 'Not set'}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mother's Name</label>
                {editing ? (
                  <input
                    type="text"
                    name="mother_name"
                    value={formData.mother_name}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter mother's name"
                  />
                ) : (
                  <div className="text-slate-900">{profile.mother_name || 'Not set'}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Father's Name</label>
                {editing ? (
                  <input
                    type="text"
                    name="father_name"
                    value={formData.father_name}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter father's name"
                  />
                ) : (
                  <div className="text-slate-900">{profile.father_name || 'Not set'}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Place of Birth</label>
                {editing ? (
                  <input
                    type="text"
                    name="place_of_birth"
                    value={formData.place_of_birth}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter place of birth"
                  />
                ) : (
                  <div className="text-slate-900">{profile.place_of_birth || 'Not set'}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth</label>
                {editing ? (
                  <input
                    type="date"
                    name="date_of_birth"
                    value={formData.date_of_birth}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                ) : (
                  <div className="text-slate-900">{formatDate(profile.date_of_birth)}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                {editing ? (
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="">Select status</option>
                    <option value="single">Single</option>
                    <option value="married">Married</option>
                    <option value="divorced">Divorced</option>
                    <option value="widowed">Widowed</option>
                  </select>
                ) : (
                  <div className="text-slate-900 capitalize">{profile.status || 'Not set'}</div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Military Service Deferment History</label>
                {editing ? (
                  <textarea
                    name="military_service_deferment_history"
                    value={formData.military_service_deferment_history}
                    onChange={handleInputChange}
                    rows={3}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter military service deferment history"
                  />
                ) : (
                  <div className="text-slate-900">{profile.military_service_deferment_history || 'Not set'}</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <div className="flex items-center gap-2 text-slate-900">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span>{profile.email}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">Email cannot be changed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                {editing ? (
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter phone number"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-slate-900">
                    <Phone className="w-4 h-4 text-slate-400" />
                    <span>{profile.phone || 'Not set'}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">TRNC Mobile Phone</label>
                {editing ? (
                  <input
                    type="tel"
                    name="trnc_mobile_phone"
                    value={formData.trnc_mobile_phone}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter TRNC mobile phone"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-slate-900">
                    <Phone className="w-4 h-4 text-slate-400" />
                    <span>{profile.trnc_mobile_phone || 'Not set'}</span>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">TRNC Address</label>
                {editing ? (
                  <textarea
                    name="trnc_address"
                    value={formData.trnc_address}
                    onChange={handleInputChange}
                    rows={2}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter TRNC address"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-slate-900">
                    <Home className="w-4 h-4 text-slate-400" />
                    <span>{profile.trnc_address || 'Not set'}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">District</label>
                {editing ? (
                  <input
                    type="text"
                    name="district"
                    value={formData.district}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter district"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-slate-900">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <span>{profile.district || 'Not set'}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Postal Code</label>
                {editing ? (
                  <input
                    type="text"
                    name="postal_code"
                    value={formData.postal_code}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter postal code"
                  />
                ) : (
                  <div className="text-slate-900">{profile.postal_code || 'Not set'}</div>
                )}
              </div>
            </div>
          </div>

          {/* Academic Information */}
          {profile.role === 'student' && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                Academic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Student ID</label>
                  <div className="flex items-center gap-2 text-slate-900">
                    <Award className="w-4 h-4 text-slate-400" />
                    <span>{profile.student_id || 'Not set'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Faculty</label>
                  <div className="flex items-center gap-2 text-slate-900">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span>{faculty?.name || 'Not set'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
                  <div className="flex items-center gap-2 text-slate-900">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span>{department?.name || 'Not set'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Option</label>
                  {editing ? (
                    <input
                      type="text"
                      name="option"
                      value={formData.option}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Enter option/specialization"
                    />
                  ) : (
                    <div className="text-slate-900">{profile.option || 'Not set'}</div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Level of Course</label>
                  <div className="flex items-center gap-2 text-slate-900">
                    <BookOpen className="w-4 h-4 text-slate-400" />
                    <span>{getAcademicLevelLabel(profile.academic_level)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Class</label>
                  {editing ? (
                    <input
                      type="text"
                      name="class"
                      value={formData.class}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Enter class"
                    />
                  ) : (
                    <div className="text-slate-900">{profile.class || 'Not set'}</div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration Year</label>
                  <div className="flex items-center gap-2 text-slate-900">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span>{profile.admission_year || 'Not set'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration Season</label>
                  {editing ? (
                    <select
                      name="registration_season"
                      value={formData.registration_season}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                      <option value="">Select season</option>
                      <option value="fall">Fall</option>
                      <option value="spring">Spring</option>
                      <option value="summer">Summer</option>
                    </select>
                  ) : (
                    <div className="text-slate-900 capitalize">{profile.registration_season || 'Not set'}</div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Education Year</label>
                  {editing ? (
                    <input
                      type="number"
                      name="education_year"
                      value={formData.education_year}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Enter education year"
                    />
                  ) : (
                    <div className="text-slate-900">{profile.education_year || 'Not set'}</div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Education Semester</label>
                  {editing ? (
                    <input
                      type="number"
                      name="education_semester"
                      value={formData.education_semester}
                      onChange={handleInputChange}
                      min="1"
                      max="8"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Enter education semester"
                    />
                  ) : (
                    <div className="text-slate-900">{profile.education_semester || profile.current_semester || 'Not set'}</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}










