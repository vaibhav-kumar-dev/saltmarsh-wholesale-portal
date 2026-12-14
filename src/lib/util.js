export const round2 = (n) => Math.round(n * 100) / 100

// Account tier discount, plus 5% more on 10 or more of the same item.
export const CASE_BREAK = 10
export function unitPrice(list, tierPct, qty = 1) {
  return round2(list * (1 - tierPct / 100) * (qty >= CASE_BREAK ? 0.95 : 1))
}

export function addDays(d, n) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function isoDay(d) {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

const EUR = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
export const money = (n) => EUR.format(n || 0)
export const money0 = (n) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0)

export function niceDate(s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('en-GB', opts)
}

export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86_400_000)
}

// Deliveries run on Tuesdays and Fridays. Orders close at 14:00 the day before.
export function deliverySlots(count = 4, now = new Date()) {
  const out = []
  let d = new Date(now)
  d.setHours(12, 0, 0, 0)
  for (let i = 1; out.length < count && i < 30; i++) {
    const day = addDays(d, i)
    if (day.getDay() !== 2 && day.getDay() !== 5) continue
    const cutoff = addDays(day, -1)
    cutoff.setHours(14, 0, 0, 0)
    if (cutoff <= now) continue
    out.push({ date: isoDay(day), cutoff })
  }
  return out
}

export const STATUS = {
  pending_approval: { label: 'Waiting for approval', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'blue' },
  picking: { label: 'Being picked', tone: 'blue' },
  shipped: { label: 'On the van', tone: 'blue' },
  delivered: { label: 'Delivered', tone: 'green' },
  rejected: { label: 'Not approved', tone: 'red' }
}
export const FLOW = ['confirmed', 'picking', 'shipped', 'delivered']
