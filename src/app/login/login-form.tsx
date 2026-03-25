'use client'

import { useState } from 'react'
import { login, signup } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleAuth = async (action: typeof login | typeof signup) => {
    setLoading(true)
    const formData = new FormData()
    formData.append('email', email)
    formData.append('password', password)
    formData.append('role', 'student')
    
    const result = await action(formData)
    setLoading(false)

    if (result?.error) {
      toast({
        variant: "destructive",
        title: "Authentication Failed",
        description: result.error
      })
    }
  }

  return (
    <Card className="w-full max-w-sm shadow-xl border-zinc-200 dark:border-zinc-800">
      <CardHeader className="text-center pb-8">
        <CardTitle className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Tokenflow</CardTitle>
        <CardDescription className="text-md">
          Digital queue management system
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-zinc-700 dark:text-zinc-300">College Email</Label>
          <Input 
            id="email" 
            type="email" 
            placeholder="student@college.edu" 
            className="h-12 bg-white dark:bg-zinc-900"
            required 
            onChange={(e) => setEmail(e.target.value)} 
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-zinc-700 dark:text-zinc-300">Password</Label>
          <Input 
            id="password" 
            type="password" 
            className="h-12 bg-white dark:bg-zinc-900"
            required 
            onChange={(e) => setPassword(e.target.value)} 
          />
        </div>
      </CardContent>
      <CardFooter className="flex flex-col space-y-3 pt-4">
        <Button onClick={() => handleAuth(login)} disabled={loading} className="w-full h-12 text-md font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg">
          {loading ? 'Processing...' : 'Sign In'}
        </Button>
        <Button onClick={() => handleAuth(signup)} variant="ghost" disabled={loading} className="w-full h-12 text-md text-zinc-600 dark:text-zinc-400">
          Create Student Account
        </Button>
      </CardFooter>
    </Card>
  )
}
