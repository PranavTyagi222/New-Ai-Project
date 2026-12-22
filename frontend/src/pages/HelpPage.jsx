import { useState, useMemo } from 'react'
import {
  BookOpen, Search, RotateCcw, ChevronRight, ChevronDown,
  CheckCircle, SkipForward, Play,
} from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { useOnboarding } from '../contexts/OnboardingContext'
import { PageHeader, Badge } from '../components/ui'
import { TOUR_MODULES, MODULE_HELP } from '../onboarding/tourSteps'

function ModuleIcon({ iconName }) {
  const Icon = LucideIcons[iconName] || LucideIcons.HelpCircle
  return <Icon className="w-5 h-5" />
}

function AccordionItem({ question, answer }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-t border-white/10">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-left text-white/80 hover:text-white transition-colors"
      >
        <span>{question}</span>
        {open ? <ChevronDown className="w-4 h-4 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 flex-shrink-0" />}
      </button>
      {open && (
        <p className="px-4 pb-3 text-xs text-white/60 leading-relaxed">{answer}</p>
      )}
    </div>
  )
}

function ModuleCard({ moduleKey, meta, onStart, onRestart, completed, skipped }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="card">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-3 p-5 text-left hover:bg-white/5 transition-colors rounded-2xl"
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
          completed ? 'bg-green-500/20 text-green-400' : skipped ? 'bg-white/10 text-white/40' : 'bg-accent-blue/20 text-accent-cyan'
        }`}>
          <ModuleIcon iconName={meta.icon} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-white">{meta.label}</h3>
            {completed && <Badge kind="ok">Completed</Badge>}
            {skipped && !completed && <Badge kind="medium">Skipped</Badge>}
          </div>
          <p className="text-xs text-white/50 truncate mt-0.5">{meta.description}</p>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-white/40 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-white/40 flex-shrink-0" />}
      </button>

      {expanded && (
        <div className="px-5 pb-5 border-t border-white/10 pt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onStart(moduleKey)}
              className="btn-primary text-xs !px-4 !py-2 flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Start tutorial
            </button>
            {(completed || skipped) && (
              <button
                onClick={() => onRestart(moduleKey)}
                className="btn-secondary text-xs !px-4 !py-2 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restart
              </button>
            )}
          </div>

          {/* Tips */}
          <div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-wide mb-2">Tips</p>
            <ul className="space-y-1.5">
              {meta.tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-xs text-white/65">
                  <span className="text-accent-cyan mt-0.5">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Common mistakes */}
          <div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-wide mb-2">Common mistakes</p>
            <ul className="space-y-1.5">
              {meta.commonMistakes.map((m, i) => (
                <li key={i} className="flex gap-2 text-xs text-orange-300/80">
                  <span className="mt-0.5">⚠</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* FAQs */}
          <div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-wide mb-2">Frequently asked questions</p>
            <div className="card rounded-xl overflow-hidden">
              {meta.faqs.map((faq, i) => (
                <AccordionItem key={i} question={faq.q} answer={faq.a} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function HelpPage() {
  const {
    progress, startFullTour, startModuleTour, restartModuleTour,
    isModuleCompleted, isModuleSkipped, completedCount, resetAll,
  } = useOnboarding()

  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return TOUR_MODULES.filter(key => {
      if (!MODULE_HELP[key]) return false
      if (!q) return true
      const meta = MODULE_HELP[key]
      return (
        meta.label.toLowerCase().includes(q) ||
        meta.description.toLowerCase().includes(q)
      )
    })
  }, [search])

  const total = TOUR_MODULES.filter(k => MODULE_HELP[k]).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & Tutorials"
        subtitle="Searchable tutorial library — learn how every FinWise AI feature works"
        icon={BookOpen}
        actions={
          <div className="flex flex-wrap gap-2">
            <button onClick={startFullTour} className="btn-primary text-sm flex items-center gap-2">
              <Play className="w-4 h-4" /> Full guided tour
            </button>
            <button onClick={resetAll} className="btn-secondary text-sm flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Restart onboarding
            </button>
          </div>
        }
      />

      {/* Progress banner */}
      <div className="card p-5 bg-gradient-to-r from-accent-blue/10 to-accent-violet/10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">
              {completedCount} of {total} module tutorials completed
            </p>
            <p className="text-xs text-white/50 mt-0.5">
              {progress?.tour_completed
                ? 'You have completed the full guided tour. '
                : 'Start the full tour to visit every feature in sequence. '}
              Individual module tutorials can be relaunched at any time.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="text-sm font-bold text-accent-cyan">
              {Math.round((completedCount / total) * 100)}%
            </div>
            <div className="w-32 h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-accent-cyan rounded-full transition-all duration-500"
                style={{ width: `${Math.round((completedCount / total) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-3.5 w-4 h-4 text-white/30" />
        <input
          className="input-field !pl-9 w-full"
          placeholder="Search modules, topics or features…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          aria-label="Search tutorials"
        />
      </div>

      {/* Quick starts */}
      <div>
        <h2 className="text-sm font-semibold text-white/70 uppercase tracking-wide mb-3">Quick starts</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {TOUR_MODULES.filter(k => MODULE_HELP[k]).slice(0, 8).map(key => {
            const meta = MODULE_HELP[key]
            const done = isModuleCompleted(key)
            return (
              <button
                key={key}
                onClick={() => startModuleTour(key)}
                className="card card-hover p-3 text-left transition-colors hover:border-accent-cyan/40"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${done ? 'bg-green-500/20 text-green-400' : 'bg-accent-blue/20 text-accent-cyan'}`}>
                  <ModuleIcon iconName={meta.icon} />
                </div>
                <p className="text-xs font-semibold text-white leading-snug">{meta.label}</p>
                {done && <CheckCircle className="w-3 h-3 text-green-400 mt-1" />}
              </button>
            )
          })}
        </div>
      </div>

      {/* Module list */}
      <div>
        <h2 className="text-sm font-semibold text-white/70 uppercase tracking-wide mb-3">
          All modules {search && `· matching "${search}"`}
        </h2>
        {filtered.length === 0 ? (
          <p className="text-sm text-white/40 py-6 text-center">No modules match your search.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map(key => {
              const meta = MODULE_HELP[key]
              if (!meta) return null
              return (
                <ModuleCard
                  key={key}
                  moduleKey={key}
                  meta={meta}
                  completed={isModuleCompleted(key)}
                  skipped={isModuleSkipped(key)}
                  onStart={startModuleTour}
                  onRestart={restartModuleTour}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
