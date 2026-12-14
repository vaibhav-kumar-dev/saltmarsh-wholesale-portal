<script>
  import { one, query, dbState } from '../lib/db.svelte.js'
  import { app, approveOrder, rejectOrder, advanceOrder, addToCart, go, notify } from '../lib/store.svelte.js'
  import { money, niceDate, STATUS, FLOW } from '../lib/util.js'

  let { id } = $props()
  let o = $derived.by(() => { dbState.version; return one(`SELECT o.*, l.name AS location, l.address, a.name AS account, COALESCE(u.name, o.placed_by) AS placed_by_name, ap.name AS approver
    FROM orders o JOIN locations l ON l.id = o.location_id JOIN accounts a ON a.id = o.account_id
    LEFT JOIN users u ON u.id = o.placed_by LEFT JOIN users ap ON ap.id = o.approved_by WHERE o.id = ?`, [id]) })
  let lines = $derived.by(() => { dbState.version; return query(`SELECT l.sku, l.qty, l.unit_price, p.name, p.pack FROM order_lines l JOIN products p ON p.sku = l.sku WHERE l.order_id = ?`, [id]) })
  let invoice = $derived.by(() => { dbState.version; return one('SELECT * FROM invoices WHERE order_id = ?', [id]) })
  let step = $derived(o ? FLOW.indexOf(o.status) : -1)
  let reason = $state('')
  let rejecting = $state(false)
  function reorder() { lines.forEach((l) => addToCart(l.sku, l.qty)); notify('Items added to your order sheet.'); go('#/order') }
</script>

<div class="page">
  <a href={app.role === 'desk' ? '#/desk' : '#/orders'} class="back">Back to {app.role === 'desk' ? 'sales desk' : 'orders'}</a>
  {#if o}
    <header class="head spread wrap">
      <div>
        <p class="small muted">{o.account}, {o.location}</p>
        <h1>Order {o.id}</h1>
        <p class="muted">Placed {niceDate(o.placed_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} by {o.placed_by_name}{#if o.po_number}, PO {o.po_number}{/if}</p>
      </div>
      <span class="tag big {STATUS[o.status].tone}" data-test="order-status">{STATUS[o.status].label}</span>
    </header>

    {#if o.status === 'pending_approval'}
      <section class="sheet pad warn">
        <p><b>Waiting for approval.</b> Orders over {money(750)} from a location manager need the owner's OK before they are picked.</p>
        {#if app.role === 'owner'}
          <div class="row wrap" style="margin-top: 12px">
            <button class="btn green" onclick={() => approveOrder(o.id)} data-test="approve-detail">Approve order</button>
            {#if !rejecting}<button class="btn danger" onclick={() => (rejecting = true)}>Send back</button>
            {:else}<input class="input" style="max-width: 320px" bind:value={reason} placeholder="Reason, for example: split into two weeks" /><button class="btn danger" disabled={!reason.trim()} onclick={() => rejectOrder(o.id, reason)}>Send back</button>{/if}
          </div>
        {/if}
      </section>
    {:else if o.status === 'rejected'}
      <section class="sheet pad bad"><p><b>Sent back by the owner.</b> {o.note}</p></section>
    {:else}
      <ol class="flow" aria-label="Order progress">
        {#each FLOW as s, i}<li class:done={i <= step} class:now={i === step}><span>{i + 1}</span>{STATUS[s].label}</li>{/each}
      </ol>
    {/if}

    <div class="cols">
      <section class="sheet">
        <table class="grid">
          <thead><tr><th>Product</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Line</th></tr></thead>
          <tbody>
            {#each lines as l}<tr><td><b>{l.name}</b><div class="small muted">{l.sku}, {l.pack}</div></td><td class="num">{l.qty}</td><td class="num">{money(l.unit_price)}</td><td class="num">{money(l.qty * l.unit_price)}</td></tr>{/each}
          </tbody>
          <tfoot><tr><td colspan="3" class="num"><b>Total ex VAT</b></td><td class="num tot">{money(o.total)}</td></tr></tfoot>
        </table>
      </section>
      <aside class="side">
        <section class="sheet pad">
          <h3>Delivery</h3>
          <p>{niceDate(o.delivery_date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <p class="muted small">{o.address}</p>
          {#if o.approver}<p class="small" style="margin-top: 8px">Approved by {o.approver}</p>{/if}
          <p class="small muted">Paid {o.payment === 'card' ? 'by card on delivery' : 'on account'}</p>
        </section>
        {#if invoice}
          <section class="sheet pad">
            <h3>Invoice {invoice.id}</h3>
            <p class="small">{money(invoice.amount)}, due {niceDate(invoice.due_at)}</p>
            <span class="tag {invoice.paid_at ? 'green' : 'blue'}">{invoice.paid_at ? 'Paid' : 'Open'}</span>
          </section>
        {/if}
        {#if app.role === 'desk' && FLOW.includes(o.status) && o.status !== 'delivered'}
          <button class="btn primary" onclick={() => advanceOrder(o.id)}>Move to {STATUS[FLOW[step + 1]].label.toLowerCase()}</button>
        {/if}
        {#if app.role !== 'desk'}<button class="btn" onclick={reorder} data-test="reorder">Order these items again</button>{/if}
      </aside>
    </div>
  {:else}
    <p>Order not found.</p>
  {/if}
</div>

<style>
  .back { display: inline-block; margin-bottom: 10px; font-weight: 600; text-decoration: none; }
  .head { margin-bottom: 14px; align-items: flex-start; }
  .tag.big { font-size: 15px; padding: 5px 14px; }
  .warn { background: #fffcf3; border-color: #ecd29a; margin-bottom: 14px; }
  .bad { background: var(--red-soft); border-color: #f1c4bc; margin-bottom: 14px; }
  .flow { list-style: none; padding: 0; margin: 0 0 14px; display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid var(--rule); border-radius: 12px; overflow: hidden; background: #fff; }
  .flow li { display: flex; align-items: center; gap: 8px; padding: 12px 14px; color: var(--muted); font-weight: 600; border-right: 1px solid var(--rule); }
  .flow li:last-child { border-right: 0; }
  .flow span { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; border: 2px solid #c6cbe0; font-size: 12px; }
  .flow li.done { color: var(--ink); background: #f5f7ff; }
  .flow li.done span { background: var(--blue); border-color: var(--blue); color: #fff; }
  .flow li.now { box-shadow: inset 0 -3px 0 var(--blue); }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
  .side { display: grid; gap: 12px; }
  .side h3 { margin-bottom: 4px; }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  .tot { font-family: var(--cond); font-size: 21px; font-weight: 700; }
  tfoot td { border-bottom: 0; }
  @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } .flow { grid-template-columns: 1fr 1fr; } }
</style>
