'use client'

import { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import { Mail } from 'lucide-react'

type NavbarProfile = {
  full_name?: string | null
  role?: string | null
  avatar_url?: string | null
}

type NavbarProps = {
  user: User
  profile: NavbarProfile | null
  activeTokenId?: string
  isAdmin: boolean
}

export function Navbar({ user, profile, activeTokenId, isAdmin }: NavbarProps) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = profile?.full_name?.substring(0, 2).toUpperCase() || 'U'
  const homeHref = isAdmin
    ? '/admin/dashboard'
    : profile?.role === 'staff'
      ? '/staff/dashboard'
      : '/departments'

  return (
    <nav className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href={homeHref} className="font-bold text-xl tracking-tight text-zinc-900 dark:text-zinc-50">
          Tokenflow
        </Link>
        <div className="flex items-center gap-4">
          {activeTokenId && (
            <Link href={`/ticket/${activeTokenId}`}>
              <button className="text-sm font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400 px-4 py-2 rounded-full border border-indigo-200 dark:border-indigo-500/20 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors">
                Current Queue
              </button>
            </Link>
          )}
          {profile?.role === 'staff' && !isAdmin && (
            <>
              <Link href="/staff/dashboard">
                <button className="text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 px-3 py-2 transition-colors">Dashboard</button>
              </Link>
              <Link href="/staff/feedback">
                <button className="text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 px-3 py-2 transition-colors">Feedback</button>
              </Link>
            </>
          )}
          {profile?.role === 'student' && !isAdmin && (
            <Link href="/inbox" className="mr-2">
              <button className="flex items-center text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 transition-colors shadow-sm">
                <Mail className="w-4 h-4 mr-1.5" /> Inbox
              </button>
            </Link>
          )}
          <div className="relative" ref={menuRef}>
            <div className="block cursor-pointer" onClick={() => setMenuOpen(!menuOpen)}>
              {profile?.avatar_url ? (
                <Image
                  src={profile.avatar_url}
                  alt="Profile"
                  width={40}
                  height={40}
                  unoptimized
                  className="h-10 w-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 hover:opacity-80 transition-opacity"
                />
              ) : (
                <div className="h-10 w-10 flex items-center justify-center rounded-full bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 font-bold border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
                  {initials}
                </div>
              )}
            </div>
            <div className={`absolute right-0 top-full mt-2 w-48 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md shadow-lg py-1 transition-opacity ${menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
              <div className="px-4 py-2 border-b border-zinc-100 dark:border-zinc-800">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50 truncate">{profile?.full_name}</p>
                <p className="text-xs text-zinc-500 truncate">{user.email}</p>
              </div>
              {profile?.role === 'student' && !isAdmin && (
                <Link href="/profile" className="w-full text-left flex px-4 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                  Profile Settings
                </Link>
              )}
              <button onClick={handleSignOut} className="w-full text-left flex px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors">
                Log out
              </button>
            </div>
          </div>
        </div>
      </div>
    </nav>
  )
}
