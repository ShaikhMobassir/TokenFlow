'use client'

import { useState, useEffect, useMemo } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { resolveFeedback, deleteFeedback } from '../dashboard/actions'
import { MessageSquare, XCircle, Loader2 } from 'lucide-react'
import type { DepartmentRecord, FeedbackRecord } from '@/types/database'

type ActionResult = { error?: string; success?: boolean }
type ServerAction<TArgs extends unknown[]> = (...args: TArgs) => Promise<ActionResult | undefined>

export function StaffFeedbackClient({ departments, initialDepartmentId, initialFeedbacks }: { departments: DepartmentRecord[], initialDepartmentId: string, initialFeedbacks: FeedbackRecord[] }) {
  const router = useRouter()
  const [departmentId, setDepartmentId] = useState(initialDepartmentId)
  
  const department = departments.find(d => d.id === departmentId) || departments[0]
  
  const [feedbacks, setFeedbacks] = useState(initialFeedbacks)
  const [loadingObj, setLoadingObj] = useState<Record<string, boolean>>({})
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({})
  
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])

  useEffect(() => { setFeedbacks(initialFeedbacks) }, [initialFeedbacks])

  useEffect(() => {
    const feedbackSub = supabase.channel(`staff-feedbacks-solo-${department.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feedbacks', filter: `department_id=eq.${department.id}` }, () => {
        router.refresh()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(feedbackSub)
    }
  }, [department.id, router, supabase])

  const handleAction = async <TArgs extends unknown[]>(
    action: ServerAction<TArgs>,
    params: TArgs,
    idKey: string,
    optimisticAction?: () => void
  ) => {
    setLoadingObj(prev => ({ ...prev, [idKey]: true }))
    if (optimisticAction) optimisticAction()
    try {
      await action(...params)
    } finally {
      setLoadingObj(prev => ({ ...prev, [idKey]: false }))
    }
  }

  const handleResolveFeedback = (id: string, replyMessage: string) => {
    handleAction(resolveFeedback, [id, replyMessage], 'res_fb_' + id, () => {
      setFeedbacks(feedbacks.map(f => f.id === id ? { ...f, status: 'resolved', reply_message: replyMessage } : f))
      setReplyTexts(prev => ({ ...prev, [id]: '' }))
    })
  }

  const handleDeleteFeedback = (id: string) => {
    handleAction(deleteFeedback, [id], 'del_fb_' + id, () => {
      setFeedbacks(feedbacks.filter(f => f.id !== id))
    })
  }

  return (
    <div className="pb-12 max-w-4xl mx-auto">
      <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Department Feedback</h1>
          <p className="text-zinc-500 mt-1">Review anonymous student concerns</p>
        </div>
        <div className="mt-4 sm:mt-0 flex items-center">
          <label className="text-sm font-semibold mr-3 text-zinc-500">Managing:</label>
          <select 
            value={department.id}
            onChange={(e) => {
              setDepartmentId(e.target.value)
              router.push(`?dept=${e.target.value}`)
              router.refresh()
            }}
            className="h-10 px-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-semibold cursor-pointer outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950 shadow-sm overflow-hidden">
        <div className="p-6 pb-2 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/30">
          <h3 className="text-xl font-bold flex items-center">
            <MessageSquare className="w-5 h-5 mr-2 text-indigo-500" />
            Inbox ({feedbacks.length})
          </h3>
        </div>
        <div className="p-0">
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {feedbacks.map(f => (
              <div key={f.id} className={`p-6 transition-colors ${f.status === 'resolved' ? 'bg-zinc-50 dark:bg-zinc-900/40' : 'hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20'}`}>
                <div className="flex justify-between items-start mb-3">
                  <span className="font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider text-xs">
                    {f.status === 'resolved' ? (
                      <span className="text-indigo-600 dark:text-indigo-400">Resolved Ticket</span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-500">Unresolved Alert</span>
                    )}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500 font-medium" suppressHydrationWarning>
                      {new Date(f.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                    <button onClick={() => handleDeleteFeedback(f.id)} disabled={loadingObj['del_fb_'+f.id]} className="text-zinc-400 hover:text-red-500 transition-colors" title="Delete Feedback">
                      {loadingObj['del_fb_'+f.id] ? <Loader2 className="w-4 h-4 animate-spin"/> : <XCircle className="w-5 h-5"/>}
                    </button>
                  </div>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 text-base leading-relaxed mb-4">{f.message}</p>
                
                {f.status === 'resolved' ? (
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 mt-2">
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-wider block mb-1">Your Reply</span>
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{f.reply_message}</p>
                  </div>
                ) : (
                  <div className="flex gap-2 mt-2">
                    <input 
                      value={replyTexts[f.id] || ''}
                      onChange={(e) => setReplyTexts(prev => ({...prev, [f.id]: e.target.value}))}
                      placeholder="Write a resolution response to the student..."
                      className="flex-1 text-sm h-10 px-4 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <button 
                      disabled={loadingObj['res_fb_'+f.id] || !(replyTexts[f.id]?.trim())}
                      onClick={() => handleResolveFeedback(f.id, replyTexts[f.id])}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 rounded-lg text-sm font-semibold shadow-sm disabled:opacity-50"
                    >
                      {loadingObj['res_fb_'+f.id] ? 'Processing...' : 'Resolve'}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {feedbacks.length === 0 && (
              <div className="text-zinc-500 text-center py-16 text-sm">No feedback submitted for {department.name} yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
