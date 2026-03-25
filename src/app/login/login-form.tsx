'use client'

import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { login, signup } from './actions'
import { Loader2, Eye, EyeOff } from 'lucide-react'

export function LoginForm() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [staffCode, setStaffCode] = useState('')
  const [role, setRole] = useState<'student' | 'staff'>('student')
  const [deptId, setDeptId] = useState('')
  const [departments, setDepartments] = useState<any[]>([])
  
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  useEffect(() => {
    async function loadDepts() {
      const { data } = await supabase.from('departments').select('*').eq('is_active', true)
      if (data) {
        setDepartments(data)
        if (data.length > 0) setDeptId(data[0].id)
      }
    }
    if (role === 'staff' && departments.length === 0) loadDepts()
  }, [role, departments.length, supabase])

  const handleAuth = async (e: React.MouseEvent<HTMLButtonElement>, action: typeof login | typeof signup) => {
    e.preventDefault()
    if (!email || !password) {
      toast({ variant: "destructive", title: "Error", description: "Email and password are required." })
      return
    }

    if (!isLogin) {
      if (role === 'staff' && !deptId) {
        toast({ variant: "destructive", title: "Missing Field", description: "Please select a department to manage." })
        return
      }
      if (!fullName) {
        toast({ variant: "destructive", title: "Missing Field", description: "Full Name is required for registration." })
        return
      }
      if (role === 'staff' && !staffCode) {
        toast({ variant: "destructive", title: "Missing Field", description: "Staff Access Code is required." })
        return
      }
    }

    setLoading(true)
    const formData = new FormData()
    formData.append('email', email)
    formData.append('password', password)
    formData.append('role', role)
    
    if (!isLogin) {
      formData.append('fullName', fullName)
      formData.append('staffCode', staffCode)
      if (role === 'staff' && deptId) {
        formData.append('deptId', deptId)
      }
    }
    
    const result = await action(formData)
    setLoading(false)
    
    if (result?.error) {
      toast({ variant: "destructive", title: "Authentication Failed", description: result.error })
    }
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {isLogin ? 'Welcome back' : 'Create an account'}
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {isLogin ? 'Enter your details to sign in.' : 'Register to manage or join queues.'}
        </p>
      </div>

      <div className="flex p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
        <button 
          onClick={() => setRole('student')}
          className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${role === 'student' ? 'bg-white dark:bg-zinc-950 shadow-sm text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
        >
          Student
        </button>
        <button 
          onClick={() => setRole('staff')}
          className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${role === 'staff' ? 'bg-white dark:bg-zinc-950 shadow-sm text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
        >
          Staff
        </button>
      </div>

      <form className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Email Address</label>
          <input 
            id="email" 
            name="email"
            type="email" 
            value={email}
            className="w-full h-12 px-4 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required 
            onChange={(e) => setEmail(e.target.value)} 
          />
        </div>
        {!isLogin && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="fullName" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Full Name</label>
              <input 
                id="fullName" 
                name="fullName"
                type="text" 
                value={fullName}
                className="w-full h-12 px-4 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required 
                onChange={(e) => setFullName(e.target.value)} 
              />
            </div>
            {role === 'staff' && (
              <div className="space-y-2">
                <label htmlFor="staffCode" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Staff Access Code (Required)</label>
                <input 
                  id="staffCode" 
                  name="staffCode"
                  type="text" 
                  value={staffCode}
                  placeholder="e.g. QSWER"
                  className="w-full h-12 px-4 uppercase rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-zinc-400"
                  required={!isLogin && role === 'staff'} 
                  onChange={(e) => setStaffCode(e.target.value)} 
                />
              </div>
            )}
          </div>
        )}
        <div className="space-y-2 relative">
          <label htmlFor="password" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Password</label>
          <div className="relative">
            <input 
              id="password" 
              name="password"
              type={showPassword ? "text" : "password"} 
              value={password}
              className="w-full h-12 pl-4 pr-12 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required 
              onChange={(e) => setPassword(e.target.value)} 
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors focus:outline-none"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {!isLogin && role === 'staff' && (
          <div className="space-y-2">
            <label htmlFor="deptId" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Default Department</label>
            <select
              id="deptId"
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
              className="w-full h-12 px-4 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-none"
            >
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        )}

        <Button 
          className="w-full h-12 text-base font-semibold mt-4" 
          onClick={(e) => handleAuth(e, isLogin ? login : signup)}
          disabled={loading}
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin"/> : (isLogin ? 'Sign In' : 'Create Account')}
        </Button>
      </form>

      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        {isLogin ? "Don't have an account? " : "Already have an account? "}
        <button 
          onClick={() => setIsLogin(!isLogin)} 
          className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors"
        >
          {isLogin ? 'Sign up' : 'Sign in'}
        </button>
      </p>
    </div>
  )
}
