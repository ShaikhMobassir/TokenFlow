'use client'

import { MapPin, Clock, Users, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { joinQueue } from './actions'
import { useToast } from '@/hooks/use-toast'
import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { CampusMap } from '@/components/campus-map'
import type { DepartmentRecord, WaitCountMap } from '@/types/database'

export function DepartmentList({ departments, waitCounts }: { departments: DepartmentRecord[], waitCounts: WaitCountMap }) {
  const router = useRouter()
  const { toast } = useToast()
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const channel = supabase.channel('public-departments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens' }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'departments' }, () => router.refresh())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [router])

  const handleJoin = async (deptId: string) => {
    setLoadingId(deptId)
    const res = await joinQueue(deptId)
    if (res?.error) {
      toast({ variant: 'destructive', title: 'Action Failed', description: res.error })
      setLoadingId(null)
    } else {
      toast({ title: 'Joined Queue!', description: 'You have been added to the virtual line.' })
      router.push(`/ticket/${res.tokenId}`)
    }
  }

  const selectedDept = departments.find(d => d.id === selectedDeptId)

  return (
    <div className="space-y-8">
      {/* 1. Interactive Campus Map */}
      <div>
        <h2 className="text-xl font-bold tracking-tight mb-4 text-zinc-900 dark:text-zinc-50">Live Campus Heatmap</h2>
        <CampusMap 
          waitCounts={waitCounts} 
          departments={departments} 
          onDepartmentClick={(id) => setSelectedDeptId(id)} 
        />
      </div>

      {/* 2. List Fallback */}
      <div>
        <h2 className="text-xl font-bold tracking-tight mb-4 text-zinc-900 dark:text-zinc-50">Department Directory</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => {
            const waiting = waitCounts[dept.id] || 0
            const estimatedWaitRaw = waiting * (dept.avg_service_minutes ?? 5)
            const estimatedWait = waiting === 0 ? 1 : estimatedWaitRaw
            
            return (
              <div onClick={() => setSelectedDeptId(dept.id)} key={dept.id} className="cursor-pointer relative overflow-hidden border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-950 hover:shadow-md transition-all group">
                <div className="p-6 pb-2">
                  <h3 className="text-xl font-semibold tracking-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{dept.name}</h3>
                  <p className="flex items-center text-sm text-zinc-500 mt-1 pb-1">
                    <MapPin className="w-4 h-4 mr-1" /> {dept.location_zone}
                  </p>
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-center text-sm">
                    <div className="flex items-center text-zinc-700 dark:text-zinc-300">
                      <Users className="w-4 h-4 mr-2 text-indigo-500" />
                      <span className="font-semibold text-lg">{waiting}</span> &nbsp;ahead
                    </div>
                    <div className="flex items-center text-zinc-700 dark:text-zinc-300">
                      <Clock className="w-4 h-4 mr-2 text-rose-500" />
                      <span className="font-semibold text-lg">{estimatedWait}</span> &nbsp;min
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
          {departments.length === 0 && (
            <div className="col-span-full text-center py-12 text-zinc-500">
              No departments are currently active.
            </div>
          )}
        </div>
      </div>

      {/* 3. Joining Modal / Bottom Sheet */}
      {selectedDept && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setSelectedDeptId(null)}>
          <div 
            className="bg-white dark:bg-zinc-950 w-full sm:max-w-md p-6 sm:rounded-2xl rounded-t-2xl shadow-xl flex flex-col gap-6 animate-in slide-in-from-bottom-8 duration-300 border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-2xl font-bold tracking-tight">{selectedDept.name}</h3>
                <p className="flex items-center text-sm text-zinc-500 mt-1.5">
                  <MapPin className="w-4 h-4 mr-1" /> {selectedDept.location_zone}
                </p>
              </div>
              <button onClick={() => setSelectedDeptId(null)} className="p-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 rounded-full transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-4 bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800">
              <div className="flex flex-col">
                <span className="text-zinc-500 text-xs font-medium uppercase tracking-wider mb-1">Queue Status</span>
                <div className="flex items-center text-zinc-900 dark:text-zinc-50">
                  <span className="font-bold text-2xl">{waitCounts[selectedDept.id] || 0}</span>
                  <span className="ml-2 text-sm font-medium">waiting</span>
                </div>
              </div>
              <div className="flex flex-col border-l pl-4 border-zinc-200 dark:border-zinc-800">
                <span className="text-zinc-500 text-xs font-medium uppercase tracking-wider mb-1">Est. Wait</span>
                <div className="flex items-center text-rose-600 dark:text-rose-400">
                  <span className="font-bold text-2xl">{(waitCounts[selectedDept.id] || 0) === 0 ? 1 : (waitCounts[selectedDept.id] || 0) * (selectedDept.avg_service_minutes ?? 5)}</span>
                  <span className="ml-1 text-sm font-medium">min</span>
                </div>
              </div>
            </div>

            <button 
              onClick={() => handleJoin(selectedDept.id)}
              disabled={loadingId === selectedDept.id}
              className="w-full h-14 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-lg transition-all shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loadingId === selectedDept.id ? (
                <span className="animate-pulse">Processing...</span>
              ) : (
                'Join Virtual Queue'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
