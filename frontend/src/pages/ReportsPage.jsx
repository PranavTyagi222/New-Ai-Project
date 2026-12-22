import { useEffect, useMemo, useState } from 'react'
import { FileBarChart, Download, History, Sparkles, Bot } from 'lucide-react'
import { Link } from 'react-router-dom'
import { reportsAPI, automationAPI } from '../services/api'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'
import { fmt, fmtDate, Badge, CardSkeleton, EmptyState, PageHeader, RiskBadge, MethodologyNote } from '../components/ui'

export default function ReportsPage() {
  const [report, setReport] = useState(null)
  const [autoReports, setAutoReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([reportsAPI.overview(), automationAPI.reports().catch(() => [])])
      .then(([r, auto]) => { setReport(r); setAutoReports(auto) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const generateAuto = async (periodType) => {
    setBusy(`auto-${periodType}`); setError('')
    try {
      const res = await automationAPI.generateReport(periodType)
      setAutoReports(await automationAPI.reports())
      setError('')
      setNoticeMsg(res.created
        ? `Saved the ${periodType} automated report for ${res.report.period_key}.`
        : `The ${periodType} report (${res.report.period_key}) already exists.`)
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const [noticeMsg, setNoticeMsg] = useState('')

  const months = useMemo(() => {
    const set = new Set((report?.spending?.monthly || []).map(m => m.month))
    return Array.from(set).sort().reverse()
  }, [report])

  if (loading) {
    return <div className="space-y-6" data-tour="reports-page-header"><div className="skeleton h-14 w-72" /><CardSkeleton /><CardSkeleton /></div>
  }

  const p = report?.profile
  const cats = Object.entries(report?.spending?.categories || {}).slice(0, 8)
  const recs = report?.recommendations || []

  return (
    <div className="space-y-6" data-tour="reports-page-header">
      <PageHeader
        title="Reports"
        subtitle="Consolidated financial reporting generated from your stored data"
        icon={FileBarChart}
        actions={
          <>
            <a href={reportsAPI.exportUrl('summary')} data-tour="reports-export-btns" className="btn-secondary text-sm flex items-center gap-2">
              <Download className="w-4 h-4" /> Export summary CSV
            </a>
            <a href={reportsAPI.exportUrl('transactions')} className="btn-primary text-sm flex items-center gap-2">
              <Download className="w-4 h-4" /> Export transactions CSV
            </a>
          </>
        }
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner type="success" message={noticeMsg} onDismiss={() => setNoticeMsg('')} />

      {/* Automated reports persisted by the automation engine */}
      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-accent-cyan" />
            <h2 className="text-lg font-semibold text-white">Automated reports</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={() => generateAuto('weekly')} disabled={busy === 'auto-weekly'} className="btn-secondary text-xs !px-4 !py-2">
              {busy === 'auto-weekly' ? 'Generating…' : 'Generate weekly'}
            </button>
            <button onClick={() => generateAuto('monthly')} disabled={busy === 'auto-monthly'} className="btn-secondary text-xs !px-4 !py-2">
              {busy === 'auto-monthly' ? 'Generating…' : 'Generate monthly'}
            </button>
          </div>
        </div>
        {autoReports.length === 0 ? (
          <p className="text-sm text-white/40">
            No automated reports stored yet. The scheduler saves weekly and monthly summaries (with diffs vs
            the previous period) while the backend runs; you can also generate them on demand here or in the
            Automation Center.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {autoReports.map(r => (
              <details key={r.id} className="rounded-xl bg-white/5 p-4">
                <summary className="cursor-pointer text-sm font-semibold text-white">
                  {r.period_type === 'weekly' ? 'Weekly' : 'Monthly'} · {r.period_key}
                  <span className="block text-[11px] font-normal text-white/40 mt-0.5">
                    Income {fmt(r.payload?.income)} · expenses {fmt(r.payload?.expenses)} · net {fmt(r.payload?.net)}
                  </span>
                </summary>
                <div className="mt-3 space-y-1.5 text-xs text-white/60">
                  <p>Health score: {r.payload?.health?.score ?? '—'} ({r.payload?.health?.classification ?? ''})</p>
                  <p>Risk: {r.payload?.risk?.classification ?? '—'} ({r.payload?.risk?.indicator_count ?? 0} indicators)</p>
                  <p>Goal contributions in period: {fmt(r.payload?.savings_progress?.contributions_in_period)}</p>
                  {(r.payload?.top_categories || []).slice(0, 4).map(c => (
                    <p key={c.category}>• {c.category.replace(/_/g, ' ')}: {fmt(c.total)}</p>
                  ))}
                  {r.payload?.changes_vs_previous_period ? (
                    <p className="text-white/70">
                      vs {r.payload.changes_vs_previous_period.previous_period}: income {fmt(r.payload.changes_vs_previous_period.income_change)},
                      expenses {fmt(r.payload.changes_vs_previous_period.expense_change)}
                    </p>
                  ) : (
                    <p className="text-white/40">First stored period — diffs appear from the next period.</p>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </div>

      {months.length > 0 && (
        <div className="card p-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/40 uppercase tracking-wide">Month filters:</span>
          {months.map(m => (
            <button key={m} onClick={() => {
              setLoading(true)
              reportsAPI.overview(m).then(setReport).catch(e => setError(e.message)).finally(() => setLoading(false))
            }} className="btn-ghost !py-1.5 text-xs">{m}</button>
          ))}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="card p-5">
          <p className="text-xs text-white/50">Health score</p>
          <p className="text-2xl font-bold text-white">{report?.health?.score ?? '—'}</p>
          <p className="text-xs text-accent-cyan">{report?.health?.classification}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-white/50">Risk classification</p>
          <div className="mt-2"><RiskBadge risk={report?.risk?.classification} /></div>
          <p className="text-xs text-white/40 mt-2">{report?.risk?.indicator_count} indicator(s) detected</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-white/50">Monthly surplus</p>
          <p className="text-2xl font-bold text-white">{fmt(p?.monthly_surplus)}/mo</p>
          <p className="text-xs text-white/40">Income {fmt(p?.monthly_income)} · essentials {fmt((p?.fixed_expenses || 0) + (p?.commitments_total || 0))}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-white/50">Current savings</p>
          <p className="text-2xl font-bold text-white">{fmt(p?.current_savings)}</p>
          <p className="text-xs text-white/40">Tracked transactions: {report?.spending?.transaction_count ?? 0}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Spending analysis (tracked months)</h2>
          {(report?.spending?.monthly || []).length === 0 ? (
            <EmptyState icon={FileBarChart} title="No tracked spending"
              message="Import transactions or load sample data to include spending analysis in reports."
              action={{ label: 'Open Transactions', to: '/transactions' }} />
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="table-base">
                <thead><tr><th>Month</th><th className="text-right">Income</th><th className="text-right">Expenses</th><th className="text-right">Net</th></tr></thead>
                <tbody>
                  {report.spending.monthly.map(m => (
                    <tr key={m.month}>
                      <td>{m.month}</td>
                      <td className="text-right text-green-400">{fmt(m.income)}</td>
                      <td className="text-right text-orange-300">{fmt(m.expense)}</td>
                      <td className={`text-right ${m.net >= 0 ? 'text-green-400' : 'text-red-400'}`}>{fmt(m.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {cats.length > 0 && (
            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-xs font-semibold text-white/70 mb-2">Top categories</p>
              <div className="space-y-1.5">
                {cats.map(([c, v]) => (
                  <div key={c} className="flex justify-between text-xs">
                    <span className="text-white/60 capitalize">{c.replace('_', ' ')}</span>
                    <span className="text-white/80">{fmt(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-accent-violet" />
            <h2 className="text-lg font-semibold text-white">Savings & goals report</h2>
          </div>
          {(report?.goals || []).length === 0 ? (
            <EmptyState icon={Sparkles} title="No active goals"
              action={{ label: 'Create a goal', to: '/goals' }} />
          ) : (
            <div className="space-y-3">
              {report.goals.map((g, i) => (
                <div key={i} className="rounded-xl bg-white/5 p-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-white font-medium">{g.name}</span>
                    <span className="text-white/60">{g.progress_pct}%</span>
                  </div>
                  <p className="text-xs text-white/40 mt-1">
                    {fmt(g.current_amount)} of {fmt(g.target_amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
          <h3 className="text-sm font-semibold text-white mt-5 mb-2">Risk assessment summary</h3>
          <p className="text-xs text-white/50 leading-relaxed">{report?.risk?.methodology}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Purchase simulation report</h2>
          {(report?.purchase_simulations || []).length === 0 ? (
            <EmptyState icon={History} title="No simulations recorded"
              message="Run the Purchase Simulator and record a decision to include it here."
              action={{ label: 'Open Simulator', to: '/simulator' }} />
          ) : (
            <div className="space-y-2">
              {report.purchase_simulations.map((s, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2.5">
                  <div>
                    <p className="text-sm text-white">{s.item_name} · {fmt(s.purchase_amount)}</p>
                    <p className="text-[11px] text-white/40">{s.purchase_type} · {fmtDate(s.created_at)}</p>
                  </div>
                  <Badge kind={s.final_decision === 'proceed' ? 'ok' : s.final_decision === 'skip' ? 'critical' : 'warning'}>
                    {s.final_decision || 'pending'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
          <Link to="/history" className="btn-ghost mt-4 text-xs">Open full decision history →</Link>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Recommendations snapshot</h2>
          {recs.length === 0 ? (
            <EmptyState icon={Sparkles} title="No recommendations" message="Nothing urgent detected for this profile." />
          ) : (
            <ol className="space-y-3">
              {recs.map((r, i) => (
                <li key={i} className="rounded-xl bg-white/5 p-3">
                  <p className="text-sm font-semibold text-white">{i + 1}. {r.title}</p>
                  <p className="text-xs text-white/50 mt-1">{r.estimated_impact}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {/* Net worth & budgets */}
      {(report?.net_worth || report?.budgets?.count) && (
        <div className="grid lg:grid-cols-2 gap-6">
          {report?.net_worth && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-white mb-3">Net worth</h2>
              <div className="space-y-2 text-sm">
                <p className="flex justify-between"><span className="text-white/50">Total assets</span>
                  <span className="text-white">{fmt(report.net_worth.total_assets)}</span></p>
                <p className="flex justify-between"><span className="text-white/50">Total liabilities</span>
                  <span className="text-white">{fmt(report.net_worth.total_liabilities)}</span></p>
                <p className="flex justify-between"><span className="text-white/50">Net worth</span>
                  <span className="text-white font-semibold">{fmt(report.net_worth.net_worth)}</span></p>
                {report.net_worth.history?.length > 0 && (
                  <p className="text-[11px] text-white/40">
                    Latest snapshot {report.net_worth.history[report.net_worth.history.length - 1].date}
                  </p>
                )}
              </div>
            </div>
          )}
          {report?.budgets?.count ? (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-white mb-3">Budget summary ({report.budgets.month})</h2>
              <p className="text-sm text-white/70">
                {fmt(report.budgets.overall.total_spent)} spent of {fmt(report.budgets.overall.total_limit)}
                ({report.budgets.overall.overall_pct}%) — status {String(report.budgets.overall.status).replace('_', ' ')}.
              </p>
              <ul className="mt-3 space-y-1.5 text-xs text-white/60">
                {report.budgets.categories.map(c => (
                  <li key={c.id} className="flex justify-between">
                    <span className="capitalize">{c.category.replace('_', ' ')}</span>
                    <span>{fmt(c.spent)} / {fmt(c.limit_amount)} · {c.spending_pct}%</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      <MethodologyNote title="Report provenance">
        Generated {fmtDate(report?.generated_at)}{report?.month ? ` for ${report.month}` : ' across all history'}.
        {report?.analytics?.methodology ? ` Forecasting: ${report.analytics.methodology}` : ''}
        {' '}{report?.disclaimer}
      </MethodologyNote>
    </div>
  )
}
