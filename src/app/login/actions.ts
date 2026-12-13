'use server'

import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function validateStaffRegistration(
  supabase: ReturnType<typeof createClient>,
  email: string,
  fullName: string,
  staffCode: string
) {
  if (!email.toLowerCase().endsWith('@viva-technology.org')) {
    return 'Staff authentication requires an official @viva-technology.org email address.'
  }

  if (!staffCode) return 'A staff access code is required.'

  const { data: codeData } = await supabase
    .from('staff_codes')
    .select('*')
    .eq('code', staffCode)
    .single()

  if (!codeData) return 'Invalid Staff Access Code.'
  if (codeData.is_used) return 'This access code has already been redeemed.'

  const assignedName = String(codeData.assigned_name || '').trim().toLowerCase()
  if (assignedName !== fullName.trim().toLowerCase()) {
    return `Security check failed. This code is registered to "${codeData.assigned_name}".`
  }

  return null
}

export async function login(formData: FormData) {
  const email = String(formData.get('email') || '').trim()
  const password = String(formData.get('password') || '')
  const role = String(formData.get('role') || '')

  if (!['student', 'staff', 'admin'].includes(role)) {
    return { error: 'Please select a valid account type.' }
  }

  const supabase = createClient()

  if (role === 'staff' && !email.toLowerCase().endsWith('@viva-technology.org')) {
    return { error: 'Staff authentication requires an official @viva-technology.org email address.' }
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: error.message }
  if (!data.user) return { error: 'Authentication failed. Please try again.' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single()

  if (role === 'admin') {
    if (!isAdmin(data.user, profile)) {
      await supabase.auth.signOut()
      return { error: 'Unauthorized: Admin privileges required.' }
    }

    revalidatePath('/', 'layout')
    redirect('/admin/dashboard')
  }

  if (profile && profile.role !== role) {
    await supabase.auth.signOut()
    return { error: `Access denied. This account was registered as a ${profile.role}, not a ${role}.` }
  }

  revalidatePath('/', 'layout')
  redirect(role === 'staff' ? '/staff/dashboard' : '/departments')
}

export async function signup(formData: FormData) {
  const email = String(formData.get('email') || '').trim()
  const password = String(formData.get('password') || '')
  const fullName = String(formData.get('fullName') || '').trim()
  const role = String(formData.get('role') || '')
  const deptId = String(formData.get('deptId') || '')
  const staffCode = String(formData.get('staffCode') || '').trim().toUpperCase()

  if (role !== 'student' && role !== 'staff') {
    return { error: 'Public registration is available only for student and staff accounts.' }
  }

  const supabase = createClient()

  if (role === 'staff') {
    const validationError = await validateStaffRegistration(supabase, email, fullName, staffCode)
    if (validationError) return { error: validationError }
  }

  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) return { error: error.message }
  if (!data.user) return { error: 'Failed to create user.' }

  if (!data.session) {
    return { requires_otp: true }
  }

  const { error: profileError } = await supabase.from('profiles').update({
    full_name: fullName,
    role,
    department_id: role === 'staff' ? deptId || null : null
  }).eq('id', data.user.id)

  if (profileError) return { error: profileError.message }

  if (role === 'staff') {
    const { error: codeError } = await supabase
      .from('staff_codes')
      .update({ is_used: true })
      .eq('code', staffCode)
      .eq('is_used', false)

    if (codeError) return { error: codeError.message }
  }

  revalidatePath('/', 'layout')
  redirect(role === 'staff' ? '/staff/dashboard' : '/departments')
}

export async function verifySignupOtp(formData: FormData) {
  const email = String(formData.get('email') || '').trim()
  const otp = String(formData.get('otp') || '')
  const fullName = String(formData.get('fullName') || '').trim()
  const role = String(formData.get('role') || '')
  const deptId = String(formData.get('deptId') || '')
  const staffCode = String(formData.get('staffCode') || '').trim().toUpperCase()

  if (role !== 'student' && role !== 'staff') {
    return { error: 'Public registration is available only for student and staff accounts.' }
  }

  const supabase = createClient()

  if (role === 'staff') {
    const validationError = await validateStaffRegistration(supabase, email, fullName, staffCode)
    if (validationError) return { error: validationError }
  }

  const { data, error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'signup' })
  if (error) return { error: error.message }
  if (!data.session || !data.user) {
    return { error: 'Verification succeeded but failed to establish a session.' }
  }

  const { error: profileError } = await supabase.from('profiles').update({
    full_name: fullName,
    role,
    department_id: role === 'staff' ? deptId || null : null
  }).eq('id', data.user.id)

  if (profileError) return { error: profileError.message }

  if (role === 'staff') {
    const { error: codeError } = await supabase
      .from('staff_codes')
      .update({ is_used: true })
      .eq('code', staffCode)
      .eq('is_used', false)

    if (codeError) return { error: codeError.message }
  }

  revalidatePath('/', 'layout')
  redirect(role === 'staff' ? '/staff/dashboard' : '/departments')
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get('email') || '').trim()
  const supabase = createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email)
  if (error) return { error: error.message }
  return { success: true }
}

export async function verifyResetOtp(formData: FormData) {
  const email = String(formData.get('email') || '').trim()
  const otp = String(formData.get('otp') || '')
  const newPassword = String(formData.get('newPassword') || '')

  const supabase = createClient()
  const { data, error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'recovery' })
  if (error) return { error: error.message }
  if (!data.session) return { error: 'Verification succeeded but no session was created.' }

  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
  if (updateError) return { error: updateError.message }

  revalidatePath('/', 'layout')
  redirect('/departments')
}
