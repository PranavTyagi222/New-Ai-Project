/**
 * FinWise AI — Welcome Modal
 * Shown once to new users after their first registration and login.
 */
import { TrendingUp, Zap, ArrowRight, Clock } from 'lucide-react'
import { TOUR_STEPS } from './tourSteps'

export default function WelcomeModal({ onStartTour, onExplore, onLater }) {
  const stepCount = TOUR_STEPS.length
  const activityCount = TOUR_STEPS.filter(s => s.isActivity).length

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-navy-950/85 backdrop-blur-sm" />

      {/* Card */}
      <div
        className="relative card p-8 w-full max-w-lg animate-fade-up"
        style={{ background: 'linear-gradient(135deg,#0d1526 0%,#111c35 100%)', border: '1px solid rgba(34,211,238,0.3)' }}
      >
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-teal-400 to-accent-cyan rounded-2xl flex items-center justify-center shadow-glow">
            <TrendingUp className="w-8 h-8 text-navy-950" />
          </div>
        </div>

        {/* Heading */}
        <h1 className="text-2xl sm:text-3xl font-black text-white text-center mb-2">
          Welcome to FinWise AI!
        </h1>
        <p className="text-white/60 text-center text-sm leading-relaxed mb-6">
          Your personal AI-powered financial assistant. Let's take a quick tour and show you how to manage, understand and improve your financial life.
        </p>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: 'Tour steps', value: stepCount },
            { label: 'Activities', value: activityCount },
            { label: 'Est. time', value: '~8 min' },
          ].map(s => (
            <div key={s.label} className="rounded-xl bg-white/5 py-3 text-center">
              <p className="text-lg font-bold text-accent-cyan">{s.value}</p>
              <p className="text-[11px] text-white/40">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Feature chips */}
        <div className="flex flex-wrap gap-2 justify-center mb-6">
          {['Dashboard', 'Accounts', 'Digital Twin', 'AI Copilot', 'Automation', 'Risk Engine'].map(f => (
            <span key={f} className="text-xs rounded-full bg-accent-blue/15 text-accent-cyan border border-accent-cyan/20 px-3 py-1">
              {f}
            </span>
          ))}
        </div>

        <p className="text-[11px] text-white/35 text-center mb-6 flex items-center justify-center gap-1">
          <Clock className="w-3 h-3" /> This tour can be restarted anytime from Help &amp; Tutorials in the navigation.
        </p>

        {/* CTA buttons */}
        <div className="space-y-3">
          <button
            onClick={onStartTour}
            className="btn-primary w-full flex items-center justify-center gap-2"
            autoFocus
          >
            <Zap className="w-4 h-4" /> Start Guided Tour
          </button>
          <button
            onClick={onExplore}
            className="btn-secondary w-full flex items-center justify-center gap-2"
          >
            <ArrowRight className="w-4 h-4" /> Explore Yourself
          </button>
          <button
            onClick={onLater}
            className="btn-ghost w-full text-white/50 hover:text-white/70 text-sm"
          >
            Remind Me Later
          </button>
        </div>
      </div>
    </div>
  )
}
