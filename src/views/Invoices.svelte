<script>
  import { query, dbState } from '../lib/db.svelte.js'
  import { credit, payInvoice } from '../lib/store.svelte.js'
  import { money, money0, niceDate, daysBetween, isoDay } from '../lib/util.js'
  import CreditMeter from '../components/CreditMeter.svelte'

  const today = isoDay(new Date())
  let cr = $derived(credit('acc-north'))
  let invoices = $derived.by(() => { dbState.version; return query(`SELECT i.*, o.po_number, l.name AS location FROM invoices i
    LEFT JOIN orders o ON o.id = i.order_id LEFT JOIN locations l ON l.id = o.location_id
    WHERE i.account_id = ? ORDER BY CASE WHEN i.paid_at IS NULL AND i.due_at < date('now') THEN 0 WHEN i.paid_at IS NULL THEN 1 ELSE 2 END, i.due_at DESC LIMIT 40`, ['acc-north']) })
  let aging = $derived.by(() => { dbState.version; return query(`SELECT
      CASE WHEN due_at >= date('now') THEN 'Not due yet'
           WHEN julianday('now') - julianday(due_at) <= 30 THEN '1 to 30 days late'
           WHEN julianday('now') - julianday(due_at) <= 60 THEN '31 to 60 days late'
           ELSE 'Over 60 days late' END AS bucket,
      ROUND(SUM(amount), 2) AS amount, COUNT(*) AS n
    FROM invoices WHERE account_id = ? AND paid_at IS NULL GROUP BY bucket`, ['acc-north']) })
  const BUCKETS = ['Not due yet', '1 to 30 days late', '31 to 60 days late', 'Over 60 days late']

  function status(i) {
    if (i.paid_at) return ['green', `Paid ${niceDate(i.paid_at, { day: 'numeric', month: 'short' })}`]
    const d = daysBetween(today, i.due_at)
    const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
    return d >= 0 ? ['blue', d === 0 ? 'Due today' : `Due in ${days(d)}`] : ['red', `${days(-d)} overdue`]
  }
  function csv() {
    const rows = [['Invoice', 'Location', 'PO', 'Issued', 'Due', 'Amount EUR', 'Paid']].concat(invoices.map((i) => [i.id, i.location || '', i.po_number || '', i.issued_at, i.due_at, i.amount.toFixed(2), i.paid_at || '']))
    const blob = new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `northside-statement-${today}.csv`
    a.click()
  }
</script>

<div class="page">
  <header class="page-head spread wrap">
    <div><h1>Invoices and statement</h1><p>Northside Café Group pays on Net 30. Paying an open invoice frees up credit straight away.</p></div>
    <button class="btn" onclick={csv}>Download statement (CSV)</button>
  </header>

  <section class="sheet summary">
    <div class="buckets">
      {#each BUCKETS as b, i}
        {@const row = aging.find((a) => a.bucket === b)}
        <div class:late={i > 0 && row}>
          <span class="small muted">{b}</span>
          <b>{money0(row ? row.amount : 0)}</b>
          <span class="small muted">{row ? `${row.n} ${row.n === 1 ? 'invoice' : 'invoices'}` : 'none'}</span>
        </div>
      {/each}
    </div>
    <div class="meterwrap"><CreditMeter limit={cr.credit_limit} used={cr.open_balance} overdue={cr.overdue} /></div>
  </section>

  <section class="sheet">
    <table class="grid">
      <thead><tr><th>Invoice</th><th>Location</th><th>Issued</th><th>Due</th><th>Status</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>
        {#each invoices as i (i.id)}
          {@const [tone, label] = status(i)}
          <tr>
            <td><b>{i.id}</b>{#if i.po_number}<div class="small muted">PO {i.po_number}</div>{/if}</td>
            <td>{i.location || ''}</td>
            <td>{niceDate(i.issued_at)}</td>
            <td>{niceDate(i.due_at)}</td>
            <td><span class="tag {tone}">{label}</span></td>
            <td class="num"><b>{money(i.amount)}</b></td>
            <td class="num">{#if !i.paid_at}<button class="btn sm" onclick={() => payInvoice(i.id)} data-test={`pay-${i.id}`}>Pay now</button>{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
</div>

<style>
  .summary { display: flex; justify-content: space-between; gap: 20px; flex-wrap: wrap; align-items: center; padding: 16px 18px; margin-bottom: 14px; }
  .buckets { display: grid; grid-template-columns: repeat(4, minmax(130px, 1fr)); gap: 0; }
  .buckets > div { display: grid; gap: 2px; padding: 4px 18px 4px 0; margin-right: 18px; border-right: 1px solid var(--rule); }
  .buckets > div:last-child { border-right: 0; }
  .buckets b { font-family: var(--cond); font-size: 26px; }
  .buckets .late b { color: var(--red); }
  .meterwrap { min-width: 300px; flex: 0 1 380px; }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  @media (max-width: 800px) { .buckets { grid-template-columns: 1fr 1fr; row-gap: 10px; } }
</style>
