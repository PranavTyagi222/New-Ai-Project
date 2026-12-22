import { useEffect, useState } from 'react'
import { PiggyBank, Plus, Trash2, Pencil, CalendarRange, TrendingUp } from 'lucide-react'
import { budgetsAPI, transactionsAPI } from '../services/api'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'
import StatCard from '../components/StatCard'
import {
  fmt, Badge, CardSkeleton, EmptyState, ProgressBar, PageHeader, Modal, MethodologyNote,
} from '../components/ui'

const STATUS_BADGE = { safe: 'ok', approaching: 'warning', over_budget: 'critical' }

function monthOptions() {
  const out = []
  const now = new Date()
  for (let back = 0; back < 6; back++) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export default function BudgetsPage() {
  const [month, setMonth] = useState(monthOptions()[0])
  const [overview, setOverview] = useState(null)
  const [history, setHistory] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(null) // {mode, budget?}

  const load = async () => {
    try {
      const [ov, hist, txSummary] = await Promise.all([
        budgetsAPI.overview(month),
        budgetsAPI.history().catch(() => []),
        transactionsAPI.summary().catch(() => null),
      ])
      setOverview(ov); setHistory(hist)
      const tracked = new Set(
        (txSummary?.categories || []).map(c => c.category))
      ov.categories.forEach(c => tracked.add(c.category))
      setCategories(Array.from(tracked).sort())
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { setLoading(true); load() }, [month])

  const removeBudget = async (b) => {
    if (!window.confirm(`Delete the ${b.category} budget for ${b.month}?`)) return
    setBusy(`del-${b.id}`); setError('')
    try { await budgetsAPI.remove(b.id); setNotice('Budget deleted.'); await load() }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  return (
    <div className="space-y-6" data-tour="budgets-page-header">
      <PageHeader
        title="Budget Management"
        subtitle="Category limits with real tracked spending, forecasts and automation triggers"
        icon={PiggyBank}
        actions={
          <>
            <select className="input-field !py-2 !w-auto" value={month} onChange={e => setMonth(e.target.value)}>
              {monthOptions().map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button data-tour="budgets-add-btn" className="btn-primary text-sm flex items-center gap-2"><Plus className="w-4 h-4" /> New budget
            </button>
          </>
        }
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading ? (
        <div className="grid sm:grid-cols-3 gap-5">{[0, 1, 2].map(i => <CardSkeleton key={i} />)}</div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard title="Budgeted this month" value={fmt(overview.overall.total_limit)} icon={PiggyBank} color="blue" />
            <StatCard title="Spent so far" value={fmt(overview.overall.total_spent)} icon={TrendingUp} color="orange" />
            <StatCard title="Remaining" value={fmt(overview.overall.total_remaining)} icon={PiggyBank}
              color={overview.overall.total_remaining >= 0 ? 'green' : 'red'} />
            <StatCard title="Overall usage" value={`${overview.overall.overall_pct}%`} icon={CalendarRange}
              color={overview.overall.status === 'over_budget' ? 'red'
                : overview.overall.status === 'approaching' ? 'orange' : 'green'}
              subtitle={`Status: ${overview.overall.status.replace('_', ' ')}`} />
          </div>

          {overview.count === 0 ? (
            <div className="card p-10">
              <EmptyState icon={PiggyBank} title={`No budgets for ${month}`}
                message="Create category limits — actual spending is computed from your tracked transactions, and automation rules can alert you at 70%, 80% or any threshold you choose." />
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5" data-tour="budgets-overview-cards">
              {overview.categories.map(c => (
                <div key={c.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-semibold text-white capitalize">{c.category.replace('_', ' ')}</h3>
                      <p className="text-[11px] text-white/40 mt-0.5">
                        Limit {fmt(c.limit_amount)} · {c.rollover ? 'rollover on' : 'monthly reset'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge kind={STATUS_BADGE[c.status]}>{c.status.replace('_', ' ')}</Badge>
                      <button onClick={() => setModal({ mode: 'edit', budget: c })} className="btn-ghost !p-1.5" title="Edit limit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => removeBudget(c)} disabled={busy === `del-${c.id}`}
                        className="btn-ghost !p-1.5 text-red-300/70 hover:text-red-300" title="Delete budget">
                        {busy === `del-${c.id}` ? <Spinner size="sm" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <ProgressBar pct={c.spending_pct}
                    tone={c.status === 'over_budget' ? 'red' : c.status === 'approaching' ? 'orange' : 'green'} />
                  <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                    <MiniStat label="Spent" value={fmt(c.spent)} />
                    <MiniStat label="Remaining" value={fmt(c.remaining)}
                      tone={c.remaining >= 0 ? undefined : 'bad'} />
                    <MiniStat label="Forecast" value={c.forecasted_month_end != null ? fmt(c.forecasted_month_end) : '—'} />
                  </div>
                  <p className="text-[11px] text-white/40 mt-3">
                    {c.spending_pct}% of the limit used
                    {c.forecasted_month_end != null && ` · forecast capped at 1.5× the latest actual month`}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6">
            <MethodologyNote title="How budget numbers are computed">
              {overview.methodology}
            </MethodologyNote>
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-white mb-3">Budget history</h2>
              {history.length === 0 ? (
                <p className="text-xs text-white/40">Saved budgets across months appear here.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {history.map(b => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                      <span className="text-xs text-white/70 capitalize">{b.month} · {b.category.replace('_', ' ')}</span>
                      <span className="text-xs text-white/70">{fmt(b.limit_amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <BudgetModal modal={modal} categories={categories} close={() => setModal(null)}
        onSaved={async (msg) => { setModal(null); setNotice(msg); await load() }} />
    </div>
  )
}

function MiniStat({ label, value, tone }) {
  return (
    <div className="rounded-lg bg-white/5 py-2">
      <p className="text-[10px] text-white/40 uppercase">{label}</p>
      <p className={`text-sm font-semibold ${tone === 'bad' ? 'text-red-400' : 'text-white'}`}>{value}</p>
    </div>
  )
}

function BudgetModal({ modal, categories, close, onSaved }) {
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [customCategory, setCustomCategory] = useState('')

  useEffect(() => {
    if (!modal) return
    const b = modal.budget || {}
    setForm({
      category: b.category || '',
      limit_amount: b.limit_amount != null ? String(b.limit_amount) : '',
      rollover: !!b.rollover,
    })
    setCustomCategory('')
    setError('')
  }, [modal])

  if (!modal) return null

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    const category = form.category === '__custom__'
      ? customCategory.trim().toLowerCase()
      : form.category
    try {
      if (modal.mode === 'create') {
        const res = await budgetsAPI.create({
          month: modal.month, category, limit_amount: Number(form.limit_amount), rollover: form.rollover,
        })
        onSaved(`Budget for “${res.category}” created (${modal.month}).`)
      } else {
        await budgetsAPI.update(modal.budget.id, {
          limit_amount: Number(form.limit_amount), rollover: form.rollover,
        })
        onSaved(`Budget for “${modal.budget.category}” updated.`)
      }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={close}
      title={modal.mode === 'create' ? `New budget — ${modal.month}` : `Edit budget — ${modal.budget.category}`}
      footer={
        <>
          <button onClick={close} className="btn-secondary text-sm !px-4">Cancel</button>
          <button onClick={submit} disabled={busy} className="btn-primary text-sm !px-4 flex items-center gap-2">
            {busy ? <Spinner size="sm" /> : null} {modal.mode === 'create' ? 'Create budget' : 'Save changes'}
          </button>
        </>
      }>
      <form onSubmit={submit} className="space-y-4">
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
        {modal.mode === 'create' && (
          <>
            <div>
              <label className="label">Category</label>
              <select className="input-field" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                <option value="">Choose a category…</option>
                {categories.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
                <option value="__custom__">Custom category…</option>
              </select>
            </div>
            {form.category === '__custom__' && (
              <div>
                <label className="label">Custom category name</label>
                <input className="input-field" placeholder="e.g. gadgets" value={customCategory}
                  onChange={e => setCustomCategory(e.target.value)} />
              </div>
            )}
          </>
        )}
        <div>
          <label className="label">Monthly limit (₹)</label>
          <input type="number" min="1" step="any" className="input-field" value={form.limit_amount}
            onChange={e => setForm(f => ({ ...f, limit_amount: e.target.value }))} required />
        </div>
        <label className="flex items-center gap-2 text-sm text-white/70">
          <input type="checkbox" checked={form.rollover}
            onChange={e => setForm(f => ({ ...f, rollover: e.target.checked }))} />
          Rollover mode (stored per budget; monthly reset is the default)
        </label>
      </form>
    </Modal>
  )
}
