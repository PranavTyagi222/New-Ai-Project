import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DollarSign, TrendingUp, Wallet, Target, Clock, AlertTriangle, ArrowRight, Plus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { baselineAPI, decisionsAPI } from '../services/api'
import StatCard from '../components/StatCard'
import Spinner from '../components/Spinner'
import AlertBanner from '../components/AlertBanner'

function fmt(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

function riskColor(risk) {
  const map = { low: 'text-green-400', medium: 'text-yellow-400', high: 'text-orange-400', very_high: 'text-red-400' }
  return map[risk] || 'text-white'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [baseline, setBaseline] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [bl, hist] = await Promise.allSettled([
          baselineAPI.get(),
          decisionsAPI.getHistory(),
        ])
        if (bl.status === 'fulfilled') setBaseline(bl.value)
        if (hist.status === 'fulfilled') setHistory(hist.value.slice(0, 5))
      } catch (e) {
        setError('Failed to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    )
  }

  const surplusColor = !baseline ? 'teal'
    : baseline.monthly_surplus < 0 ? 'red'
    : baseline.monthly_surplus < 5000 ? 'orange' : 'teal'

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Good morning, <span className="text-teal-400">{user?.name?.split(' ')[0]}</span> 👋
          </h1>
          <p className="text-white/50 mt-1">Here's your financial health overview</p>
        </div>
        <Link to="/simulator" className="btn-primary flex items-center gap-2 self-start sm:self-auto">
          <Plus className="w-4 h-4" /> New Simulation
        </Link>
      </div>

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      {/* No profile CTA */}
      {!baseline && !error && (
        <div className="card p-8 text-center bg-gradient-to-br from-teal-500/10 to-navy-700">
          <Target className="w-12 h-12 text-teal-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Set Up Your Financial Profile</h2>
          <p className="text-white/60 mb-6">Enter your income and expenses to unlock the full dashboard.</p>
          <Link to="/profile" className="btn-primary inline-block">Set Up Profile</Link>
        </div>
      )}

      {/* Stats */}
      {baseline && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard
            title="Monthly Income"
            value={fmt(baseline.monthly_income)}
            icon={DollarSign}
            color="teal"
          />
          <StatCard
            title="Total Expenses"
            value={fmt((baseline.fixed_expenses || 0) + (baseline.commitments?.reduce((s, c) => s + c.amount, 0) || 0))}
            subtitle={`Fixed: ${fmt(baseline.fixed_expenses)}`}
            icon={Wallet}
            color="orange"
          />
          <StatCard
            title="Monthly Surplus"
            value={fmt(baseline.monthly_surplus)}
            subtitle={baseline.monthly_surplus < 0 ? '⚠️ Deficit' : 'Available to spend/save'}
            icon={TrendingUp}
            color={surplusColor}
          />
          <StatCard
            title="Current Savings"
            value={fmt(baseline.current_savings)}
            subtitle={`Buffer: ${fmt(baseline.minimum_buffer)}`}
            icon={Target}
            color="green"
          />
        </div>
      )}

      {/* Savings Goals + History */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Goals */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-white">Savings Goals</h2>
            <Link to="/profile" className="text-teal-400 hover:text-teal-300 text-sm flex items-center gap-1">
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!baseline || baseline.savings_goals?.length === 0 ? (
            <EmptyState icon={Target} message="No savings goals yet" action={{ label: 'Add a Goal', to: '/profile' }} />
          ) : (
            <div className="space-y-4">
              {baseline.savings_goals.slice(0, 3).map((g) => {
                const pct = Math.min(100, ((g.current_amount / g.target_amount) * 100))
                return (
                  <div key={g.id}>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-sm font-medium text-white">{g.name}</span>
                      <span className="text-xs text-white/50">{fmt(g.current_amount)} / {fmt(g.target_amount)}</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-teal-400 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-white/40 mt-1">{pct.toFixed(0)}% complete</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Recent Simulations */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-white">Recent Decisions</h2>
            <Link to="/history" className="text-teal-400 hover:text-teal-300 text-sm flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {history.length === 0 ? (
            <EmptyState icon={Clock} message="No simulations yet" action={{ label: 'Run Simulator', to: '/simulator' }} />
          ) : (
            <div className="space-y-3">
              {history.map((h) => (
                <div key={h.id} className="flex items-center gap-3 p-3 rounded-xl bg-navy-800 hover:bg-navy-800/80">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white text-sm truncate">{h.item_name}</p>
                    <p className="text-xs text-white/40">{fmt(h.purchase_amount)} · {h.purchase_type}</p>
                  </div>
                  <DecisionBadge decision={h.final_decision} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Financial Health */}
      {baseline && (
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-5">Financial Health Indicators</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <HealthIndicator
              label="Savings Rate"
              value={baseline.monthly_income > 0
                ? `${((baseline.monthly_surplus / baseline.monthly_income) * 100).toFixed(0)}%`
                : 'N/A'}
              good={baseline.monthly_surplus / baseline.monthly_income >= 0.2}
              hint="20%+ is healthy"
            />
            <HealthIndicator
              label="Emergency Buffer"
              value={baseline.minimum_buffer > 0
                ? `${((baseline.current_savings / baseline.minimum_buffer) * 100).toFixed(0)}%`
                : 'N/A'}
              good={baseline.current_savings >= baseline.minimum_buffer}
              hint={`Min: ${fmt(baseline.minimum_buffer)}`}
            />
            <HealthIndicator
              label="Commitments Ratio"
              value={baseline.monthly_income > 0
                ? `${(((baseline.commitments?.reduce((s, c) => s + c.amount, 0) || 0) / baseline.monthly_income) * 100).toFixed(0)}%`
                : 'N/A'}
              good={(baseline.commitments?.reduce((s, c) => s + c.amount, 0) || 0) / baseline.monthly_income < 0.3}
              hint="Keep below 30%"
            />
          </div>
        </div>
      )}
    </div>
  )
}

function DecisionBadge({ decision }) {
  const map = {
    proceed: { label: 'Proceed', cls: 'bg-green-500/20 text-green-400' },
    delay: { label: 'Delay', cls: 'bg-yellow-500/20 text-yellow-400' },
    modify: { label: 'Modify', cls: 'bg-blue-500/20 text-blue-400' },
    skip: { label: 'Skip', cls: 'bg-red-500/20 text-red-400' },
  }
  const d = map[decision] || { label: decision || '—', cls: 'bg-white/10 text-white/50' }
  return <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${d.cls}`}>{d.label}</span>
}

function HealthIndicator({ label, value, good, hint }) {
  return (
    <div className="bg-navy-800 rounded-xl p-4">
      <p className="text-xs text-white/50 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${good ? 'text-green-400' : 'text-orange-400'}`}>{value}</p>
      <p className="text-xs text-white/30 mt-1">{hint}</p>
    </div>
  )
}

function EmptyState({ icon: Icon, message, action }) {
  return (
    <div className="text-center py-8">
      <Icon className="w-10 h-10 text-white/20 mx-auto mb-3" />
      <p className="text-white/40 text-sm mb-4">{message}</p>
      {action && (
        <Link to={action.to} className="text-teal-400 hover:text-teal-300 text-sm font-medium">
          {action.label} →
        </Link>
      )}
    </div>
  )
}
