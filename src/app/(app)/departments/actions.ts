'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

type SupabaseErrorLike = { code?: string; message?: string }

/**
 * Detects the "function does not exist" errors returned by PostgREST/SQL when
 * `join_queue_atomic` has not been deployed to the project yet.
 * Only those errors trigger the legacy fallback; every other RPC failure is
 * surfaced to the caller.
 */
function isMissingRpcError(error: SupabaseErrorLike): boolean {
  const code = error.code ?? ''
  const message = error.message ?? ''

  return (
    code === 'PGRST202' ||
    code === '42883' ||
    (/join_queue_atomic/i.test(message) &&
      /does not exist|not found|could not find/i.test(message))
  )
}

export async function joinQueue(departmentId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Preferred path: atomic queue assignment inside the database.
  const { data: rpcTokenId, error: rpcError } = await supabase.rpc('join_queue_atomic', {
    p_department_id: departmentId,
  })

  if (!rpcError) {
    if (!rpcTokenId) {
      return { error: 'Unable to join the queue. Please try again.' }
    }

    revalidatePath('/departments')
    return { tokenId: String(rpcTokenId) }
  }

  // The RPC is not deployed yet — fall back to the legacy insert path.
  if (!isMissingRpcError(rpcError)) {
    return { error: rpcError.message }
  }

  // Prevent suspended users from joining queues.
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
