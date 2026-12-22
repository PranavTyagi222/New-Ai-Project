import { useEffect, useState } from 'react'
import {
  Wallet, Plus, Pencil, Trash2, ArrowLeftRight, Landmark, Eye, EyeOff,
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts'
import { accountsAPI, transfersAPI } from '../services/api'
import AlertBanner from '../components/AlertBanner'
import Spinner from '../components/Spinner'
import StatCard from '../components/StatCard'
import {
  fmt, fmtDate, Badge, CardSkeleton, EmptyState, ProgressBar, PageHeader, Modal, InfoRow, MethodologyNote,
} from '../components/ui'

const chartTooltip = {
  contentStyle: { background: '#0f1729', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12, color: '#fff' },
}

const ACCOUNT_TYPES = [
  { value: 'bank', label: 'Bank account' },
  { value: 'savings', label: 'Savings account' },
  { value: 'current', label: 'Current account' },
  { value: 'cash', label: 'Cash wallet' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'other', label: 'Other' },
]

const TYPE_BADGE = {
  bank: 'info', savings: 'ok', current: 'info', cash: 'medium',
  credit_card: 'warning', other: 'info',
}

export default function AccountsPage() {
  const [summary, setSummary] = useState(null)
  const [transfers, setTransfers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [accountModal, setAccountModal] = useState(null)     // {mode, account?}
  const [detail, setDetail] = useState(null)
  const [transferModal, setTransferModal] = useState(false)

  const load = async () => {
    try {
      const [s, t] = await Promise.all([accountsAPI.summary(), transfersAPI.list()])
      setSummary(s); setTransfers(t)
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openDetail = async (id) => {
    setBusy(`detail-${id}`); setError('')
    try { setDetail(await accountsAPI.detail(id)) }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const removeAccount = async (a) => {
    if (!window.confirm(`Delete account “${a.name}”? Accounts with linked transactions are protected.`)) return
    setBusy(`del-${a.id}`); setError(''); setNotice('')
    try {
      await accountsAPI.remove(a.id)
      setNotice(`Account “${a.name}” deleted.`)
      await load()
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  const history = (summary?.net_worth_history || []).map(h => ({
    date: h.date.slice(5), net: h.net_worth, assets: h.total_assets, liabilities: h.total_liabilities,
  }))

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-14 w-80" />
        <div className="grid sm:grid-cols-3 gap-5">{[0, 1, 2].map(i => <CardSkeleton key={i} />)}</div>
      </div>
    )
  }

  const accounts = summary?.accounts || []

  return (
    <div className="space-y-6" data-tour="accounts-page-header">
      <PageHeader
        title="Accounts & Net Worth"
        subtitle="Manually managed accounts, internal transfers and live net-worth tracking — no credentials are ever stored"
        icon={Wallet}
        actions={
          <>
            <button onClick={() => setTransferModal(true)} data-tour="accounts-transfer-btn" className="btn-secondary text-sm flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4" /> Internal transfer
            </button>
            <button onClick={() => setAccountModal({ mode: 'create' })} data-tour="accounts-add-btn" className="btn-primary text-sm flex items-center gap-2">
              <Plus className="w-4 h-4" /> New account
            </button>
          </>
        }
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {accounts.length === 0 ? (
        <div className="card p-10">
          <EmptyState icon={Wallet} title="No accounts yet"
            message="Add your bank, savings, current, cash or credit-card accounts to unlock transfers, budgets and net-worth tracking. Only a masked identifier is ever stored." />
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard title="Total assets" value={fmt(summary.total_assets)} icon={Landmark} color="green"
              subtitle={`${summary.asset_accounts} active asset account(s)`} />
            <StatCard title="Total liabilities" value={fmt(summary.total_liabilities)} icon={Wallet} color="orange"
              subtitle={`${summary.liability_accounts} credit-card account(s)`} />
            <StatCard title="Net worth" value={fmt(summary.net_worth)} icon={Wallet} color="violet"
              subtitle={summary.debt_to_asset_ratio != null
                ? `Debt-to-asset ratio ${(summary.debt_to_asset_ratio * 100).toFixed(1)}%`
                : 'No asset base recorded'} />
            <StatCard title="Accounts managed" value={String(summary.count)} icon={Landmark} color="blue"
              subtitle="All values in INR display currency" />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card p-6 lg:col-span-2">
              <h2 className="text-lg font-semibold text-white mb-1" data-tour="accounts-net-worth-chart">Net-worth history</h2>
              <p className="text-xs text-white/40 mb-4">Daily snapshots recorded whenever your accounts change.</p>
              {history.length < 2 ? (
                <EmptyState icon={Wallet} title="Not enough history yet"
                  message="Snapshots accumulate as you edit accounts or run transfers — at least two days are needed for a trend line." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={history}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                    <Tooltip {...chartTooltip} formatter={v => fmt(v)} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="assets" name="Assets" stroke="#22d3ee" dot={false} />
                    <Line type="monotone" dataKey="liabilities" name="Liabilities" stroke="#f59e0b" dot={false} />
                    <Line type="monotone" dataKey="net" name="Net worth" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="card p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white">Distribution</h2>
              <div>
                <p className="text-xs text-white/40 uppercase tracking-wide mb-2">Assets by account type</p>
                {(summary.asset_distribution || []).map(d => (
                  <div key={d.type} className="mb-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="capitalize text-white/70">{d.type.replace('_', ' ')}</span>
                      <span className="text-white/70">{fmt(d.amount)}</span>
                    </div>
                    <ProgressBar pct={summary.total_assets ? (d.amount / summary.total_assets) * 100 : 0} tone="blue" />
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs text-white/40 uppercase tracking-wide mb-2">Debt by type</p>
                {(summary.debt_distribution || []).map(d => (
                  <div key={d.type} className="mb-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="capitalize text-white/70">{d.type.replace('_', ' ')}</span>
                      <span className="text-white/70">{fmt(d.amount)}</span>
                    </div>
                    <ProgressBar pct={summary.total_liabilities ? (d.amount / summary.total_liabilities) * 100 : 0} tone="red" />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-white/40 leading-relaxed">{summary.explanation}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {accounts.map(a => (
              <div key={a.id} className={`card card-hover p-5 ${a.is_liability ? 'border-orange-500/25' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-white truncate">{a.name}</h3>
                    <p className="text-xs text-white/40 mt-0.5">
                      {a.institution || 'Manual'} {a.identifier ? `· ${a.identifier}` : ''} · {a.currency}
                    </p>
                  </div>
                  <Badge kind={TYPE_BADGE[a.account_type] || 'info'}>{a.account_type.replace('_', ' ')}</Badge>
                </div>
                <p className={`text-2xl font-bold mt-3 ${a.is_liability ? 'text-orange-300' : 'text-white'}`}>
                  {fmt(a.current_balance)}
                </p>
                <p className="text-[11px] text-white/35">Opened at {fmt(a.opening_balance)}</p>
                {!a.is_active && <Badge kind="medium">inactive</Badge>}
                <div className="flex gap-1.5 mt-4">
                  <button onClick={() => openDetail(a.id)} disabled={busy === `detail-${a.id}`}
                    className="btn-ghost !p-2" title="View transactions">
                    {busy === `detail-${a.id}` ? <Spinner size="sm" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setAccountModal({ mode: 'edit', account: a })}
                    className="btn-ghost !p-2" title="Edit account">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => removeAccount(a)} disabled={busy === `del-${a.id}`}
                    className="btn-ghost !p-2 text-red-300/70 hover:text-red-300" title="Delete account">
                    {busy === `del-${a.id}` ? <Spinner size="sm" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="card p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Transfer history</h2>
        {transfers.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No internal transfers yet"
            message="Move money between your own accounts — transfers update both balances atomically and are excluded from income/expense analytics." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Date</th><th>From</th><th>To</th><th className="text-right">Amount</th><th>Description</th><th>Status</th></tr></thead>
              <tbody>
                {transfers.map(t => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap text-white/50">{t.transfer_date}</td>
                    <td>{t.source_account_name}</td>
                    <td>{t.destination_account_name}</td>
                    <td className="text-right font-semibold text-accent-cyan">{fmt(t.amount)}</td>
                    <td className="max-w-[220px] truncate">{t.description || '—'}</td>
                    <td><Badge kind="ok">{t.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AccountModal modal={accountModal} close={() => setAccountModal(null)}
        onSaved={async (msg) => { setAccountModal(null); setNotice(msg); await load() }} />
      <TransferModal open={transferModal} accounts={accounts} close={() => setTransferModal(false)}
        onSaved={async (msg) => { setTransferModal(false); setNotice(msg); await load() }} />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Account — ${detail?.name || ''}`}
        footer={<button onClick={() => setDetail(null)} className="btn-primary text-sm !px-4">Close</button>}>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/5 py-3">
                <p className="text-[10px] text-white/40 uppercase">Balance</p>
                <p className="text-lg font-bold text-white">{fmt(detail.current_balance)}</p>
              </div>
              <div className="rounded-xl bg-white/5 py-3">
                <p className="text-[10px] text-white/40 uppercase">Inflow</p>
                <p className="text-lg font-bold text-green-400">{fmt(detail.total_inflow)}</p>
              </div>
              <div className="rounded-xl bg-white/5 py-3">
                <p className="text-[10px] text-white/40 uppercase">Outflow</p>
                <p className="text-lg font-bold text-orange-400">{fmt(detail.total_outflow)}</p>
              </div>
            </div>
            <div className="space-y-2">
              <InfoRow label="Type" value={detail.account_type.replace('_', ' ')} />
              <InfoRow label="Institution" value={detail.institution || '—'} />
              <InfoRow label="Identifier" value={detail.identifier || '—'} />
              <InfoRow label="Linked transactions" value={String(detail.transaction_count)} />
            </div>
            <div>
              <p className="text-xs text-white/40 uppercase tracking-wide mb-2">Recent account activity</p>
              {detail.transactions.length === 0 ? (
                <p className="text-xs text-white/40">No transactions linked to this account yet.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {detail.transactions.map(t => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs text-white/80 truncate">{t.description}</p>
                        <p className="text-[10px] text-white/35">{t.txn_date} · {t.category}</p>
                      </div>
                      <span className={`text-xs font-semibold ${
                        t.txn_type === 'income' ? 'text-green-400'
                        : t.txn_type === 'transfer' ? 'text-accent-cyan' : 'text-orange-300'}`}>
                        {t.txn_type === 'income' ? '+' : t.txn_type === 'transfer' ? '⇄' : '−'}{fmt(t.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <MethodologyNote title="How balances, transfers and net worth work">
        Account balances change only through explicit edits or internal transfers you initiate. A transfer
        validates available funds, then atomically updates both balances and writes two ledger rows typed
        “transfer” — these are excluded from income, expenses, budgets and analytics, so they never inflate
        spending or net worth. Net worth = active non-credit balances − active credit-card balances, snapshotted
        once per day. No bank, UPI or payment integration exists.
      </MethodologyNote>
    </div>
  )
}

function AccountModal({ modal, close, onSaved }) {
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!modal) return
    const a = modal.account || {}
    setForm({
      name: a.name || '',
      account_type: a.account_type || 'bank',
      institution: a.institution || '',
      identifier: a.identifier || '',
      opening_balance: a.opening_balance != null ? String(a.opening_balance) : '0',
      current_balance: a.current_balance != null ? String(a.current_balance) : '',
      currency: a.currency || 'INR',
      is_active: a.is_active !== false,
    })
    setError('')
  }, [modal])

  if (!modal) return null
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      if (modal.mode === 'create') {
        await accountsAPI.create({
          name: form.name.trim(), account_type: form.account_type,
          institution: form.institution.trim() || null,
          identifier: form.identifier.trim() || null,
          opening_balance: Number(form.opening_balance) || 0,
          currency: form.currency || 'INR', is_active: form.is_active,
        })
        onSaved(`Account “${form.name.trim()}” created.`)
      } else {
        const payload = {
          name: form.name.trim(),
          account_type: form.account_type,
          institution: form.institution.trim() || null,
          identifier: form.identifier.trim() || null,
          currency: form.currency || 'INR',
          is_active: form.is_active,
        }
        if (form.current_balance !== '') payload.current_balance = Number(form.current_balance)
        await accountsAPI.update(modal.account.id, payload)
        onSaved(`Account “${form.name.trim()}” updated.`)
      }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={close}
      title={modal.mode === 'create' ? 'Add financial account' : `Edit account — ${modal.account.name}`}
      footer={
        <>
          <button onClick={close} className="btn-secondary text-sm !px-4">Cancel</button>
          <button onClick={submit} disabled={busy} className="btn-primary text-sm !px-4 flex items-center gap-2">
            {busy ? <Spinner size="sm" /> : null} {modal.mode === 'create' ? 'Create account' : 'Save changes'}
          </button>
        </>
      }>
      <form onSubmit={submit} className="space-y-4">
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Account name</label>
            <input className="input-field" value={form.name} onChange={e => set('name', e.target.value)} required />
          </div>
          <div>
            <label className="label">Account type</label>
            <select className="input-field" value={form.account_type} onChange={e => set('account_type', e.target.value)}>
              {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Institution (optional)</label>
            <input className="input-field" placeholder="e.g. HDFC" value={form.institution}
              onChange={e => set('institution', e.target.value)} />
          </div>
          <div>
            <label className="label">Masked identifier (optional)</label>
            <input className="input-field" placeholder="e.g. HDFC ••4821" value={form.identifier}
              onChange={e => set('identifier', e.target.value)} />
            <p className="text-[11px] text-white/40 mt-1">Never enter full account numbers, PINs or passwords.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="label">{modal.mode === 'create' ? 'Opening balance (₹)' : 'Current balance (₹)'}</label>
            <input type="number" step="any" className="input-field"
              value={modal.mode === 'create' ? form.opening_balance : (form.current_balance ?? '')}
              onChange={e => set(modal.mode === 'create' ? 'opening_balance' : 'current_balance', e.target.value)} />
          </div>
          <div>
            <label className="label">Currency</label>
            <input className="input-field" value={form.currency} onChange={e => set('currency', e.target.value)} maxLength={3} />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input-field" value={form.is_active ? 'active' : 'inactive'}
              onChange={e => set('is_active', e.target.value === 'active')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  )
}

function TransferModal({ open, accounts, close, onSaved }) {
  const options = accounts.filter(a => a.is_active)
  const [form, setForm] = useState({ source: '', destination: '', amount: '', date: '', description: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setForm({ source: '', destination: '', amount: '', date: new Date().toISOString().slice(0, 10), description: '' })
      setError('')
    }
  }, [open])

  if (!open) return null
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const res = await transfersAPI.create({
        source_account_id: Number(form.source),
        destination_account_id: Number(form.destination),
        amount: Number(form.amount),
        transfer_date: form.date || undefined,
        description: form.description.trim() || null,
      })
      onSaved(`Transferred ${fmt(res.amount)} from ${res.source_account_name} to ${res.destination_account_name}.`)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={close} title="Internal transfer between your accounts"
      footer={
        <>
          <button onClick={close} className="btn-secondary text-sm !px-4">Cancel</button>
          <button onClick={submit} disabled={busy || !form.source || !form.destination || !form.amount}
            className="btn-primary text-sm !px-4 flex items-center gap-2">
            {busy ? <><Spinner size="sm" /> Moving…</> : <><ArrowLeftRight className="w-4 h-4" /> Execute transfer</>}
          </button>
        </>
      }>
      <form onSubmit={submit} className="space-y-4">
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">From account</label>
            <select className="input-field" value={form.source} onChange={e => set('source', e.target.value)} required>
              <option value="">Select source…</option>
              {options.map(a => <option key={a.id} value={a.id}>{a.name} — {fmt(a.current_balance)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">To account</label>
            <select className="input-field" value={form.destination} onChange={e => set('destination', e.target.value)} required>
              <option value="">Select destination…</option>
              {options.map(a => <option key={a.id} value={a.id}>{a.name} — {fmt(a.current_balance)}</option>)}
            </select>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Amount (₹)</label>
            <input type="number" min="0.01" step="any" className="input-field" value={form.amount}
              onChange={e => set('amount', e.target.value)} required />
          </div>
          <div>
            <label className="label">Date</label>
            <input type="date" className="input-field" value={form.date} onChange={e => set('date', e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <input className="input-field" placeholder="e.g. Monthly savings sweep" value={form.description}
            onChange={e => set('description', e.target.value)} />
        </div>
        <p className="text-[11px] text-white/40 leading-relaxed">
          Transfers validate available funds, then atomically update both balances. They never count as
          income or expense and never change net worth. Paying a credit card reduces its outstanding balance.
        </p>
      </form>
    </Modal>
  )
}
