import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { balance, dateLabel, download, emptyState, money, num, purities, relative, removeSampleData, round, status, sum, today, uid, type Customer, type Product, type Purity, type State, type Transaction } from './ledger'
import { supabase } from '../utils/supabase'
import { databaseRpc, loadWorkspaceState, saveWorkspaceState } from '../utils/database'
import type { Session } from '@supabase/supabase-js'
const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  book: 'M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M3 17h17 M8 7h7 M8 11h5',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  bill: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2z M8 9h8 M8 13h8 M8 16h4',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7 5l10 4',
  bag: 'M4 8h16l1 13H3z M8 9V6a4 4 0 0 1 8 0v3',
  chart: 'M3 3v18h18 M7 15l5-5 4 3 5-7 M17 6h4v4',
  gem: 'M3 9l4-5h10l4 5-9 11z M3 9h18 M7 4l3 5 2 11 2-11 3-5',
  bars: 'M3 3v18h18 M8 17v-5 M13 17V8 M18 17V5',
  wallet: 'M20 8V5H5a2 2 0 0 0-2 2v12h18V8H5a2 2 0 0 1 0-4 M21 11h-5a2 2 0 0 0 0 4h5 M16 13h.01',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M10 2h4l1 3 3 1 3-1 1 4-2 3 2 3-1 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-1-4 2-3-2-3 1-4 3 1 3-1z',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z M16 16l5 5',
  down: 'm6 9 6 6 6-6',
  left: 'm15 6-6 6 6 6',
  arrow: 'M4 12h15 m-6-6 6 6-6 6',
  up: 'M5 16 17 4 M9 4h8v8',
  plus: 'M12 5v14 M5 12h14',
  calendar: 'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
  alert: 'M12 3 2 21h20z M12 9v5 M12 17h.01',
  coins: 'M4 7a8 4 0 1 0 16 0 8 4 0 1 0-16 0z M4 7v5c0 2 4 4 8 4s8-2 8-4V7 M4 12v5c0 2 4 4 8 4s8-2 8-4v-5',
  close: 'M6 6l12 12 M6 18 18 6',
  export: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  check: 'm5 12 4 4L19 6',
} as const
type IconName = keyof typeof icons
function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={icons[name]} /></svg>
}
const nav = [
  ['Dashboard', 'डैशबोर्ड', 'grid'], ['Customers', 'ग्राहक', 'users'], ['Credit Ledger', 'उधार खाता', 'book'], ['Payment Reminders', 'भुगतान अनुस्मारक', 'bell'], ['Billing & Invoices', 'बिल और चालान', 'bill'], ['Inventory', 'भंडार', 'box'], ['Purchases', 'खरीद', 'bag'], ['Sales', 'बिक्री', 'chart'], ['Gold & Silver Rates', 'सोना और चाँदी की दरें', 'gem'], ['Reports & Analytics', 'रिपोर्ट और विश्लेषण', 'bars'], ['Expenses', 'खर्च', 'wallet'], ['Settings', 'सेटिंग्स', 'settings'],
] as const
type Page = typeof nav[number][0]
const panel = 'rounded-[14px] border border-line bg-panel'
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line px-3.5 text-sm font-medium text-cream transition-colors hover:border-gold/45 hover:bg-white/5'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#dfbd62] px-4 text-sm font-semibold text-[#181206] transition-colors hover:bg-[#f2d675]'
const control = 'min-h-11 w-full rounded-lg border border-line bg-ink px-3 text-sm text-cream placeholder:text-muted'
type Modal = { type: 'customer' | 'product' | 'purchase' | 'expense' | 'rates' | 'profile' | 'invoice' | 'payment' | 'reschedule' | 'stock' | 'search' | 'report'; id?: string }
const descriptions: Partial<Record<Page, string>> = {
  Customers: 'Manage customer profiles, purchase histories and statements.',
  'Credit Ledger': 'Track customer balances, installment payments and due dates.',
  'Payment Reminders': 'Review upcoming collections and follow up on overdue balances.',
  'Billing & Invoices': 'Calculate jewellery pricing and issue itemized invoices in NPR.',
  Inventory: 'Monitor jewellery stock, metal weights and inventory valuation.',
  Purchases: 'Record supplier purchases and reconcile outstanding balances.',
  Sales: 'Review completed sales, invoices and payment activity.',
  'Gold & Silver Rates': 'Manage daily metal rates and review historical prices.',
  'Reports & Analytics': 'Review business performance and export date-filtered reports.',
  Expenses: 'Record and review operating expenses.',
  Settings: 'Manage workspace language and in-app reminder preferences.',
}
function Jewel() {
  const outline = '32,86 88,30 286,30 344,86 188,231'
  return <svg aria-hidden="true" viewBox="0 0 400 256" className="absolute -right-5 top-1/2 h-[225px] w-[355px] -translate-y-1/2 text-gold sm:right-0 md:right-4 md:h-[245px] md:w-[390px] opacity-[.30] max-sm:opacity-[.13]" fill="none">
    <defs><pattern id="hero-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".7" fill="#e0bd60" opacity=".45" /></pattern><radialGradient id="jewel-light"><stop stopColor="#a47826" stopOpacity=".55" /><stop offset="1" stopColor="#a47826" stopOpacity="0" /></radialGradient></defs>
    <ellipse cx="223" cy="118" rx="175" ry="112" fill="url(#jewel-light)" />
    <path d="M0 0h400v256H0z" fill="url(#hero-dots)" opacity=".65" />
    <g transform="translate(47 25) scale(.81)" stroke="currentColor" strokeWidth="1">
      <polygon points={outline} /><path d="M32 86h312M88 30l22 56 78 145 79-145 19-56M88 30l99 56 99-56M110 86l39-56 39 56 39-56 40 56M188 86v145M32 86l119 39 37 106 39-106 117-39M110 86l41 39 37-39 39 39 40-39M151 125l37 35 39-35" />
      <path d="M88 30l63 95 76-95m59 0-59 95-78-95M32 86l156 74 156-74" opacity=".5" />
      <path d="M66 21v19m-9-9h18M303 129v20m-10-10h20M331 47v12m-6-6h12M116 178v12m-6-6h12" />
    </g>
  </svg>
}
function Badge({ value }: { value: string }) {
  const style = ['Paid', 'In stock', 'Sale'].includes(value) ? 'bg-positive/10 text-positive' : ['Overdue', 'Out of stock'].includes(value) ? 'bg-negative/10 text-negative' : 'bg-gold/10 text-gold'
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style}`}><span className="size-1.5 rounded-full bg-current" />{value}</span>
}
function Empty({ children = 'No records match this view.' }: { children?: ReactNode }) { return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p> }
function Table({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <Empty />
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-line bg-white/[.025] text-muted"><tr>{heads.map((head, i) => <th key={i} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{head}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i} className="border-b border-line last:border-0 hover:bg-white/[.025]">{row.map((cell, j) => <td key={j} className="whitespace-nowrap px-4 py-3">{cell}</td>)}</tr>)}</tbody></table></div>
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="grid min-w-0 gap-1.5 text-sm font-medium text-muted">{label}{children}</label> }
function Input({ name, type = 'text', value, min, required = true }: { name: string; type?: string; value?: string | number; min?: number; required?: boolean }) {
  return <input className={control} name={name} type={type} defaultValue={value} min={min} step={type === 'number' ? 'any' : undefined} required={required} />
}
function Chart({ title, subtitle, series, labels, format = num, controls }: { title: string; subtitle: string; series: { name: string; values: number[]; color: string }[]; labels: string[]; format?: (n: number) => string; controls?: ReactNode }) {
  const [point, select] = useState<number | null>(null)
  const maxValue = Math.max(1, ...series.flatMap(s => s.values))
  const step = Math.pow(10, Math.floor(Math.log10(maxValue / 4)))
  const max = Math.ceil(maxValue / (step * 4)) * step * 4
  const x = (i: number) => 4 + i * 592 / Math.max(1, labels.length - 1)
  const y = (v: number) => 138 - v / max * 132
  return <section className={`${panel} min-w-0 px-4 py-4 sm:px-5`}>
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2"><div><h2 className="font-display text-xl font-semibold">{title}</h2><p className="mt-1 text-sm text-muted">{subtitle}</p></div>{controls}</div>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">{series.map(s => <span key={s.name} className="flex items-center gap-2 text-sm text-muted"><span className="size-2 rounded-full" style={{ background: s.color }} />{s.name}</span>)}</div>
    <div className="mt-3 flex gap-2">
      <div className="flex h-[146px] shrink-0 flex-col justify-between py-0.5 text-right text-xs text-muted">{[4, 3, 2, 1, 0].map(v => <span key={v}>{format(max * v / 4)}</span>)}</div>
      <div className="min-w-0 flex-1">
        <div className="relative">
          <svg role="img" aria-label={title} viewBox="0 0 600 144" preserveAspectRatio="none" className="h-[146px] w-full overflow-visible">
            <defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor={series[0]?.color ?? '#e0bd60'} stopOpacity=".20" /><stop offset="1" stopColor={series[0]?.color ?? '#e0bd60'} stopOpacity="0" /></linearGradient></defs>
            {[4, 3, 2, 1, 0].map(v => <path key={v} d={`M0 ${y(max * v / 4)}H600`} stroke="#302d25" strokeDasharray={v ? '4 4' : undefined} vectorEffect="non-scaling-stroke" />)}
            {series.map((s, j) => {
              const points = s.values.map((v, i) => [x(i), y(v)])
              const path = points.reduce((d, [px, py], i) => {
                if (!i) return `M${px} ${py}`
                const [a, b] = points[i - 1]; const mid = (a + px) / 2
                return `${d} C${mid} ${b} ${mid} ${py} ${px} ${py}`
              }, '')
              return <g key={s.name}>{!j && points.length > 1 && <path d={`${path} L${x(points.length - 1)} 138 H4Z`} fill="url(#chart-fill)" />}<path d={path} fill="none" stroke={s.color} strokeWidth="2.3" vectorEffect="non-scaling-stroke" />{points.map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx="3.1" ry="3.1" fill="#161615" stroke={s.color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}</g>
            })}
          </svg>
          {point !== null && labels[point] && <div className="pointer-events-none absolute right-1 top-1 z-10 rounded-lg border border-line bg-ink px-3 py-2 text-xs shadow-xl">{labels[point]}{series.map(s => <div key={s.name} style={{ color: s.color }}>{s.name}: {num(s.values[point] ?? 0)}</div>)}</div>}
        </div>
        <div className="flex justify-between gap-0.5">{labels.map((label, i) => <button key={i} type="button" className="min-h-11 min-w-0 text-xs text-muted hover:text-gold" onMouseEnter={() => select(i)} onMouseLeave={() => select(null)} onFocus={() => select(i)} onBlur={() => select(null)} onClick={() => select(point === i ? null : i)}>{label}</button>)}</div>
      </div>
    </div>
  </section>
}
function ModalShell({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement as HTMLElement | null
    dialog?.showModal()
    return () => { dialog?.close(); previous?.focus() }
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close() } }} className={`${panel} fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto p-5 text-cream shadow-2xl backdrop:bg-black/75 sm:p-6`}>
    <header className="mb-5 flex items-center justify-between gap-2" data-no-print><h2 id="dialog-title" className="font-display text-2xl font-semibold">{title}</h2><button type="button" className={`${btn} w-11 !px-0`} aria-label="Close dialog" onClick={close}><Icon name="close" /></button></header>{children}
  </dialog>
}
function Photo({ photo, name }: { photo?: string; name: string }) {
  const [failed, fail] = useState(false)
  return photo && !failed ? <img src={photo} alt={name} onError={() => fail(true)} className="size-12 rounded-lg object-cover" /> : <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-gold/10 text-gold"><Icon name="gem" /></span>
}
async function readPhoto(file: FormDataEntryValue | null): Promise<string | undefined> {
  if (!(file instanceof File) || !file.size) return undefined
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 600_000) throw new Error('Choose a JPEG, PNG or WebP image under 600 KB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = file.type === 'image/jpeg' && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = file.type === 'image/png' && bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)
  const webp = file.type === 'image/webp' && bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  if (!jpeg && !png && !webp) throw new Error('The file contents do not match a supported JPEG, PNG or WebP image.')
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('The image could not be read.'))
    reader.readAsDataURL(file)
  })
}
const salesGraph = (transactions: Transaction[], days: number, end = today()) => {
  const buckets = days === 7 ? 7 : 6
  const endDate = new Date(`${end}T12:00:00`)
  const dates = Array.from({ length: days }, (_, i) => {
    const d = new Date(endDate); d.setDate(d.getDate() - days + 1 + i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
  const groups = Array.from({ length: Math.min(days, buckets) }, (_, i) => {
    const total = Math.min(days, buckets)
    return dates.slice(Math.floor(i * days / total), Math.floor((i + 1) * days / total))
  })
  return { labels: groups.map(group => new Date(`${group[0]}T12:00:00`).toLocaleDateString('en-GB', days === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })), series: (['Sale', 'Purchase'] as const).map((kind, i) => ({ name: `${kind}s`, color: i ? '#8d98ad' : '#dfbd62', values: groups.map(group => sum(transactions.filter(t => t.kind === kind && group.includes(t.date)), t => t.total)) })) }
}

const LOGIN_LIMIT_KEY = 'maruf-login-limit-v1'
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_LOCK_MS = 15 * 60 * 1000
const LOGIN_MAX_FAILURES = 5
type LoginLimit = { count: number; startedAt: number; lockedUntil: number }
function getLoginLimit(): LoginLimit {
  try {
    const stored = localStorage.getItem(LOGIN_LIMIT_KEY)
    if (!stored) return { count: 0, startedAt: 0, lockedUntil: 0 }
    const parsed = JSON.parse(stored) as Partial<LoginLimit>
    if (typeof parsed.lockedUntil === 'number' && parsed.lockedUntil > Date.now()) return { count: Number(parsed.count) || LOGIN_MAX_FAILURES, startedAt: Number(parsed.startedAt) || Date.now(), lockedUntil: parsed.lockedUntil }
    if (typeof parsed.startedAt === 'number' && Date.now() - parsed.startedAt < LOGIN_WINDOW_MS) return { count: Number(parsed.count) || 0, startedAt: parsed.startedAt, lockedUntil: 0 }
    localStorage.removeItem(LOGIN_LIMIT_KEY)
  } catch { /* Keep the form usable when browser storage is unavailable. */ }
  return { count: 0, startedAt: 0, lockedUntil: 0 }
}
function recordLoginFailure(): LoginLimit {
  const current = getLoginLimit()
  const now = Date.now()
  const next = now - current.startedAt < LOGIN_WINDOW_MS
    ? { ...current, count: current.count + 1 }
    : { count: 1, startedAt: now, lockedUntil: 0 }
  if (next.count >= LOGIN_MAX_FAILURES) next.lockedUntil = now + LOGIN_LOCK_MS
  try { localStorage.setItem(LOGIN_LIMIT_KEY, JSON.stringify(next)) } catch { /* Supabase Auth also applies server-side request limits. */ }
  return next
}
function clearLoginFailures() {
  try { localStorage.removeItem(LOGIN_LIMIT_KEY) } catch { /* Ignore unavailable browser storage. */ }
}

function AuthScreen() {
  const [mode, setMode] = useState<'sign-in' | 'forgot'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [limit, setLimit] = useState<LoginLimit>(getLoginLimit)
  useEffect(() => {
    const timer = setInterval(() => setLimit(getLoginLimit()), 1000)
    return () => clearInterval(timer)
  }, [])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'sign-in') {
        if (limit.lockedUntil > Date.now()) {
          setError('Too many failed attempts. Try again after the lockout ends.')
          return
        }
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) {
          const nextLimit = recordLoginFailure()
          setLimit(nextLimit)
          setError(nextLimit.lockedUntil > Date.now() ? 'Too many failed attempts. Sign-in is locked for 15 minutes.' : 'Sign-in failed. Check your email and password.')
          return
        }
        clearLoginFailures()
        setLimit({ count: 0, startedAt: 0, lockedUntil: 0 })
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (authError) throw authError
        setMessage('If an account exists for that email, a password reset link has been sent.')
      }
    } catch (authError) { setError(authError instanceof Error ? authError.message : 'Authentication failed.') }
    finally { setBusy(false) }
  }
  const locked = limit.lockedUntil > Date.now()
  const minutes = Math.max(1, Math.ceil((limit.lockedUntil - Date.now()) / 60000))
  return <main className="grid min-h-screen place-items-center px-4 py-10">
    <section className={`${panel} w-full max-w-md p-6 sm:p-8`}>
      <div className="mb-6 text-center"><span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl border border-gold/35 bg-gold/10 text-gold"><Icon name="gem" size={24} /></span><h1 className="font-display text-2xl font-semibold">Maruf Jewellery Manager</h1><p className="mt-2 text-sm text-muted">Sign in to access the private database workspace.</p></div>
      <form className="grid gap-4" onSubmit={submit}>
        <Field label="Email"><input className={control} type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></Field>
        {mode === 'sign-in' && <Field label="Password"><input className={control} type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></Field>}
        {locked && mode === 'sign-in' && <p role="status" className="text-sm text-negative">Sign-in paused after repeated failures. Try again in about {minutes} minute{minutes === 1 ? '' : 's'}.</p>}
        {error && <p role="alert" className="text-sm text-negative">{error}</p>}{message && <p role="status" className="text-sm text-positive">{message}</p>}
        <button className={primary} disabled={busy || (locked && mode === 'sign-in')} type="submit">{busy ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Send reset link'}</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted"><button className="font-medium text-gold hover:text-[#f2d675]" type="button" onClick={() => { setMode(mode === 'sign-in' ? 'forgot' : 'sign-in'); setError(''); setMessage('') }}>{mode === 'sign-in' ? 'Forgot password?' : 'Back to sign in'}</button></p>
    </section>
  </main>
}

function UpdatePasswordScreen({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setMessage('')
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (updateError) { setError(updateError.message); return }
    setMessage('Password updated. Opening your workspace…')
    onComplete()
  }
  return <main className="grid min-h-screen place-items-center px-4 py-10"><section className={`${panel} w-full max-w-md p-6 sm:p-8`}><div className="mb-6 text-center"><span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl border border-gold/35 bg-gold/10 text-gold"><Icon name="gem" size={24} /></span><h1 className="font-display text-2xl font-semibold">Choose a new password</h1><p className="mt-2 text-sm text-muted">Set a new password for your account.</p></div><form className="grid gap-4" onSubmit={submit}><Field label="New password"><input className={control} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} /></Field><Field label="Confirm new password"><input className={control} type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={event => setConfirm(event.target.value)} /></Field>{error && <p role="alert" className="text-sm text-negative">{error}</p>}{message && <p role="status" className="text-sm text-positive">{message}</p>}<button className={primary} type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button></form></section></main>
}

export default function App() {
  const [state, setState] = useState<State>(emptyState)
  const [session, setSession] = useState<Session | null>(null)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [dbLoading, setDbLoading] = useState(true)
  const [dbError, setDbError] = useState('')
  const [dbRetry, setDbRetry] = useState(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const [page, setPage] = useState<Page>('Dashboard')
  const [collapsed, collapse] = useState(false)
  const [mobile, openMobile] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [period, setPeriod] = useState(7)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [reportStart, setReportStart] = useState(relative(-29))
  const [reportEnd, setReportEnd] = useState(today())
  const [search, setSearch] = useState('')
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4200); return () => clearTimeout(timer) }, [toast])

  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      setSession(nextSession)
      setDbLoading(Boolean(nextSession))
      setAuthLoading(false)
    })
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setDbError(sessionError.message)
      setSession(data.session)
      setDbLoading(Boolean(data.session))
      setAuthLoading(false)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (recoveryMode) { setDbLoading(false); return }
    if (!session) { setDbLoading(false); setState(emptyState()); return }
    let active = true
    setDbLoading(true)
    setDbError('')
    void (async () => {
      try {
        const claimed = await databaseRpc<boolean>('claim_workspace')
        if (claimed !== true) throw new Error('This account is not configured as the workspace owner. Assign its Supabase Auth UID to workspace_settings.owner_id.')
        let remoteState = await loadWorkspaceState()
        const hasRemoteData = remoteState.customers.length + remoteState.products.length + remoteState.transactions.length + remoteState.rates.length > 0
        if (!hasRemoteData) {
          let localState: State | undefined
          try {
            const localJson = localStorage.getItem('maruf-ledger-v2') ?? localStorage.getItem('maruf-ledger-v1')
            if (localJson) localState = removeSampleData(JSON.parse(localJson) as State)
          } catch { localState = undefined }
          if (localState) {
            const hasLocalData = localState.customers.length + localState.products.length + localState.transactions.length + localState.rates.length > 0 || localState.language !== 'en' || !localState.reminders
            if (hasLocalData) {
              await saveWorkspaceState(localState)
              remoteState = localState
            }
          }
        }
        if (active) setState(remoteState)
        try { localStorage.removeItem('maruf-ledger-v1'); localStorage.removeItem('maruf-ledger-v2') } catch { /* Database is now the source of truth. */ }
      } catch (loadError) {
        if (active) setDbError(loadError instanceof Error ? loadError.message : 'Could not load the database workspace.')
      } finally { if (active) setDbLoading(false) }
    })()
    return () => { active = false }
  }, [session?.user.id, dbRetry, recoveryMode])

  if (authLoading) return <div className="grid min-h-screen place-items-center text-sm text-muted">Checking your session…</div>
  if (!session) return <AuthScreen />
  if (recoveryMode) return <UpdatePasswordScreen onComplete={() => setRecoveryMode(false)} />
  if (dbLoading) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading your database workspace…</div>
  if (dbError) return <main className="grid min-h-screen place-items-center px-4"><section className={`${panel} w-full max-w-lg p-6`}><h1 className="font-display text-2xl font-semibold">Database connection issue</h1><p role="alert" className="mt-3 text-sm text-negative">{dbError}</p><p className="mt-3 text-sm text-muted">Confirm that the backend schema is installed in Supabase and that your account can claim the workspace.</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button className={btn} onClick={() => void supabase.auth.signOut()}>Sign out</button><button className={primary} onClick={() => setDbRetry(value => value + 1)}>Retry connection</button></div></section></main>

  const { transactions, customers, products, rates } = state
  const currentRates = rates[0] ?? { date: '', time: '', values: { '24K': 0, '22K': 0, '18K': 0, Silver: 0 } }
  const hi = state.language === 'hi'
  const tr = (en: string, hindi: string) => hi ? hindi : en
  const pageTitle = (p: Page) => tr(p, nav.find(n => n[0] === p)?.[1] ?? p)
  const notify = (text: string) => setToast(text)
  const save = (next: State, message: string) => {
    const previous = state
    setState(next)
    notify('Saving to database…')
    saveQueue.current = saveQueue.current.catch(() => undefined).then(async () => {
      await saveWorkspaceState(next)
      notify(message)
    }).catch(saveError => {
      setState(current => current === next ? previous : current)
      const message = `Database save failed: ${saveError instanceof Error ? saveError.message : 'unknown error'}`
      setError(message)
      notify(message)
    })
    return true
  }
  const goto = (target: Page) => { setPage(target); setQuery(''); setFilter('All'); openMobile(false); window.scrollTo({ top: 0 }); }
  const show = (type: Modal['type'], id?: string) => { setError(''); setSearch(''); setModal({ type, id }) }
  const close = () => setModal(null)
  const sales = transactions.filter(t => t.kind === 'Sale')
  const purchases = transactions.filter(t => t.kind === 'Purchase')
  const expenses = transactions.filter(t => t.kind === 'Expense')
  const dues = sales.filter(t => balance(t) > 0).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const low = products.filter(p => p.qty <= 3)
  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const monthSales = sales.filter(t => t.date.startsWith(today().slice(0, 7)))
  const metrics: { label: string; value: string; icon: IconName; detail: string; accent?: boolean }[] = [
    { label: tr('Total Sales Today', 'आज की कुल बिक्री'), value: money(sum(sales.filter(t => t.date === today()), t => t.total)), icon: 'chart', detail: `${sales.filter(t => t.date === today()).length} sales today` },
    { label: tr('Total Purchases', 'कुल खरीद'), value: money(sum(purchases.filter(t => t.date === today()), t => t.total)), icon: 'bag', detail: 'Purchases today' },
    { label: tr('Customer Dues', 'ग्राहक बकाया'), value: money(sum(dues, balance)), icon: 'book', detail: `${dues.length} open invoices` },
    { label: tr('Cash Received', 'प्राप्त नकद'), value: money(sum(sales.flatMap(t => t.payments).filter(p => p.date === today()), p => p.amount)), icon: 'wallet', detail: 'Payments collected today' },
    { label: tr('Gold Stock', 'सोने का भंडार'), value: `${num(sum(products.filter(p => p.purity !== 'Silver'), p => p.net * p.qty))} g`, icon: 'gem', detail: 'Net gold weight' },
    { label: tr('Silver Stock', 'चाँदी का भंडार'), value: `${num(sum(products.filter(p => p.purity === 'Silver'), p => p.net * p.qty))} g`, icon: 'coins', detail: 'Net silver weight' },
    { label: tr('Monthly Revenue', 'मासिक राजस्व'), value: money(sum(monthSales, t => t.total)), icon: 'bars', detail: 'Sales this month', accent: true },
    { label: tr('Est. Gross Profit', 'अनुमानित सकल लाभ'), value: money(sum(monthSales, t => t.total - (t.tax ?? 0) - t.cost)), icon: 'chart', detail: 'Before operating expenses', accent: true },
  ]
  const graph = salesGraph(transactions, period)
  const matches = (...values: string[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const visibleTransactions = (items: Transaction[]) => items.filter(t => matches(t.name, t.id) && (filter === 'All' || status(t) === filter))
  const link = (label: string, fn: () => void) => <button type="button" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md text-sm font-medium text-gold hover:text-[#f2d675]" onClick={fn}>{label}<Icon name="arrow" size={15} /></button>
  const action = (label: string, fn: () => void, icon: IconName = 'plus') => <button type="button" className={primary} onClick={fn}><Icon name={icon} size={17} />{label}</button>
  const transTable = (items: Transaction[]) => <Table heads={['Reference', 'Customer / supplier', 'Date', 'Type', 'Amount', 'Status']} rows={items.map(t => [<button className="min-h-11 font-medium text-gold" onClick={() => show('invoice', t.id)}>{t.id}</button>, t.name, dateLabel(t.date), t.kind, money(t.total), <Badge value={status(t)} />])} />
  const selected = transactions.find(t => t.id === modal?.id)
  const person = customers.find(c => c.id === modal?.id)
  const stock = products.find(p => p.id === modal?.id)
  const report = transactions.filter(t => t.date >= reportStart && t.date <= reportEnd)
  const rSales = report.filter(t => t.kind === 'Sale'), rPurchase = report.filter(t => t.kind === 'Purchase'), rExpenses = report.filter(t => t.kind === 'Expense')
  const byPaymentDate = (kind: Transaction['kind']) => sum(transactions.filter(t => t.kind === kind).flatMap(t => t.payments).filter(p => p.date >= reportStart && p.date <= reportEnd), p => p.amount)
  const reportRows: [string, number][] = [
    ['Sales revenue', sum(rSales, t => t.total)], ['Purchases', sum(rPurchase, t => t.total)], ['Estimated gross profit', sum(rSales, t => t.total - (t.tax ?? 0) - t.cost)], ['Cash received', byPaymentDate('Sale')], ['Cash paid', byPaymentDate('Purchase') + byPaymentDate('Expense')], ['Expenses', sum(rExpenses, t => t.total)], ['Inventory valuation (current)', sum(products, p => p.qty * p.cost)], ['Customer balances (current)', sum(dues, balance)], ['Supplier balances (current)', sum(purchases, balance)],
  ]
  const reportDays = Math.max(1, Math.min(366, Math.round((Date.parse(reportEnd) - Date.parse(reportStart)) / 86400000) + 1 || 1))
  const updateTransaction = (t: Transaction, message: string) => { if (save({ ...state, transactions: transactions.map(item => item.id === t.id ? t : item) }, message)) close() }
  const formSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const s = (key: string) => String(f.get(key) ?? '').trim()
    const n = (key: string) => Number(s(key))
    try {
      if (modal?.type === 'customer') {
        if (!s('name') || !s('phone')) throw new Error('Enter a customer name and mobile number.')
        const item: Customer = { id: modal.id ?? uid(), name: s('name'), phone: s('phone'), address: s('address'), photo: (await readPhoto(f.get('photo'))) ?? person?.photo }
        const nextCustomers = modal.id ? customers.map(customer => customer.id === modal.id ? item : customer) : [...customers, item]
        if (save({ ...state, customers: nextCustomers }, modal.id ? 'Customer updated.' : 'Customer added.')) close()
      } else if (modal?.type === 'product') {
        if (!s('name') || n('net') > n('gross') || !Number.isInteger(n('qty'))) throw new Error('Enter a name, valid weights and a whole quantity.')
        const item: Product = { id: s('id') || `SKU-${uid()}`, name: s('name'), purity: s('purity') as Purity, gross: n('gross'), net: n('net'), cost: round(n('cost')), qty: n('qty'), photo: await readPhoto(f.get('photo')) }
        if (products.some(p => p.id === item.id)) throw new Error('This product ID already exists.')
        if (save({ ...state, products: [...products, item] }, 'Product added.')) close()
      } else if (modal?.type === 'stock' && stock) {
        if (!Number.isInteger(n('qty')) || n('qty') < 0) throw new Error('Enter a whole, non-negative quantity.')
        if (save({ ...state, products: products.map(p => p.id === stock.id ? { ...p, qty: n('qty') } : p) }, 'Inventory adjusted.')) close()
      } else if (modal?.type === 'purchase' || modal?.type === 'expense') {
        const product = products.find(p => p.id === s('product'))
        const isPurchase = modal.type === 'purchase'
        const qty = n('qty')
        const unitCost = product ? round(round(product.net * n('rate')) + round(product.net * n('making'))) : 0
        const amount = isPurchase ? round(unitCost * qty) : round(n('amount'))
        if (!s('name') || amount <= 0 || (isPurchase && (!product || !Number.isInteger(qty) || qty < 1))) throw new Error('Check the name, quantity and total amount.')
        const paid = isPurchase ? round(n('paid')) : amount
        if (paid > amount) throw new Error('Payment cannot exceed the transaction total.')
        const id = s('invoice') || `${isPurchase ? 'PUR' : 'EXP'}-${uid()}`
        if (transactions.some(t => t.id === id)) throw new Error('This invoice number is already in use.')
        const item: Transaction = { id, kind: isPurchase ? 'Purchase' : 'Expense', name: s('name'), date: s('date'), due: s('due'), time: '', total: amount, cost: 0, product, qty, rate: n('rate'), making: n('making'), payments: paid > 0 ? [{ date: s('date'), amount: paid }] : [] }
        const newProducts = product ? products.map(p => p.id !== product.id ? p : { ...p, qty: p.qty + qty, cost: round((p.cost * p.qty + amount) / (p.qty + qty)) }) : products
        if (save({ ...state, products: newProducts, transactions: [item, ...transactions] }, `${item.kind} recorded.`)) close()
      } else if (modal?.type === 'rates') {
        if (s('date') > today()) throw new Error('Enter an effective date no later than today.')
        const values = Object.fromEntries(purities.map(p => [p, round(n(p))])) as Record<Purity, number>
        const list = [{ date: s('date'), time: s('time'), values }, ...rates].sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
        if (save({ ...state, rates: list }, 'Metal rates saved.')) close()
      } else if (modal?.type === 'payment' && selected) {
        const amount = round(n('amount'))
        if (amount <= 0 || amount > balance(selected)) throw new Error('Enter a payment between zero and the outstanding balance.')
        updateTransaction({ ...selected, payments: [...selected.payments, { amount, date: s('date') }] }, 'Payment recorded.')
      } else if (modal?.type === 'reschedule' && selected) {
        updateTransaction({ ...selected, due: s('date'), time: s('time'), history: [...(selected.history ?? []), `${dateLabel(today())}: moved from ${dateLabel(selected.due)} ${selected.time} to ${dateLabel(s('date'))} at ${s('time')}`] }, 'Reminder rescheduled.')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save this record.') }
  }
  const form = (content: ReactNode, label = 'Save record') => <form className="grid gap-4" onSubmit={formSubmit}><div className="grid gap-4 sm:grid-cols-2">{content}</div>{error && <p role="alert" className="text-sm text-negative">{error}</p>}<div className="flex justify-end gap-2"><button type="button" className={btn} onClick={close}>Cancel</button><button type="submit" className={primary}>{label}</button></div></form>
  const filterBar = (placeholder: string, options?: string[]) => <div className="flex flex-wrap items-center gap-3 p-4"><label className="relative min-w-[min(100%,240px)] flex-1"><span className="sr-only">{placeholder}</span><span className="pointer-events-none absolute left-3 top-3 text-muted"><Icon name="search" /></span><input className={`${control} pl-10`} value={query} onChange={e => setQuery(e.target.value)} placeholder={placeholder} /></label>{options && <select aria-label="Filter records" className={`${control} w-auto`} value={filter} onChange={e => setFilter(e.target.value)}>{['All', ...options].map(o => <option key={o}>{o}</option>)}</select>}</div>
  const ledgerTable = (items: Transaction[], reminders = false) => <Table heads={['Customer', 'Invoice', 'Total bill', 'Paid', 'Outstanding', 'Due date', 'Time', 'Status', 'Actions']} rows={items.map(t => [
    t.name, <button className="min-h-11 text-gold" onClick={() => show('invoice', t.id)}>{t.id}</button>, money(t.total), money(t.total - balance(t)), <span className="text-gold">{money(balance(t))}</span>, dateLabel(t.due), t.time || '—', <Badge value={status(t)} />, <div className="flex gap-2">{balance(t) > 0 && <button type="button" className={btn} onClick={() => show('payment', t.id)}>{reminders ? 'Mark as paid' : 'Record payment'}</button>}{reminders && <button type="button" className={btn} onClick={() => show('reschedule', t.id)}>Reschedule</button>}</div>,
  ])} />
  return <div className="min-h-screen">
    {mobile && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/70 lg:hidden" onClick={() => openMobile(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line bg-[#111110] transition-[width,transform] ${mobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'w-60 lg:w-[76px]' : 'w-60'}`}>
      <button className="flex min-h-[82px] w-full items-center gap-3 border-b border-line px-4 text-left" onClick={() => goto('Dashboard')} aria-label="Maruf Jewellery Manager home">
        <span className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-gold/35 bg-gold/10 text-gold"><Icon name="gem" size={23} /></span>
        <span className={collapsed ? 'lg:hidden' : ''}><span className="block font-display text-[22px] leading-none tracking-[.16em] text-gold">MARUF</span><span className="mt-1.5 block text-[12px] font-medium tracking-[.075em] text-muted">JEWELLERY MANAGER</span></span>
      </button>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {[[0, 1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11]].map((group, i) => <div key={i} className={i ? 'mt-4' : ''}>
          <p className={`mb-1.5 px-2 text-xs font-semibold tracking-[.16em] text-muted ${collapsed ? 'lg:sr-only' : ''}`}>{[tr('WORKSPACE', 'कार्यक्षेत्र'), tr('OPERATIONS', 'संचालन'), tr('BUSINESS', 'व्यवसाय')][i]}</p>
          {group.map(j => { const [label, hindi, icon] = nav[j]; return <button key={label} title={tr(label, hindi)} aria-label={tr(label, hindi)} aria-current={page === label ? 'page' : undefined} className={`relative mb-0.5 flex min-h-11 w-full items-center gap-3 rounded-lg border px-2.5 text-left text-sm transition-colors ${page === label ? 'border-gold/20 bg-gold/[.12] font-semibold text-gold shadow-[inset_2px_0_0_#dfbd62]' : 'border-transparent text-muted hover:bg-white/5 hover:text-cream'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`} onClick={() => goto(label)}><span className="text-gold"><Icon name={icon} size={17} /></span><span className={collapsed ? 'lg:hidden' : ''}>{tr(label, hindi)}</span></button> })}
        </div>)}
      </div>
      <button type="button" className="hidden min-h-14 items-center gap-3 border-t border-line px-5 text-sm text-muted hover:text-gold lg:flex" onClick={() => collapse(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}><span className={collapsed ? 'rotate-180' : ''}><Icon name="left" size={17} /></span>{!collapsed && tr('Collapse sidebar', 'साइडबार छोटा करें')}</button>
    </aside>
    <div className={collapsed ? 'lg:pl-[76px]' : 'lg:pl-60'}>
      <header className="flex min-h-[69px] items-center justify-between gap-2 border-b border-line bg-[#10100f] px-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-2"><button type="button" className={`${btn} w-11 !px-0 lg:hidden`} aria-label="Open navigation" aria-expanded={mobile} onClick={() => openMobile(!mobile)}><Icon name="menu" /></button><div className="flex min-w-0 items-center gap-2 text-sm"><span className="hidden text-muted sm:inline">{tr('Workspace', 'कार्यक्षेत्र')}</span><span className="hidden text-muted sm:inline">/</span><span className="truncate font-medium">{pageTitle(page)}</span></div></div>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <button type="button" className={`${btn} w-11 !px-0 text-muted sm:w-auto sm:!px-3`} aria-label="Search workspace" onClick={() => show('search')}><Icon name="search" size={17} /><span className="hidden sm:inline">{tr('Search', 'खोजें')}</span></button>
          <button type="button" className="relative grid size-11 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-gold" aria-label="Payment notifications" onClick={() => goto('Payment Reminders')}><Icon name="bell" />{state.reminders && dues.length > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full border border-ink bg-gold" />}</button>
          <span className="hidden h-7 w-px bg-line sm:block" />
          <button type="button" className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-left hover:bg-white/5" onClick={() => void supabase.auth.signOut()} aria-label="Sign out"><span className="grid size-9 place-items-center rounded-full border border-gold/30 bg-gold/10 text-sm font-semibold text-gold">MJ</span><span className="hidden max-w-44 truncate text-sm font-medium sm:block">{session.user.email}<span className="block text-xs font-normal text-muted">Sign out</span></span></button>
        </div>
      </header>
      <main className="mx-auto max-w-[1680px] px-3 pt-5 pb-8 sm:px-7 sm:pt-6">
        {page === 'Dashboard' ? <>
          <section className="relative isolate overflow-hidden rounded-[15px] border border-[#3b3020] bg-[#191610] px-5 py-5 sm:px-7 sm:py-5">
            <Jewel />
            <div className="relative">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[.17em] text-gold"><span className="h-px w-5 bg-gold" />{tr('BUSINESS OVERVIEW', 'व्यवसाय अवलोकन')}</div>
              <h1 className="mt-1.5 font-display text-[29px] leading-tight font-medium sm:text-[39px]">{tr('Executive Dashboard', 'कार्यकारी डैशबोर्ड')}</h1>
              <p className="mt-1.5 text-sm text-[#c9c0ae]">{tr('Luxury in Every Detail. Precision in Every Transaction.', 'हर विवरण में ऐश्वर्य। हर लेन-देन में सटीकता।')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted"><span className="inline-flex items-center gap-2"><span className="text-gold"><Icon name="calendar" size={15} /></span>{new Date().toLocaleDateString(hi ? 'hi-IN' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
            </div>
          </section>
          <div className="mt-4 mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><div><h2 className="font-display text-[22px] font-semibold">{tr('Financial Snapshot', 'वित्तीय स्थिति')}</h2><p className="text-sm text-muted">{tr('A clear view of your boutique’s performance.', 'अपने प्रतिष्ठान के प्रदर्शन पर एक नज़र।')}</p></div><div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={() => show('customer')}><Icon name="users" size={16} />{tr('Add Customer', 'ग्राहक जोड़ें')}</button>{action(tr('New Invoice', 'नया चालान'), () => goto('Billing & Invoices'))}</div></div>
          <div className="grid grid-cols-2 gap-2.5 min-[1050px]:grid-cols-4 min-[1050px]:gap-3">
            {metrics.map(m => <article key={m.label} className={`${panel} min-w-0 px-3 py-3 sm:px-3.5`}>
              <div className="flex items-center gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-lg border border-gold/15 bg-gold/[.08] text-gold"><Icon name={m.icon} size={16} /></span><h3 className="text-sm leading-tight text-muted">{m.label}</h3></div>
              <div className={`mt-2 text-[clamp(15px,2.1vw,22px)] leading-tight font-semibold tracking-[-.035em] break-words ${m.accent ? 'text-gold' : 'text-cream'}`}>{m.value}</div>
              <div className="mt-1 text-sm leading-tight text-muted">{m.detail}</div>
            </article>)}
          </div>
          <div className="mt-4 grid gap-3 min-[1150px]:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <Chart title={tr('Sales & Purchase Overview', 'बिक्री और खरीद अवलोकन')} subtitle="Transaction volume in NPR" labels={graph.labels} series={graph.series} format={v => v ? `${num(v / 1000)}k` : '0'} controls={<select aria-label="Chart period" className={`${control} w-auto bg-panel`} value={period} onChange={e => setPeriod(Number(e.target.value))}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>} />
            <section className={`${panel} min-w-0 px-4 py-3 sm:px-5`}><div className="flex items-center justify-between gap-2"><h2 className="font-display text-xl font-semibold">{tr('Payment Reminders', 'भुगतान अनुस्मारक')}</h2><span className="grid size-8 place-items-center rounded-lg border border-gold/15 bg-gold/10 text-gold"><Icon name="bell" size={16} /></span></div><p className="mt-0.5 text-sm text-muted">Upcoming and overdue collections</p>
              {state.reminders && dues.length ? <div className="mt-2 divide-y divide-line">{dues.slice(0, 3).map(t => <button key={t.id} className="flex min-h-[56px] w-full items-center gap-2.5 rounded-md py-1.5 text-left hover:bg-white/5" onClick={() => show('invoice', t.id)}><span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-white/5 text-xs font-semibold text-gold">{t.name.split(' ').slice(0, 2).map(part => part[0]).join('')}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{t.name}</span><span className={`block text-sm ${status(t) === 'Overdue' ? 'text-negative' : 'text-muted'}`}>{status(t) === 'Overdue' ? 'Overdue' : 'Due'} · {dateLabel(t.due)}</span></span><span className="shrink-0 text-sm font-semibold text-gold">{money(balance(t))}</span></button>)}</div> : <Empty>{state.reminders ? 'No outstanding reminders.' : 'In-app reminders are paused.'}</Empty>}
              <div className="border-t border-line">{link('View all reminders', () => goto('Payment Reminders'))}</div>
            </section>
          </div>
          <div className="mt-4 grid gap-3 min-[1150px]:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <section className={`${panel} min-w-0`}><div className="flex items-center justify-between gap-2 px-4 py-2 sm:px-5"><div><h2 className="font-display text-xl font-semibold">{tr('Recent Transactions', 'हाल के लेन-देन')}</h2><p className="mt-1 text-sm text-muted">Latest activity across your boutique</p></div>{link('View sales', () => goto('Sales'))}</div>{transTable(recent)}</section>
            <section className={`${panel} min-w-0 px-4 py-3 sm:px-5`}><div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold">{tr('Low-stock Alerts', 'कम स्टॉक चेतावनी')}</h2><span className="grid size-8 place-items-center rounded-lg border border-gold/15 bg-gold/10 text-gold"><Icon name="alert" size={16} /></span></div><p className="mt-1 text-sm text-muted">Items that need replenishment</p>{low.length ? <div className="mt-2 divide-y divide-line">{low.slice(0, 3).map(p => <button key={p.id} type="button" className="flex min-h-[53px] w-full items-center justify-between gap-2 text-left text-sm hover:text-gold" onClick={() => show('stock', p.id)}><span>{p.name}<span className="block text-muted">{p.id}</span></span><span className="text-gold">{p.qty} left</span></button>)}</div> : <Empty>Stock levels are healthy.</Empty>}<div className="border-t border-line">{link('View inventory', () => goto('Inventory'))}</div></section>
          </div>
        </> : <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="mb-1 text-xs font-semibold tracking-[.16em] text-gold">MARUF JEWELLERY MANAGER</p><h1 className="font-display text-3xl font-semibold sm:text-4xl">{pageTitle(page)}</h1><p className="mt-2 text-sm text-muted">{descriptions[page]}</p></div>
            {page === 'Customers' && action('Add customer', () => show('customer'))}{page === 'Inventory' && action('Add product', () => show('product'))}{page === 'Purchases' && action('Record purchase', () => show('purchase'))}{page === 'Expenses' && action('Record expense', () => show('expense'))}{page === 'Sales' && action('New invoice', () => goto('Billing & Invoices'))}{page === 'Gold & Silver Rates' && action('Update rates', () => show('rates'))}
          </div>
          {page === 'Customers' && <section className={panel}>{filterBar('Search customers…')}<Table heads={['Customer', 'Mobile', 'Address', 'Purchases', 'Outstanding', 'Actions']} rows={customers.filter(c => matches(c.name, c.phone, c.address)).map(c => [<div className="flex items-center gap-3"><Photo photo={c.photo} name={c.name} />{c.name}</div>, c.phone, c.address || '—', sales.filter(t => t.customer === c.id).length, money(sum(sales.filter(t => t.customer === c.id), balance)), <div className="flex gap-2"><button type="button" className={btn} onClick={() => show('profile', c.id)}>Profile</button><button type="button" className={btn} onClick={() => show('customer', c.id)}>Edit</button></div>])} /></section>}
          {page === 'Credit Ledger' && <section className={panel}>{filterBar('Search by customer or invoice…', ['Pending', 'Overdue', 'Paid'])}{ledgerTable(visibleTransactions(sales))}</section>}
          {page === 'Payment Reminders' && <section className={panel}>{filterBar('Search reminders…', ['Pending', 'Overdue', 'Paid'])}{ledgerTable(visibleTransactions(filter === 'Paid' ? sales.filter(t => t.due) : dues), true)}<div className="px-4 py-2">{link('Notification settings', () => goto('Settings'))}</div></section>}
          {page === 'Billing & Invoices' && <><Billing customers={customers} products={products} rates={currentRates.values} submit={(t) => {
            if (!save({ ...state, transactions: [t, ...transactions], products: products.map(p => p.id === t.product?.id ? { ...p, qty: p.qty - (t.qty ?? 1) } : p) }, 'Invoice issued.')) return false
            show('invoice', t.id); return true
          }} /><section className={`${panel} mt-4`}><h2 className="px-4 py-4 font-display text-xl font-semibold">Recent invoices</h2>{transTable(sales.slice(0, 5))}</section></>}
          {page === 'Inventory' && <section className={panel}>{filterBar('Search products or product IDs…', ['Gold', 'Silver', 'Low stock'])}<Table heads={['Product', 'Product ID', 'Purity', 'Gross / net', 'Unit cost', 'Quantity', 'Valuation', 'Status', 'Actions']} rows={products.filter(p => matches(p.name, p.id) && (filter === 'All' || (filter === 'Gold' && p.purity !== 'Silver') || (filter === 'Silver' && p.purity === 'Silver') || (filter === 'Low stock' && p.qty <= 3))).map(p => [<div className="flex items-center gap-3"><Photo photo={p.photo} name={p.name} />{p.name}</div>, p.id, p.purity, `${num(p.gross)} / ${num(p.net)} g`, money(p.cost), p.qty, money(p.qty * p.cost), <Badge value={!p.qty ? 'Out of stock' : p.qty <= 3 ? 'Low stock' : 'In stock'} />, <button className={btn} onClick={() => show('stock', p.id)}>Adjust stock</button>])} /></section>}
          {(page === 'Purchases' || page === 'Sales' || page === 'Expenses') && <section className={panel}>{filterBar('Search by name or reference…', ['Pending', 'Overdue', 'Paid'])}{transTable(visibleTransactions(page === 'Purchases' ? purchases : page === 'Sales' ? sales : expenses))}</section>}
          {page === 'Gold & Silver Rates' && <><div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">{purities.map(p => <div key={p} className={`${panel} p-4`}><span className="text-sm text-muted">{p === 'Silver' ? p : `${p} Gold`} / gram</span><p className="my-2 text-xl font-semibold text-gold">{rates.length ? money(currentRates.values[p]) : 'Not set'}</p><span className="text-sm text-muted">{rates.length ? `${dateLabel(currentRates.date)} · ${currentRates.time}` : 'Add your current rate'}</span></div>)}</div><Chart title="Historical metal rates" subtitle="Gold and silver prices per gram" labels={[...rates].slice(0, 6).reverse().map(r => new Date(`${r.date}T12:00`).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }))} series={purities.map((p, i) => ({ name: p, color: ['#e0bd60', '#c28e5c', '#77c998', '#a6b4ce'][i], values: [...rates].slice(0, 6).reverse().map(r => r.values[p]) }))} /><section className={`${panel} mt-4`}><h2 className="p-4 font-display text-xl">Rate history</h2><Table heads={['Effective date', 'Time', ...purities]} rows={rates.map(r => [dateLabel(r.date), r.time, ...purities.map(p => money(r.values[p]))])} /></section></>}
          {page === 'Reports & Analytics' && <div className="grid gap-4"><section className={`${panel} flex flex-wrap items-end gap-3 p-4`}><Field label="From"><input aria-label="From date" className={control} type="date" value={reportStart} max={reportEnd} onChange={e => e.target.value && setReportStart(e.target.value)} /></Field><Field label="To"><input aria-label="To date" className={control} type="date" value={reportEnd} min={reportStart} onChange={e => e.target.value && setReportEnd(e.target.value)} /></Field><div className="flex flex-wrap gap-2">{[1, 7, 30].map((n, i) => <button key={n} className={btn} onClick={() => { setReportStart(relative(1 - n)); setReportEnd(today()) }}>{['Daily', 'Weekly', 'Monthly'][i]}</button>)}</div><button className={btn} onClick={() => download('maruf-report', [['Metric', 'NPR'], ...reportRows, [], ['Reference', 'Date', 'Type', 'Name', 'Total NPR'], ...report.map(t => [t.id, t.date, t.kind, t.name, t.total])])}><Icon name="export" size={16} />Excel CSV</button><button className={primary} onClick={() => show('report')}>Print / PDF</button></section><Chart title="Business performance" subtitle="Sales and purchases for the selected period" {...salesGraph(report, reportDays, reportEnd)} /><section className={panel}><Table heads={['Metric', 'NPR']} rows={reportRows.map(([label, value]) => [label, money(value)])} /></section><section className={panel}><h2 className="p-4 font-display text-xl">Transaction details</h2>{transTable(report)}</section></div>}
          {page === 'Settings' && <section className={`${panel} grid max-w-2xl gap-5 p-5`}><h2 className="font-display text-xl font-semibold">{tr('Workspace preferences', 'कार्यक्षेत्र की प्राथमिकताएँ')}</h2><Field label={tr('Interface language', 'इंटरफ़ेस भाषा')}><select className={control} value={state.language} onChange={e => save({ ...state, language: e.target.value as State['language'] }, 'Language preference saved.')}><option value="en">English</option><option value="hi">हिन्दी</option></select></Field><label className="flex min-h-11 items-center justify-between gap-4 text-sm"><span>Show in-app payment alerts<span className="block text-muted">Alerts appear only when this workspace is open.</span></span><input type="checkbox" className="size-5 accent-gold" checked={state.reminders} onChange={e => save({ ...state, reminders: e.target.checked }, 'Reminder preference saved.')} /></label><div className="rounded-lg border border-gold/20 bg-gold/5 p-4 text-sm text-muted"><strong className="block text-gold">Supabase database · NPR</strong>Customer, inventory, transaction, payment, rate and preference records are saved to the signed-in workspace.</div></section>}
        </>}
        <footer className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-sm text-muted"><span>MARUF JEWELLERY MANAGER</span><span>Supabase database · Nepalese Rupees (NPR)</span></footer>
      </main>
    </div>
    {toast && <div role="status" className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl border border-gold/35 bg-panel px-4 py-3 text-sm text-cream shadow-xl"><span className="text-gold"><Icon name="bell" size={16} /></span>{toast}</div>}
    {modal && <ModalShell key={`${modal.type}-${modal.id}`} title={modal.type === 'customer' ? (modal.id ? 'Edit customer' : 'Add customer') : { product: 'Add product', purchase: 'Record purchase', expense: 'Record expense', rates: 'Update metal rates', profile: 'Customer profile', invoice: 'Transaction details', payment: 'Record payment', reschedule: 'Reschedule reminder', stock: 'Adjust stock', search: 'Search workspace', report: 'Business report' }[modal.type]} close={close}>
      {modal.type === 'customer' && form(<><Field label="Full name"><Input name="name" value={person?.name} /></Field><Field label="Mobile number"><Input name="phone" type="tel" value={person?.phone} /></Field><Field label="Address"><Input name="address" required={false} value={person?.address} /></Field><Field label="Photograph (optional)"><input type="file" name="photo" className={`${control} py-2`} accept="image/jpeg,image/png,image/webp" /></Field></>, modal.id ? 'Save customer' : 'Add customer')}
      {modal.type === 'product' && form(<><Field label="Product name"><Input name="name" /></Field><Field label="Product ID (optional)"><Input name="id" required={false} /></Field><Field label="Purity"><select name="purity" className={control}>{purities.map(p => <option key={p}>{p}</option>)}</select></Field><Field label="Quantity"><Input name="qty" type="number" min={0} /></Field><Field label="Gross weight (g)"><Input name="gross" type="number" min={0.01} /></Field><Field label="Net weight (g)"><Input name="net" type="number" min={0.01} /></Field><Field label="Purchase cost per unit (NPR)"><Input name="cost" type="number" min={0} /></Field><Field label="Photograph (optional)"><input type="file" name="photo" className={`${control} py-2`} accept="image/jpeg,image/png,image/webp" /></Field></>, 'Add product')}
      {modal.type === 'stock' && stock && form(<><p className="text-sm text-muted sm:col-span-2">{stock.name} · {stock.id}. Set the quantity on hand after a return, count or adjustment. This does not refund or change an invoice.</p><Field label="New quantity"><Input name="qty" type="number" min={0} value={stock.qty} /></Field></>, 'Save quantity')}
      {modal.type === 'purchase' && form(<><Field label="Supplier name"><Input name="name" /></Field><Field label="Purchase invoice (optional)"><Input name="invoice" required={false} /></Field><Field label="Product"><select name="product" className={control} required><option value="">Select product</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.purity} · {p.net} g</option>)}</select></Field><Field label="Quantity"><Input name="qty" type="number" min={1} value={1} /></Field><Field label="Purchase rate / g (NPR)"><Input name="rate" type="number" min={0} /></Field><Field label="Making charge / g (NPR)"><Input name="making" type="number" min={0} value={0} /></Field><Field label="Amount paid (NPR)"><Input name="paid" type="number" min={0} value={0} /></Field><Field label="Date"><Input name="date" type="date" value={today()} /></Field><Field label="Due date (optional)"><Input name="due" type="date" required={false} /></Field></>, 'Record purchase')}
      {modal.type === 'expense' && form(<><Field label="Expense description"><Input name="name" /></Field><Field label="Amount (NPR)"><Input name="amount" type="number" min={0.01} /></Field><Field label="Date"><Input name="date" type="date" value={today()} /></Field></>, 'Record expense')}
      {modal.type === 'rates' && form(<>{purities.map(p => <Field key={p} label={`${p} rate / g (NPR)`}><Input name={p} type="number" min={0.01} value={currentRates.values[p]} /></Field>)}<Field label="Effective date"><Input name="date" type="date" value={today()} /></Field><Field label="Effective time"><Input name="time" type="time" value={new Date().toTimeString().slice(0, 5)} /></Field></>, 'Save rates')}
      {modal.type === 'payment' && selected && form(<><p className="text-sm text-muted sm:col-span-2">{selected.name} · {selected.id} · {money(balance(selected))} outstanding. Enter the full balance to mark this invoice paid.</p><Field label="Payment amount (NPR)"><Input name="amount" type="number" min={0.01} value={balance(selected)} /></Field><Field label="Payment date"><Input name="date" type="date" value={today()} /></Field></>, 'Record payment')}
      {modal.type === 'reschedule' && selected && form(<><p className="text-sm text-muted sm:col-span-2">{selected.name} · {money(balance(selected))} outstanding</p><Field label="New due date"><Input name="date" type="date" value={selected.due || today()} /></Field><Field label="Reminder time"><Input name="time" type="time" value={selected.time || '10:00'} /></Field></>, 'Reschedule')}
      {modal.type === 'profile' && person && <><div className="mb-4 flex items-center gap-3"><Photo photo={person.photo} name={person.name} /><div><h3 className="font-display text-xl">{person.name}</h3><p className="text-sm text-muted">{person.phone} · {person.address || 'No address'}</p></div></div><p className="mb-4 text-sm text-gold">Outstanding: {money(sum(sales.filter(t => t.customer === person.id), balance))}</p><h3 className="mb-2 font-display text-lg">Purchases & credit history</h3>{transTable(sales.filter(t => t.customer === person.id))}<h3 className="my-2 font-display text-lg">Payment history</h3><Table heads={['Invoice', 'Date', 'Payment']} rows={sales.filter(t => t.customer === person.id).flatMap(t => t.payments.map(p => [t.id, dateLabel(p.date), money(p.amount)]))} /><div className="mt-4"><button className={btn} onClick={() => download(`statement-${person.id}`, [['Invoice', 'Date', 'Billed NPR', 'Paid NPR', 'Outstanding NPR'], ...sales.filter(t => t.customer === person.id).map(t => [t.id, t.date, t.total, t.total - balance(t), balance(t)])])}><Icon name="export" size={16} />Export statement CSV</button></div></>}
      {modal.type === 'invoice' && selected && <InvoiceDocument transaction={selected} customers={customers} onPayment={() => show('payment', selected.id)} />}
      {modal.type === 'report' && <><div data-print><h2 className="mb-2 font-display text-2xl">MARUF JEWELLERY · Business report</h2><p className="mb-3 text-sm">{dateLabel(reportStart)} – {dateLabel(reportEnd)}</p><dl className="grid gap-2 text-sm">{reportRows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl></div><div className="mt-4 flex justify-end"><button className={primary} onClick={() => window.print()}>Print / Save PDF</button></div></>}
      {modal.type === 'search' && <><input autoFocus aria-label="Search pages, customers and invoices" className={control} placeholder="Search pages, customers and invoices…" value={search} onChange={e => setSearch(e.target.value)} /><div className="mt-3 grid gap-1">{(() => { const q = search.toLowerCase().trim(); const links = nav.filter(n => `${n[0]} ${n[1]}`.toLowerCase().includes(q)).slice(0, 5).map(n => ({ label: pageTitle(n[0]), click: () => { close(); goto(n[0]) } })); const names = q ? customers.filter(c => c.name.toLowerCase().includes(q)).slice(0, 4).map(c => ({ label: c.name, click: () => show('profile', c.id) })) : []; const ids = q ? transactions.filter(t => t.id.toLowerCase().includes(q)).slice(0, 4).map(t => ({ label: `${t.id} · ${t.name}`, click: () => show('invoice', t.id) })) : []; const results = [...links, ...names, ...ids]; return results.length ? results.map(r => <button key={r.label} className={`${btn} justify-between`} onClick={r.click}>{r.label}<Icon name="arrow" size={16} /></button>) : <Empty>No results found.</Empty> })()}</div></>}
    </ModalShell>}
  </div>
}

function InvoiceDocument({ transaction, customers, onPayment }: { transaction: Transaction; customers: Customer[]; onPayment: () => void }) {
  const customer = customers.find(person => person.id === transaction.customer)
  const quantity = transaction.qty ?? 1
  const wastage = transaction.wastage ?? 0
  const net = transaction.product?.net ?? 0
  const chargeableWeight = net + wastage
  const metalValue = round(chargeableWeight * (transaction.rate ?? 0)) * quantity
  const makingValue = round(chargeableWeight * (transaction.making ?? 0)) * quantity
  const paid = round(transaction.total - balance(transaction))
  const statusLabel = status(transaction)
  const isSale = transaction.kind === 'Sale'
  const partyLabel = isSale ? 'Billed to' : transaction.kind === 'Purchase' ? 'Supplier' : 'Expense'
  const rows: [string, string][] = transaction.product ? [
    ['Metal rate', `${money(transaction.rate ?? 0)} / g`],
    ['Metal value', money(metalValue)],
    ['Making charges', money(makingValue)],
    ['Other charges', money(transaction.other ?? 0)],
    ['Tax', money(transaction.tax ?? 0)],
    ['Discount', `− ${money(transaction.discount ?? 0)}`],
  ] : []
  return <>
    <div data-print className="grid gap-6 rounded-xl bg-white p-4 text-[#24211b] sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#dedbd3] pb-5">
        <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl border border-[#b8913c] bg-[#f8f2e3] text-[#80601b]"><Icon name="gem" size={25} /></span><div><p className="font-display text-xl font-semibold tracking-[.1em]">MARUF JEWELLERY</p><p className="mt-1 text-xs uppercase tracking-[.16em] text-[#756f63]">Jewellery sales and billing</p></div></div>
        <div className="text-right"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#8b6b25]">{transaction.kind === 'Sale' ? 'Sales invoice' : transaction.kind === 'Purchase' ? 'Purchase record' : 'Expense record'}</p><p className="mt-1 font-display text-2xl font-semibold">{transaction.id}</p><p className="mt-1 text-sm text-[#756f63]">{dateLabel(transaction.date)}</p></div>
      </header>
      <section className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <div><p className="mb-1 text-xs font-semibold uppercase tracking-[.14em] text-[#756f63]">{partyLabel}</p><p className="font-semibold">{transaction.name}</p>{customer && <p className="mt-1 text-sm text-[#5f5a50]">{customer.phone}{customer.address ? ` · ${customer.address}` : ''}</p>}</div>
        <div className="rounded-lg border border-[#dedbd3] px-3 py-2 text-sm"><span className="mr-2 text-[#756f63]">Status</span><strong>{statusLabel}</strong></div>
      </section>
      <section className="overflow-x-auto rounded-lg border border-[#dedbd3]">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="bg-[#f5f2eb] text-xs uppercase tracking-wide text-[#645e52]"><tr><th className="px-3 py-3">Item</th><th className="px-3 py-3">Qty</th><th className="px-3 py-3">Gross</th><th className="px-3 py-3">Wastage</th><th className="px-3 py-3">Net metal</th><th className="px-3 py-3 text-right">Total</th></tr></thead>
          <tbody><tr className="align-top"><td className="px-3 py-4"><div className="flex items-center gap-3">{transaction.product && <Photo photo={transaction.product.photo} name={transaction.product.name} />}<div><p className="font-semibold">{transaction.product?.name ?? transaction.name}</p>{transaction.product && <p className="mt-1 text-xs text-[#756f63]">{transaction.product.id} · {transaction.product.purity}</p>}</div></div></td><td className="px-3 py-4">{quantity}</td><td className="px-3 py-4">{transaction.product ? `${num(transaction.product.gross)} g` : '—'}</td><td className="px-3 py-4">{transaction.product ? `${num(wastage)} g` : '—'}</td><td className="px-3 py-4">{transaction.product ? `${num(net)} g` : '—'}</td><td className="px-3 py-4 text-right font-semibold">{money(transaction.total)}</td></tr></tbody>
        </table>
      </section>
      <section className="grid gap-5 sm:grid-cols-[1fr_minmax(240px,.8fr)]">
        <div>{transaction.product && <><p className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-[#756f63]">Metal calculation</p><p className="text-sm">Net {num(net)} g + wastage {num(wastage)} g = <strong>{num(chargeableWeight)} g chargeable per unit</strong></p></>}
          <div className="mt-4 rounded-lg bg-[#f8f6f1] p-3"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#756f63]">Payment history</p>{transaction.payments.length ? <ul className="mt-2 grid gap-1 text-sm">{transaction.payments.map((payment, index) => <li key={index} className="flex justify-between gap-3"><span>{dateLabel(payment.date)}</span><span>{money(payment.amount)}</span></li>)}</ul> : <p className="mt-2 text-sm text-[#756f63]">No payments recorded.</p>}</div>
        </div>
        <dl className="grid content-start gap-2 text-sm">{rows.map(([label, value]) => <div key={label} className="flex justify-between gap-4 text-[#5f5a50]"><dt>{label}</dt><dd className="text-right">{value}</dd></div>)}<div className="mt-1 flex justify-between border-t border-[#dedbd3] pt-3 font-semibold"><dt>Total</dt><dd>{money(transaction.total)}</dd></div><div className="flex justify-between text-[#5f5a50]"><dt>{isSale || transaction.kind === 'Expense' ? 'Paid' : 'Paid to supplier'}</dt><dd>{money(paid)}</dd></div><div className="flex justify-between rounded-lg bg-[#f8f2e3] px-3 py-2 font-semibold text-[#735516]"><dt>Balance due</dt><dd>{money(balance(transaction))}</dd></div></dl>
      </section>
      {!!transaction.history?.length && <section className="border-t border-[#dedbd3] pt-4"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#756f63]">Reminder history</p><ul className="mt-2 grid gap-1 text-sm">{transaction.history.map((entry, index) => <li key={index}>{entry}</li>)}</ul></section>}
      <footer className="border-t border-[#dedbd3] pt-3 text-center text-xs text-[#756f63]">Thank you for your business.</footer>
    </div>
    <div className="mt-4 flex flex-wrap justify-end gap-2">{balance(transaction) > 0 && <button className={btn} onClick={onPayment}>Record payment</button>}<button className={primary} onClick={() => window.print()}>Print / Save PDF</button></div>
  </>
}

function Billing({ customers, products, rates, submit }: { customers: Customer[]; products: Product[]; rates: Record<Purity, number>; submit: (t: Transaction) => boolean }) {
  const [metal, setMetal] = useState('Gold')
  const [productId, setProduct] = useState('')
  const [values, setValues] = useState({ gross: '', wastage: '', net: '', making: '0', other: '0', tax: '0', discount: '0', paid: '0', qty: '1' })
  const [photo, setPhoto] = useState<string>()
  const [error, setError] = useState('')
  const product = products.find(p => p.id === productId)
  const n = (key: keyof typeof values) => Number(values[key])
  const rate = product ? rates[product.purity] : 0
  const chargeableMetal = n('net') + n('wastage')
  const metalValue = round(round(chargeableMetal * rate) * n('qty'))
  const makingValue = round(round(chargeableMetal * n('making')) * n('qty'))
  const total = round(metalValue + makingValue + round(n('other')) + round(n('tax')) - round(n('discount')))
  const due = Math.max(0, round(total - n('paid')))
  const updateWeight = (field: 'gross' | 'wastage' | 'net', value: string) => setValues(current => {
    const next = { ...current, [field]: value }
    if (field === 'gross') {
      if (next.wastage !== '') next.net = String(round(Number(next.gross) - Number(next.wastage)))
      else if (next.net !== '') next.wastage = String(round(Number(next.gross) - Number(next.net)))
    } else if (field === 'wastage') {
      if (next.gross !== '') next.net = String(round(Number(next.gross) - Number(next.wastage)))
      else if (next.net !== '') next.gross = String(round(Number(next.net) + Number(next.wastage)))
    } else if (next.gross !== '') next.wastage = String(round(Number(next.gross) - Number(next.net)))
    else if (next.wastage !== '') next.gross = String(round(Number(next.net) + Number(next.wastage)))
    return next
  })
  const fields: [keyof typeof values, string][] = [['gross', 'Gross weight per unit (g)'], ['net', 'Net metal weight per unit (g)'], ['wastage', 'Wastage metal per unit (g)'], ['qty', 'Quantity'], ['making', 'Making charge / gram (NPR)'], ['other', 'Other charges (NPR)'], ['tax', 'Applicable taxes (NPR)'], ['discount', 'Discount (NPR)'], ['paid', 'Payment received (NPR)']]
  const create = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const customer = customers.find(c => c.id === data.get('customer'))
    if (!customer || !product || n('net') <= 0 || n('net') > n('gross') || n('wastage') < 0 || total <= 0 || n('paid') > total || !Number.isInteger(n('qty')) || n('qty') < 1 || n('qty') > product.qty) { setError('Check customer, weights, available quantity and payment amount.'); return }
    const date = today()
    if (submit({ id: `INV-${uid()}`, date, kind: 'Sale', name: customer.name, customer: customer.id, total, cost: round(product.cost * n('qty')), product: { ...product, net: n('net'), gross: n('gross'), photo: photo ?? product.photo }, qty: n('qty'), due: due ? String(data.get('due') || '') : '', time: due ? String(data.get('time') || '') : '', rate, making: n('making'), wastage: round(n('wastage')), tax: round(n('tax')), discount: round(n('discount')), other: round(n('other')), payments: n('paid') > 0 ? [{ date, amount: round(n('paid')) }] : [] })) {
      setProduct(''); setPhoto(undefined); setValues({ gross: '', wastage: '', net: '', making: '0', other: '0', tax: '0', discount: '0', paid: '0', qty: '1' }); e.currentTarget.reset(); setError('')
    } else setError('The invoice could not be saved to the database.')
  }
  return <form onSubmit={create} className="grid items-start gap-4 xl:grid-cols-[1.75fr_1fr]"><section className={`${panel} p-4 sm:p-5`}><h2 className="mb-4 font-display text-xl font-semibold">Invoice details</h2><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Customer"><select className={control} name="customer" required defaultValue=""><option value="">Select customer</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label="Metal"><select className={control} value={metal} onChange={e => { setMetal(e.target.value); setProduct(''); setPhoto(undefined); setValues(v => ({ ...v, gross: '', wastage: '', net: '' })) }}><option>Gold</option><option>Silver</option></select></Field>
    <Field label="Product and purity"><select className={control} required value={productId} onChange={e => { const item = products.find(p => p.id === e.target.value); setProduct(e.target.value); setPhoto(undefined); if (item) { setValues(v => ({ ...v, gross: String(item.gross), wastage: String(round(item.gross - item.net)), net: String(item.net), qty: '1' })) } else { setValues(v => ({ ...v, gross: '', wastage: '', net: '' })) } }}><option value="">Select in-stock product</option>{products.filter(p => p.qty > 0 && (metal === 'Silver' ? p.purity === 'Silver' : p.purity !== 'Silver')).map(p => <option key={p.id} value={p.id}>{p.name} · {p.purity} ({p.qty})</option>)}</select></Field>
    <div className="flex items-end gap-2"><div className="flex-1"><Field label="Daily rate per gram"><input className={control} value={money(rate)} readOnly /></Field></div>{product && <Photo key={product.id} photo={product.photo} name={product.name} />}</div>
    <div className="sm:col-span-2 rounded-xl border border-gold/20 bg-gold/[.035] p-3"><h3 className="mb-3 font-display text-lg font-semibold">Metal weight and wastage</h3><div className="grid gap-3 sm:grid-cols-4"><Field label="Gross weight per unit (g)"><input className={control} type="number" min={0.01} step="any" required value={values.gross} onChange={e => updateWeight('gross', e.target.value)} /></Field><Field label="Wastage metal per unit (g)"><input className={control} type="number" min={0} step="any" required value={values.wastage} onChange={e => updateWeight('wastage', e.target.value)} /></Field><Field label="Net metal weight per unit (g)"><input className={control} type="number" min={0} step="any" required value={values.net} onChange={e => updateWeight('net', e.target.value)} /></Field><Field label="Quantity"><input className={control} type="number" min={1} max={product?.qty} step={1} required value={values.qty} onChange={e => setValues(v => ({ ...v, qty: e.target.value }))} /></Field></div><p className="mt-2 text-xs text-muted">Enter any two weights to calculate the third: gross = wastage + net. Wastage is included in the charged metal weight.</p></div>
    {fields.filter(([key]) => !['gross', 'net', 'wastage', 'qty'].includes(key)).map(([key, label]) => <Field key={key} label={label}><input className={control} type="number" min={0} step="any" required value={values[key]} onChange={e => setValues(v => ({ ...v, [key]: e.target.value }))} /></Field>)}
    <div className="sm:col-span-2"><Field label="Product photo for this invoice (optional)"><div className="grid gap-2"><input type="file" name="productPhoto" className={`${control} py-2`} accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.currentTarget.files?.[0]; if (!file) { setPhoto(undefined); return }; void readPhoto(file).then(setPhoto).catch(photoError => setError(photoError instanceof Error ? photoError.message : 'Could not read product photo.')) }} />{product && <div className="flex items-center gap-3 text-xs text-muted"><Photo photo={photo ?? product.photo} name={product.name} /><span>{photo ? 'Invoice photo selected' : product.photo ? 'Using the catalog photo; choose a file to override it for this invoice.' : 'No photo selected.'}</span></div>}</div></Field></div>
    <Field label="Promised payment date"><Input name="due" type="date" value={relative(7)} /></Field><Field label="Reminder time"><Input name="time" type="time" value="10:00" /></Field>
  </div></section><section className={`${panel} p-4 sm:p-5`}><h2 className="mb-4 font-display text-xl font-semibold">Invoice summary</h2><dl className="grid gap-3 text-sm">{[['Stone / non-metal weight per unit', `${num(Math.max(0, round(n('gross') - n('net'))))} g`], ['Net metal weight', `${num(n('net'))} g`], ['Wastage metal', `${num(n('wastage'))} g`], ['Chargeable metal weight', `${num(chargeableMetal)} g`], ['Metal value', money(metalValue)], ['Making charges', money(makingValue)], ['Other charges', money(n('other'))], ['Tax', money(n('tax'))], ['Discount', money(n('discount'))], ['Grand total', money(total)], ['Payment received', money(n('paid'))], ['Remaining balance', money(due)]].map(([k, v], i) => <div key={k} className={`flex justify-between gap-3 ${i === 9 || i === 11 ? 'border-t border-line pt-3 font-semibold text-gold' : 'text-muted'}`}><dt>{k}</dt><dd className="shrink-0">{v}</dd></div>)}</dl>{error && <p role="alert" className="mt-3 text-sm text-negative">{error}</p>}<button className={`${primary} mt-5 w-full`} type="submit"><Icon name="bill" size={17} />Issue invoice</button></section></form>
}
