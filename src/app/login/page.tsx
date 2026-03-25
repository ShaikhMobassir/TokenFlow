import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { LoginForm } from './login-form'

export default async function LoginPage() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()

  if (data.user) {
    redirect('/departments')
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <LoginForm />
    </div>
  )
}
