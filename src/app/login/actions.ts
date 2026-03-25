'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function login(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const role = formData.get('role') as string

  // 1. Domain Barrier for Staff
  if (role === 'staff' && !email.toLowerCase().endsWith('@viva-technology.org')) {
    return { error: 'Staff authentication requires an official @viva-technology.org email address.' }
  }

  const supabase = createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: error.message }
  
  // Cross-Role protection
  if (data.user) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).single()
    if (profile && profile.role !== role) {
      await supabase.auth.signOut()
      return { error: `Access denied. This account was registered as a ${profile.role}, not a ${role}.` }
    }
  }

  revalidatePath('/', 'layout')
  redirect(role === 'staff' ? '/staff/dashboard' : '/departments')
}

export async function signup(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const fullName = formData.get('fullName') as string
  const role = formData.get('role') as string
  const deptId = formData.get('deptId') as string
  const staffCode = formData.get('staffCode') as string

  const supabase = createClient()

  // 2. Strict Verification Barriers for Staff Registration
  if (role === 'staff') {
    if (!email.toLowerCase().endsWith('@viva-technology.org')) {
      return { error: 'Registration rejected. Staff must use an official @viva-technology.org email address.' }
    }
    
    if (!staffCode) return { error: 'A staff access code is required.' }

    // Validate the secret code against the database
    const { data: codeData } = await supabase.from('staff_codes').select('*').eq('code', staffCode.toUpperCase()).single()
    
    if (!codeData) return { error: 'Invalid Staff Access Code.' }
    if (codeData.is_used) return { error: 'This access code has already been redeemed.' }
    
    // Enforce name matching to prevent credential borrowing
    if (codeData.assigned_name.toLowerCase().trim() !== fullName.toLowerCase().trim()) {
      return { error: `Security check failed. This code is explicitly registered to "${codeData.assigned_name}".` }
    }
  }

  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) return { error: error.message }
  if (!data.user) return { error: 'Failed to create user' }

  const { error: profileError } = await supabase.from('profiles').update({
    full_name: fullName,
    role: role,
    department_id: deptId || null
  }).eq('id', data.user.id)

  if (profileError) return { error: profileError.message }

  // Burn the access code so it cannot be used again
  if (role === 'staff' && staffCode) {
    await supabase.from('staff_codes').update({ is_used: true }).eq('code', staffCode.toUpperCase())
  }

  revalidatePath('/', 'layout')
  redirect(role === 'staff' ? '/staff/dashboard' : '/departments')
}
