import { Navbar } from '@/components/navbar'
import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [{ data: profile }, { data: activeToken }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase
      .from('tokens')
      .select('id')
      .eq('student_id', user.id)
      .in('status', ['waiting', 'snoozed'])
      .maybeSingle()
  ])

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar
        user={user}
        profile={profile}
        activeTokenId={activeToken?.id}
        isAdmin={isAdmin(user, profile)}
      />
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 md:p-8">
        {children}
      </main>
    </div>
  )
}
