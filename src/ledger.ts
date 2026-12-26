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
export type Transaction = { id: string; kind: 'Sale' | 'Purchase' | 'Expense'; name: string; customer?: string; date: string; due: string; time: string; total: number; cost: number; payments: Payment[]; product?: Product; qty?: number; rate?: number; making?: number; wastage?: number; tax?: number; discount?: number; other?: number; history?: string[] }
export type Rates = { date: string; time: string; values: Record<Purity, number> }
export type State = { customers: Customer[]; products: Product[]; transactions: Transaction[]; rates: Rates[]; language: 'en' | 'hi'; reminders: boolean }
export const balance = (t: Transaction) => Math.max(0, round(t.total - sum(t.payments, p => p.amount)))
export const status = (t: Transaction) => !balance(t) ? 'Paid' : t.due && t.due < today() ? 'Overdue' : 'Pending'
export const purities: Purity[] = ['24K', '22K', '18K', 'Silver']
export const emptyState = (): State => ({ customers: [], products: [], transactions: [], rates: [], language: 'en', reminders: true })

export function removeSampleData(state: State): State {
  const sampleCustomerIds = new Set(['C101', 'C102', 'C103', 'C104'])
  const sampleProductIds = new Set(['GLD-101', 'GLD-104', 'SLV-108', 'GLD-110', 'GLD-115', 'SLV-120'])
  const sampleTransactionIds = new Set(['INV-1048', 'INV-1047', 'INV-1046', 'INV-1045', 'PUR-0231'])
  for (let id = 1000; id <= 1020; id++) {
    sampleTransactionIds.add(`INV-${id}`)
    sampleTransactionIds.add(`PUR-${id}`)
  }
  const sampleRateValues = new Set([
    JSON.stringify({ '24K': 15430, '22K': 14145, '18K': 11573, Silver: 195 }),
    JSON.stringify({ '24K': 15280, '22K': 14007, '18K': 11460, Silver: 191 }),
    JSON.stringify({ '24K': 15100, '22K': 13842, '18K': 11325, Silver: 187 }),
  ])
  return {
    ...state,
    customers: state.customers.filter(customer => !sampleCustomerIds.has(customer.id)),
    products: state.products.filter(product => !sampleProductIds.has(product.id)),
    transactions: state.transactions.filter(transaction => !sampleTransactionIds.has(transaction.id) && !sampleCustomerIds.has(transaction.customer ?? '')),
    rates: state.rates.filter(rate => !sampleRateValues.has(JSON.stringify(rate.values))),
  }
}
