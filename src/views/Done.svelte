<script>
  import { one, query, dbState } from '../lib/db.svelte.js'
  import { app } from '../lib/store.svelte.js'
  import { money, niceDate } from '../lib/util.js'
  let { id } = $props()
  let o = $derived.by(() => { dbState.version; return one(`SELECT o.*, l.name AS location FROM orders o JOIN locations l ON l.id = o.location_id WHERE o.id = ?`, [id]) })
  let n = $derived.by(() => { dbState.version; return one('SELECT COUNT(*) AS n, SUM(qty) AS units FROM order_lines WHERE order_id = ?', [id]) })
</script>

<div class="page">
  {#if o}
    <section class="sheet done">
      <div class="stamp" class:amber={o.status === 'pending_approval'}>{o.status === 'pending_approval' ? 'Sent for approval' : 'Order received'}</div>
      <h1>Order {o.id}</h1>
      <p class="lead">{n.n} products, {n.units} units, {money(o.total)} ex VAT, for {o.location}. Delivery {niceDate(o.delivery_date, { weekday: 'long', day: 'numeric', month: 'long' })}{#if o.po_number}, PO {o.po_number}{/if}.</p>
      <p class="muted">{o.status === 'pending_approval' ? 'Priya Shah has been asked to approve it. Nothing is picked until she does.' : 'It is in the warehouse queue now. You will get an invoice when the van leaves.'}</p>
      <div class="row wrap">
        <a class="btn primary" href={`#/orders/${o.id}`}>Open the order</a>
        <a class="btn" href="#/order">Start another order</a>
        <button class="btn ghost" onclick={() => (app.sqlOpen = true)}>See the SQL that ran</button>
      </div>
    </section>
  {:else}
    <p>Order not found.</p>
  {/if}
</div>

<style>
  .done { max-width: 760px; padding: 32px; display: grid; gap: 12px; justify-items: start; position: relative; overflow: hidden; }
  .lead { font-size: 18px; }
  /* A rubber-stamp mark, the one bit of play on an otherwise plain order form. */
  .stamp { font-family: var(--cond); font-weight: 700; font-size: 22px; color: var(--green); border: 3px double var(--green); padding: 4px 14px; border-radius: 6px; transform: rotate(-4deg); margin-bottom: 4px; }
  .stamp.amber { color: var(--amber); border-color: var(--amber); }
</style>
