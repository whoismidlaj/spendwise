'use client'
import { cn } from '@/lib/utils'
import React, { ButtonHTMLAttributes } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export function Button({
  variant = 'primary', size = 'md', loading, className, children, disabled, ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'native-press inline-flex select-none items-center justify-center gap-1.5 rounded-xl font-medium tracking-[-.01em] transition-[transform,background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-50',
        variant === 'primary' && 'bg-primary text-[var(--on-accent)] shadow-sm hover:bg-primary-hover hover:shadow-md active:shadow-none',
        variant === 'outline' && 'border border-border bg-surface-card text-gray-700 shadow-sm hover:bg-surface-offset',
        variant === 'ghost' && 'bg-transparent text-gray-600 hover:bg-surface-offset hover:text-gray-900',
        variant === 'danger' && 'bg-danger text-[var(--on-danger)] shadow-sm hover:brightness-95 active:shadow-none',
        size === 'sm' && 'min-h-9 px-2.5 text-xs',
        size === 'md' && 'min-h-10 px-3 text-[13px]',
        size === 'lg' && 'min-h-11 w-full px-4 text-sm',
        className
      )}
      {...props}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          {children}
        </span>
      ) : children}
    </button>
  )
}
