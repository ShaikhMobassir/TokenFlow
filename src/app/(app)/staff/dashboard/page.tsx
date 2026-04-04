import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { StaffDashboard } from './staff-dashboard'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0

export default async function DashboardPage({ searchParams }: { searchParams: { dept?: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  if (!profile || profile.role !== 'staff') {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-center px-4 text-zinc-500">
        <div>
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">Access Denied</h2>
          <p>You do not have staff permissions to view this dashboard.</p>
        </div>
      </div>
    )
  }

  // Fetch ALL active and inactive departments so staff can manage anything
  const { data: departments } = await supabase.from('departments').select('*').order('name')
  
  if (!departments || departments.length === 0) return <div>No departments found</div>
  
  // Default to the selected department from the URL, or the profile, or the first one available
  const defaultDeptId = searchParams.dept || profile.department_id || departments[0].id

  const today = new Date()
  today.setHours(0,0,0,0)
  
  const { data: tokens } = await supabase
    .from('tokens')
    .select('*, profiles(full_name)')
    .eq('department_id', defaultDeptId)
    .or(`status.in.(waiting,called,snoozed),joined_at.gte.${today.toISOString()}`)
    .order('daily_queue_number', { ascending: true })

  return (
    <div className="space-y-6">
      <StaffDashboard 
        initialTokens={tokens || []} 
        departments={departments} 
        initialDepartmentId={defaultDeptId} 
      />
    </div>
  )
}
