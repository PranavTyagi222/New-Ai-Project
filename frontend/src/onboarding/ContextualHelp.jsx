/**
 * FinWise AI — Contextual Help Icon
 *
 * A small "?" icon that opens an inline tooltip explaining an individual
 * control. Add it next to any complicated field or feature.
 *
 * Usage:
 *   <ContextualHelp text="EMI uses the reducing-balance formula: P×r×(1+r)^n / ((1+r)^n − 1)" />
 *
 * For module-level inline help that opens the tour:
 *   <ModuleHelpButton module="simulator" />
 */
import { useState, useRef, useEffect } from 'react'
import { HelpCircle, BookOpen } from 'lucide-react'
import { useOnboarding } from '../contexts/OnboardingContext'

export function ContextualHelp({ text, title, placement = 'top' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }

  return (
    <div className="relative inline-flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="text-white/30 hover:text-accent-cyan transition-colors ml-1 flex-shrink-0"
        aria-label={title ? `Help: ${title}` : 'Help'}
        aria-expanded={open}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          className={`absolute z-50 w-64 card p-3 shadow-glow text-xs text-white/80 leading-relaxed animate-fade-up ${positions[placement]}`}
          style={{ background: '#0f1729', border: '1px solid rgba(34,211,238,0.3)' }}
          role="tooltip"
        >
          {title && <p className="font-semibold text-white mb-1">{title}</p>}
          <p>{text}</p>
        </div>
      )}
    </div>
  )
}

export function ModuleHelpButton({ module, label = 'Tutorial' }) {
  const { startModuleTour } = useOnboarding()

  return (
    <button
      type="button"
      onClick={() => startModuleTour(module)}
      className="flex items-center gap-1.5 text-xs text-accent-cyan/80 hover:text-accent-cyan transition-colors"
    >
      <BookOpen className="w-3.5 h-3.5" />
      {label}
    </button>
  )
}

export function HelpBadge({ module }) {
  const { startModuleTour } = useOnboarding()
  return (
    <button
      type="button"
      onClick={() => startModuleTour(module)}
      className="inline-flex items-center gap-1 text-[11px] rounded-full border border-accent-cyan/25 bg-accent-cyan/10 text-accent-cyan px-2.5 py-1 hover:bg-accent-cyan/20 transition-colors"
    >
      <HelpCircle className="w-3 h-3" /> How to use
    </button>
  )
}
