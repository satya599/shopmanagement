export const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
export const relative = (days: number) => {
  const d = new Date(`${today()}T12:00:00`)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const dateLabel = (date: string) => date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
export const num = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const money = (n: number) => `NPR ${num(n)}`
export const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const uid = () => crypto.randomUUID().slice(0, 8).toUpperCase()
export const sum = <T,>(items: T[], value: (item: T) => number) => round(items.reduce((n, item) => n + value(item), 0))
export const download = (name: string, rows: (string | number)[][]) => {
  const file = new Blob(['\ufeff', rows.map(row => row.map(cell => {
    const value = String(cell)
    return `"${(typeof cell === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`
  }).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const a = document.createElement('a'); a.href = url; a.download = `${name}.csv`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export type Customer = { id: string; name: string; phone: string; address: string; photo?: string }
export type Purity = '24K' | '22K' | '18K' | 'Silver'
export type Product = { id: string; name: string; purity: Purity; gross: number; net: number; cost: number; qty: number; photo?: string }
export type Payment = { date: string; amount: number }
export type Transaction = { id: string; kind: 'Sale' | 'Purchase' | 'Expense'; name: string; customer?: string; date: string; due: string; time: string; total: number; cost: number; payments: Payment[]; product?: Product; qty?: number; rate?: number; making?: number; tax?: number; discount?: number; other?: number; history?: string[] }
export type Rates = { date: string; time: string; values: Record<Purity, number> }
export type State = { customers: Customer[]; products: Product[]; transactions: Transaction[]; rates: Rates[]; language: 'en' | 'hi'; reminders: boolean }
export const balance = (t: Transaction) => Math.max(0, round(t.total - sum(t.payments, p => p.amount)))
export const status = (t: Transaction) => !balance(t) ? 'Paid' : t.due && t.due < today() ? 'Overdue' : 'Pending'
export const purities: Purity[] = ['24K', '22K', '18K', 'Silver']
const products: Product[] = [
  { id: 'GLD-101', name: '22K Gold Bangles', purity: '22K', gross: 23, net: 22.8, cost: 215000, qty: 2 },
  { id: 'GLD-104', name: '18K Gold Studs', purity: '18K', gross: 4, net: 3.5, cost: 30000, qty: 3 },
  { id: 'SLV-108', name: 'Silver Anklets', purity: 'Silver', gross: 42, net: 42, cost: 6200, qty: 2 },
  { id: 'GLD-110', name: 'Heritage Gold Necklace', purity: '24K', gross: 61.3, net: 60, cost: 585000, qty: 17 },
  { id: 'GLD-115', name: 'Solitaire Ring', purity: '22K', gross: 6.4, net: 5.8, cost: 54000, qty: 29 },
  { id: 'SLV-120', name: 'Silver Curb Chain', purity: 'Silver', gross: 24, net: 24, cost: 3500, qty: 320 },
]
const customers: Customer[] = [
  { id: 'C101', name: 'Aarav Sharma', phone: '+977 9800000101', address: 'Lalitpur, Nepal' },
  { id: 'C102', name: 'Priya Shrestha', phone: '+977 9800000102', address: 'Kathmandu, Nepal' },
  { id: 'C103', name: 'Nisha Thapa', phone: '+977 9800000103', address: 'Bhaktapur, Nepal' },
  { id: 'C104', name: 'Rohan Maharjan', phone: '+977 9800000104', address: 'Kathmandu, Nepal' },
]
export function seed(): State {
  const t = (id: string, kind: Transaction['kind'], name: string, day: number, total: number, paid: number, customer?: string, due = ''): Transaction => ({
    id, kind, name, customer, date: relative(day), due, time: '10:00', total, cost: kind === 'Sale' ? round(total * .73) : 0, payments: paid ? [{ date: relative(day), amount: paid }] : [],
  })
  const history = Array.from({ length: 21 }, (_, i) => {
    const day = -(i + 1)
    const a = [165000, 203000, 132000, 177000, 104000, 138000, 92000][i % 7] + (i > 6 ? -19000 : 0)
    return [t(`INV-${1020 - i}`, 'Sale', customers[i % 4].name, day, a, a, customers[i % 4].id), t(`PUR-${1020 - i}`, 'Purchase', 'Himalaya Bullion', day, Math.round(a * (.41 + (i % 3) * .07)), Math.round(a * (.41 + (i % 3) * .07)))]
  }).flat()
  return { customers, products, language: 'en', reminders: true, rates: [
    { date: today(), time: '09:00', values: { '24K': 15430, '22K': 14145, '18K': 11573, Silver: 195 } },
    { date: relative(-3), time: '10:00', values: { '24K': 15280, '22K': 14007, '18K': 11460, Silver: 191 } },
    { date: relative(-7), time: '09:00', values: { '24K': 15100, '22K': 13842, '18K': 11325, Silver: 187 } },
  ], transactions: [
    t('INV-1048', 'Sale', 'Aarav Sharma', 0, 128450, 128450, 'C101'),
    t('INV-1047', 'Sale', 'Priya Shrestha', 0, 84000, 39000, 'C102', relative(1)),
    t('PUR-0231', 'Purchase', 'Himalaya Bullion', 0, 186000, 186000),
    t('INV-1046', 'Sale', 'Nisha Thapa', 0, 72200, 38000, 'C103', relative(-2)),
    t('INV-1045', 'Sale', 'Rohan Maharjan', -1, 158500, 80000, 'C104', relative(5)),
    ...history,
  ] }
}
