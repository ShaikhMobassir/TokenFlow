'use server'

import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

async function hasAdminAccess() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  return isAdmin(user, profile)
}

function createAdminClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function updateProfileStatus(userId: string, newStatus: string) {
  if (!(await hasAdminAccess())) {
    return { error: 'Unauthorized: Admin privileges required.' }
  }

  const supabase = createAdminClient()
  const { error } = await supabase.from('profiles').update({ status: newStatus }).eq('id', userId)

  if (error) return { error: error.message }

  revalidatePath('/admin/dashboard')
  return { success: true }
}

export async function deleteProfile(userId: string) {
  if (!(await hasAdminAccess())) {
    return { error: 'Unauthorized: Admin privileges required.' }
  }

  const supabase = createAdminClient()

  // Remove dependent records before deleting the profile and Auth user.
  const { error: feedbackError } = await supabase.from('feedbacks').delete().eq('student_id', userId)
  if (feedbackError) return { error: `Failed to delete user feedback: ${feedbackError.message}` }

  const { error: tokenError } = await supabase.from('tokens').delete().eq('student_id', userId)
  if (tokenError) return { error: `Failed to delete user tokens: ${tokenError.message}` }

  const { error: profileError } = await supabase.from('profiles').delete().eq('id', userId)
  if (profileError) return { error: `Failed to delete user profile: ${profileError.message}` }

  const { error: authError } = await supabase.auth.admin.deleteUser(userId)
  if (authError && !authError.message.toLowerCase().includes('not found')) {
    return { error: `Failed to delete Auth user: ${authError.message}` }
  }

  revalidatePath('/admin/dashboard')
  return { success: true }
}
