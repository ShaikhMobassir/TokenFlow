'use client'

import { useMemo } from 'react'

export function CampusMap({ waitCounts, departments, onDepartmentClick }: { waitCounts: Record<string, number>, departments: any[], onDepartmentClick: (deptId: string) => void }) {
  
  const getColor = (count: number) => {
    if (count === 0) return 'fill-zinc-200 dark:fill-zinc-800'
    if (count <= 2) return 'fill-emerald-500 dark:fill-emerald-400'
    if (count <= 5) return 'fill-amber-500 dark:fill-amber-400'
    return 'fill-rose-500 dark:fill-rose-500'
  }

  const deptMap: Record<string, any> = {}
  departments.forEach(d => {
    deptMap[d.name] = d
  })

  const getDeptColor = (name: string) => {
    const d = deptMap[name]
    if (!d || !d.is_active) return 'fill-zinc-100 dark:fill-zinc-900'
    const count = waitCounts[d.id] || 0
    return getColor(count)
  }

  return (
    <div className="w-full relative rounded-2xl border-2 border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950/50 p-2 sm:p-4">
      <svg 
        viewBox="0 0 400 300" 
        className="w-full h-auto max-h-[500px]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-zinc-200 dark:text-zinc-800" />
          </pattern>
        </defs>
        
        <rect width="100%" height="100%" fill="url(#grid)" />
        
        {/* Main Building - Admissions Office */}
        <g 
          onClick={() => deptMap['Admissions Office'] && onDepartmentClick(deptMap['Admissions Office'].id)}
          className="cursor-pointer transition-opacity duration-300 hover:opacity-80 group"
        >
          <rect x="30" y="40" width="140" height="160" rx="8" className={`${getDeptColor('Admissions Office')} transition-colors duration-500`} stroke="currentColor" strokeWidth="1" strokeOpacity="0.2" />
          <text x="100" y="115" textAnchor="middle" fill="currentColor" className="text-xs font-bold dark:text-zinc-900 group-hover:dark:text-zinc-950 pointer-events-none transition-colors">Admissions</text>
          <text x="100" y="130" textAnchor="middle" fill="currentColor" className="text-[9px] font-semibold dark:text-zinc-800 opacity-60 pointer-events-none">Main Building</text>
        </g>

        {/* Bursar Building - Scholarship Department */}
        <g 
          onClick={() => deptMap['Scholarship Department'] && onDepartmentClick(deptMap['Scholarship Department'].id)}
          className="cursor-pointer transition-opacity duration-300 hover:opacity-80 group"
        >
          <rect x="200" y="40" width="160" height="80" rx="8" className={`${getDeptColor('Scholarship Department')} transition-colors duration-500`} stroke="currentColor" strokeWidth="1" strokeOpacity="0.2" />
          <text x="280" y="75" textAnchor="middle" fill="currentColor" className="text-xs font-bold dark:text-zinc-900 group-hover:dark:text-zinc-950 pointer-events-none transition-colors">Scholarship</text>
          <text x="280" y="90" textAnchor="middle" fill="currentColor" className="text-[9px] font-semibold dark:text-zinc-800 opacity-60 pointer-events-none">Bursar Building</text>
        </g>

        {/* Library Basement - Exam Cell */}
        <g 
          onClick={() => deptMap['Exam Cell'] && onDepartmentClick(deptMap['Exam Cell'].id)}
          className="cursor-pointer transition-opacity duration-300 hover:opacity-80 group"
        >
          <rect x="200" y="135" width="160" height="110" rx="8" className={`${getDeptColor('Exam Cell')} transition-colors duration-500`} stroke="currentColor" strokeWidth="1" strokeOpacity="0.2" />
          <text x="280" y="185" textAnchor="middle" fill="currentColor" className="text-xs font-bold dark:text-zinc-900 group-hover:dark:text-zinc-950 pointer-events-none transition-colors">Exam Cell</text>
          <text x="280" y="200" textAnchor="middle" fill="currentColor" className="text-[9px] font-semibold dark:text-zinc-800 opacity-60 pointer-events-none">Library Basement</text>
        </g>

        {/* Pathways / Roads */}
        <path d="M 30 230 L 370 230" stroke="currentColor" strokeWidth="12" strokeLinecap="round" className="text-zinc-200 dark:text-zinc-800" fill="none" />
        <path d="M 185 40 L 185 230" stroke="currentColor" strokeWidth="12" strokeLinecap="round" className="text-zinc-200 dark:text-zinc-800" fill="none" />
      </svg>

      <div className="absolute top-4 right-4 bg-white/95 dark:bg-zinc-950/95 backdrop-blur text-[10px] font-medium p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col gap-2">
        <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800"></div> <span className="text-zinc-500">Empty</span></div>
        <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></div> <span className="text-zinc-700 dark:text-zinc-300">Fast (1-2)</span></div>
        <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-amber-400"></div> <span className="text-zinc-700 dark:text-zinc-300">Busy (3-5)</span></div>
        <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-rose-500"></div> <span className="text-zinc-700 dark:text-zinc-300">Full (6+)</span></div>
      </div>
    </div>
  )
}
