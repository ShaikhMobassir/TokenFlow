'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Trash2, PowerOff, Power } from 'lucide-react'
import type { DepartmentRecord, ProfileRecord, TokenRecord } from '@/types/database'

import { AdminMetrics } from './admin-metrics'
import { updateProfileStatus, deleteProfile } from './actions'

export function AdminDashboardClient({ 
  profiles, 
  tokens,
  departments,
  stats 
}: { 
  profiles: ProfileRecord[], 
  tokens: TokenRecord[],
  departments: DepartmentRecord[],
  stats: { totalStudents: number, totalStaff: number, totalResolved: number, totalPending: number } 
}) {
  const { toast } = useToast()
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'metrics' | 'students' | 'staff'>('metrics')

  const handleStatusChange = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended'
    setLoadingId(userId)
    try {
      const { error } = await updateProfileStatus(userId, newStatus)
      if (error) throw new Error(error)
      toast({ title: 'Status updated', description: `User is now ${newStatus}` })
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to update status' })
    } finally {
      setLoadingId(null)
    }
  }

  const handleDelete = async (userId: string) => {
    if (!confirm('Are you sure you want to permanently delete this user? This cannot be undone.')) return
    setLoadingId('del_'+userId)
    try {
      const { error } = await deleteProfile(userId)
      if (error) throw new Error(error)
      toast({ title: 'User Deleted', description: 'User has been permanently deleted from the system.' })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Deletion Failed',
        description: error instanceof Error ? error.message : 'Failed to delete the user.',
      })
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="space-y-8">
      {/* Metrics Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Students', value: stats.totalStudents, className: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'Total Staff', value: stats.totalStaff, className: 'text-fuchsia-600 dark:text-fuchsia-400' },
          { label: 'Total Resolved Tokens', value: stats.totalResolved, className: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Total Pending Tokens', value: stats.totalPending, className: 'text-blue-600 dark:text-blue-400' },
        ].map((stat, i) => (
          <div key={i} className="p-6 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm">
            <div className="text-sm font-medium text-zinc-500 mb-1">{stat.label}</div>
            <div className={`text-3xl font-bold tracking-tight ${stat.className}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* TABS OVERLAY */}
      <div className="flex bg-zinc-100 dark:bg-zinc-900 rounded-lg p-1 mt-8 max-w-fit">
        <button 
          onClick={() => setActiveTab('metrics')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${activeTab === 'metrics' ? 'bg-white dark:bg-zinc-950 shadow-sm text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
        >
          System Metrics
        </button>
        <button 
          onClick={() => setActiveTab('students')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${activeTab === 'students' ? 'bg-white dark:bg-zinc-950 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
        >
          Students
        </button>
        <button 
          onClick={() => setActiveTab('staff')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${activeTab === 'staff' ? 'bg-white dark:bg-zinc-950 shadow-sm text-fuchsia-600 dark:text-fuchsia-400' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
        >
          Staff
        </button>
      </div>

      {activeTab === 'metrics' && (
        <AdminMetrics tokens={tokens} departments={departments} profiles={profiles} />
      )}

      {/* Users Table */}
      {activeTab !== 'metrics' && (
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm overflow-hidden">
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{activeTab === 'students' ? 'Student Directory' : 'Staff Directory'}</h2>
          <p className="text-sm text-zinc-500 mt-1">Manage account status or permanently delete users in this group.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-zinc-50 dark:bg-zinc-900/30 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 font-medium">
              <tr>
                <th className="px-6 py-4">Full Name</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {profiles.filter(p => p.role === (activeTab === 'students' ? 'student' : 'staff')).map(p => (
                <tr key={p.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative w-8 h-8 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0">
                        {p.avatar_url ? (
                          <Image
                            src={p.avatar_url}
                            alt=""
                            width={32}
                            height={32}
                            unoptimized
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-zinc-400 text-xs">
                            {p.full_name?.substring(0, 2).toUpperCase() || 'U'}
                          </div>
                        )}
                      </div>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">{p.full_name || 'Anonymous User'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${p.role === 'staff' ? 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/30 dark:text-fuchsia-400 dark:border-fuchsia-900' : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400 dark:border-indigo-900'}`}>
                      {p.role?.toUpperCase() || 'UNKNOWN'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 ${p.status === 'suspended' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${p.status === 'suspended' ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      <span className="font-medium capitalize">{p.status || 'Active'}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => handleStatusChange(p.id, p.status || 'active')}
                        disabled={loadingId === p.id}
                        className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                          p.status === 'suspended' 
                            ? 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-900/50 dark:hover:bg-emerald-950/30' 
                            : 'border-orange-200 text-orange-600 hover:bg-orange-50 dark:border-orange-900/50 dark:hover:bg-orange-950/30'
                        }`}
                        title={p.status === 'suspended' ? 'Reactivate User' : 'Suspend User'}
                      >
                        {loadingId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : p.status === 'suspended' ? <Power className="w-4 h-4" /> : <PowerOff className="w-4 h-4" />}
                      </button>
                      
                      <button
                        onClick={() => handleDelete(p.id)}
                        disabled={loadingId === 'del_'+p.id}
                        className="flex items-center justify-center w-8 h-8 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 transition-colors"
                        title="Delete User"
                      >
                        {loadingId === 'del_'+p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {profiles.filter(p => p.role === (activeTab === 'students' ? 'student' : 'staff')).length === 0 && (
            <div className="p-8 text-center text-zinc-500">No users found in this group.</div>
          )}
        </div>
      </div>
      )}
    </div>
  )
}
