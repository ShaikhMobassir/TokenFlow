import { Navbar } from '@/components/navbar'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()

  if (!data.user) {
    redirect('/login')
  }

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()

  // Fetch active token to display in Navbar
  const { data: activeToken } = await supabase
    .from('tokens')
    .select('id')
    .eq('student_id', data.user.id)
    .in('status', ['waiting', 'snoozed'])
    .maybeSingle()

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar user={data.user} profile={profile} activeTokenId={activeToken?.id} />
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 md:p-8">
        {children}
      </main>
    </div>
  )
}
