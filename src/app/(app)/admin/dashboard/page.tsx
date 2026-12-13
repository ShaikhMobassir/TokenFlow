import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { AdminDashboardClient } from './admin-dashboard-client'

export default async function AdminDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (!isAdmin(user, profile)) redirect('/departments')

  const [{ data: profiles }, { data: departments }, { data: tokens }] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('departments').select('id, name'),
    supabase
      .from('tokens')
      .select('id, status, joined_at, department_id, student_id, daily_queue_number')
      .order('joined_at', { ascending: true })
  ])

  const safeTokens = tokens || []
  const safeProfiles = profiles || []
  const totalStudents = safeProfiles.filter(p => p.role === 'student').length
  const totalStaff = safeProfiles.filter(p => p.role === 'staff').length
  const totalResolved = safeTokens.filter(t => t.status === 'completed' || t.status === 'resolved').length
  const totalPending = safeTokens.filter(t => ['waiting', 'called', 'snoozed'].includes(t.status || '')).length

  return (
    <div className="max-w-7xl mx-auto py-8 px-6">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-red-600 to-indigo-600 bg-clip-text text-transparent mb-1">
            Admin Console
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">System-wide queue oversight and user management.</p>
        </div>
      </div>

      <AdminDashboardClient
        profiles={safeProfiles}
        tokens={safeTokens}
        departments={departments || []}
        stats={{
          totalStudents,
          totalStaff,
          totalResolved,
          totalPending,
        }}
      />
    </div>
  )
}
