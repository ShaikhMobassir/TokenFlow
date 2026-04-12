'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'

import { Resend } from 'resend'

// Initialize Resend (it gracefully handles failures if the key is missing)
const resendApiKey = process.env.RESEND_API_KEY || 're_dummy_key_to_prevent_crash'
const resend = new Resend(resendApiKey)

/* 
 * EMAIL DISPATCH SYSTEM
 */
async function dispatchCallEmail(departmentId: string, queueNumber: number, studentId: string) {
  const supabase = createClient()
  const { data: dept } = await supabase.from('departments').select('name').eq('id', departmentId).single()
  
  // Fetch the student's email from auth.users via admin API
  // (profiles table doesn't store email — Supabase auth does)
  const adminSupabase = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const { data: { user: studentUser } } = await adminSupabase.auth.admin.getUserById(studentId)
  const studentEmail = studentUser?.email

  if (!studentEmail) {
    console.warn(`[SYS] Could not find email for student ${studentId}`)
    return
  }

  console.log('=============================================')
  console.log(`[SYS] Virtual Email trace generated for ${studentEmail}`)

  if (process.env.RESEND_API_KEY) {
    console.log('🚀 [RESEND API] Delivering payload to SMTP...')
    try {
      const { data, error } = await resend.emails.send({
        from: 'Tokenflow <onboarding@resend.dev>',
        to: studentEmail,
        subject: `[${new Date().toLocaleTimeString()}] It's your turn at ${dept?.name}!`,
        html: `<h2>It's time!</h2><p>Your queue ticket <strong>#${queueNumber}</strong> has just been called.</p><br><p>Please proceed immediately to the counter.</p>`
      })

      if (error) {
        console.error('❌ [RESEND API] Resend returned an error:', error)
      } else {
        console.log('✅ [RESEND API] Email successfully handed off to the internet!', data)
      }
    } catch (e) {
      console.error('❌ [RESEND API] Failed to deliver physical email:', e)
    }
  } else {
    console.log('⚠️  [RESEND API] SKIPPED: Missing RESEND_API_KEY in .env.local')
  }
  console.log('=============================================\n')
}
export async function callNextToken(departmentId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile || profile.role !== 'staff') {
    return { error: 'Unauthorized' }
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
    return { error: 'Unauthorized' }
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
  if (profile?.role !== 'staff') return { error: 'Unauthorized' }

  const { error } = await supabase.from('tokens').update({ status: 'cancelled' }).eq('id', tokenId)
  if (error) return { error: error.message }
  return { success: true }
}

export async function moveToken(tokenId1: string, tokenNum1: number, tokenId2: string, tokenNum2: number) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'staff') return { error: 'Unauthorized' }

  // Swap their daily_queue_number integers seamlessly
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

  const { error } = await supabase.from('feedbacks').delete().eq('id', feedbackId)

  if (error) return { error: error.message }
  return { success: true }
}
