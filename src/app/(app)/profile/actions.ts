'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateProfile(updates: { full_name: string, year: string, branch: string, avatar_url: string }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase.from('profiles').update({
    full_name: updates.full_name,
    year: updates.year,
    branch: updates.branch,
    avatar_url: updates.avatar_url
  }).eq('id', user.id)

  if (error) return { error: error.message }
  
  // Revalidate the entire layout so the navbar updates instantly
  revalidatePath('/', 'layout')
  return { success: true }
}

export async function deleteAccount() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Execute the secure postgres function to instantly eradicate the account
  const { error } = await supabase.rpc('delete_user')
  if (error) return { error: error.message }

  // Sign out visually
  await supabase.auth.signOut()
  return { success: true }
}
