// SQLite running in the browser (sql.js / WebAssembly). Every read and write goes through
// query() or run(), so the SQL panel can show exactly what the app does.
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { SCHEMA, TIERS, ACCOUNTS, LOCATIONS, USERS, PRODUCTS, STANDING, BASKETS } from './seed.js'
import { unitPrice, round2, isoDay, addDays } from './util.js'

const KEY = 'saltmarsh-db-v2'
let db

export const dbState = $state({ ready: false, error: null, version: 0, log: [] })

// Reads often run inside derived values, where Svelte forbids changing state.
// So log entries are queued and added to the visible log a moment later.
let queue = []
let scheduled = false
function flush() {
  scheduled = false
  for (const e of queue) {
    const last = dbState.log[0]
    if (last && last.sql === e.sql && JSON.stringify(last.params) === JSON.stringify(e.params)) { last.count += 1; continue }
    dbState.log.unshift(e)
  }
  queue = []
  if (dbState.log.length > 80) dbState.log.length = 80
}
function log(sql, params, rows, ms, kind) {
  const text = sql.replace(/\s+/g, ' ').trim()
  queue.push({ id: Math.random().toString(36).slice(2), sql: text, params, rows, ms: Math.round(ms * 100) / 100, kind, at: Date.now(), count: 1 })
  if (!scheduled) { scheduled = true; queueMicrotask(flush) }
}

export function query(sql, params = [], quiet = false) {
  const t0 = performance.now()
  const stmt = db.prepare(sql)
  stmt.bind(params)
  const rows = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  if (!quiet) log(sql, params, rows.length, performance.now() - t0, 'read')
  return rows
}

export function one(sql, params = []) {
  return query(sql, params)[0] || null
}

export function run(sql, params = []) {
  const t0 = performance.now()
  db.run(sql, params)
  log(sql, params, db.getRowsModified(), performance.now() - t0, 'write')
}

export function lastId() {
  return db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0]
}

// Writes go through a transaction, then the database is saved and every view refreshes.
export function transaction(fn) {
  db.exec('BEGIN')
  try {
    const out = fn()
    db.exec('COMMIT')
    persist()
    dbState.version += 1
    return out
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// Read-only runner for the SQL panel.
export function runReadOnly(sql) {
  const s = sql.trim().replace(/;+\s*$/, '')
  if (!/^(select|with)\b/i.test(s) || /;/.test(s)) throw new Error('Only a single SELECT statement can run here.')
  const t0 = performance.now()
  const res = db.exec(s)
  const ms = performance.now() - t0
  log(s, [], res[0] ? res[0].values.length : 0, ms, 'read')
  return res[0] ? { columns: res[0].columns, values: res[0].values.slice(0, 200), ms } : { columns: [], values: [], ms }
}

function persist() {
  try {
    const bytes = db.export()
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    localStorage.setItem(KEY, btoa(bin))
  } catch (e) { /* storage full or blocked: the demo keeps working in memory */ }
}

export async function initDb() {
  try {
    const SQL = await initSqlJs({ locateFile: () => wasmUrl })
    let saved = null
    try { saved = localStorage.getItem(KEY) } catch (e) { saved = null }
    if (saved) {
      try {
        const bin = atob(saved)
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        db = new SQL.Database(bytes)
      } catch (e) { db = null }
    }
    if (!db) {
      db = new SQL.Database()
      seed()
      persist()
    }
    dbState.ready = true
  } catch (e) {
    dbState.error = String(e)
  }
}

export async function resetDb() {
  try { localStorage.removeItem(KEY) } catch (e) { /* ignore */ }
  db.close()
  db = null
  dbState.ready = false
  dbState.log = []
  await initDb()
  dbState.version += 1
}

function seed() {
  db.exec(SCHEMA)
  const ins = (sql, rows) => { const st = db.prepare(sql); rows.forEach((r) => { st.run(r) }); st.free() }
  ins('INSERT INTO tiers VALUES (?, ?)', TIERS)
  ins('INSERT INTO accounts VALUES (?, ?, ?, ?, ?, ?)', ACCOUNTS)
  ins('INSERT INTO locations VALUES (?, ?, ?, ?)', LOCATIONS)
  ins('INSERT INTO users VALUES (?, ?, ?, ?, ?)', USERS)
  ins('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?)', PRODUCTS)
  db.run('INSERT INTO standing_orders VALUES (?, ?, ?, ?, ?)', [STANDING.id, STANDING.account, STANDING.location, STANDING.name, STANDING.weekday])
  ins('INSERT INTO standing_lines VALUES (?, ?, ?)', STANDING.lines.map(([sku, qty]) => [STANDING.id, sku, qty]))

  const price = Object.fromEntries(PRODUCTS.map((p) => [p[0], p[4]]))
  const tierOf = Object.fromEntries(ACCOUNTS.map((a) => [a[0], TIERS.find((t) => t[0] === a[2])[1]]))
  const termsOf = Object.fromEntries(ACCOUNTS.map((a) => [a[0], a[4]]))
  const accOf = Object.fromEntries(LOCATIONS.map((l) => [l[0], l[1]]))
  const placedBy = { 'loc-harbour': 'u-jamie', 'loc-mill': 'Sam Lee', 'loc-kiosk': 'Ana Ruiz' }

  let r = 7
  const rand = () => { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646 }
  const today = new Date()
  today.setHours(10, 0, 0, 0)
  const monday = addDays(today, -((today.getDay() + 6) % 7))
  let orderId = 1000
  let inv = 400
  const orderSt = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const lineSt = db.prepare('INSERT INTO order_lines VALUES (?, ?, ?, ?)')
  const invSt = db.prepare('INSERT INTO invoices VALUES (?, ?, ?, ?, ?, ?, ?)')

  for (let w = 26; w >= 0; w--) {
    for (const loc of Object.keys(BASKETS)) {
      const acc = accOf[loc]
      if (acc !== 'acc-north' && w % 2 === 1) continue
      let placed = addDays(monday, -7 * w + (loc === 'loc-mill' ? 1 : 0))
      if (placed > today) placed = new Date(today)
      const delivery = addDays(placed, loc === 'loc-kiosk' ? 4 : 1)
      const lines = BASKETS[loc].map(([sku, q]) => {
        const qty = Math.max(1, Math.round(q * (0.75 + rand() * 0.55) * (w < 9 ? 1.08 : 1)))
        return [sku, qty, unitPrice(price[sku], tierOf[acc], qty)]
      })
      let status = 'delivered'
      if (w === 0) status = { 'loc-harbour': 'picking', 'loc-mill': 'pending_approval', 'loc-kiosk': 'confirmed', 'loc-fern': 'shipped', 'loc-gallery': 'confirmed', 'loc-ridge': 'picking', 'loc-bluebird': 'confirmed' }[loc]
      if (status === 'pending_approval') lines.push(['CUP-12-1000', 4, unitPrice(price['CUP-12-1000'], tierOf[acc], 4)], ['BEAN-ETH-1K', 4, unitPrice(price['BEAN-ETH-1K'], tierOf[acc], 4)])
      const total = round2(lines.reduce((s, [, q, p]) => s + q * p, 0))
      orderId += 1
      orderSt.run([orderId, acc, loc, placedBy[loc] || 'Owner', isoDay(placed) + 'T09:' + String(10 + Math.floor(rand() * 40)).padStart(2, '0'), isoDay(delivery),
        acc === 'acc-north' ? `NS-${String(orderId).slice(-3)}` : null, status, 'account', total, status === 'pending_approval' ? null : (acc === 'acc-north' ? 'u-priya' : null), null])
      lines.forEach(([sku, q, p]) => lineSt.run([orderId, sku, q, p]))
      if (status === 'delivered' || status === 'shipped') {
        inv += 1
        const due = addDays(delivery, termsOf[acc])
        let paid = due < addDays(today, -2) ? isoDay(addDays(due, -2)) : null
        if (acc === 'acc-north' && w === 6 && loc === 'loc-mill') paid = null
        if (acc === 'acc-gallery' && w === 8) paid = null
        invSt.run([`INV-${today.getFullYear()}-${String(inv).padStart(4, '0')}`, acc, orderId, isoDay(delivery), isoDay(due), total, paid])
      }
    }
  }
  orderSt.free(); lineSt.free(); invSt.free()
}
