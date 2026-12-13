'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

async function dispatchCallEmail(departmentId: string, queueNumber: number, studentId: string) {
  if (!resend || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('[TokenFlow] Call notification skipped: email or Supabase service configuration is missing.')
    return
  }

  const supabase = createClient()
  const { data: dept } = await supabase.from('departments').select('name').eq('id', departmentId).single()

  const adminSupabase = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )
  const { data: { user: studentUser } } = await adminSupabase.auth.admin.getUserById(studentId)
  const studentEmail = studentUser?.email

  if (!studentEmail) {
    console.warn(`[TokenFlow] Call notification skipped: no email found for student ${studentId}.`)
    return
  }

  try {
    const { error } = await resend.emails.send({
      from: 'Tokenflow <onboarding@resend.dev>',
      to: studentEmail,
      subject: `Your turn at ${dept?.name || 'your department'}`,
      html: `<h2>Your queue ticket was called</h2><p>Ticket <strong>#${queueNumber}</strong> is now being served.</p><p>Please proceed to the service counter.</p>`
    })

    if (error) {
      console.error('[TokenFlow] Resend failed to send the call notification:', error)
    }
  } catch (error) {
    console.error('[TokenFlow] Failed to send the call notification:', error)
  }
}

export async function callNextToken(departmentId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile || profile.role !== 'staff') {
    return { error: 'Unauthorized: Staff privileges required.' }
  }

  const today = new Date()
  today.setHours(0,0,0,0)

  const { data: nextToken } = await supabase
    .from('tokens')
    .select('*')
    .eq('department_id', departmentId)
    .in('status', ['waiting', 'snoozed'])
    .gte('joined_at', today.toISOString())
    .order('daily_queue_number', { ascending: true })
    .limit(1)
    .single()

  if (!nextToken) return { error: 'No students in queue' }

  const { error } = await supabase.from('tokens').update({ status: 'called' }).eq('id', nextToken.id)
  if (error) return { error: error.message }

  await dispatchCallEmail(departmentId, nextToken.daily_queue_number, nextToken.student_id)

  revalidatePath('/staff/dashboard')
  return { success: true }
}

export async function updateTokenStatus(tokenId: string, newStatus: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized: Staff privileges required.' }

  const { data: currentToken } = await supabase.from('tokens').select('id, department_id, daily_queue_number, student_id').eq('id', tokenId).single()

  const { error } = await supabase.from('tokens').update({ status: newStatus }).eq('id', tokenId)
  if (error) return { error: error.message }

  if (newStatus === 'called' && currentToken) {
    await dispatchCallEmail(currentToken.department_id, currentToken.daily_queue_number, currentToken.student_id)
  }

  revalidatePath('/staff/dashboard')
  return { success: true }
}

export async function toggleDepartmentStatus(departmentId: string, isActive: boolean) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile || profile.role !== 'staff') {
    return { error: 'Unauthorized: Staff privileges required.' }
  }

  const { error } = await supabase.from('departments').update({ is_active: isActive }).eq('id', departmentId)
  if (error) return { error: error.message }

  return { success: true }
}

export async function staffCancelToken(tokenId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized: Staff privileges required.' }

  const { error } = await supabase.from('tokens').update({ status: 'cancelled' }).eq('id', tokenId)
  if (error) return { error: error.message }
  return { success: true }
}

export async function moveToken(tokenId1: string, tokenNum1: number, tokenId2: string, tokenNum2: number) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized: Staff privileges required.' }

  const { error: err1 } = await supabase.from('tokens').update({ daily_queue_number: tokenNum2 }).eq('id', tokenId1)
  const { error: err2 } = await supabase.from('tokens').update({ daily_queue_number: tokenNum1 }).eq('id', tokenId2)

  if (err1 || err2) return { error: 'Failed to reorder' }
  revalidatePath('/staff/dashboard')
  return { success: true }
}

export async function resolveFeedback(feedbackId: string, replyMessage: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized: Staff privileges required.' }

  const { error } = await supabase.from('feedbacks').update({
    status: 'resolved',
    reply_message: replyMessage
  }).eq('id', feedbackId)

  if (error) return { error: error.message }
  return { success: true }
}

export async function deleteFeedback(feedbackId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized: Staff privileges required.' }

  const { error } = await supabase.from('feedbacks').delete().eq('id', feedbackId)

  if (error) return { error: error.message }
  return { success: true }
}
