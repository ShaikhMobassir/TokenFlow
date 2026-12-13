'use client'

import { useState } from 'react'
import Image from 'next/image'
import { createBrowserClient } from '@supabase/ssr'
import { useToast } from '@/hooks/use-toast'
import { updateProfile, deleteAccount } from './actions'
import { UploadCloud, Loader2, Save } from 'lucide-react'
import type { ProfileRecord } from '@/types/database'

export function ProfileForm({ profile, user }: { profile: ProfileRecord, user: { id: string; email?: string | null } }) {
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [year, setYear] = useState(profile?.year || '')
  const [branch, setBranch] = useState(profile?.branch || '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '')
  
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    const file = e.target.files[0]
    setUploading(true)

    // Generate a secure random filename to avoid cache collisions
    const fileExt = file.name.split('.').pop()
    const filePath = `user-${user.id}-${Math.random().toString(36).substring(7)}.${fileExt}`

    const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, file)
    
    if (uploadError) {
      toast({ variant: 'destructive', title: 'Upload failed', description: uploadError.message })
      setUploading(false)
      return
    }

    // Retrieve the newly minted public URL
    const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
    setAvatarUrl(data.publicUrl)
    setUploading(false)
    toast({ title: 'Photo Uploaded', description: 'Make sure to click Save Changes to apply it.' })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const res = await updateProfile({ full_name: fullName, year, branch, avatar_url: avatarUrl })
    if (res?.error) {
      toast({ variant: 'destructive', title: 'Error', description: res.error })
    } else {
      toast({ title: 'Profile Updated', description: 'Your changes have been saved.' })
    }
    setLoading(false)
  }

  const handleDelete = async () => {
    if (!window.confirm("Are you absolutely sure you want to delete your account? This action cannot be undone and you will lose your queue position.")) return;
    
    setDeleting(true)
    const res = await deleteAccount()
    if (res?.error) {
      toast({ variant: 'destructive', title: 'Error', description: res.error })
      setDeleting(false)
    } else {
      toast({ title: 'Account Deleted', description: 'Your account has been permanently deleted.' })
      // Full page redirect ensures the session cache is cleared after deletion
      window.location.href = '/'
    }
  }

  const initials = fullName ? fullName.substring(0, 2).toUpperCase() : 'U'

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Avatar Section */}
      <div className="flex items-center gap-6 p-6 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950">
        <div className="relative h-24 w-24 rounded-full overflow-hidden border-2 border-zinc-100 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 shrink-0">
          {avatarUrl ? (
            <Image src={avatarUrl} alt="Avatar" width={96} height={96} unoptimized className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full flex items-center justify-center font-bold text-3xl text-zinc-400">
              {initials}
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>
          )}
        </div>
        <div>
          <h3 className="text-lg font-medium text-zinc-900 dark:text-zinc-50 mb-1">Profile Photo</h3>
          <p className="text-sm text-zinc-500 mb-4">Upload a high resolution headshot.</p>
          <div className="relative">
            <input 
              type="file" 
              accept="image/*" 
              onChange={uploadAvatar}
              disabled={uploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
            />
            <button type="button" disabled={uploading} className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center gap-2 transition-colors">
              <UploadCloud className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Choose File'}
            </button>
          </div>
        </div>
      </div>

      {/* Details Section */}
      <div className="space-y-5 p-6 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950">
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-900 dark:text-zinc-300">Email Address</label>
          <input 
            type="email" 
            disabled 
            value={user.email ?? ''} 
            className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-500 cursor-not-allowed text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-900 dark:text-zinc-300">Full Name</label>
          <input 
            type="text" 
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            required
            className="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-shadow text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-900 dark:text-zinc-300">Year of College</label>
            <select 
              value={year}
              onChange={e => setYear(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-shadow text-sm"
            >
              <option value="">Select Year...</option>
              <option value="1">1st Year (Freshman)</option>
              <option value="2">2nd Year (Sophomore)</option>
              <option value="3">3rd Year (Junior)</option>
              <option value="4">4th Year (Senior)</option>
              <option value="5+">5th Year+</option>
              <option value="Alumni">Alumni</option>
            </select>
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-900 dark:text-zinc-300">Branch / Major</label>
            <input 
              type="text" 
              value={branch}
              placeholder="e.g. Computer Science"
              onChange={e => setBranch(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-shadow text-sm"
            />
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-6 border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 rounded-xl gap-4">
        <div>
          <h4 className="font-semibold text-red-600 dark:text-red-400">Danger Zone</h4>
          <p className="text-sm text-red-500 dark:text-red-400/80 mt-1">Permanently delete your account. This will permanently remove your profile from the database.</p>
        </div>
        <button 
          type="button" 
          onClick={handleDelete}
          disabled={deleting}
          className="whitespace-nowrap px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/40 dark:text-red-300 dark:hover:bg-red-800/50 rounded-lg font-medium transition-colors disabled:opacity-50 text-sm"
        >
          {deleting ? 'Deleting...' : 'Delete Account'}
        </button>
      </div>

      <div className="flex justify-end pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <button 
          type="submit" 
          disabled={loading}
          className="flex items-center px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 shadow-sm"
        >
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Changes
        </button>
      </div>
    </form>
  )
}
