import { createClient } from '@/utils/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { TicketTracker } from './ticket-tracker'

export default async function TicketPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: token } = await supabase
    .from('tokens')
    .select('*, departments(*)')
    .eq('id', params.id)
    .single()

  if (!token) notFound()

  if (token.student_id !== user.id) {
    redirect('/departments')
  }

  const { count, error } = await supabase
    .from('tokens')
    .select('*', { count: 'exact', head: true })
    .eq('department_id', token.department_id)
    .eq('status', 'waiting')
    .lt('daily_queue_number', token.daily_queue_number)

  const peopleAhead = count || 0

  return (
    <div className="max-w-md mx-auto mt-4 px-4 sm:px-0">
      <TicketTracker initialToken={token} initialPeopleAhead={peopleAhead} />
    </div>
  )
}
