import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { StudentInboxClient } from './student-inbox-client'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0

export default async function InboxPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  if (!profile || profile.role !== 'student') {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-center px-4 text-zinc-500">
        <div>
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">Student Inbox Only</h2>
          <p>This inbox is restricted to student profiles.</p>
        </div>
      </div>
    )
  }

  const { data: feedbacks } = await supabase
    .from('feedbacks')
    .select('*, departments(name)')
    .eq('student_id', user.id)
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <StudentInboxClient initialFeedbacks={feedbacks || []} />
    </div>
  )
}
