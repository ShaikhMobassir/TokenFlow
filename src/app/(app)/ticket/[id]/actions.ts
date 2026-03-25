'use server'

import { createClient } from '@/utils/supabase/server'

export async function snoozeToken(tokenId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: currentToken } = await supabase.from('tokens').select('*').eq('id', tokenId).single()
  if (!currentToken || currentToken.student_id !== user.id) return { error: 'Not found' }

  const newNumber = currentToken.daily_queue_number + 3
  
  const { error } = await supabase.from('tokens').update({
    daily_queue_number: newNumber
  }).eq('id', tokenId)

  if (error) return { error: error.message }
  return { success: true }
}

export async function cancelToken(tokenId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase.from('tokens').update({
    status: 'cancelled'
  }).eq('id', tokenId).eq('student_id', user.id)

  if (error) return { error: error.message }
  return { success: true }
}
