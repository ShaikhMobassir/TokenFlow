'use client'

import { useState, useEffect, useMemo } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useToast } from '@/hooks/use-toast'
import { useRouter } from 'next/navigation'
import { callNextToken, updateTokenStatus, toggleDepartmentStatus, staffCancelToken, moveToken } from './actions'
import { CheckCircle, XCircle, Play, Pause, BellRing, ArrowUp, ArrowDown } from 'lucide-react'
import type { DepartmentRecord, TokenRecord } from '@/types/database'

type ActionResult = { error?: string; success?: boolean }
type ServerAction<TArgs extends unknown[]> = (...args: TArgs) => Promise<ActionResult | undefined>

export function StaffDashboard({ initialTokens, departments, initialDepartmentId }: { initialTokens: TokenRecord[], departments: DepartmentRecord[], initialDepartmentId: string }) {
  const router = useRouter()
  // Department Switching
  const [departmentId, setDepartmentId] = useState(initialDepartmentId)
  
  useEffect(() => {
    setDepartmentId(initialDepartmentId)
  }, [initialDepartmentId])

  const department = departments.find(d => d.id === departmentId) || departments[0]
  
  // Realtime Data state
  const [tokens, setTokens] = useState(initialTokens)
  const [localDept, setLocalDept] = useState(department)
  const [loadingObj, setLoadingObj] = useState<Record<string, boolean>>({})
  
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])
  const { toast } = useToast()

  // Sync state with server props when navigated
  useEffect(() => { setTokens(initialTokens) }, [initialTokens])
  useEffect(() => { setLocalDept(department) }, [department])

  // Realtime Webhooks
  useEffect(() => {
    const tokenSub = supabase.channel(`staff-tokens-${department.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens', filter: `department_id=eq.${department.id}` }, () => {
        router.refresh()
      })
      .subscribe()

    const deptSub = supabase.channel(`staff-dept-${department.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'departments', filter: `id=eq.${department.id}` }, () => {
        router.refresh()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(tokenSub)
      supabase.removeChannel(deptSub)
    }
  }, [department.id, router, supabase])

  const handleAction = async <TArgs extends unknown[]>(
    action: ServerAction<TArgs>,
    params: TArgs,
    idKey: string,
    optimisticAction?: () => void
  ) => {
    setLoadingObj(prev => ({ ...prev, [idKey]: true }))
    if (optimisticAction) optimisticAction() // Instant UI reflection! No stutter!

    try {
      const res = await action(...params)
      if (res?.error) {
        toast({ variant: 'destructive', title: 'Action Denied', description: res.error })
        router.refresh() // Sync back to truth if failed
      }
    } catch (error) {
      const errorName = error instanceof Error ? error.name : ''
      if (errorName === 'AbortError' || String(error).includes('fetch failed') || String(error).includes('next/router')) {
         // Ignore navigation cancellations caused by Realtime callbacks overlapping Server Action responses.
         return
      }
      toast({ variant: 'destructive', title: 'Action Failed', description: 'The queue action could not be completed. Please try again.' })
      console.error(error)
    } finally {
      setLoadingObj(prev => ({ ...prev, [idKey]: false }))
    }
  }

  const waitingTokens = tokens.filter(t => t.status === 'waiting' || t.status === 'snoozed').sort((a,b) => a.daily_queue_number - b.daily_queue_number)
  const calledToken = tokens.find(t => t.status === 'called')
  const completedTokens = tokens.filter(t => t.status === 'completed' || t.status === 'cancelled').sort((a,b) => b.daily_queue_number - a.daily_queue_number)

  // Optimistic Handlers
  const handleToggleQueue = () => {
    handleAction(toggleDepartmentStatus, [department.id, !localDept.is_active], 'toggle', () => {
      setLocalDept({ ...localDept, is_active: !localDept.is_active })
    })
  }

  const handleCallNext = () => {
    const nextToken = waitingTokens[0]
    if (!nextToken) return
    handleAction(callNextToken, [department.id], 'callNext', () => {
      setTokens(tokens.map(t => t.id === nextToken.id ? { ...t, status: 'called' } : t))
    })
  }

  const handleComplete = (id: string, newStatus: string) => {
    handleAction(updateTokenStatus, [id, newStatus], 'complete', () => {
      setTokens(tokens.map(t => t.id === id ? { ...t, status: newStatus } : t))
    })
  }

  const handleStaffCancel = (id: string) => {
    handleAction(staffCancelToken, [id], 'cancel', () => {
      setTokens(tokens.map(t => t.id === id ? { ...t, status: 'cancelled' } : t))
    })
  }

  const handleSwap = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= waitingTokens.length) return

    const t1 = waitingTokens[index]
    const t2 = waitingTokens[targetIndex]
    
    // Capture values before mutation
    const t1Num = t1.daily_queue_number
    const t2Num = t2.daily_queue_number
    
    // Safely clone and map to circumvent React Object.freeze boundaries
    setTokens(tokens.map(t => {
      if (t.id === t1.id) return { ...t, daily_queue_number: t2Num }
      if (t.id === t2.id) return { ...t, daily_queue_number: t1Num }
      return t
    }))

    handleAction(moveToken, [t1.id, t1Num, t2.id, t2Num], 'swap')
  }

  const handleCallSpecific = async (id: string) => {
    if (calledToken) {
       // Return the currently called token to waiting when staff changes its status.
       await handleAction(updateTokenStatus, [calledToken.id, 'waiting'], 'complete') 
    }
    
    await handleAction(updateTokenStatus, [id, 'called'], 'callSpecific', () => {
      setTokens(tokens.map(t => 
        t.id === id ? { ...t, status: 'called' } : 
        (calledToken && t.id === calledToken.id ? { ...t, status: 'waiting' } : t)
      ))
    })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-12">
      <div className="lg:col-span-3 mb-2 flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff Dashboard</h1>
          <p className="text-zinc-500 mt-1">Manage virtual queues globally</p>
        </div>
        <div className="mt-4 sm:mt-0 flex items-center">
          <label className="text-sm font-semibold mr-3 text-zinc-500">Managing:</label>
          <select 
            value={department.id}
            onChange={(e) => {
              setDepartmentId(e.target.value)
              router.push(`?dept=${e.target.value}`) // Triggers Next.js to swap the initial tokens via server component!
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

      <div className="lg:col-span-2 space-y-6">
        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 pb-4 gap-4 border-b border-zinc-100 dark:border-zinc-900">
            <div>
              <h3 className="text-xl font-bold">Active Operations</h3>
              <p className="text-sm text-zinc-500">Manage queue throughput for {localDept.name}</p>
            </div>
            <button 
              onClick={handleToggleQueue}
              disabled={loadingObj['toggle']}
              className={`font-medium flex items-center shrink-0 px-4 py-2 rounded-lg transition-colors ${localDept.is_active ? 'bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-900 dark:text-rose-100' : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900'} disabled:opacity-50`}
            >
              {localDept.is_active ? <><Pause className="w-4 h-4 mr-2"/> Pause Queue</> : <><Play className="w-4 h-4 mr-2"/> Resume Queue</>}
            </button>
          </div>
          <div className="p-6">
            {calledToken ? (
              <div className="bg-indigo-50 dark:bg-indigo-950/40 p-6 rounded-xl border border-indigo-200 dark:border-indigo-800/60 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 bg-white dark:bg-zinc-900 rounded-full flex items-center justify-center text-3xl font-black shadow-sm tracking-tighter tabular-nums border border-indigo-100 dark:border-indigo-800">
                    #{calledToken.daily_queue_number}
                  </div>
                  <div>
                    <h3 className="font-semibold text-xl">{calledToken.profiles?.full_name || 'Student'}</h3>
                    <span className="inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold mt-2 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">Currently Serving</span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                  <button className="flex items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-900 flex-1 px-4 py-2 md:w-auto font-medium" onClick={() => handleComplete(calledToken.id, 'cancelled')} disabled={loadingObj['complete']}>
                    <XCircle className="w-4 h-4 mr-2" /> No Show
                  </button>
                  <button className="flex items-center justify-center rounded-lg flex-1 md:w-auto px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium" onClick={() => handleComplete(calledToken.id, 'completed')} disabled={loadingObj['complete']}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Complete
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-10 text-center text-zinc-500 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50">
                <p className="mb-6">No student is currently being served.</p>
                <button 
                  onClick={handleCallNext} 
                  disabled={waitingTokens.length === 0 || loadingObj['callNext']}
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white h-12 px-6 font-semibold disabled:opacity-50 transition-colors"
                >
                  <BellRing className="w-5 h-5 mr-2" /> Call Next Student
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950 shadow-sm">
          <div className="p-6 pb-2">
            <h3 className="text-xl font-bold">Waiting List ({waitingTokens.length})</h3>
          </div>
          <div className="p-6">
            {waitingTokens.length > 0 ? (
              <div className="space-y-3">
                {waitingTokens.map((t, index) => (
                  <div key={t.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-900 rounded-lg border border-zinc-100 dark:border-zinc-800 transition-all gap-4">
                    <div className="flex items-center gap-4">
                      <div className="font-bold text-xl w-12 text-zinc-400 dark:text-zinc-500 tabular-nums">#{t.daily_queue_number}</div>
                      <div className="font-semibold text-zinc-900 dark:text-zinc-50">{t.profiles?.full_name || 'Student'}</div>
                      {t.status === 'snoozed' && <span className="inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold text-amber-600 border border-amber-200 bg-amber-50 dark:bg-amber-950 dark:border-amber-800">Snoozed</span>}
                    </div>
                    
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button 
                        onClick={() => handleSwap(index, 'up')}
                        disabled={index === 0 || loadingObj['swap']}
                        className="p-1.5 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-30 transition-colors"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      
                      <button 
                        onClick={() => handleSwap(index, 'down')}
                        disabled={index === waitingTokens.length - 1 || loadingObj['swap']}
                        className="p-1.5 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-30 transition-colors"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      
                      <button 
                        onClick={() => handleCallSpecific(t.id)}
                        disabled={loadingObj['callSpecific'] || loadingObj['complete']}
                        className="ml-2 font-medium text-xs px-3 py-1.5 rounded-md text-emerald-700 hover:bg-emerald-200 dark:hover:bg-emerald-900/40 bg-emerald-100 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 transition-colors"
                      >
                        Call
                      </button>

                      <button 
                        onClick={() => handleStaffCancel(t.id)}
                        disabled={loadingObj['cancel']}
                        className="ml-1 font-medium text-xs px-3 py-1.5 rounded-md text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/40 bg-rose-50 dark:bg-zinc-950 border border-rose-200 dark:border-rose-900 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-zinc-500">The queue is empty.</div>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950 h-full shadow-sm">
          <div className="p-6 pb-2">
            <h3 className="text-xl font-bold">History Overview</h3>
            <p className="text-sm text-zinc-500">Today&apos;s completed tickets for {localDept.name}</p>
          </div>
          <div className="p-6">
            <div className="space-y-1">
              {completedTokens.slice(0, 15).map(t => (
                <div key={t.id} className="flex items-center justify-between text-sm py-3 border-b border-zinc-100 dark:border-zinc-800 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-zinc-400 tabular-nums font-bold">#{t.daily_queue_number}</span>
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">{t.profiles?.full_name || 'Student'}</span>
                  </div>
                  {t.status === 'completed' ? (
                     <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                     <XCircle className="w-5 h-5 text-rose-500" />
                  )}
                </div>
              ))}
              {completedTokens.length === 0 && (
                <div className="text-zinc-500 text-center py-8">No completed tokens yet today.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
