'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

import { Resend } from 'resend'

// Initialize Resend (it gracefully handles failures if the key is missing)
const resendApiKey = process.env.RESEND_API_KEY || 're_dummy_key_to_prevent_crash'
const resend = new Resend(resendApiKey)

/* 
 * EMAIL DISPATCH SYSTEM
 */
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
  
  // Fetch department name to craft the email
  const { data: dept } = await supabase.from('departments').select('name').eq('id', departmentId).single()
  
  // Use the student's actual email logic in production
  const studentEmail = `student_${nextToken.student_id.substring(0, 5)}@college.edu`

  console.log('=============================================')
  console.log(`[SYS] Virtual Email trace generated for ${studentEmail}`)

  // Actual API Call if the Developer provides the Environment Variable
  if (process.env.RESEND_API_KEY) {
    console.log('🚀 [RESEND API] Delivering payload to SMTP...')
    try {
      await resend.emails.send({
        from: 'Tokenflow <onboarding@resend.dev>', // Resend's required default for testing domains
        to: studentEmail, // NOTE: If you haven't verified a custom domain at Resend, they ONLY let you send to your own registered email address!
        subject: `It's your turn at ${dept?.name}!`,
        html: `<h2>It's time!</h2><p>Your queue ticket <strong>#${nextToken.daily_queue_number}</strong> has just been called.</p><br><p>Please proceed immediately to the counter.</p>`
      })
      console.log('✅ [RESEND API] Email successfully handed off to the internet!')
    } catch (e) {
      console.error('❌ [RESEND API] Failed to deliver physical email:', e)
    }
  } else {
    console.log('⚠️  [RESEND API] SKIPPED: Missing RESEND_API_KEY in .env.local')
  }
  console.log('=============================================\n')

  revalidatePath('/staff/dashboard')
  return { success: true }
}

export async function updateTokenStatus(tokenId: string, newStatus: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  
  const { error } = await supabase.from('tokens').update({ status: newStatus }).eq('id', tokenId)
  if (error) return { error: error.message }
  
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
