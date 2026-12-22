/**
 * FinWise AI — Tour Completion Screen
 * Shown after the user finishes the full guided tour.
 */
import { Link } from 'react-router-dom'
import { Trophy, ArrowRight, BookOpen, TrendingUp } from 'lucide-react'
import { TOUR_MODULES } from './tourSteps'

export default function CompletionModal({ progress, onClose }) {
  const completed = progress?.completed_modules?.length ?? 0
  const total = TOUR_MODULES.length

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-navy-950/85 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative card p-8 w-full max-w-lg animate-fade-up"
        style={{ background: 'linear-gradient(135deg,#0d1526 0%,#111c35 100%)', border: '1px solid rgba(45,212,191,0.4)' }}
      >
        {/* Trophy */}
        <div className="flex justify-center mb-5">
          <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-glow">
            <Trophy className="w-8 h-8 text-white" />
          </div>
        </div>

        <h2 className="text-2xl font-black text-white text-center mb-2">
          You're ready to take control of your finances!
        </h2>
        <p className="text-white/60 text-center text-sm leading-relaxed mb-6">
          You've completed the FinWise AI guided tour and are ready to start managing your financial future with confidence.
        </p>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: 'Modules completed', value: `${completed} / ${total}` },
            { label: 'Features explored', value: '14+' },
            { label: 'Status', value: 'Ready!' },
          ].map(s => (
            <div key={s.label} className="rounded-xl bg-white/5 py-3 text-center">
              <p className="text-lg font-bold text-teal-400">{s.value}</p>
              <p className="text-[11px] text-white/40">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Suggested next steps */}
        <div className="space-y-2 mb-6">
          <p className="text-xs font-semibold text-white/70 uppercase tracking-wide mb-2">Suggested next steps</p>
          {[
            ['Set up your financial profile', '/settings'],
            ['Add your bank and savings accounts', '/accounts'],
            ['Create your first monthly budget', '/budgets'],
            ['Run a purchase simulation', '/simulator'],
          ].map(([label, to]) => (
            <Link
              key={to}
              to={to}
              onClick={onClose}
              className="flex items-center justify-between rounded-xl bg-white/5 hover:bg-white/10 px-4 py-2.5 transition-colors"
            >
              <span className="text-sm text-white/80">{label}</span>
              <ArrowRight className="w-4 h-4 text-accent-cyan" />
            </Link>
          ))}
        </div>

        {/* Actions */}
        <div className="grid sm:grid-cols-2 gap-3">
          <Link
            to="/dashboard"
            onClick={onClose}
            className="btn-primary flex items-center justify-center gap-2"
          >
            <TrendingUp className="w-4 h-4" /> Go to Dashboard
          </Link>
          <Link
            to="/help"
            onClick={onClose}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <BookOpen className="w-4 h-4" /> Explore Tutorials
          </Link>
        </div>
      </div>
    </div>
  )
}
