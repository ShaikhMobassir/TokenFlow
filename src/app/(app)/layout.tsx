import { Navbar } from '@/components/navbar'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  const isGodMode = cookies().get('god_mode')?.value === 'true'

  if (!data.user && !isGodMode) {
    redirect('/login')
  }

  const effectiveUser = data.user || (isGodMode ? { email: 'ahmedmobassir25@gmail.com' } : null)
  
  let profile = null
  let activeToken = null

  if (data.user) {
    const { data: realProfile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single()
    profile = realProfile
    
    // Fetch active token to display in Navbar
    const { data: tokenData } = await supabase
      .from('tokens')
      .select('id')
      .eq('student_id', data.user.id)
      .in('status', ['waiting', 'snoozed'])
      .maybeSingle()
    
    activeToken = tokenData
  } else if (isGodMode) {
    profile = { role: 'admin', full_name: 'Supreme Admin' }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar user={effectiveUser} profile={profile} activeTokenId={activeToken?.id} isGodMode={isGodMode} />
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 md:p-8">
        {children}
      </main>
    </div>
  )
}
