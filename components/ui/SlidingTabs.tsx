'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export type SlidingTabItem = { id: string; label: string; detail?: React.ReactNode }

export function SlidingIndicator({ index, count, className, shape = 'pill', inset = '0.5rem' }: { index: number; count: number; className?: string; shape?: 'pill' | 'rounded'; inset?: string }) {
  return <span aria-hidden className={cn('segmented-indicator absolute inset-y-1 left-1 shadow-sm', shape === 'pill' ? 'rounded-full' : 'rounded-xl', className)} style={{ width: `calc((100% - ${inset}) / ${count})`, transform: `translateX(${Math.max(0, index) * 100}%)` }} />
}

type SlidingTabsProps = {
  items: SlidingTabItem[]
  active: string
  onChange: (id: string) => void
  label: string
  /** Inverse is for dark, saturated surfaces such as the dashboard hero. */
  tone?: 'surface' | 'inverse'
  shape?: 'pill' | 'rounded'
  className?: string
}

/** Shared animated tab/switcher. Use for every compact, mutually exclusive view selector. */
export function SlidingTabs({ items, active, onChange, label, tone = 'surface', shape = 'pill', className }: SlidingTabsProps) {
  const index = Math.max(0, items.findIndex(item => item.id === active))
  const refs = React.useRef<Array<HTMLButtonElement | null>>([])
  const tablistId = React.useId()
  const selectedText = tone === 'inverse' ? 'text-[#17212b]' : 'text-gray-900'
  const unselectedText = tone === 'inverse' ? 'text-white/75 hover:text-white' : 'text-gray-600 hover:text-gray-900'
  const container = tone === 'inverse' ? 'bg-white/10' : 'bg-surface-offset'

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const keyToIndex: Record<string, number> = {
      ArrowRight: (currentIndex + 1) % items.length,
      ArrowLeft: (currentIndex - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }
    if (!(event.key in keyToIndex)) return
    event.preventDefault()
    const nextIndex = keyToIndex[event.key]
    onChange(items[nextIndex].id)
    refs.current[nextIndex]?.focus()
  }

  return <div role="tablist" aria-label={label} className={cn('relative isolate grid p-1', shape === 'pill' ? 'rounded-full' : 'rounded-2xl', container, className)} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
    <SlidingIndicator index={index} count={items.length} shape={shape} className={tone === 'inverse' ? 'bg-white' : 'bg-surface-card'} />
    {items.map((item, itemIndex) => <button
      key={item.id}
      ref={node => { refs.current[itemIndex] = node }}
      id={`${tablistId}-tab-${item.id}`}
      type="button"
      role="tab"
      aria-selected={active === item.id}
      tabIndex={active === item.id ? 0 : -1}
      onClick={() => onChange(item.id)}
      onKeyDown={event => onKeyDown(event, itemIndex)}
      className={cn('native-press relative z-10 flex min-h-10 min-w-0 flex-col items-center justify-center truncate px-2 text-xs font-semibold transition-colors', shape === 'pill' ? 'rounded-full' : 'min-h-11 rounded-xl', active === item.id ? selectedText : unselectedText)}
    >
      <span className="block max-w-full truncate">{item.label}</span>
      {item.detail !== undefined && <span className={cn('block max-w-full truncate text-[10px] font-normal', active === item.id ? 'opacity-70' : 'opacity-75')}>{item.detail}</span>}
    </button>)}
  </div>
}
