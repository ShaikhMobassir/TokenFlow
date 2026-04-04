'use server'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

export async function updateProfileStatus(userId: string, newStatus: string) {
  const isGodMode = cookies().get('god_mode')?.value === 'true'
  if (!isGodMode) return { error: 'Unauthorized override attempted.' }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const { error } = await supabase.from('profiles').update({ status: newStatus }).eq('id', userId)
  
  if (error) return { error: error.message }
  
  revalidatePath('/admin/dashboard')
  return { success: true }
}

export async function deleteProfile(userId: string) {
  const isGodMode = cookies().get('god_mode')?.value === 'true'
  if (!isGodMode) return { error: 'Unauthorized override attempted.' }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  
  // Since Tokenflow tables may lack native 'ON DELETE CASCADE' constraints causing foreign key conflicts, 
  // we force a manual cascaded purge across all relationships before destroying the root auth node.
  const { error: err1 } = await supabase.from('feedbacks').delete().eq('student_id', userId)
  if (err1) return { error: `FB_FAIL: ${err1.message}` }

  const { error: err2 } = await supabase.from('tokens').delete().eq('student_id', userId)
  if (err2) return { error: `TOK_FAIL: ${err2.message}` }

  const { error: err3 } = await supabase.from('profiles').delete().eq('id', userId)
  if (err3) return { error: `PROF_FAIL: ${err3.message}` }
  
  // Finally obliterate the backend auth identity.
  // If the core auth user was already deleted natively or orphaned, we safely ignore the 'user not found' error.
  const { error: err4 } = await supabase.auth.admin.deleteUser(userId)
  if (err4 && !err4.message.toLowerCase().includes('not found')) {
    return { error: `AUTH_FAIL: ${err4.message}` }
  }
  
  revalidatePath('/admin/dashboard')
  return { success: true }
}
