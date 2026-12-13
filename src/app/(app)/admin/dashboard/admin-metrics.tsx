'use client'

import React, { useMemo } from 'react'
import {
  AreaChart, Area,
  XAxis, YAxis,
  CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
  type PieLabelRenderProps,
} from 'recharts'
import { Clock, AlertTriangle, TrendingUp, Trophy, Users2, Percent } from 'lucide-react'
import type { DepartmentRecord, ProfileRecord, TokenRecord } from '@/types/database'

// ─── helpers ────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub, icon: Icon, color }: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; color: string
}) {
  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex items-start gap-4 shadow-sm">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">{label}</div>
        <div className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 leading-none">{value}</div>
        {sub && <div className="text-xs text-zinc-500 mt-1">{sub}</div>}
      </div>
    </div>
  )
}

const CHART_COLORS = ['#818cf8', '#34d399', '#f59e0b', '#f43f5e', '#a78bfa', '#38bdf8']

const PIE_RADIAN = Math.PI / 180
function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: PieLabelRenderProps) {
  const percentValue = typeof percent === 'number' ? percent : 0
  if (percentValue < 0.05) return null

  const cxValue = typeof cx === 'number' ? cx : 0
  const cyValue = typeof cy === 'number' ? cy : 0
  const innerValue = typeof innerRadius === 'number' ? innerRadius : 0
  const outerValue = typeof outerRadius === 'number' ? outerRadius : 0
  const midValue = typeof midAngle === 'number' ? midAngle : 0

  const radius = innerValue + (outerValue - innerValue) * 0.55
  const x = cxValue + radius * Math.cos(-midValue * PIE_RADIAN)
  const y = cyValue + radius * Math.sin(-midValue * PIE_RADIAN)
  return (
    <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
      {`${(percentValue * 100).toFixed(0)}%`}
    </text>
  )
}

// ─── component ──────────────────────────────────────────────────────────────

export function AdminMetrics({
  tokens,
  departments,
  profiles,
}: {
  tokens: TokenRecord[]
  departments: DepartmentRecord[]
  profiles: ProfileRecord[]
}) {

  // ── 1. Volume over time (existing chart) ──────────────────────────────────
  const chartData = useMemo(() => {
    const dailyStats: Record<string, { date: string; generated: number; resolved: number }> = {}
    tokens.forEach(t => {
      if (!t.joined_at) return
      const d = new Date(t.joined_at)
      const key = `${d.getMonth() + 1}/${d.getDate()}`
      if (!dailyStats[key]) dailyStats[key] = { date: key, generated: 0, resolved: 0 }
      dailyStats[key].generated += 1
      if (t.status === 'completed' || t.status === 'resolved') dailyStats[key].resolved += 1
    })
    return Object.values(dailyStats).sort((a, b) => {
      const [am, ad] = a.date.split('/').map(Number)
      const [bm, bd] = b.date.split('/').map(Number)
      return am !== bm ? am - bm : ad - bd
    })
  }, [tokens])

  // ── 2. Efficiency metrics ─────────────────────────────────────────────────
  const { staleCount, avgAgeHours, resolutionRate } = useMemo(() => {
    const now = Date.now()
    const STALE_THRESHOLD_MS = 48 * 60 * 60 * 1000 // 48 h
    const active = tokens.filter(t => ['waiting', 'called', 'snoozed'].includes(t.status || ''))
    const stale = active.filter(t => t.joined_at && (now - new Date(t.joined_at).getTime()) > STALE_THRESHOLD_MS)
    const avgAge = active.length
      ? active.reduce((s, t) => s + (t.joined_at ? now - new Date(t.joined_at).getTime() : 0), 0) / active.length / 3600000
      : 0
    const total = tokens.length
    const resolved = tokens.filter(t => ['completed', 'resolved'].includes(t.status || '')).length
    return {
      staleCount: stale.length,
      avgAgeHours: avgAge,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
    }
  }, [tokens])

  // ── 3. Status breakdown (donut) ───────────────────────────────────────────
  const statusData = useMemo(() => {
    const map: Record<string, number> = {}
    tokens.forEach(t => {
      const s = t.status || 'unknown'
      map[s] = (map[s] || 0) + 1
    })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [tokens])

  // ── 4. Tokens by department (pie) ─────────────────────────────────────────
  const deptData = useMemo(() => {
    const deptMap: Record<string, string> = {}
    departments.forEach(d => { deptMap[d.id] = d.name })
    const map: Record<string, number> = {}
    tokens.forEach(t => {
      const name = deptMap[t.department_id] || 'Unknown'
      map[name] = (map[name] || 0) + 1
    })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [tokens, departments])

  // ── 5. Staff workload (tokens per staff dept) ─────────────────────────────
  const staffWorkload = useMemo(() => {
    const staff = profiles.filter(p => p.role === 'staff')
    const deptMap: Record<string, string> = {}
    departments.forEach(d => { deptMap[d.id] = d.name })
    // count active tokens per dept
    const deptActiveTokens: Record<string, number> = {}
    tokens.filter(t => ['waiting', 'called', 'snoozed'].includes(t.status || '')).forEach(t => {
      deptActiveTokens[t.department_id] = (deptActiveTokens[t.department_id] || 0) + 1
    })
    return staff.map(s => ({
      name: s.full_name?.split(' ')[0] || 'Staff',
      dept: s.department_id ? (deptMap[s.department_id] || '—') : '—',
      active: s.department_id ? (deptActiveTokens[s.department_id] || 0) : 0,
    })).sort((a, b) => b.active - a.active)
  }, [profiles, tokens, departments])

  // ── 6. Top resolvers (completed tokens per dept ≈ staff) ──────────────────
  const topResolvers = useMemo(() => {
    const staff = profiles.filter(p => p.role === 'staff')
    const deptMap: Record<string, string> = {}
    departments.forEach(d => { deptMap[d.id] = d.name })
    const deptResolved: Record<string, number> = {}
    tokens.filter(t => ['completed', 'resolved'].includes(t.status || '')).forEach(t => {
      deptResolved[t.department_id] = (deptResolved[t.department_id] || 0) + 1
    })
    return staff
      .map(s => ({ name: s.full_name?.split(' ')[0] || 'Staff', resolved: s.department_id ? (deptResolved[s.department_id] || 0) : 0 }))
      .sort((a, b) => b.resolved - a.resolved)
      .slice(0, 3)
  }, [profiles, tokens, departments])

  // ── 7. Most frequent submitters ───────────────────────────────────────────
  const topSubmitters = useMemo(() => {
    const profileMap: Record<string, string> = {}
    profiles.filter(p => p.role === 'student').forEach(p => { profileMap[p.id] = p.full_name || 'Anonymous' })
    const map: Record<string, number> = {}
    tokens.forEach(t => { if (t.student_id) map[t.student_id] = (map[t.student_id] || 0) + 1 })
    return Object.entries(map)
      .map(([id, count]) => ({ name: profileMap[id] || 'Unknown', count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [tokens, profiles])

  const peakGeneration = chartData.reduce((max, d) => Math.max(max, d.generated), 0)

  return (
    <div className="space-y-8">

      {/* ── Section 1: Efficiency KPIs ───────────────────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest mb-3">Efficiency & Time Metrics</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Avg Queue Age"
            value={avgAgeHours < 1 ? `${Math.round(avgAgeHours * 60)}m` : `${avgAgeHours.toFixed(1)}h`}
            sub="Active tokens avg. wait time"
            icon={Clock}
            color="bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400"
          />
          <StatCard
            label="Stale Tokens (48h+)"
            value={staleCount}
            sub="Tokens sitting >48 hrs"
            icon={AlertTriangle}
            color={staleCount > 0 ? "bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400" : "bg-zinc-50 dark:bg-zinc-900 text-zinc-400"}
          />
          <StatCard
            label="Resolution Rate"
            value={`${resolutionRate}%`}
            sub="Completed ÷ total tokens"
            icon={Percent}
            color="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400"
          />
          <StatCard
            label="Peak Day Volume"
            value={peakGeneration}
            sub="Highest single-day tokens"
            icon={TrendingUp}
            color="bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400"
          />
        </div>
      </div>

      {/* ── Section 2: Volume chart + Status donut ──────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest mb-3">Volume & Status Distribution</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Area Chart */}
          <div className="md:col-span-2 bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Queue Trajectory</h3>
            <p className="text-xs text-zinc-500 mb-4">Token generation vs. completion over time</p>
            <div className="h-56">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="rGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#3f3f46" opacity={0.3} />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: 8 }} itemStyle={{ color: '#f4f4f5' }} />
                    <Legend iconType="circle" wrapperStyle={{ paddingTop: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="generated" name="Generated" stroke="#818cf8" strokeWidth={2} fillOpacity={1} fill="url(#cGrad)" />
                    <Area type="monotone" dataKey="resolved" name="Completed" stroke="#34d399" strokeWidth={2} fillOpacity={1} fill="url(#rGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-zinc-500 text-sm">No token data yet.</div>
              )}
            </div>
          </div>

          {/* Status donut */}
          <div className="bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Status Breakdown</h3>
            <p className="text-xs text-zinc-500 mb-2">Current queue snapshot</p>
            <div className="flex-1 flex items-center justify-center">
              {statusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" labelLine={false} label={PieLabel}>
                      {statusData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: 8 }} itemStyle={{ color: '#f4f4f5' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-zinc-500 text-sm">No data</div>
              )}
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {statusData.map((item, i) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="capitalize text-zinc-600 dark:text-zinc-400">{item.name}</span>
                  </div>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Section 3: Dept pie + Staff workload bar ────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest mb-3">Categorization & Staff Workload</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Tokens by Dept pie */}
          <div className="bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Tokens by Department</h3>
            <p className="text-xs text-zinc-500 mb-2">Where are tickets going?</p>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <ResponsiveContainer width={160} height={160}>
                <PieChart>
                  <Pie data={deptData} cx="50%" cy="50%" outerRadius={72} dataKey="value" labelLine={false} label={PieLabel}>
                    {deptData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: 8 }} itemStyle={{ color: '#f4f4f5' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2 w-full">
                {deptData.map((d, i) => {
                  const pct = tokens.length ? Math.round((d.value / tokens.length) * 100) : 0
                  return (
                    <div key={d.name}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="text-zinc-600 dark:text-zinc-400 truncate max-w-[130px]">{d.name}</span>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Staff workload bar */}
          <div className="bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Staff Workload Distribution</h3>
            <p className="text-xs text-zinc-500 mb-4">Active tokens in each staff member&apos;s department</p>
            {staffWorkload.length > 0 ? (
              <div className="space-y-3">
                {staffWorkload.map((s, i) => {
                  const max = staffWorkload[0].active || 1
                  return (
                    <div key={s.name + i}>
                      <div className="flex justify-between items-center mb-1 text-xs">
                        <div>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{s.name}</span>
                          <span className="ml-2 text-zinc-500 truncate">{s.dept}</span>
                        </div>
                        <span className="font-bold" style={{ color: CHART_COLORS[i % CHART_COLORS.length] }}>{s.active}</span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${(s.active / max) * 100}%`, background: CHART_COLORS[i % CHART_COLORS.length] }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-24 text-zinc-500 text-sm">No staff data.</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Section 4: Hall of Fame + Top Submitters ─────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest mb-3">People Insights</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Top Resolvers */}
          <div className="bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Top Resolvers</h3>
            </div>
            <p className="text-xs text-zinc-500 mb-4">Staff with most completed tokens in their department</p>
            {topResolvers.length > 0 ? (
              <div className="space-y-3">
                {topResolvers.map((r, i) => {
                  const medals = ['🥇', '🥈', '🥉']
                  return (
                    <div key={r.name + i} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-lg leading-none">{medals[i] || '🏅'}</span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100 text-sm">{r.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xl font-bold text-emerald-500">{r.resolved}</span>
                        <span className="text-xs text-zinc-500">resolved</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-16 text-zinc-500 text-sm">No staff data.</div>
            )}
          </div>

          {/* Most Frequent Submitters */}
          <div className="bg-white dark:bg-zinc-950 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Users2 className="w-4 h-4 text-indigo-500" />
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Frequent Submitters</h3>
            </div>
            <p className="text-xs text-zinc-500 mb-4">Students who submit the most tokens</p>
            {topSubmitters.length > 0 ? (
              <div className="space-y-3">
                {topSubmitters.map((s, i) => {
                  const max = topSubmitters[0].count || 1
                  return (
                    <div key={s.name + i}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">{s.name}</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">{s.count} tokens</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all duration-700"
                          style={{ width: `${(s.count / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-16 text-zinc-500 text-sm">No student data.</div>
            )}
          </div>
        </div>
      </div>

    </div>
  )
}
