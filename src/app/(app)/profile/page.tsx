import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { ProfileForm } from './profile-form'

export default async function ProfilePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  return (
    <div className="max-w-xl mx-auto py-12 px-4">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Profile Settings</h1>
      <p className="text-zinc-500 mb-8">Manage your public avatar and college information.</p>
      <ProfileForm profile={profile} user={user} />
    </div>
  )
}
