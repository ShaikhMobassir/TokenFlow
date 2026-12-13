'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { MapPin, AlertCircle, BellRing, XCircle, ArrowDownCircle, MessageSquare } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { snoozeToken, cancelToken, submitFeedback } from './actions'
import { useRouter } from 'next/navigation'
import type { DepartmentRecord, TokenRecord } from '@/types/database'

type ActionResult = { error?: string; success?: boolean }
type TicketAction = (tokenId: string) => Promise<ActionResult | undefined>

export function TicketTracker({ initialToken, initialPeopleAhead }: { initialToken: TokenRecord, initialPeopleAhead: number }) {
  const [token, setToken] = useState<TokenRecord>(initialToken)
  const [peopleAhead, setPeopleAhead] = useState(initialPeopleAhead)
  const [department, setDepartment] = useState<DepartmentRecord>(
    initialToken.departments ?? {
      id: initialToken.department_id,
      name: 'Department',
      location_zone: '',
      avg_service_minutes: 5,
      is_active: true,
    }
  )
  const [loadingAction, setLoadingAction] = useState<string | null>(null)
  
  const [feedback, setFeedback] = useState('')
  const [sendingFeedback, setSendingFeedback] = useState(false)
  const [feedbackSent, setFeedbackSent] = useState(false)
  
  // Create a mutable ref to escape stale closure bounds in the realtime webhook callbacks
  const tokenRef = useRef(token)
  useEffect(() => { tokenRef.current = token }, [token])
  
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])
  const { toast } = useToast()
  const toastRef = useRef(toast)
  useEffect(() => { toastRef.current = toast }, [toast])
  const router = useRouter()

  const fetchCount = useCallback(async () => {
    const { count } = await supabase
      .from('tokens')
      .select('*', { count: 'exact', head: true })
      .eq('department_id', tokenRef.current.department_id)
      .eq('status', 'waiting')
      .lt('daily_queue_number', tokenRef.current.daily_queue_number)
    
    setPeopleAhead(count || 0)
  }, [supabase])

  useEffect(() => {
    const tokenSub = supabase.channel(`token-${token.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tokens', filter: `id=eq.${token.id}` }, (payload) => {
        setToken({ ...tokenRef.current, ...payload.new })
        if (payload.new.status === 'called') {
          toastRef.current({ title: 'It is your turn!', description: 'Please head directly to the counter/office.' })
        } else if (payload.new.status === 'completed' || payload.new.status === 'cancelled') {
          router.push('/departments')
        }
      })
      .subscribe()

    const deptTokensSub = supabase.channel(`dept-${token.department_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens', filter: `department_id=eq.${token.department_id}` }, () => {
        fetchCount()
      })
      .subscribe()

    const deptSub = supabase.channel(`dept-status-${token.department_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'departments', filter: `id=eq.${token.department_id}` }, (payload) => {
        setDepartment(prev => ({ ...prev, ...payload.new }))
      })
      .subscribe()

    return () => {
      supabase.removeChannel(tokenSub)
      supabase.removeChannel(deptTokensSub)
      supabase.removeChannel(deptSub)
    }
  }, [fetchCount, router, supabase, token.department_id, token.id])

  const handleAction = async (actionFn: TicketAction, actionName: string) => {
    setLoadingAction(actionName)
    const res = await actionFn(token.id)
    if (res?.error) {
      toast({ variant: 'destructive', title: 'Error', description: res.error })
    } else {
      if (actionName === 'cancel') {
        toast({ title: 'Token Cancelled', description: 'Your queue position has been released.' })
        router.push('/departments')
      } else {
        toast({ title: 'Snoozed', description: 'You have been pushed back slightly in the line.' })
        router.refresh()
      }
    }
    setLoadingAction(null)
  }

  const handleSendFeedback = async () => {
    if (!feedback.trim()) return
    setSendingFeedback(true)
    const res = await submitFeedback(department.id, feedback)
    setSendingFeedback(false)
    if (res?.error) {
       toast({ variant: 'destructive', title: 'Failed to send', description: res.error })
    } else {
       toast({ title: 'Feedback Sent!', description: 'Your voice has been recorded.' })
       setFeedbackSent(true)
       setFeedback('')
    }
  }

  const waitTimeRaw = peopleAhead * (department.avg_service_minutes ?? 5)
  const waitTime = waitTimeRaw === 0 && token.status === 'waiting' ? 1 : waitTimeRaw
  const isWalkingTime = waitTime <= 10 && waitTime > 0

  return (
    <div className={`relative overflow-hidden transition-all bg-white dark:bg-zinc-950 rounded-2xl border-2 ${token.status === 'called' ? 'border-green-500 shadow-xl' : 'border-zinc-200 dark:border-zinc-800'}`}>
      {token.status === 'called' && (
        <div className="bg-green-500 text-white text-center py-2 font-bold uppercase tracking-wider animate-pulse">
          Proceed to Department!
        </div>
      )}
      {!department.is_active && (
        <div className="bg-amber-500 text-white text-center py-2 font-bold flex items-center justify-center">
          <AlertCircle className="w-5 h-5 mr-2" /> Queue paused
        </div>
      )}
      <div className="text-center pb-2 p-6">
        <h3 className="text-zinc-500 text-sm font-medium uppercase tracking-wider">Your Queue Number</h3>
        <div className="text-8xl font-black tracking-tighter text-zinc-900 dark:text-zinc-50 py-4 tabular-nums">#{token.daily_queue_number}</div>
        <div className="flex items-center justify-center text-zinc-500 font-medium">
          <MapPin className="w-4 h-4 mr-1" /> {department.name} ({department.location_zone})
        </div>
      </div>
      
      <div className="space-y-6 pt-6 p-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-zinc-100 dark:bg-zinc-900 rounded-xl p-4 text-center">
            <div className="text-zinc-500 text-sm font-medium mb-1">People Ahead</div>
            <div className="text-4xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">{peopleAhead}</div>
          </div>
          <div className="bg-zinc-100 dark:bg-zinc-900 rounded-xl p-4 text-center">
            <div className="text-zinc-500 text-sm font-medium mb-1">Estimated Wait</div>
            <div className={`text-4xl font-bold tabular-nums ${department.is_active ? 'text-rose-600 dark:text-rose-400' : 'text-amber-500'}`}>
              {department.is_active ? `${waitTime}m` : '--'}
            </div>
          </div>
        </div>

        {isWalkingTime && department.is_active && token.status === 'waiting' && (
          <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 p-4 rounded-xl flex items-start ring-1 ring-indigo-200 dark:ring-indigo-800/60">
            <BellRing className="w-5 h-5 mr-3 mt-0.5 flex-shrink-0" />
            <div className="text-sm font-medium leading-relaxed">It&apos;s almost your turn! You should start heading towards {department.location_zone}.</div>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-2 pb-6 px-6">
        <button 
          disabled={!!loadingAction || token.status !== 'waiting'}
          onClick={() => handleAction(snoozeToken, 'snooze')}
          className="w-full flex items-center justify-center rounded-lg h-12 text-zinc-700 bg-white dark:bg-zinc-950 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-semibold disabled:opacity-50"
        >
          <ArrowDownCircle className="w-4 h-4 mr-2" />
          {loadingAction === 'snooze' ? 'Processing...' : 'Move to End of Line'}
        </button>
        <button 
          disabled={!!loadingAction}
          onClick={() => handleAction(cancelToken, 'cancel')}
          className="w-full flex items-center justify-center rounded-lg h-12 flex-1 font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
        >
          <XCircle className="w-4 h-4 mr-2" />
          {loadingAction === 'cancel' ? 'Processing...' : 'Cancel Token'}
        </button>
      </div>

      <div className="px-6 pb-6 mt-2 border-t border-zinc-100 dark:border-zinc-800 pt-6">
        <h4 className="flex items-center text-sm font-semibold text-zinc-900 dark:text-zinc-50 mb-3">
          <MessageSquare className="w-4 h-4 mr-2 text-indigo-500" />
          Send Anonymous Feedback
        </h4>
        {feedbackSent ? (
          <div className="text-sm text-emerald-600 dark:text-emerald-400 font-medium py-2 bg-emerald-50 dark:bg-emerald-950/30 px-4 rounded-lg">
            Thank you! Your feedback has been securely transmitted to {department.name}.
          </div>
        ) : (
          <div className="flex gap-2">
            <input 
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              placeholder="What could be improved?"
              className="flex-1 text-sm h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-600 transition-all"
            />
            <button 
              disabled={sendingFeedback || !feedback.trim()}
              onClick={handleSendFeedback}
              className="h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors shadow-sm"
            >
              {sendingFeedback ? 'Sending...' : 'Send'}
            </button>
          </div>
        )}
      </div>

    </div>
  )
}
