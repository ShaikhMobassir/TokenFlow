'use client'

import { useState } from 'react'
import type { DepartmentRecord } from '@/types/database'

interface CampusMapProps {
  waitCounts: Record<string, number>
  departments: DepartmentRecord[]
  onDepartmentClick: (deptId: string) => void
}

const BUILDING_LAYOUT = [
  {
    deptKey: 'Admissions Office',
    label: 'Admissions',
    sub: 'Main Building',
    x: 6, y: 12, w: 34, h: 36,
  },
  {
    deptKey: 'Scholarship Department',
    label: 'Scholarship',
    sub: 'Bursar Building',
    x: 48, y: 8, w: 36, h: 26,
  },
  {
    deptKey: 'Exam Cell',
    label: 'Exam Cell',
    sub: 'Library Basement',
    x: 48, y: 46, w: 36, h: 30,
  },
]

function heatColor(count: number, isActive: boolean) {
  if (!isActive) return { bg: '#27272a', glow: 'transparent', label: '#52525b', badge: null }
  if (count === 0) return { bg: '#3f3f46', glow: '#71717a40', label: '#a1a1aa', badge: null }
  if (count <= 2)  return { bg: '#064e3b', glow: '#10b98160', label: '#6ee7b7', badge: { color: '#10b981', text: `${count} waiting` } }
  if (count <= 5)  return { bg: '#451a03', glow: '#f59e0b60', label: '#fcd34d', badge: { color: '#f59e0b', text: `${count} waiting` } }
  return              { bg: '#4c0519', glow: '#f43f5e80', label: '#fda4af', badge: { color: '#f43f5e', text: `${count} waiting` } }
}

export function CampusMap({ waitCounts, departments, onDepartmentClick }: CampusMapProps) {
  const [hovered, setHovered] = useState<string | null>(null)

  return (
    <div
      className="w-full relative rounded-3xl border border-zinc-800 overflow-hidden bg-zinc-950 shadow-2xl"
      style={{ minHeight: 320 }}
    >
      {/* Grid background */}
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.18 }} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#71717a" strokeWidth="0.5"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>

      {/* Map canvas */}
      <div className="relative w-full" style={{ paddingBottom: '56%' }}>
        <div className="absolute inset-0 p-2 sm:p-6">
          {/* Road lines */}
          <div className="absolute inset-0 p-2 sm:p-6 pointer-events-none">
            {/* Horizontal road */}
            <div style={{
              position: 'absolute', left: '5%', right: '5%',
              top: '50%', height: 6,
              background: 'linear-gradient(90deg, transparent, #3f3f46 10%, #3f3f46 90%, transparent)',
              borderRadius: 3, opacity: 0.6
            }} />
            {/* Vertical road */}
            <div style={{
              position: 'absolute', top: '5%', bottom: '5%',
              left: '44%', width: 6,
              background: 'linear-gradient(180deg, transparent, #3f3f46 10%, #3f3f46 90%, transparent)',
              borderRadius: 3, opacity: 0.6
            }} />
          </div>

          {/* Buildings */}
          {BUILDING_LAYOUT.map((b) => {
            const dept = departments.find((d) => d.name === b.deptKey) ?? { id: '', is_active: false }
            const count = dept.is_active ? (waitCounts[dept.id] ?? 0) : 0
            const { bg, glow, label, badge } = heatColor(count, Boolean(dept.is_active))
            const isHovered = hovered === b.deptKey
            const isClickable = dept.is_active && dept.id

            return (
              <div
                key={b.deptKey}
                onClick={() => isClickable && onDepartmentClick(dept.id)}
                onMouseEnter={() => setHovered(b.deptKey)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  position: 'absolute',
                  left: `${b.x}%`, top: `${b.y}%`,
                  width: `${b.w}%`, height: `${b.h}%`,
                  background: bg,
                  borderRadius: 10,
                  border: `1.5px solid ${isHovered ? label : '#3f3f46'}`,
                  boxShadow: isHovered ? `0 0 32px 4px ${glow}, inset 0 0 16px 0 ${glow}` : `0 0 12px 0 ${glow}`,
                  cursor: isClickable ? 'pointer' : 'default',
                  transition: 'all 0.3s cubic-bezier(0.4,0,0.2,1)',
                  transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  gap: 4, padding: '6px 4px',
                  zIndex: isHovered ? 10 : 1,
                  overflow: 'hidden',
                }}
              >
                {/* Pulse ring on hover */}
                {isHovered && badge && (
                  <div style={{
                    position: 'absolute', inset: -4,
                    borderRadius: 14,
                    border: `2px solid ${badge.color}`,
                    animation: 'pulse-ring 1.2s ease-out infinite',
                    opacity: 0.4,
                    pointerEvents: 'none',
                  }} />
                )}

                <span style={{
                  color: label, fontWeight: 700, fontSize: 'clamp(7px, 1.8vw, 12px)',
                  textAlign: 'center', lineHeight: 1.1,
                  textShadow: `0 0 8px ${label}`,
                  transition: 'color 0.3s',
                  wordBreak: 'break-word',
                  maxWidth: '100%'
                }}>
                  {b.label}
                </span>
                <span style={{
                  color: '#52525b', fontSize: 'clamp(6px, 1.1vw, 9px)',
                  textAlign: 'center', letterSpacing: '0.05em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%'
                }}>
                  {b.sub}
                </span>
                {badge && (
                  <span style={{
                    marginTop: 3, padding: '1px 6px',
                    borderRadius: 999,
                    background: `${badge.color}22`,
                    border: `1px solid ${badge.color}66`,
                    color: badge.color,
                    fontSize: 'clamp(6px, 1vw, 8px)',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    animation: 'pulse-badge 2s ease-in-out infinite',
                    whiteSpace: 'nowrap'
                  }}>
                    {badge.text}
                  </span>
                )}
              </div>
            )
          })}

          {/* Compass rose */}
          <div style={{
            position: 'absolute', bottom: 16, left: 16,
            color: '#52525b', fontSize: 10, fontWeight: 700,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
            opacity: 0.6,
          }}>
            <span style={{ color: '#a1a1aa' }}>N</span>
            <div style={{ width: 1, height: 14, background: '#52525b' }} />
            <div style={{ width: 14, height: 1, background: '#52525b', marginTop: -7 }} />
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="absolute top-2 right-2 sm:top-4 sm:right-4 bg-zinc-900/80 backdrop-blur-xl text-[9px] sm:text-xs font-semibold p-2 sm:p-3 rounded-2xl border border-zinc-800 shadow-2xl flex flex-col gap-1.5 sm:gap-2 pointer-events-none z-20">
        {[
          { color: '#71717a', label: 'Empty' },
          { color: '#10b981', label: 'Fast (1–2)' },
          { color: '#f59e0b', label: 'Busy (3–5)' },
          { color: '#f43f5e', label: 'Full (6+)' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-2">
            <div style={{
              width: 10, height: 10, borderRadius: '50%',
              background: color,
              boxShadow: `0 0 8px ${color}`,
            }} />
            <span className="text-zinc-400">{label}</span>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes pulse-ring {
          0%   { transform: scale(1); opacity: 0.4; }
          100% { transform: scale(1.08); opacity: 0; }
        }
        @keyframes pulse-badge {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.6; }
        }
      `}</style>
    </div>
  )
}
