<script>
  import { query, one, dbState } from '../lib/db.svelte.js'
  import { money0, money } from '../lib/util.js'
  import BarChart from '../components/BarChart.svelte'

  let monthly = $derived.by(() => { dbState.version; return query(`SELECT substr(placed_at, 1, 7) AS month, ROUND(SUM(total), 2) AS spend
    FROM orders WHERE account_id = 'acc-north' AND status != 'rejected' AND placed_at >= date('now', 'start of month', '-5 months')
    GROUP BY month ORDER BY month`) })
  let byLoc = $derived.by(() => { dbState.version; return query(`SELECT l.name, ROUND(SUM(o.total), 2) AS spend FROM orders o JOIN locations l ON l.id = o.location_id
    WHERE o.account_id = 'acc-north' AND o.status != 'rejected' AND o.placed_at >= date('now', '-90 days') GROUP BY l.id ORDER BY spend DESC`) })
  let top = $derived.by(() => { dbState.version; return query(`SELECT p.name, p.sku, SUM(l.qty) AS units, ROUND(SUM(l.qty * l.unit_price), 2) AS spend,
      ROUND(SUM(l.qty * (p.list_price - l.unit_price)), 2) AS saved
    FROM order_lines l JOIN orders o ON o.id = l.order_id JOIN products p ON p.sku = l.sku
    WHERE o.account_id = 'acc-north' AND o.status != 'rejected' AND o.placed_at >= date('now', '-90 days')
    GROUP BY p.sku ORDER BY spend DESC LIMIT 8`) })
  let k = $derived.by(() => { dbState.version; return one(`SELECT
      ROUND(SUM(CASE WHEN placed_at >= date('now', '-30 days') THEN total END), 2) AS spend30,
      COUNT(CASE WHEN placed_at >= date('now', '-30 days') THEN 1 END) AS orders30,
      ROUND(AVG(CASE WHEN placed_at >= date('now', '-90 days') THEN total END), 2) AS avg90
    FROM orders WHERE account_id = 'acc-north' AND status != 'rejected'`) })
  let saved90 = $derived(top.reduce((s, t) => s + t.saved, 0))
  let topMax = $derived(Math.max(...top.map((t) => t.spend), 1))
  const monthName = (m) => new Date(m + '-15').toLocaleDateString('en-GB', { month: 'short' })
</script>

<div class="page">
  <header class="page-head"><h1>Spend reports</h1><p>What the group buys, where, and how much the Gold tier saves. Every number below is a SQL query on the order history.</p></header>

  <section class="kpis sheet">
    <div><span class="small muted">Spend, last 30 days</span><b>{money0(k.spend30)}</b></div>
    <div><span class="small muted">Orders, last 30 days</span><b>{k.orders30}</b></div>
    <div><span class="small muted">Average order, 90 days</span><b>{money0(k.avg90)}</b></div>
    <div><span class="small muted">Saved vs list on top items, 90 days</span><b class="save">{money0(saved90)}</b></div>
  </section>

  <div class="cols">
    <section class="sheet pad">
      <h2>Monthly spend</h2>
      <p class="small muted">All locations, ex VAT. The current month is still running.</p>
      <BarChart labels={monthly.map((m) => monthName(m.month))} values={monthly.map((m) => m.spend)} label="Monthly spend" />
    </section>
    <section class="sheet pad">
      <h2>Spend by location</h2>
      <p class="small muted">Last 90 days</p>
      <BarChart labels={byLoc.map((l) => l.name)} values={byLoc.map((l) => l.spend)} horizontal height={200} label="Spend by location" />
    </section>
  </div>

  <section class="sheet top">
    <div class="pad-h"><h2>Top products, last 90 days</h2></div>
    <table class="grid">
      <thead><tr><th>Product</th><th class="num">Units</th><th>Share of spend</th><th class="num">Spend</th><th class="num">Saved vs list</th></tr></thead>
      <tbody>
        {#each top as t}
          <tr>
            <td><b>{t.name}</b><div class="small muted">{t.sku}</div></td>
            <td class="num">{t.units}</td>
            <td class="barcell"><span class="bar" style="width: {(t.spend / topMax) * 100}%"></span></td>
            <td class="num"><b>{money(t.spend)}</b></td>
            <td class="num save">{money(t.saved)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
</div>

<style>
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); margin-bottom: 14px; }
  .kpis > div { display: grid; gap: 2px; padding: 14px 18px; border-right: 1px solid var(--rule); }
  .kpis > div:last-child { border-right: 0; }
  .kpis b { font-family: var(--cond); font-size: 30px; }
  .save { color: var(--green); }
  .cols { display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; margin-bottom: 14px; }
  .cols h2 { margin-bottom: 2px; }
  .cols p { margin-bottom: 12px; }
  .pad-h { padding: 16px 18px 6px; }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  .barcell { width: 32%; }
  .bar { display: block; height: 10px; border-radius: 0 3px 3px 0; background: #2537a6; }
  @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } .kpis { grid-template-columns: 1fr 1fr; } }
</style>
