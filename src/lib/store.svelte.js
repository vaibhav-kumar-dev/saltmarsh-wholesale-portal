import { query, one, run, transaction, lastId, dbState } from './db.svelte.js'
import { unitPrice, round2, isoDay, addDays, FLOW } from './util.js'

const ROLES = {
  buyer: { user: 'u-jamie', name: 'Jamie Ortiz', title: 'Manager, Harbour Street', account: 'acc-north', location: 'loc-harbour', home: '#/order' },
  owner: { user: 'u-priya', name: 'Priya Shah', title: 'Owner, Northside Café Group', account: 'acc-north', location: null, home: '#/order' },
  desk: { user: 'u-dana', name: 'Dana Wells', title: 'Sales desk, Saltmarsh', account: null, location: null, home: '#/desk' }
}

function readCart() {
  try { return JSON.parse(localStorage.getItem('saltmarsh-cart') || '{}') } catch (e) { return {} }
}

export const app = $state({
  role: 'buyer',
  route: location.hash || '#/order',
  cart: readCart(),
  location: 'loc-harbour',
  sqlOpen: false,
  toast: null
})

export const roleInfo = () => ROLES[app.role]

window.addEventListener('hashchange', () => { app.route = location.hash || '#/order' })
export function go(hash) { location.hash = hash }

export function setRole(role) {
  app.role = role
  if (role === 'buyer') app.location = 'loc-harbour'
  go(ROLES[role].home)
}

export function notify(text, tone = 'blue') {
  const id = Date.now()
  app.toast = { text, tone, id }
  setTimeout(() => { if (app.toast?.id === id) app.toast = null }, 3200)
}

function saveCart() {
  try { localStorage.setItem('saltmarsh-cart', JSON.stringify(app.cart)) } catch (e) { /* ignore */ }
}
export function setQty(sku, qty) {
  const q = Math.max(0, Math.min(999, Math.round(Number(qty) || 0)))
  if (q === 0) delete app.cart[sku]
  else app.cart[sku] = q
  saveCart()
}
export function addToCart(sku, qty = 1) { setQty(sku, (app.cart[sku] || 0) + qty) }
export function clearCart() { app.cart = {}; saveCart() }

// ---------- reads (each depends on dbState.version so views refresh after writes) ----------

export function account(id = 'acc-north') {
  dbState.version
  return one(`SELECT a.*, t.discount_pct FROM accounts a JOIN tiers t ON t.tier = a.tier WHERE a.id = ?`, [id])
}

export function pendingCount(accountId = 'acc-north') {
  dbState.version
  return one(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ? AND status = 'pending_approval'`, [accountId]).n
}

export function locations(accountId = 'acc-north') {
  dbState.version
  return query('SELECT id, name, address FROM locations WHERE account_id = ? ORDER BY name', [accountId])
}

export function catalog(tierPct) {
  dbState.version
  return query(`SELECT sku, name, category, pack, list_price, stock, restock_note,
      ROUND(list_price * (1 - ? / 100.0), 2) AS your_price
    FROM products ORDER BY category, name`, [tierPct])
}

export function credit(accountId = 'acc-north') {
  dbState.version
  return one(`SELECT a.credit_limit,
      COALESCE(SUM(CASE WHEN i.paid_at IS NULL THEN i.amount END), 0) AS open_balance,
      COALESCE(SUM(CASE WHEN i.paid_at IS NULL AND i.due_at < date('now') THEN i.amount END), 0) AS overdue,
      (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.account_id = a.id AND o.status IN ('confirmed', 'picking', 'pending_approval')) AS on_order
    FROM accounts a LEFT JOIN invoices i ON i.account_id = a.id WHERE a.id = ? GROUP BY a.id`, [accountId])
}

export function cartLines(tierPct) {
  const skus = Object.keys(app.cart)
  if (!skus.length) return []
  dbState.version
  const rows = query(`SELECT sku, name, pack, list_price, stock FROM products WHERE sku IN (${skus.map(() => '?').join(',')})`, skus, true)
  return skus.map((sku) => {
    const p = rows.find((r) => r.sku === sku)
    if (!p) return null
    const qty = app.cart[sku]
    const price = unitPrice(p.list_price, tierPct, qty)
    return { ...p, qty, price, line: round2(price * qty), listLine: round2(p.list_price * qty), short: qty > p.stock }
  }).filter(Boolean)
}

// ---------- writes ----------

export function placeOrder({ accountId, locationId, delivery, po, payment, note, tierPct, approvalOver }) {
  const lines = cartLines(tierPct)
  const total = round2(lines.reduce((s, l) => s + l.line, 0))
  const needsApproval = app.role === 'buyer' && approvalOver && total > approvalOver
  const id = transaction(() => {
    run(`INSERT INTO orders (account_id, location_id, placed_by, placed_at, delivery_date, po_number, status, payment, total, approved_by, note)
         VALUES (?, ?, ?, datetime('now', 'localtime'), ?, ?, ?, ?, ?, ?, ?)`,
      [accountId, locationId, roleInfo().user, delivery, po || null, needsApproval ? 'pending_approval' : 'confirmed', payment, total, needsApproval ? null : roleInfo().user, note || null])
    const orderId = lastId()
    lines.forEach((l) => {
      run('INSERT INTO order_lines (order_id, sku, qty, unit_price) VALUES (?, ?, ?, ?)', [orderId, l.sku, l.qty, l.price])
      if (!needsApproval) run('UPDATE products SET stock = MAX(stock - ?, 0) WHERE sku = ?', [l.qty, l.sku])
    })
    return orderId
  })
  clearCart()
  return { id, needsApproval, total }
}

export function approveOrder(id) {
  transaction(() => {
    run(`UPDATE orders SET status = 'confirmed', approved_by = ? WHERE id = ? AND status = 'pending_approval'`, [roleInfo().user, id])
    query('SELECT sku, qty FROM order_lines WHERE order_id = ?', [id]).forEach((l) => run('UPDATE products SET stock = MAX(stock - ?, 0) WHERE sku = ?', [l.qty, l.sku]))
  })
  notify(`Order ${id} approved and sent to the warehouse.`, 'green')
}

export function rejectOrder(id, reason) {
  transaction(() => run(`UPDATE orders SET status = 'rejected', note = ? WHERE id = ?`, [reason, id]))
  notify(`Order ${id} sent back to the location.`, 'red')
}

export function advanceOrder(id) {
  const o = one('SELECT id, account_id, status, total, delivery_date FROM orders WHERE id = ?', [id])
  const next = FLOW[FLOW.indexOf(o.status) + 1]
  if (!next) return
  transaction(() => {
    run('UPDATE orders SET status = ? WHERE id = ?', [next, id])
    if (next === 'shipped') {
      const terms = one('SELECT terms_days FROM accounts WHERE id = ?', [o.account_id]).terms_days
      const n = one('SELECT COUNT(*) AS n FROM invoices').n + 401
      const today = new Date()
      run('INSERT INTO invoices (id, account_id, order_id, issued_at, due_at, amount, paid_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
        [`INV-${today.getFullYear()}-${String(n).padStart(4, '0')}`, o.account_id, id, isoDay(today), isoDay(addDays(today, terms)), o.total])
    }
  })
  notify(next === 'shipped' ? `Order ${id} is on the van. Invoice created.` : `Order ${id} moved to ${next}.`)
}

export function payInvoice(id) {
  transaction(() => run(`UPDATE invoices SET paid_at = date('now') WHERE id = ?`, [id]))
  notify(`Invoice ${id} paid. Credit freed up.`, 'green')
}

export function restock(sku, qty) {
  transaction(() => run('UPDATE products SET stock = stock + ?, restock_note = NULL WHERE sku = ?', [qty, sku]))
  notify(`${qty} more ${sku} booked into stock.`, 'green')
}
