import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { DepartmentList } from './department-list'
import type { WaitCountMap } from '@/types/database'

export default async function DepartmentsPage() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()

  if (data.user) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).single()
    if (profile?.role === 'staff') {
      redirect('/staff/dashboard')
    }
  }

  const { data: departments } = await supabase
    .from('departments')
    .select('*')
    .eq('is_active', true)
    
  const { data: counts } = await supabase
    .from('department_wait_counts')
    .select('*')

  const waitCounts = counts?.reduce((acc: WaitCountMap, row: { department_id: string; waiting_count: number }) => {
    acc[row.department_id] = row.waiting_count
    return acc
  }, {} as WaitCountMap)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Departments</h1>
        <p className="text-zinc-500">Select a department to join the virtual queue.</p>
      </div>
      <DepartmentList departments={departments || []} waitCounts={waitCounts || {}} />
    </div>
  )
}
