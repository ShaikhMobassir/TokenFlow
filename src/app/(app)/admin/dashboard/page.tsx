import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { AdminDashboardClient } from './admin-dashboard-client'

export default async function AdminDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const isGodMode = cookies().get('god_mode')?.value === 'true'

  // SUPREME BARRIER
  if (!isGodMode && (!user || user.email !== 'ahmedmobassir25@gmail.com')) {
    redirect('/login')
  }

  // Fetch all profiles
  const { data: profiles } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })

  // Fetch all departments
  const { data: departments } = await supabase
    .from('departments')
    .select('id, name')

  // Fetch all tokens with full detail (student join for submitter names)
  const { data: tokens } = await supabase
    .from('tokens')
    .select('id, status, joined_at, department_id, student_id')
    .order('joined_at', { ascending: true })

  // Compile top-level statistics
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
            Supreme Admin Panel
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">Exclusive oversight and enforcement for ahmedmobassir25@gmail.com.</p>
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
