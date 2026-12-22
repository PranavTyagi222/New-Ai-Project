import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ListTree, Upload, Search, Filter, FlaskConical, Trash2, AlertTriangle, Repeat2, Download,
  Pencil, Eye, ArrowLeftRight,
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts'
import { transactionsAPI, accountsAPI, reportsAPI } from '../services/api'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'
import StatCard from '../components/StatCard'
import {
  fmt, Badge, EmptyState, PageHeader, Modal, MethodologyNote,
} from '../components/ui'

const chartTooltip = {
  contentStyle: { background: '#0f1729', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12, color: '#fff' },
}

export default function TransactionsPage() {
  const [summary, setSummary] = useState(null)
  const [rows, setRows] = useState([])
  const [accounts, setAccounts] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState(null)
  const [editModal, setEditModal] = useState(null)
  const uploadRef = useRef(null)
  const previewRef = useRef(null)

  const [filters, setFilters] = useState({
    search: '', month: '', txn_type: '', category: '', flag: '',
    account_id: '', date_from: '', date_to: '', include_transfers: false,
  })

  const months = useMemo(() => {
    const s = new Set((summary?.monthly || []).map(m => m.month))
    return Array.from(s).sort().reverse()
  }, [summary])
  const categories = useMemo(() => Array.from(new Set(rows.map(r => r.category))).sort(), [rows])

  const loadList = async () => {
    const params = {
      ...filters,
      account_id: filters.account_id || undefined,
      include_transfers: filters.include_transfers ? true : undefined,
      page, page_size: 50,
    }
    if (!filters.include_transfers) delete params.include_transfers
    const list = await transactionsAPI.list(params)
    setRows(list.items)
    setTotal(list.total)
  }

  const load = async () => {
    setLoading(true)
    try {
      const [sum, accs] = await Promise.all([
        transactionsAPI.summary(),
        accountsAPI.list().catch(() => []),
      ])
      setSummary(sum); setAccounts(accs)
      await loadList()
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => { loadList().catch(e => setError(e.message)) }, [page]) // eslint-disable-line
  useEffect(() => { if (page === 1) loadList().catch(e => setError(e.message)); else setPage(1) }, [filters]) // eslint-disable-line
  useEffect(() => { load() }, []) // eslint-disable-line

  const readFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    return file
  }

  const onPreview = async (e) => {
    const file = readFile(e)
    if (!file) return
    setBusy('preview'); setError(''); setPreview(null)
    try {
      setPreview(await transactionsAPI.preview(file))
    } catch (err) { setError(err.message) } finally { setBusy('') }
  }

  const onUpload = async (e) => {
    const file = readFile(e)
    if (!file) return
    setBusy('upload'); setError(''); setNotice(''); setPreview(null)
    try {
      const report = await transactionsAPI.upload(file)
      if (report.ok) { setNotice(report.message); await load() }
      else setError(report.error || 'Upload failed.')
    } catch (err) { setError(err.message) } finally { setBusy('') }
  }

  const loadSample = async () => {
    setBusy('sample'); setError(''); setNotice('')
    try {
      const r = await transactionsAPI.loadSample()
      if (r.ok) { setNotice(r.message); await load() } else setError(r.message)
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const clearAll = async () => {
    if (!window.confirm('Delete ALL your tracked transactions? Sample data can be regenerated, but imported rows will be lost.')) return
    setBusy('clear')
    try { await transactionsAPI.clearAll(); setNotice('All transactions removed.'); await load() }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const removeTxn = async (t) => {
    if (!window.confirm(`Delete “${t.description}” (${fmt(t.amount)})?`)) return
    setBusy(`del-${t.id}`); setError('')
    try { await transactionsAPI.remove(t.id); await loadList(); setNotice('Transaction deleted.') }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const cats = (summary?.categories || []).slice(0, 8).map(c => ({
    category: c.category.replace('_', ' '), total: c.total,
  }))

  return (
    <div className="space-y-6" data-tour="transactions-page-header">
      <PageHeader
        title="Transaction Intelligence"
        subtitle="Search, filter, edit and delete tracked transactions — with CSV preview before anything is saved"
        icon={ListTree}
        actions={
          <>
            <button onClick={() => previewRef.current?.click()} disabled={busy === 'preview'}
              className="btn-secondary text-sm flex items-center gap-2">
              {busy === 'preview' ? <><Spinner size="sm" /> Analysing…</> : <><Eye className="w-4 h-4" /> Preview CSV</>}
            </button>
            <a href={reportsAPI.exportUrl('transactions')} className="btn-secondary text-sm flex items-center gap-2">
              <Download className="w-4 h-4" /> Export CSV
            </a>
            <button onClick={() => uploadRef.current?.click()} disabled={busy === 'upload'}
              data-tour="transactions-import-btn"
              className="btn-primary text-sm flex items-center gap-2">
              {busy === 'upload' ? <><Spinner size="sm" /> Processing…</> : <><Upload className="w-4 h-4" /> Import CSV</>}
            </button>
          </>
        }
      />
      <input ref={uploadRef} type="file" accept=".csv" className="hidden" onChange={onUpload} />
      <input ref={previewRef} type="file" accept=".csv" className="hidden" onChange={onPreview} />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Transactions tracked" value={summary?.count ?? '—'} icon={ListTree} color="blue"
          subtitle={summary?.totals?.transfers_excluded
            ? `${summary.totals.transfers_excluded} transfer ledger row(s) excluded` : undefined} />
        <StatCard title="Total income" value={fmt(summary?.totals?.income)} icon={Download} color="green" />
        <StatCard title="Total expenses" value={fmt(summary?.totals?.expense)} icon={Filter} color="orange" />
        <StatCard title="Anomalies / recurring"
          value={`${summary?.anomalies?.length ?? 0} / ${summary?.recurring_suggestions?.length ?? 0}`}
          subtitle="Explainable rules only" icon={AlertTriangle} color="violet" />
      </div>

      {preview && (
        <div className="card p-5 bg-gradient-to-r from-accent-blue/10 to-accent-violet/10 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-white">Import preview — nothing saved yet</h3>
            <div className="flex items-center gap-2">
              <Badge kind="info">{preview.would_import ?? preview.imported ?? 0} would import</Badge>
              <Badge kind="warning">{preview.duplicates_skipped ?? 0} duplicate(s)</Badge>
              <Badge kind="critical">{preview.error_count ?? 0} invalid row(s)</Badge>
              <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setPreview(null)}>×</button>
            </div>
          </div>
          {(preview.errors || []).length > 0 && (
            <ul className="text-[11px] text-orange-300/90 space-y-1 mb-3 list-disc pl-4">
              {(preview.errors || []).slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
          {(preview.preview_rows || []).length > 0 && (
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="table-base">
                <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Category</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {preview.preview_rows.map((r, i) => (
                    <tr key={i}>
                      <td className="text-white/50">{r.date}</td>
                      <td className="max-w-[220px] truncate">{r.description}</td>
                      <td className="capitalize">{r.txn_type}</td>
                      <td className="capitalize">{r.category}</td>
                      <td className="text-right font-semibold">{fmt(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button onClick={() => uploadRef.current?.click()} disabled={busy === 'upload'}
            className="btn-primary text-xs !px-4 !py-2 mt-3">
            {busy === 'upload' ? <Spinner size="sm" /> : 'Continue and import this file'}
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4" data-tour="transactions-filters">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 w-4 h-4 text-white/30" />
            <input className="input-field !pl-9" placeholder="Search description or merchant…"
              value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} />
          </div>
          <select className="input-field" value={filters.month}
            onChange={e => setFilters(f => ({ ...f, month: e.target.value }))}>
            <option value="">All months</option>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <select className="input-field" value={filters.txn_type}
            onChange={e => setFilters(f => ({ ...f, txn_type: e.target.value }))}>
            <option value="">Income & expenses</option>
            <option value="income">Income only</option>
            <option value="expense">Expenses only</option>
            {filters.include_transfers && <option value="transfer">Transfers only</option>}
          </select>
          <select className="input-field" value={filters.category}
            onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}>
            <option value="">All categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="input-field" value={filters.account_id}
            onChange={e => setFilters(f => ({ ...f, account_id: e.target.value }))}>
            <option value="">All accounts</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <input type="date" className="input-field" value={filters.date_from}
            onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))} />
          <input type="date" className="input-field" value={filters.date_to}
            onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))} />
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-white/60">
              <input type="checkbox" checked={filters.include_transfers}
                onChange={e => setFilters(f => ({ ...f, include_transfers: e.target.checked }))} />
              Show transfers
            </label>
            <select className="input-field !py-2" value={filters.flag}
              onChange={e => setFilters(f => ({ ...f, flag: e.target.value }))}>
              <option value="">No flag filter</option>
              <option value="anomaly">Anomalies only</option>
              <option value="recurring">Recurring only</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Table */}
        <div className="card p-6 lg:col-span-2" data-tour="transactions-table">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Transaction history</h2>
            <Badge kind="info">{total} record{total === 1 ? '' : 's'}</Badge>
          </div>
          {loading ? (
            <div className="space-y-2">{[0, 1, 2, 3, 4].map(i => <div key={i} className="skeleton h-10" />)}</div>
          ) : rows.length === 0 ? (
            <EmptyState icon={ListTree} title="No transactions match"
              message="Adjust the filters, import a statement CSV (preview first), or load the labelled sample dataset." />
          ) : (
            <>
              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="table-base">
                  <thead className="sticky top-0 bg-navy-800">
                    <tr>
                      <th>Date</th><th>Description</th><th>Category</th><th>Account</th>
                      <th className="text-right">Amount</th><th>Flags</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(t => (
                      <tr key={t.id}>
                        <td className="whitespace-nowrap text-white/50">{t.txn_date}</td>
                        <td className="max-w-[200px] truncate" title={t.description}>{t.description}</td>
                        <td><span className="text-xs capitalize text-white/60">{t.category.replace('_', ' ')}</span></td>
                        <td className="text-xs text-white/50">
                          {t.is_transfer ? <span className="flex items-center gap-1"><ArrowLeftRight className="w-3 h-3" /> transfer</span>
                            : (accounts.find(a => a.id === t.account_id)?.name || '—')}
                        </td>
                        <td className={`text-right font-semibold ${
                          t.txn_type === 'income' ? 'text-green-400'
                          : t.txn_type === 'transfer' ? 'text-accent-cyan' : 'text-orange-300'}`}>
                          {t.txn_type === 'income' ? '+' : t.txn_type === 'transfer' ? '⇄' : '−'}{fmt(t.amount)}
                        </td>
                        <td>
                          <div className="flex gap-1">
                            {t.is_anomaly && (
                              <span title={t.anomaly_reason} className="badge badge-warning !px-1.5">
                                <AlertTriangle className="w-3 h-3" />
                              </span>
                            )}
                            {t.is_recurring && (
                              <span className="badge badge-info !px-1.5"><Repeat2 className="w-3 h-3" /></span>
                            )}
                            {t.source === 'sample' && <span className="badge badge-medium !px-1.5 text-[10px]">sample</span>}
                          </div>
                        </td>
                        <td>
                          {!t.is_transfer && (
                            <div className="flex gap-1">
                              <button onClick={() => setEditModal({ txn: t })} className="btn-ghost !p-1.5" title="Edit transaction">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => removeTxn(t)} disabled={busy === `del-${t.id}`}
                                className="btn-ghost !p-1.5 text-red-300/70 hover:text-red-300" title="Delete transaction">
                                {busy === `del-${t.id}` ? <Spinner size="sm" /> : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between mt-4">
                <button className="btn-ghost text-xs" disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}>← Previous</button>
                <span className="text-xs text-white/40">Page {page}</span>
                <button className="btn-ghost text-xs" disabled={page * 50 >= total}
                  onClick={() => setPage(p => p + 1)}>Next →</button>
              </div>
            </>
          )}
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-3">Category totals</h2>
            {cats.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={cats} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                  <XAxis type="number" stroke="rgba(255,255,255,0.4)" fontSize={10} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                  <YAxis type="category" dataKey="category" stroke="rgba(255,255,255,0.4)" fontSize={10} width={86} />
                  <Tooltip {...chartTooltip} formatter={v => fmt(v)} />
                  <Bar dataKey="total" name="Spent" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-xs text-white/40">Categorised totals appear once transactions exist.</p>}
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-3">Detected anomalies</h2>
            {(summary?.anomalies || []).length === 0 ? (
              <p className="text-xs text-white/40">No unusual transactions flagged.</p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {summary.anomalies.slice(0, 8).map(a => (
                  <div key={a.id} className="rounded-xl bg-orange-500/10 border border-orange-500/20 p-3">
                    <p className="text-xs font-semibold text-white">{a.description} — {fmt(a.amount)}</p>
                    <p className="text-[11px] text-white/55 mt-1 leading-relaxed">{a.anomaly_reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-3">Recurring expenses detected</h2>
            {(summary?.recurring_suggestions || []).length === 0 ? (
              <p className="text-xs text-white/40">Recurring merchants appear when the same description charges you across multiple months.</p>
            ) : (
              <div className="space-y-2">
                {summary.recurring_suggestions.slice(0, 6).map((s, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                    <div>
                      <p className="text-xs text-white">{s.name}</p>
                      <p className="text-[10px] text-white/40">{s.months_seen} months · {s.occurrences} charges</p>
                    </div>
                    <span className="text-xs font-semibold text-accent-cyan">{fmt(s.avg_amount)}/mo</span>
                  </div>
                ))}
                <p className="text-[11px] text-white/40 pt-1">
                  Review full predictions — next payment dates, annual costs and duplicates — in the Automation Center.
                </p>
              </div>
            )}
          </div>

          <div className="card p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">Sample data & maintenance</h2>
            <p className="text-xs text-white/50 leading-relaxed">
              Load a deterministic, clearly-labelled sample statement (seven months, recurring payments and one
              deliberate outlier) to demonstrate every pipeline stage.
            </p>
            <div className="flex flex-wrap gap-3">
              <button onClick={loadSample} disabled={busy === 'sample'} className="btn-secondary text-xs !px-4 !py-2 flex items-center gap-2">
                {busy === 'sample' ? <Spinner size="sm" /> : <FlaskConical className="w-4 h-4" />} Load sample data
              </button>
              <button onClick={clearAll} disabled={busy === 'clear'} className="btn-ghost text-xs !px-4 !py-2 flex items-center gap-2 text-red-300/80 hover:text-red-300">
                {busy === 'clear' ? <Spinner size="sm" /> : <Trash2 className="w-4 h-4" />} Clear all transactions
              </button>
            </div>
          </div>
        </div>
      </div>

      <EditTxnModal modal={editModal} accounts={accounts} categories={categories}
        close={() => setEditModal(null)}
        onSaved={async (msg) => { setEditModal(null); setNotice(msg); await load() }} />

      <MethodologyNote title="Anomaly, recurring and transfer handling">
        An expense is flagged as unusual only when it exceeds its category's historical average by more than
        2.5 standard deviations (minimum four samples) or exceeds 5× the overall median expense — the reason
        shown states the exact comparison; unusual never means fraudulent. Recurring detection groups normalised
        merchant descriptions charged in two or more distinct months. Internal transfers create ledger rows typed
        “transfer” that are excluded from income, expenses, budgets, analytics and anomaly detection, and they can
        only be removed by deleting the underlying transfer.
      </MethodologyNote>
    </div>
  )
}

function EditTxnModal({ modal, accounts, categories, close, onSaved }) {
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [customCategory, setCustomCategory] = useState('')

  useEffect(() => {
    if (!modal) return
    const t = modal.txn
    setForm({
      description: t.description || '',
      category: t.category || '',
      amount: String(t.amount ?? ''),
      txn_date: t.txn_date || '',
      txn_type: t.txn_type || 'expense',
      account_id: t.account_id != null ? String(t.account_id) : '',
    })
    setCustomCategory('')
    setError('')
  }, [modal])

  if (!modal) return null

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    const category = form.category === '__custom__' ? customCategory.trim().toLowerCase() : form.category
    try {
      await transactionsAPI.update(modal.txn.id, {
        description: form.description.trim(),
        category,
        amount: Number(form.amount),
        txn_date: form.txn_date,
        txn_type: form.txn_type,
        account_id: form.account_id ? Number(form.account_id) : null,
      })
      onSaved('Transaction updated — categories, anomalies and automation were re-evaluated.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={close} title={`Edit transaction — ${modal.txn.description.slice(0, 40)}`}
      footer={
        <>
          <button onClick={close} className="btn-secondary text-sm !px-4">Cancel</button>
          <button onClick={submit} disabled={busy} className="btn-primary text-sm !px-4 flex items-center gap-2">
            {busy ? <Spinner size="sm" /> : null} Save transaction
          </button>
        </>
      }>
      <form onSubmit={submit} className="space-y-4">
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
        <div>
          <label className="label">Description</label>
          <input className="input-field" value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))} required />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Amount (₹)</label>
            <input type="number" min="0.01" step="any" className="input-field" value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Date</label>
            <input type="date" className="input-field" value={form.txn_date}
              onChange={e => setForm(f => ({ ...f, txn_date: e.target.value }))} required />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Type</label>
            <select className="input-field" value={form.txn_type}
              onChange={e => setForm(f => ({ ...f, txn_type: e.target.value }))}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          <div>
            <label className="label">Account</label>
            <select className="input-field" value={form.account_id}
              onChange={e => setForm(f => ({ ...f, account_id: e.target.value }))}>
              <option value="">Unlinked</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Category</label>
          <select className="input-field" value={form.category}
            onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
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
      </form>
    </Modal>
  )
}
