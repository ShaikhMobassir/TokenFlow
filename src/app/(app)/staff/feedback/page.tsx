import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { StaffFeedbackClient } from './staff-feedback-client'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0

export default async function StaffFeedbackPage({ searchParams }: { searchParams: { dept?: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  if (!profile || profile.role !== 'staff') {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-center px-4 text-zinc-500">
        <div>
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">Access Denied</h2>
          <p>You do not have staff permissions to view this feedback portal.</p>
        </div>
      </div>
    )
  }

  const { data: departments } = await supabase.from('departments').select('*').order('name')
  
  if (!departments || departments.length === 0) return <div>No departments found</div>
  
  const defaultDeptId = searchParams.dept || profile.department_id || departments[0].id

  // Only fetch feedbacks, not tokens!
  const { data: feedbacks } = await supabase
    .from('feedbacks')
    .select('*')
    .eq('department_id', defaultDeptId)
    .order('created_at', { ascending: false })
    .limit(100)

  return (
    <div className="space-y-6">
      <StaffFeedbackClient 
        departments={departments} 
        initialDepartmentId={defaultDeptId} 
        initialFeedbacks={feedbacks || []}
      />
    </div>
  )
}
