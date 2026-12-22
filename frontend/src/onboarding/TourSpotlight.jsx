/**
 * FinWise AI — Tour Spotlight Component
 *
 * Renders a full-screen overlay with a spotlight cut-out around the target
 * element, plus an intelligent tooltip card. Pure CSS + vanilla DOM — no
 * external tour library.
 *
 * Usage:
 *   Each page element that can be highlighted must have a data-tour attribute,
 *   e.g.  data-tour="dashboard-header"
 */
import { useEffect, useRef, useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, X, SkipForward, Zap } from 'lucide-react'

const PAD = 12   // spotlight padding around the element
const TOOLTIP_W = 360

function getRect(target) {
  if (!target) return null
  const el = document.querySelector(`[data-tour="${target}"]`)
  if (!el) return null
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const r = el.getBoundingClientRect()
  return {
    top: r.top + window.scrollY - PAD,
    left: r.left + window.scrollX - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
    centerX: r.left + r.width / 2,
    centerY: r.top + r.height / 2 + window.scrollY,
  }
}

function tooltipPosition(rect, placement, vw, vh) {
  if (!rect) return { top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }
  const margin = 18
  let top, left

  switch (placement) {
    case 'bottom':
      top = rect.top + rect.height + margin
      left = Math.max(margin, Math.min(rect.left + rect.width / 2 - TOOLTIP_W / 2, vw - TOOLTIP_W - margin))
      break
    case 'top':
      top = rect.top - margin
      left = Math.max(margin, Math.min(rect.left + rect.width / 2 - TOOLTIP_W / 2, vw - TOOLTIP_W - margin))
      break
    case 'left':
      top = Math.max(margin, rect.top + rect.height / 2 - 80)
      left = rect.left - TOOLTIP_W - margin
      if (left < margin) left = rect.left + rect.width + margin   // flip right
      break
    case 'right':
      top = Math.max(margin, rect.top + rect.height / 2 - 80)
      left = rect.left + rect.width + margin
      if (left + TOOLTIP_W > vw - margin) left = rect.left - TOOLTIP_W - margin  // flip left
      break
    case 'center':
    default:
      return { top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }
  }

  // Clamp within viewport
  top = Math.max(margin + window.scrollY, Math.min(top, window.scrollY + vh - 240))
  left = Math.max(margin, Math.min(left, vw - TOOLTIP_W - margin))
  return { top: `${top}px`, left: `${left}px` }
}

export default function TourSpotlight({
  step,
  stepIndex,
  totalSteps,
  onNext,
  onPrev,
  onSkip,
  onClose,
}) {
  const [rect, setRect] = useState(null)
  const rafRef = useRef(null)
  const [vw, setVw] = useState(window.innerWidth)
  const [vh, setVh] = useState(window.innerHeight)

  // Recompute rect when step changes or window resizes
  const computeRect = useCallback(() => {
    if (!step) return
    const r = getRect(step.target)
    setRect(r)
  }, [step])

  useEffect(() => {
    // Small delay to let the page render after navigation
    const t = setTimeout(computeRect, 350)
    return () => clearTimeout(t)
  }, [computeRect])

  useEffect(() => {
    const onResize = () => {
      setVw(window.innerWidth)
      setVh(window.innerHeight)
      computeRect()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [computeRect])

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') onNext()
      if (e.key === 'ArrowLeft') onPrev()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNext, onPrev, onClose])

  if (!step) return null

  const pct = Math.round(((stepIndex + 1) / totalSteps) * 100)
  const tooltipStyle = tooltipPosition(rect, step.placement || 'bottom', vw, vh)
  const noTarget = !rect

  // SVG mask: covers the viewport with a hole cut out around the target element
  const svgMask = rect ? (
    <svg
      style={{
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        zIndex: 9998, pointerEvents: 'none',
      }}
    >
      <defs>
        <mask id="spotlight-mask">
          <rect x="0" y="0" width="100%" height="100%" fill="white" />
          <rect
            x={rect.left - window.scrollX}
            y={rect.top - window.scrollY}
            width={rect.width}
            height={rect.height}
            rx="12"
            fill="black"
          />
        </mask>
      </defs>
      <rect
        x="0" y="0" width="100%" height="100%"
        fill="rgba(0,0,0,0.72)"
        mask="url(#spotlight-mask)"
      />
      {/* Spotlight border ring */}
      <rect
        x={rect.left - window.scrollX - 2}
        y={rect.top - window.scrollY - 2}
        width={rect.width + 4}
        height={rect.height + 4}
        rx="13"
        fill="none"
        stroke="rgba(34,211,238,0.9)"
        strokeWidth="2.5"
        strokeDasharray="6 3"
      />
    </svg>
  ) : (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
        zIndex: 9998, pointerEvents: 'none',
      }}
    />
  )

  return (
    <>
      {svgMask}

      {/* Clicking outside the tooltip advances / closes */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 9998, cursor: 'default' }}
        onClick={onClose}
        aria-hidden
      />

      {/* Tooltip card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Tour step ${stepIndex + 1} of ${totalSteps}: ${step.title}`}
        style={{
          position: 'absolute',
          zIndex: 9999,
          width: `${TOOLTIP_W}px`,
          maxWidth: 'calc(100vw - 32px)',
          ...tooltipStyle,
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up"
      >
        <div className="card p-5 shadow-glow" style={{ background: '#0f1729', border: '1px solid rgba(34,211,238,0.35)' }}>
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-accent-cyan/20 flex items-center justify-center flex-shrink-0">
                <Zap className="w-3.5 h-3.5 text-accent-cyan" />
              </div>
              <h3 className="text-sm font-bold text-white leading-snug">{step.title}</h3>
            </div>
            <button
              onClick={onClose}
              className="text-white/40 hover:text-white transition-colors flex-shrink-0"
              aria-label="Close tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <p className="text-xs text-white/70 leading-relaxed mb-4">{step.content}</p>

          {/* Activity hint */}
          {step.isActivity && (
            <div className="rounded-xl bg-accent-violet/15 border border-accent-violet/25 p-3 mb-4">
              <p className="text-[11px] text-accent-violet font-semibold uppercase tracking-wide mb-1">
                ✦ Hands-on activity
              </p>
              <p className="text-xs text-white/70 leading-relaxed">{step.activityHint}</p>
            </div>
          )}

          {/* Target-not-found fallback */}
          {noTarget && (
            <p className="text-[11px] text-orange-300/70 mb-3">
              The highlighted element is not visible on this page right now — navigate to {step.route} to see it in context.
            </p>
          )}

          {/* Progress bar */}
          <div className="h-1.5 bg-white/10 rounded-full mb-4 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-accent-blue to-accent-cyan rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={onSkip}
              className="text-white/40 hover:text-white/70 text-xs flex items-center gap-1 transition-colors"
              aria-label="Skip tour"
            >
              <SkipForward className="w-3.5 h-3.5" /> Skip tour
            </button>

            <span className="text-[11px] text-white/40">
              {stepIndex + 1} / {totalSteps}
            </span>

            <div className="flex gap-2">
              <button
                onClick={onPrev}
                disabled={stepIndex === 0}
                className="btn-secondary !px-3 !py-2 text-xs flex items-center gap-1 disabled:opacity-30"
                aria-label="Previous step"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onNext}
                className="btn-primary !px-4 !py-2 text-xs flex items-center gap-1.5"
                aria-label={stepIndex === totalSteps - 1 ? 'Finish tour' : 'Next step'}
              >
                {stepIndex === totalSteps - 1 ? 'Finish' : 'Next'}
                {stepIndex < totalSteps - 1 && <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
