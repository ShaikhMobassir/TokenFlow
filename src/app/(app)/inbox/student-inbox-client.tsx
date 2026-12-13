'use client'

import { Mail, CheckCircle } from 'lucide-react'
import type { FeedbackRecord } from '@/types/database'

export function StudentInboxClient({ initialFeedbacks }: { initialFeedbacks: FeedbackRecord[] }) {
  if (!initialFeedbacks || initialFeedbacks.length === 0) {
    return (
      <div className="text-center py-20 text-zinc-500">
         <Mail className="w-12 h-12 mx-auto mb-4 text-zinc-300 dark:text-zinc-700" />
         <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Inbox Empty</h3>
         <p className="mt-2">You have not submitted any feedback yet.</p>
      </div>
    )
  }
  
  return (
    <div className="mt-4 pb-12">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 mb-2">Message Center</h1>
      <p className="text-zinc-500 mb-8">Review responses from campus staff securely and anonymously.</p>

      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800">
        {initialFeedbacks.map(f => (
          <div key={f.id} className="p-6 transition-colors hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-4 gap-4">
              <div className="flex flex-col">
                <span className="font-semibold text-lg tracking-tight text-zinc-900 dark:text-zinc-100">To {f.departments?.name || 'Department'}</span>
                <span className="text-sm text-zinc-500" suppressHydrationWarning>{new Date(f.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </div>
              {f.status === 'resolved' ? (
                <span className="inline-flex items-center rounded-md px-3 py-1 text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 self-start">Resolutions Available</span>
              ) : (
                <span className="inline-flex items-center rounded-md px-3 py-1 text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 self-start">Pending Review</span>
              )}
            </div>
            
            <div className="space-y-4">
              <div className="bg-zinc-50 dark:bg-zinc-900/40 p-4 rounded-lg border border-zinc-100 dark:border-zinc-800 relative">
                <div className="absolute top-0 left-0 w-1 h-full bg-zinc-300 dark:bg-zinc-700 rounded-l-lg"></div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1 block">Your Anonymous Message</span>
                <p className="text-zinc-600 dark:text-zinc-400 text-[15px] leading-relaxed">{f.message}</p>
              </div>

              {f.status === 'resolved' && f.reply_message && (
                <div className="ml-4 mt-4 bg-indigo-50 dark:bg-indigo-950/20 p-5 rounded-lg border border-indigo-100 dark:border-indigo-900/30 relative">
                  <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500 rounded-l-lg shadow-sm shadow-indigo-500/50"></div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 flex items-center">
                    <CheckCircle className="w-4 h-4 mr-1.5" /> Staff Verified Response
                  </h4>
                  <p className="text-[15px] leading-relaxed font-medium text-zinc-900 dark:text-zinc-100">{f.reply_message}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
