import { useState } from 'react'
import { Calculator, TrendingUp, AlertCircle, ChevronDown, Sparkles, CheckCircle } from 'lucide-react'
import { decisionsAPI } from '../services/api'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'

function fmt(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

const RISK_LABELS = {
  low: { label: 'Low Risk', cls: 'badge-low' },
  medium: { label: 'Medium Risk', cls: 'badge-medium' },
  high: { label: 'High Risk', cls: 'badge-high' },
  very_high: { label: 'Very High Risk', cls: 'badge-very_high' },
}

export default function SimulatorPage() {
  const [itemName, setItemName] = useState('')
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('upfront')
  const [emiTenure, setEmiTenure] = useState('12')
  const [interestRate, setInterestRate] = useState('0')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [savingDecision, setSavingDecision] = useState(false)
  const [savedDecision, setSavedDecision] = useState('')
  const [decisionSaved, setDecisionSaved] = useState(false)

  const handleSimulate = async (e) => {
    e.preventDefault()
    setError('')
    setResult(null)
    setDecisionSaved(false)

    if (!itemName.trim()) return setError('Item name is required')
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0)
      return setError('Enter a valid purchase amount')
    if (type === 'emi') {
      if (!emiTenure || Number(emiTenure) < 1)
        return setError('EMI tenure must be at least 1 month')
      if (isNaN(Number(interestRate)) || Number(interestRate) < 0)
        return setError('Interest rate must be 0 or positive')
    }

    setLoading(true)
    try {
      const payload = {
        item_name: itemName.trim(),
        purchase_amount: Number(amount),
        purchase_type: type,
      }
      if (type === 'emi') {
        payload.emi_tenure = Number(emiTenure)
        payload.interest_rate = Number(interestRate)
      }
      const data = await decisionsAPI.simulate(payload)
      setResult(data)
    } catch (e) {
      setError(e.message || 'Simulation failed. Make sure your financial profile is set up.')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveDecision = async () => {
    if (!result || !savedDecision) return
    setSavingDecision(true)
    try {
      await decisionsAPI.logDecision({
        item_name: result.item_name,
        purchase_amount: result.purchase_amount,
        purchase_type: result.purchase_type,
        emi_tenure: result.emi_tenure,
        interest_rate: result.interest_rate,
        final_decision: savedDecision,
        ai_explanation: result.ai_explanation,
        simulation_result: JSON.stringify(result.scenarios),
      })
      setDecisionSaved(true)
    } catch (e) {
      setError('Failed to save decision: ' + e.message)
    } finally {
      setSavingDecision(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Purchase Simulator</h1>
        <p className="text-white/50 mt-1">Analyze any purchase before spending</p>
      </div>

      {/* Form */}
      <div className="card p-6">
        <form onSubmit={handleSimulate} className="space-y-5">
          <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="label">Item Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. iPhone 15, Laptop, Gym membership"
                value={itemName}
                onChange={e => setItemName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Purchase Amount (₹)</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 50000"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                min="1"
              />
            </div>
          </div>

          <div>
            <label className="label">Payment Type</label>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { val: 'upfront', label: 'Upfront Payment', desc: 'Pay full amount now' },
                { val: 'emi', label: 'EMI Plan', desc: 'Pay in installments' },
                { val: 'subscription', label: 'Subscription', desc: 'Recurring monthly' },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setType(opt.val)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    type === opt.val
                      ? 'border-teal-500 bg-teal-500/15 text-white'
                      : 'border-white/10 bg-navy-800 text-white/60 hover:border-white/30'
                  }`}
                >
                  <p className="font-medium text-sm">{opt.label}</p>
                  <p className="text-xs opacity-60 mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {type === 'emi' && (
            <div className="grid sm:grid-cols-2 gap-5 p-4 rounded-xl bg-navy-800">
              <div>
                <label className="label">EMI Tenure (months)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="e.g. 12"
                  value={emiTenure}
                  onChange={e => setEmiTenure(e.target.value)}
                  min="1"
                  max="84"
                />
              </div>
              <div>
                <label className="label">Annual Interest Rate (% per year)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="0 for no-cost EMI"
                  value={interestRate}
                  onChange={e => setInterestRate(e.target.value)}
                  min="0"
                  max="100"
                  step="0.1"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <><Spinner size="sm" /> Analyzing...</> : <><Calculator className="w-4 h-4" /> Run Simulation</>}
          </button>
        </form>
      </div>

      {/* Results */}
      {result && <SimulationResult result={result} savedDecision={savedDecision} setSavedDecision={setSavedDecision} onSave={handleSaveDecision} saving={savingDecision} saved={decisionSaved} />}
    </div>
  )
}

function SimulationResult({ result, savedDecision, setSavedDecision, onSave, saving, saved }) {
  const [showProjection, setShowProjection] = useState(false)

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <div className="card p-5 bg-gradient-to-br from-teal-500/15 to-navy-700">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-xs text-white/50">Recommended</p>
            <p className="text-xl font-bold text-teal-400">{result.recommended_scenario}</p>
          </div>
          <div>
            <p className="text-xs text-white/50">Base Surplus</p>
            <p className="text-xl font-bold text-white">{fmt(result.base_surplus)}/mo</p>
          </div>
          <div>
            <p className="text-xs text-white/50">Purchase</p>
            <p className="text-xl font-bold text-white">{fmt(result.purchase_amount)}</p>
          </div>
        </div>
      </div>

      {/* Scenarios */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4">Scenario Comparison</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {result.scenarios.map((s, i) => (
            <ScenarioCard key={i} scenario={s} isRecommended={s.name === result.recommended_scenario} />
          ))}
        </div>
      </div>

      {/* AI Explanation */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-teal-400" />
          <h2 className="text-lg font-semibold text-white">Financial Analysis</h2>
          {!result.is_ai_generated && (
            <span className="text-xs bg-white/10 text-white/50 px-2 py-0.5 rounded-full">Offline Analysis</span>
          )}
        </div>
        <div className="prose prose-invert prose-sm max-w-none">
          {result.ai_explanation.split('\n').map((line, i) => (
            <p key={i} className={`text-white/80 text-sm leading-relaxed ${line.startsWith('**') || line.startsWith('#') ? 'font-semibold text-white' : ''}`}>
              {line || <br />}
            </p>
          ))}
        </div>
      </div>

      {/* Projection toggle */}
      <div className="card p-5">
        <button
          onClick={() => setShowProjection(!showProjection)}
          className="flex items-center justify-between w-full text-left"
        >
          <span className="font-medium text-white">6-Month Savings Projection</span>
          <ChevronDown className={`w-5 h-5 text-white/50 transition-transform ${showProjection ? 'rotate-180' : ''}`} />
        </button>
        {showProjection && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/40 border-b border-white/10">
                  <th className="text-left py-2">Month</th>
                  <th className="text-right py-2">Monthly Surplus</th>
                  <th className="text-right py-2">Cumulative Savings</th>
                </tr>
              </thead>
              <tbody>
                {result.projection_months.map((p, i) => (
                  <tr key={i} className="border-b border-white/5 text-white/80">
                    <td className="py-2">Month {p.month}</td>
                    <td className={`text-right py-2 ${p.monthly_surplus < 0 ? 'text-red-400' : 'text-green-400'}`}>
                      {fmt(p.monthly_surplus)}
                    </td>
                    <td className="text-right py-2">{fmt(p.cumulative_savings)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Decision */}
      {!saved ? (
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Record Your Decision</h2>
          <div className="grid sm:grid-cols-4 gap-3 mb-4">
            {[
              { val: 'proceed', label: 'Proceed', color: 'green' },
              { val: 'modify', label: 'Modify Plan', color: 'blue' },
              { val: 'delay', label: 'Delay', color: 'yellow' },
              { val: 'skip', label: 'Skip', color: 'red' },
            ].map(opt => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setSavedDecision(opt.val)}
                className={`py-3 rounded-xl border font-medium text-sm transition-all ${
                  savedDecision === opt.val
                    ? `border-${opt.color}-500 bg-${opt.color}-500/20 text-${opt.color}-300`
                    : 'border-white/10 bg-navy-800 text-white/60 hover:border-white/30'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            onClick={onSave}
            disabled={!savedDecision || saving}
            className="btn-primary flex items-center gap-2"
          >
            {saving ? <><Spinner size="sm" /> Saving...</> : 'Save Decision to History'}
          </button>
        </div>
      ) : (
        <div className="card p-5 bg-green-500/15 border-green-500/30 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
          <p className="text-green-300">Decision saved to your history!</p>
        </div>
      )}
    </div>
  )
}

function ScenarioCard({ scenario, isRecommended }) {
  const risk = RISK_LABELS[scenario.affordability_risk] || { label: scenario.affordability_risk, cls: '' }

  return (
    <div className={`card p-5 relative transition-all ${
      isRecommended ? 'ring-2 ring-teal-500 bg-gradient-to-br from-teal-500/10 to-navy-700' : ''
    }`}>
      {isRecommended && (
        <div className="absolute -top-3 left-4">
          <span className="bg-gradient-to-r from-teal-500 to-teal-400 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
            ✓ Recommended
          </span>
        </div>
      )}
      <div className="flex items-start justify-between mb-4">
        <h3 className="font-semibold text-white">{scenario.name}</h3>
        <span className={risk.cls}>{risk.label}</span>
      </div>
      <div className="space-y-2.5">
        <MetricRow label="Monthly Surplus" value={fmt(scenario.monthly_surplus)} positive={scenario.monthly_surplus >= 0} />
        {scenario.monthly_emi > 0 && (
          <MetricRow label="Monthly EMI" value={fmt(scenario.monthly_emi)} />
        )}
        <MetricRow label="Cash Buffer After" value={fmt(scenario.cash_buffer_after)} positive={scenario.cash_buffer_after >= 0} />
        {scenario.total_interest > 0 && (
          <MetricRow label="Total Interest" value={fmt(scenario.total_interest)} positive={false} />
        )}
        {scenario.goal_delay_days > 0 && (
          <MetricRow label="Goal Delay" value={`${scenario.goal_delay_days.toFixed(0)} days`} />
        )}
        <div className="mt-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-1.5">
            {scenario.can_afford ? (
              <span className="text-green-400 text-xs">✅ Can afford</span>
            ) : (
              <span className="text-red-400 text-xs">❌ Cannot afford</span>
            )}
          </div>
          <p className="text-xs text-white/40 mt-1">{scenario.notes}</p>
        </div>
      </div>
    </div>
  )
}

function MetricRow({ label, value, positive }) {
  const color = positive === undefined ? 'text-white'
    : positive ? 'text-green-400' : 'text-red-400'
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-white/50">{label}</span>
      <span className={`text-sm font-semibold ${color}`}>{value}</span>
    </div>
  )
}
