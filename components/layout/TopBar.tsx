'use client'
import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { Settings, Moon, Sun, LogOut, Menu, X, MessageCircle } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { drawerNavigation } from './navigation'

interface TopBarProps {
  title: string
}

export function TopBar({ title }: TopBarProps) {
  const { data: session } = useSession()
  const { theme, setTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuMounted, setMenuMounted] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (menuOpen) setMenuMounted(true)
    else if (menuMounted) {
      const timeout = window.setTimeout(() => setMenuMounted(false), 300)
      return () => window.clearTimeout(timeout)
    }
  }, [menuOpen, menuMounted])

  const closeMenu = () => setMenuOpen(false)

  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!menuOpen) return
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const initials = session?.user?.name
    ? session.user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : session?.user?.email?.[0].toUpperCase() ?? 'U'

  return (
    <header className={cn("fixed inset-x-0 top-0 border-b border-border/80 bg-surface/90 shadow-[0_4px_20px_rgba(15,23,42,0.025)] backdrop-blur-2xl", menuOpen ? "z-[200]" : "z-40")}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            ref={menuButton}
            onClick={() => setMenuOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-2xl text-gray-600 transition-all hover:bg-surface-offset hover:text-gray-900 active:scale-95"
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
          <h1 className="truncate text-[17px] font-semibold tracking-tight text-gray-900">{title}</h1>
        </div>
        
        <div className="flex items-center gap-1">
          {title !== 'Ask Spendwise' && <Link href="/ask" aria-label="Ask Spendwise" className="flex h-10 w-10 items-center justify-center rounded-2xl text-gray-600 transition-colors hover:bg-primary-light hover:text-primary"><MessageCircle size={19} aria-hidden /></Link>}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface-offset text-gray-600 transition-colors hover:bg-primary-light hover:text-primary"
            aria-label="Toggle theme"
          >
            {mounted ? (theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />) : <div className="w-[18px] h-[18px]" />}
          </button>
        </div>
      </div>

      {mounted && menuMounted && createPortal(<div className={`fixed inset-0 z-[9999] ${menuOpen ? 'drawer-backdrop-in' : 'drawer-backdrop-out'}`}>
        <button type="button" aria-label="Close navigation menu" className="absolute inset-0 h-full w-full cursor-default bg-slate-950/45 backdrop-blur-[2px]" onClick={closeMenu} />
        <div role="dialog" aria-modal="true" aria-label="Navigation menu" className={`absolute inset-y-0 left-0 flex w-[min(21rem,calc(100vw-2.5rem))] flex-col overflow-y-auto rounded-r-[2rem] border-r border-border bg-surface-card shadow-[20px_0_80px_rgba(0,0,0,.20)] ${menuOpen ? 'drawer-enter' : 'drawer-exit'}`} style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="relative flex flex-col items-center border-b border-border bg-primary-light p-6 pt-10 text-center">
            <button
              ref={closeButton}
              onClick={closeMenu}
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-gray-600 transition-colors hover:bg-surface-offset hover:text-gray-900"
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
            <div className="w-16 h-16 rounded-full bg-primary text-[var(--on-accent)] flex items-center justify-center text-2xl font-bold mb-3 shadow-md">
              {initials}
            </div>
            <h3 className="font-bold text-gray-900 text-base">
              {session?.user?.name || 'Spendwise User'}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-full">
              {session?.user?.email}
            </p>
          </div>

          <div className="flex-1 space-y-1 px-3 py-5">
            <div className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
              Navigation
            </div>
            {drawerNavigation.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={closeMenu}
                className="flex min-h-[44px] items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-gray-700 hover:bg-surface-offset transition-colors"
              >
                <Icon size={19} aria-hidden />
                {label}
              </Link>
            ))}
          </div>

          <div className="space-y-2 border-t border-border bg-surface-offset p-4">
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/20 bg-danger/10 px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger/15"
            >
              <LogOut size={16} />
              Sign Out
            </button>
            <p className="pt-1 text-center text-[10px] text-gray-500">
              Spendwise App v1.0.0
            </p>
          </div>
        </div>
      </div>, document.body)}
    </header>
  )
}
