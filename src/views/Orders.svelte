<script>
  import { query, dbState } from '../lib/db.svelte.js'
  import { app, approveOrder, go } from '../lib/store.svelte.js'
  import { money, niceDate, STATUS } from '../lib/util.js'

  let filter = $state('all')
  const FILTERS = [['all', 'All'], ['pending_approval', 'Needs approval'], ['open', 'In progress'], ['delivered', 'Delivered']]
  let rows = $derived.by(() => {
    dbState.version
    const where = ['o.account_id = ?']
    const params = ['acc-north']
    if (app.role === 'buyer') { where.push('o.location_id = ?'); params.push(app.location) }
    if (filter === 'pending_approval' || filter === 'delivered') { where.push('o.status = ?'); params.push(filter) }
    if (filter === 'open') where.push(`o.status IN ('confirmed', 'picking', 'shipped')`)
    return query(`SELECT o.id, o.placed_at, o.delivery_date, o.status, o.total, o.po_number, l.name AS location,
        COALESCE(u.name, o.placed_by) AS placed_by_name,
        (SELECT COUNT(*) FROM order_lines x WHERE x.order_id = o.id) AS items
      FROM orders o JOIN locations l ON l.id = o.location_id LEFT JOIN users u ON u.id = o.placed_by
      WHERE ${where.join(' AND ')} ORDER BY o.placed_at DESC LIMIT 60`, params)
  })
  let pending = $derived(rows.filter((r) => r.status === 'pending_approval'))
</script>

<div class="page">
  <header class="page-head">
    <h1>Orders</h1>
    <p>{app.role === 'owner' ? 'Every order from all three locations. Big orders from managers wait here for your approval.' : 'Orders from Harbour Street. Orders over the approval limit wait for the owner.'}</p>
  </header>

  {#if app.role === 'owner' && pending.length && filter === 'all'}
    <section class="sheet approvals">
      <h2>Waiting for your approval</h2>
      {#each pending as o (o.id)}
        <div class="appr">
          <div class="grow"><b>Order {o.id}</b> from {o.location}, placed by {o.placed_by_name}, {o.items} products<div class="small muted">Delivery {niceDate(o.delivery_date)}</div></div>
          <b class="amt">{money(o.total)}</b>
          <a class="btn sm" href={`#/orders/${o.id}`}>Review</a>
          <button class="btn sm green" onclick={() => approveOrder(o.id)} data-test={`approve-${o.id}`}>Approve</button>
        </div>
      {/each}
    </section>
  {/if}

  <div class="filters" role="tablist" aria-label="Filter orders">
    {#each FILTERS as [id, label]}<button role="tab" aria-selected={filter === id} class:on={filter === id} onclick={() => (filter = id)}>{label}</button>{/each}
  </div>

  <section class="sheet">
    <table class="grid">
      <thead><tr><th>Order</th><th>Placed</th>{#if app.role === 'owner'}<th>Location</th>{/if}<th>By</th><th>Delivery</th><th>Status</th><th class="num">Total</th></tr></thead>
      <tbody>
        {#each rows as o (o.id)}
          <tr class="click" onclick={() => go(`#/orders/${o.id}`)} data-test={`order-row-${o.id}`}>
            <td><a href={`#/orders/${o.id}`}><b>{o.id}</b></a>{#if o.po_number}<div class="small muted">PO {o.po_number}</div>{/if}</td>
            <td>{niceDate(o.placed_at)}</td>
            {#if app.role === 'owner'}<td>{o.location}</td>{/if}
            <td>{o.placed_by_name}</td>
            <td>{niceDate(o.delivery_date)}</td>
            <td><span class="tag {STATUS[o.status].tone}">{STATUS[o.status].label}</span></td>
            <td class="num"><b>{money(o.total)}</b></td>
          </tr>
        {:else}
          <tr><td colspan="7" class="muted">No orders here.</td></tr>
        {/each}
      </tbody>
    </table>
  </section>
</div>

<style>
  .approvals { padding: 16px 18px; margin-bottom: 16px; border-color: #ecd29a; background: #fffcf3; display: grid; gap: 10px; }
  .appr { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #f0e2bf; }
  .appr .grow { flex: 1; }
  .amt { font-family: var(--cond); font-size: 21px; }
  .filters { display: flex; gap: 4px; margin-bottom: 10px; }
  .filters button { border: 1.5px solid #c6cbe0; background: #fff; border-radius: 7px; padding: 5px 12px; font-weight: 600; cursor: pointer; }
  .filters button.on { background: var(--ink); color: #fff; border-color: var(--ink); }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  tr.click { cursor: pointer; }
  td a { text-decoration: none; }
</style>
