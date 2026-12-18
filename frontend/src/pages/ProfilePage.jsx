import { useEffect, useState } from 'react'
import { Plus, Trash2, Save, User, DollarSign, PiggyBank, Shield } from 'lucide-react'
import { baselineAPI } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'

function fmt(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

export default function ProfilePage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [income, setIncome] = useState('')
  const [fixedExpenses, setFixedExpenses] = useState('')
  const [currentSavings, setCurrentSavings] = useState('')
  const [minimumBuffer, setMinimumBuffer] = useState('')
  const [commitments, setCommitments] = useState([])
  const [goals, setGoals] = useState([])

  useEffect(() => {
    baselineAPI.get()
      .then(data => {
        setIncome(String(data.monthly_income))
        setFixedExpenses(String(data.fixed_expenses))
        setCurrentSavings(String(data.current_savings))
        setMinimumBuffer(String(data.minimum_buffer))
        setCommitments(data.commitments || [])
        setGoals(data.savings_goals || [])
      })
      .catch(() => {/* no profile yet, start with blank form */})
      .finally(() => setLoading(false))
  }, [])

  const addCommitment = () =>
    setCommitments([...commitments, { name: '', amount: '', category: 'other' }])

  const removeCommitment = (i) =>
    setCommitments(commitments.filter((_, idx) => idx !== i))

  const updateCommitment = (i, field, value) => {
    const updated = [...commitments]
    updated[i] = { ...updated[i], [field]: value }
    setCommitments(updated)
  }

  const addGoal = () =>
    setGoals([...goals, { name: '', target_amount: '', current_amount: '', monthly_contribution: '' }])

  const removeGoal = (i) =>
    setGoals(goals.filter((_, idx) => idx !== i))

  const updateGoal = (i, field, value) => {
    const updated = [...goals]
    updated[i] = { ...updated[i], [field]: value }
    setGoals(updated)
  }

  const handleSave = async () => {
    setError('')
    setSuccess('')

    if (!income || isNaN(Number(income)) || Number(income) < 0)
      return setError('Enter a valid monthly income')
    if (isNaN(Number(fixedExpenses)) || Number(fixedExpenses) < 0)
      return setError('Fixed expenses must be a non-negative number')

    for (const c of commitments) {
      if (!c.name.trim()) return setError('All commitment names are required')
      if (!c.amount || isNaN(Number(c.amount)) || Number(c.amount) <= 0)
        return setError(`Enter a valid amount for commitment: ${c.name || 'unnamed'}`)
    }

    for (const g of goals) {
      if (!g.name.trim()) return setError('All goal names are required')
      if (!g.target_amount || isNaN(Number(g.target_amount)) || Number(g.target_amount) <= 0)
        return setError(`Enter a valid target for goal: ${g.name || 'unnamed'}`)
    }

    setSaving(true)
    try {
      await baselineAPI.save({
        monthly_income: Number(income),
        fixed_expenses: Number(fixedExpenses) || 0,
        current_savings: Number(currentSavings) || 0,
        minimum_buffer: Number(minimumBuffer) || 0,
        commitments: commitments.map(c => ({
          name: c.name,
          amount: Number(c.amount),
          category: c.category || 'other',
        })),
        savings_goals: goals.map(g => ({
          name: g.name,
          target_amount: Number(g.target_amount),
          current_amount: Number(g.current_amount) || 0,
          monthly_contribution: Number(g.monthly_contribution) || 0,
        })),
      })
      setSuccess('Financial profile saved successfully!')
    } catch (e) {
      setError(e.message || 'Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  }

  const totalExpenses = (Number(fixedExpenses) || 0) + commitments.reduce((s, c) => s + (Number(c.amount) || 0), 0)
  const surplus = (Number(income) || 0) - totalExpenses

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Financial Profile</h1>
          <p className="text-white/50 mt-1">Manage your income, expenses, and goals</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2 self-start sm:self-auto"
        >
          {saving ? <><Spinner size="sm" /> Saving...</> : <><Save className="w-4 h-4" /> Save Profile</>}
        </button>
      </div>

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      {/* Live preview */}
      {income && (
        <div className="card p-5 bg-gradient-to-br from-teal-500/10 to-navy-700">
          <div className="flex flex-wrap gap-6">
            <PreviewStat label="Income" value={fmt(income)} />
            <PreviewStat label="Total Expenses" value={fmt(totalExpenses)} />
            <PreviewStat label="Monthly Surplus" value={fmt(surplus)} highlight={surplus >= 0 ? 'green' : 'red'} />
          </div>
        </div>
      )}

      {/* Income & Expenses */}
      <Section title="Income & Fixed Expenses" icon={DollarSign}>
        <div className="grid sm:grid-cols-2 gap-5">
          <FormField label="Monthly Income (₹)" required>
            <input
              type="number"
              className="input-field"
              placeholder="e.g. 50000"
              value={income}
              onChange={e => setIncome(e.target.value)}
              min="0"
            />
          </FormField>
          <FormField label="Fixed Expenses (₹)" hint="Rent, utilities, food, etc.">
            <input
              type="number"
              className="input-field"
              placeholder="e.g. 15000"
              value={fixedExpenses}
              onChange={e => setFixedExpenses(e.target.value)}
              min="0"
            />
          </FormField>
        </div>
      </Section>

      {/* Savings */}
      <Section title="Savings & Buffer" icon={Shield}>
        <div className="grid sm:grid-cols-2 gap-5">
          <FormField label="Current Savings (₹)">
            <input
              type="number"
              className="input-field"
              placeholder="e.g. 100000"
              value={currentSavings}
              onChange={e => setCurrentSavings(e.target.value)}
              min="0"
            />
          </FormField>
          <FormField label="Minimum Safety Buffer (₹)" hint="Amount you never want to go below">
            <input
              type="number"
              className="input-field"
              placeholder="e.g. 20000"
              value={minimumBuffer}
              onChange={e => setMinimumBuffer(e.target.value)}
              min="0"
            />
          </FormField>
        </div>
      </Section>

      {/* Commitments */}
      <Section title="Recurring Commitments" icon={PiggyBank} subtitle="EMIs, subscriptions, and other monthly outflows">
        <div className="space-y-3 mb-4">
          {commitments.map((c, i) => (
            <div key={i} className="flex gap-3 items-start bg-navy-800 rounded-xl p-4">
              <div className="flex-1 grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  className="input-field"
                  placeholder="Name (e.g. Phone EMI)"
                  value={c.name}
                  onChange={e => updateCommitment(i, 'name', e.target.value)}
                />
                <input
                  type="number"
                  className="input-field"
                  placeholder="₹ Amount"
                  value={c.amount}
                  onChange={e => updateCommitment(i, 'amount', e.target.value)}
                  min="0"
                />
                <select
                  className="input-field"
                  value={c.category}
                  onChange={e => updateCommitment(i, 'category', e.target.value)}
                >
                  <option value="emi">EMI</option>
                  <option value="subscription">Subscription</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <button onClick={() => removeCommitment(i)} className="text-red-400/60 hover:text-red-400 mt-2 flex-shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <button onClick={addCommitment} className="btn-ghost flex items-center gap-1.5 text-sm">
          <Plus className="w-4 h-4" /> Add Commitment
        </button>
      </Section>

      {/* Savings Goals */}
      <Section title="Savings Goals" icon={PiggyBank} subtitle="Things you're saving up for">
        <div className="space-y-3 mb-4">
          {goals.map((g, i) => (
            <div key={i} className="bg-navy-800 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <input
                  type="text"
                  className="input-field flex-1"
                  placeholder="Goal name (e.g. New Laptop)"
                  value={g.name}
                  onChange={e => updateGoal(i, 'name', e.target.value)}
                />
                <button onClick={() => removeGoal(i)} className="text-red-400/60 hover:text-red-400 mt-3 flex-shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <FormField label="Target (₹)">
                  <input type="number" className="input-field" placeholder="e.g. 60000"
                    value={g.target_amount} onChange={e => updateGoal(i, 'target_amount', e.target.value)} min="0" />
                </FormField>
                <FormField label="Saved so far (₹)">
                  <input type="number" className="input-field" placeholder="e.g. 10000"
                    value={g.current_amount} onChange={e => updateGoal(i, 'current_amount', e.target.value)} min="0" />
                </FormField>
                <FormField label="Monthly contribution (₹)">
                  <input type="number" className="input-field" placeholder="e.g. 5000"
                    value={g.monthly_contribution} onChange={e => updateGoal(i, 'monthly_contribution', e.target.value)} min="0" />
                </FormField>
              </div>
            </div>
          ))}
        </div>
        <button onClick={addGoal} className="btn-ghost flex items-center gap-1.5 text-sm">
          <Plus className="w-4 h-4" /> Add Goal
        </button>
      </Section>

      {/* Save button bottom */}
      <div className="flex justify-end">
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          {saving ? <><Spinner size="sm" /> Saving...</> : <><Save className="w-4 h-4" /> Save All Changes</>}
        </button>
      </div>
    </div>
  )
}

function Section({ title, icon: Icon, subtitle, children }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-2 mb-5">
        <div className="w-8 h-8 rounded-lg bg-teal-500/20 flex items-center justify-center">
          <Icon className="w-4 h-4 text-teal-400" />
        </div>
        <div>
          <h2 className="font-semibold text-white">{title}</h2>
          {subtitle && <p className="text-xs text-white/40">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

function FormField({ label, hint, required, children }) {
  return (
    <div>
      <label className="label">
        {label} {required && <span className="text-red-400">*</span>}
        {hint && <span className="font-normal text-white/30 ml-1">— {hint}</span>}
      </label>
      {children}
    </div>
  )
}

function PreviewStat({ label, value, highlight }) {
  const color = highlight === 'green' ? 'text-green-400' : highlight === 'red' ? 'text-red-400' : 'text-white'
  return (
    <div>
      <p className="text-xs text-white/40">{label}</p>
      <p className={`text-lg font-bold ${color}`}>{value}</p>
    </div>
  )
}
