'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function joinQueue(departmentId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  // Enforce Supreme Admin Suspensions
  const { data: profile } = await supabase.from('profiles').select('status').eq('id', user.id).single()
  if (profile?.status === 'suspended') {
    return { error: 'Your account has been suspended indefinitely. You cannot join any queues.' }
  }
  // Check if they already have an active token
  const { data: existing } = await supabase
    .from('tokens')
    .select('id')
    .eq('student_id', user.id)
    .in('status', ['waiting', 'snoozed', 'called'])
    .single()

  if (existing) {
    return { error: 'You are already in a queue. Please cancel or complete your current token first.' }
  }

  // Get max daily queue number for today
  const today = new Date()
  today.setHours(0,0,0,0)

  const { data: maxToken } = await supabase
    .from('tokens')
    .select('daily_queue_number')
    .eq('department_id', departmentId)
    .or(`status.in.(waiting,snoozed,called),joined_at.gte.${today.toISOString()}`)
    .order('daily_queue_number', { ascending: false })
    .limit(1)
    .single()

  const nextNumber = maxToken ? maxToken.daily_queue_number + 1 : 1

  const { data: newToken, error } = await supabase
    .from('tokens')
    .insert({
      student_id: user.id,
      department_id: departmentId,
      daily_queue_number: nextNumber,
      status: 'waiting',
    })
    .select('id')
    .single()

  if (error) return { error: error.message }

  revalidatePath('/departments')
  return { tokenId: newToken.id }
}
