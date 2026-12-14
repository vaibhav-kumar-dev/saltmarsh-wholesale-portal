<script>
  import { query, one, dbState } from '../lib/db.svelte.js'
  import { advanceOrder, restock, go } from '../lib/store.svelte.js'
  import { money, money0, niceDate, STATUS } from '../lib/util.js'

  const COLS = [['pending_approval', 'With the customer'], ['confirmed', 'To pick'], ['picking', 'Being picked'], ['shipped', 'On the van']]
  let board = $derived.by(() => { dbState.version; return query(`SELECT o.id, o.status, o.total, o.delivery_date, a.name AS account, l.name AS location,
      (SELECT SUM(qty) FROM order_lines x WHERE x.order_id = o.id) AS units
    FROM orders o JOIN accounts a ON a.id = o.account_id JOIN locations l ON l.id = o.location_id
    WHERE o.status IN ('pending_approval', 'confirmed', 'picking', 'shipped') ORDER BY o.delivery_date, o.id`) })
  let accounts = $derived.by(() => { dbState.version; return query(`SELECT a.id, a.name, a.tier, a.credit_limit, a.terms_days,
      ROUND(COALESCE(SUM(CASE WHEN i.paid_at IS NULL THEN i.amount END), 0), 2) AS open_balance,
      ROUND(COALESCE(SUM(CASE WHEN i.paid_at IS NULL AND i.due_at < date('now') THEN i.amount END), 0), 2) AS overdue
    FROM accounts a LEFT JOIN invoices i ON i.account_id = a.id GROUP BY a.id ORDER BY overdue DESC, open_balance DESC`) })
  let low = $derived.by(() => { dbState.version; return query(`SELECT sku, name, stock, restock_note FROM products WHERE stock < 20 ORDER BY stock`) })
  let k = $derived({
    pick: board.filter((b) => b.status === 'confirmed').length,
    van: board.filter((b) => b.status === 'shipped').length,
    overdue: accounts.reduce((s, a) => s + a.overdue, 0),
    low: low.length
  })
  const NEXT = { confirmed: 'Start picking', picking: 'Load the van', shipped: 'Mark delivered' }
</script>

<div class="page">
  <header class="page-head"><h1>Sales desk</h1><p>Saltmarsh staff view across every customer: the warehouse queue, credit and overdue balances, and stock that needs reordering.</p></header>

  <section class="kpis sheet">
    <div><span class="small muted">Orders to pick</span><b>{k.pick}</b></div>
    <div><span class="small muted">On the van</span><b>{k.van}</b></div>
    <div><span class="small muted">Overdue, all accounts</span><b class:red={k.overdue > 0}>{money0(k.overdue)}</b></div>
    <div><span class="small muted">Products low on stock</span><b class:amber={k.low > 0}>{k.low}</b></div>
  </section>

  <section class="board">
    {#each COLS as [st, title]}
      {@const items = board.filter((b) => b.status === st)}
      <div class="col">
        <h3>{title} <span>{items.length}</span></h3>
        {#each items as b (b.id)}
          <article class="card" data-test={`card-${b.id}`}>
            <div class="spread"><a href={`#/orders/${b.id}`}><b>{b.id}</b></a><b>{money0(b.total)}</b></div>
            <p>{b.account}</p>
            <p class="small muted">{b.location}, {b.units} units, delivery {niceDate(b.delivery_date)}</p>
            {#if NEXT[b.status]}<button class="btn sm" onclick={() => advanceOrder(b.id)} data-test={`advance-${b.id}`}>{NEXT[b.status]}</button>
            {:else}<p class="small amber">Owner approval needed</p>{/if}
          </article>
        {:else}
          <p class="small muted empty">Nothing here.</p>
        {/each}
      </div>
    {/each}
  </section>

  <div class="cols">
    <section class="sheet">
      <div class="pad-h"><h2>Accounts and credit</h2></div>
      <table class="grid">
        <thead><tr><th>Account</th><th>Tier</th><th>Credit used</th><th class="num">Open</th><th class="num">Overdue</th></tr></thead>
        <tbody>
          {#each accounts as a (a.id)}
            {@const pct = Math.min(100, (a.open_balance / a.credit_limit) * 100)}
            <tr>
              <td><b>{a.name}</b><div class="small muted">Net {a.terms_days}, limit {money0(a.credit_limit)}</div></td>
              <td><span class="tag">{a.tier}</span></td>
              <td><div class="mini"><span style="width: {pct}%" class:hot={pct > 80}></span></div><span class="small muted">{Math.round(pct)}%</span></td>
              <td class="num">{money(a.open_balance)}</td>
              <td class="num">{#if a.overdue > 0}<span class="tag red">{money(a.overdue)}</span>{:else}<span class="muted">None</span>{/if}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
    <section class="sheet">
      <div class="pad-h"><h2>Low stock</h2></div>
      <ul class="low">
        {#each low as p (p.sku)}
          <li>
            <div class="grow"><b>{p.name}</b><div class="small muted">{p.sku}{#if p.restock_note}, {p.restock_note}{/if}</div></div>
            <span class="tag {p.stock === 0 ? 'red' : 'amber'}">{p.stock} left</span>
            <button class="btn sm" onclick={() => restock(p.sku, 50)} data-test={`restock-${p.sku}`}>Book in 50</button>
          </li>
        {:else}
          <li class="muted">Everything is well stocked.</li>
        {/each}
      </ul>
    </section>
  </div>
</div>

<style>
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); margin-bottom: 14px; }
  .kpis > div { display: grid; gap: 2px; padding: 14px 18px; border-right: 1px solid var(--rule); }
  .kpis > div:last-child { border-right: 0; }
  .kpis b { font-family: var(--cond); font-size: 30px; }
  .red { color: var(--red); }
  .amber { color: var(--amber); }
  .board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 14px; }
  .col { background: #e9ecf6; border-radius: 12px; padding: 12px; display: grid; gap: 10px; align-content: start; min-height: 160px; }
  .col h3 span { font-family: var(--body); font-size: 13px; background: #fff; border-radius: 9px; padding: 0 7px; margin-left: 4px; }
  .card { background: #fff; border-radius: 9px; padding: 10px 12px; display: grid; gap: 4px; border: 1px solid var(--rule); }
  .card a { text-decoration: none; }
  .card .btn { justify-self: start; margin-top: 4px; }
  .empty { padding: 6px 2px; }
  .cols { display: grid; grid-template-columns: 1.4fr 1fr; gap: 14px; align-items: start; }
  .pad-h { padding: 16px 18px 6px; }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  .mini { display: inline-block; width: 110px; height: 7px; background: #e6e9f3; border-radius: 4px; overflow: hidden; vertical-align: middle; margin-right: 8px; }
  .mini span { display: block; height: 100%; background: var(--blue); }
  .mini span.hot { background: var(--red); }
  .low { list-style: none; margin: 0; padding: 0 18px 8px; }
  .low li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--rule); }
  .low .grow { flex: 1; }
  @media (max-width: 1000px) { .board { grid-template-columns: 1fr 1fr; } .cols { grid-template-columns: minmax(0, 1fr); } .kpis { grid-template-columns: 1fr 1fr; } }
</style>
