'use server'

import { createClient } from '@/utils/supabase/server'

export async function snoozeToken(tokenId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: currentToken } = await supabase.from('tokens').select('*').eq('id', tokenId).single()
  if (!currentToken || currentToken.student_id !== user.id) return { error: 'Not found' }

  // Snoozing pushes the user to the VERY BACK of the queue to prevent number duplicates and collisions.
  const today = new Date()
  today.setHours(0,0,0,0)

  const { data: maxToken } = await supabase
    .from('tokens')
    .select('daily_queue_number')
    .eq('department_id', currentToken.department_id)
    .or(`status.in.(waiting,snoozed,called),joined_at.gte.${today.toISOString()}`)
    .order('daily_queue_number', { ascending: false })
    .limit(1)
    .single()

  const newNumber = maxToken && maxToken.daily_queue_number > currentToken.daily_queue_number 
    ? maxToken.daily_queue_number + 1 
    : currentToken.daily_queue_number;
  
  const { error } = await supabase.from('tokens').update({
    daily_queue_number: newNumber,
    status: 'snoozed'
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

export async function submitFeedback(departmentId: string, message: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if (!message || message.trim() === '') return { error: 'Message cannot be empty.' }

  const { error } = await supabase.from('feedbacks').insert({
    student_id: user.id,
    department_id: departmentId,
    message: message.trim()
  })

  if (error) return { error: error.message }
  return { success: true }
}
