'use client'
import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, Input } from '@/components/ui'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res = await signIn('credentials', { email, password, callbackUrl: '/dashboard', redirect: false })
      const destination = res?.url ? new URL(res.url, window.location.origin).pathname : ''
      if (!res || !res.ok || res.error || destination === '/api/auth/signin') {
        setError(res?.error === 'CredentialsSignin' ? 'Invalid email or password' : 'Sign-in did not complete. Please try again.')
        setLoading(false)
        return
      }
      router.replace('/dashboard')
    } catch {
      setError('Unable to reach sign-in. Check your connection and try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-3">
            <span className="text-[var(--on-accent)] text-2xl font-bold">S</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Spendwise</h1>
          <p className="text-gray-500 text-sm mt-1">Your personal finance tracker</p>
        </div>

        <div className="bg-surface-card rounded-3xl p-6 shadow-sm border border-border">
          <h2 className="text-lg font-semibold mb-5 text-gray-900">Welcome back</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="demo@spendwise.app"
              autoComplete="email"
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" size="lg" loading={loading}>Sign In</Button>
          </form>

          <div className="mt-4 p-3 bg-surface-offset rounded-xl text-xs text-gray-600">
            <p className="font-medium mb-0.5">Demo credentials</p>
            <p>Email: demo@spendwise.app</p>
            <p>Password: demo1234</p>
          </div>

          <p className="text-center text-sm text-gray-500 mt-4">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="text-primary font-medium hover:underline">Register</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
