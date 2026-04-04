'use client'

import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { login, signup, requestPasswordReset, verifySignupOtp, verifyResetOtp } from './actions'
import { Loader2, Eye, EyeOff, ArrowLeft } from 'lucide-react'

export function LoginForm() {
  const [view, setView] = useState<'login' | 'signup' | 'forgot_password' | 'otp_signup' | 'otp_reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [staffCode, setStaffCode] = useState('')
  const [role, setRole] = useState<'student' | 'staff' | 'admin'>('student')
  const [deptId, setDeptId] = useState('')
  const [departments, setDepartments] = useState<any[]>([])
  
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  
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

  const handleAuth = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()

    if (!email) {
      toast({ variant: "destructive", title: "Error", description: "Email is required." })
      return
    }

    if (view === 'login' && !password) return toast({ variant: "destructive", title: "Error", description: "Password is required." })
    if (view === 'forgot_password') {
      setLoading(true)
      const formData = new FormData(); formData.append('email', email)
      const res = await requestPasswordReset(formData)
      setLoading(false)
      if (res?.error) return toast({ variant: "destructive", title: "Error", description: res.error })
      toast({ title: "Success", description: "Recovery code sent to your email!" })
      setView('otp_reset')
      return;
    }
    
    if (view === 'otp_reset') {
      if (!otp || !newPassword) return toast({ variant: "destructive", title: "Error", description: "OTP and new password are required." })
      setLoading(true)
      const formData = new FormData(); 
      formData.append('email', email); formData.append('otp', otp); formData.append('newPassword', newPassword);
      const res = await verifyResetOtp(formData)
      setLoading(false)
      if (res?.error) return toast({ variant: "destructive", title: "Verification Failed", description: res.error })
      return;
    }

    if (view === 'otp_signup') {
      if (!otp) return toast({ variant: "destructive", title: "Error", description: "Verification code is required." })
      setLoading(true)
      const formData = new FormData(); 
      formData.append('email', email); formData.append('otp', otp);
      formData.append('role', role); formData.append('fullName', fullName); formData.append('staffCode', staffCode);
      if (role === 'staff' && deptId) formData.append('deptId', deptId);
      const res = await verifySignupOtp(formData)
      setLoading(false)
      if (res?.error) return toast({ variant: "destructive", title: "Verification Failed", description: res.error })
      return;
    }

    if (view === 'signup') {
      if (role === 'staff' && !deptId) return toast({ variant: "destructive", title: "Missing Field", description: "Please select a department to manage." })
      if (!fullName) return toast({ variant: "destructive", title: "Missing Field", description: "Full Name is required for registration." })
      if (role === 'staff' && !staffCode) return toast({ variant: "destructive", title: "Missing Field", description: "Staff Access Code is required." })
    }

    setLoading(true)
    const formData = new FormData()
    formData.append('email', email)
    formData.append('password', password)
    formData.append('role', role)
    
    if (view === 'signup') {
      formData.append('fullName', fullName)
      formData.append('staffCode', staffCode)
      if (role === 'staff' && deptId) {
        formData.append('deptId', deptId)
      }
    }
    
    const action = view === 'login' ? login : signup
    const result = await action(formData) as any
    
    if (result?.override_url) {
      toast({ title: 'Supreme Override Accepted', description: 'Teleporting to dashboard...' })
      window.location.href = result.override_url
      return
    }

    setLoading(false)
    
    if (result?.error) {
      toast({ variant: "destructive", title: "Authentication Failed", description: result.error })
    } else if (result?.requires_otp) {
      toast({ title: "Check Email", description: "Verification code sent to your email!" })
      setView('otp_signup')
    }
  }

  const getTitle = () => {
    switch (view) {
      case 'login': return 'Welcome back'
      case 'signup': return 'Create an account'
      case 'forgot_password': return 'Reset password'
      case 'otp_signup':
      case 'otp_reset': return 'Check your email'
    }
  }

  const getSubtitle = () => {
    switch (view) {
      case 'login': return 'Enter your details to sign in.'
      case 'signup': return 'Register to manage or join queues.'
      case 'forgot_password': return 'Enter your email to receive a recovery code.'
      case 'otp_signup': return 'Enter the 6-digit code sent to your email to verify your account.'
      case 'otp_reset': return 'Enter the recovery code and your new password.'
    }
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="text-center relative">
        {view !== 'login' && view !== 'signup' && (
          <button onClick={() => setView('login')} className="absolute left-0 top-1.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300">
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {role === 'admin' ? 'Supreme Override' : getTitle()}
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {role === 'admin' ? 'Authorized personnel access only.' : getSubtitle()}
        </p>
      </div>

      {(view === 'login' || view === 'signup') && (
        <div className="flex p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
          <button 
            onClick={() => { setRole('student'); setView('login'); }}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${role === 'student' ? 'bg-white dark:bg-zinc-950 shadow-sm text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
          >
            Student
          </button>
          <button 
            onClick={() => { setRole('staff'); setView('login'); }}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${role === 'staff' ? 'bg-white dark:bg-zinc-950 shadow-sm text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
          >
            Staff
          </button>
          <button 
            onClick={() => { setRole('admin'); setView('login'); }}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${role === 'admin' ? 'bg-white dark:bg-zinc-950 shadow-sm text-red-600 dark:text-red-500' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
          >
            Admin
          </button>
        </div>
      )}

      <form className="space-y-4">
        {(view !== 'otp_signup' && view !== 'otp_reset') && (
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
        )}
        
        {view === 'signup' && (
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
                  required 
                  onChange={(e) => setStaffCode(e.target.value)} 
                />
              </div>
            )}
            {role === 'staff' && (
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
          </div>
        )}

        {(view === 'login' || view === 'signup') && (
          <div className="space-y-2 relative">
            <div className="flex justify-between items-center">
              <label htmlFor="password" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Password</label>
              {view === 'login' && role !== 'admin' && (
                <button type="button" onClick={() => setView('forgot_password')} className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 transition-colors">
                  Forgot password?
                </button>
              )}
            </div>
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
        )}

        {(view === 'otp_signup' || view === 'otp_reset') && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="otp" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Verification Code</label>
              <input 
                id="otp" 
                name="otp"
                type="text" 
                placeholder="000000"
                value={otp}
                className="w-full h-12 px-4 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono tracking-widest text-center text-lg"
                required 
                onChange={(e) => setOtp(e.target.value)} 
              />
            </div>
            
            {view === 'otp_reset' && (
               <div className="space-y-2 relative">
                 <label htmlFor="newPassword" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">New Password</label>
                 <div className="relative">
                   <input 
                     id="newPassword" 
                     name="newPassword"
                     type={showPassword ? "text" : "password"} 
                     value={newPassword}
                     className="w-full h-12 pl-4 pr-12 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                     required 
                     onChange={(e) => setNewPassword(e.target.value)} 
                   />
                 </div>
               </div>
            )}
          </div>
        )}

        <Button 
          className="w-full h-12 text-base font-semibold mt-4" 
          onClick={handleAuth}
          disabled={loading}
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin"/> : 
            (view === 'login' ? 'Sign In' : 
             view === 'signup' ? 'Create Account' : 
             view === 'forgot_password' ? 'Send Recovery Code' :
             view === 'otp_signup' ? 'Verify & Finish' :
             view === 'otp_reset' ? 'Reset Password' : 'Submit')}
        </Button>
      </form>

      {(view === 'login' || view === 'signup') && role !== 'admin' && (
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
          {view === 'login' ? "Don't have an account? " : "Already have an account? "}
          <button 
            onClick={() => setView(view === 'login' ? 'signup' : 'login')} 
            className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors"
          >
            {view === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      )}
    </div>
  )
}
