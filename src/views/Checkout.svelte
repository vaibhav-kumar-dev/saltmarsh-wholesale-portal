<script>
  import { app, account, credit, cartLines, setQty, placeOrder, locations, roleInfo, go } from '../lib/store.svelte.js'
  import { money, niceDate, deliverySlots, CASE_BREAK } from '../lib/util.js'
  import Qty from '../components/Qty.svelte'
  import CreditMeter from '../components/CreditMeter.svelte'

  let acc = $derived(account('acc-north'))
  let cr = $derived(credit('acc-north'))
  let lines = $derived(cartLines(acc.discount_pct))
  let sub = $derived(lines.reduce((s, l) => s + l.line, 0))
  let delivery = $derived(sub >= 150 || !sub ? 0 : 12)
  let total = $derived(sub + delivery)
  const slots = deliverySlots(4)
  let slot = $state(slots[0].date)
  let po = $state('')
  let payment = $state('account')
  let note = $state('')
  let used = $derived(cr.open_balance + cr.on_order)
  let overLimit = $derived(payment === 'account' && used + total > cr.credit_limit)
  let needsApproval = $derived(app.role === 'buyer' && acc.approval_over && total > acc.approval_over)
  let locName = $derived(locations('acc-north').find((l) => l.id === app.location)?.name)

  function place() {
    if (!lines.length || overLimit) return
    const res = placeOrder({ accountId: 'acc-north', locationId: app.location, delivery: slot, po, payment, note, tierPct: acc.discount_pct, approvalOver: acc.approval_over })
    go(`#/done/${res.id}`)
  }
</script>

<div class="page">
  <a href="#/order" class="back">Back to ordering</a>
  <header class="page-head"><h1>Review and place order</h1><p>For {locName}. Prices are your {acc.tier} prices, ex VAT.</p></header>

  {#if !lines.length}
    <div class="sheet pad"><p>Your order sheet is empty. <a href="#/order">Add products</a>.</p></div>
  {:else}
  <div class="cols">
    <div class="stack">
      <section class="sheet">
        <table class="grid">
          <thead><tr><th>Product</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Line</th></tr></thead>
          <tbody>
            {#each lines as l (l.sku)}
              <tr>
                <td><b>{l.name}</b><div class="small muted">{l.sku}, {l.pack}{#if l.qty >= CASE_BREAK}, case price{/if}</div></td>
                <td class="num"><Qty value={l.qty} label={`Quantity of ${l.name}`} onchange={(v) => setQty(l.sku, v)} /></td>
                <td class="num">{money(l.price)}</td>
                <td class="num"><b>{money(l.line)}</b></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </section>

      <section class="sheet pad form">
        <fieldset>
          <legend>Delivery</legend>
          <div class="slots">
            {#each slots as s}
              <label class="slot" class:on={slot === s.date}>
                <input type="radio" name="slot" value={s.date} bind:group={slot} />
                <b>{niceDate(s.date, { weekday: 'long' })}</b>
                <span>{niceDate(s.date, { day: 'numeric', month: 'short' })}</span>
                <small>Order by {niceDate(s.cutoff.toISOString(), { weekday: 'short' })} 14:00</small>
              </label>
            {/each}
          </div>
        </fieldset>
        <div class="two">
          <label class="field"><span>Your PO number</span><input class="input" bind:value={po} placeholder="Optional, shown on the invoice" data-test="po" /></label>
          <label class="field"><span>Note for the driver</span><input class="input" bind:value={note} placeholder="For example: use the back door" /></label>
        </div>
        <fieldset>
          <legend>Payment</legend>
          <div class="pay">
            <label class:on={payment === 'account'}><input type="radio" bind:group={payment} value="account" /> <span><b>On account, Net {acc.terms_days}</b><small>Invoiced when the van leaves</small></span></label>
            <label class:on={payment === 'card'}><input type="radio" bind:group={payment} value="card" /> <span><b>Card on delivery</b><small>Does not use your credit limit</small></span></label>
          </div>
        </fieldset>
      </section>
    </div>

    <aside class="sheet summary">
      <h2>Summary</h2>
      <dl>
        <dt>Products</dt><dd>{money(sub)}</dd>
        <dt>Delivery</dt><dd>{delivery ? money(delivery) : 'Free'}</dd>
        <dt class="t">Total ex VAT</dt><dd class="t" data-test="checkout-total">{money(total)}</dd>
      </dl>
      {#if payment === 'account'}
        <CreditMeter limit={cr.credit_limit} used={used} overdue={cr.overdue} adding={total} />
        <p class="small muted">Includes {money(cr.on_order)} already on order and not yet invoiced.</p>
      {/if}
      {#if overLimit}
        <p class="msg red" data-test="over-limit">This order would take the account {money(used + total - cr.credit_limit)} over its credit limit. Pay by card, settle an open invoice, or remove items.</p>
      {:else if needsApproval}
        <p class="msg amber" data-test="needs-approval">Over {money(acc.approval_over)}, so it goes to Priya Shah for approval first. You will see it in Orders straight away.</p>
      {:else}
        <p class="msg green">Within your credit limit. It goes straight to the warehouse.</p>
      {/if}
      <button class="btn primary block" disabled={overLimit} onclick={place} data-test="place-order">{needsApproval ? 'Send for approval' : 'Place order'}</button>
    </aside>
  </div>
  {/if}
</div>

<style>
  .back { display: inline-block; margin-bottom: 10px; font-weight: 600; text-decoration: none; }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 18px; align-items: start; }
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
  table td:first-child, table th:first-child { padding-left: 18px; }
  table td:last-child, table th:last-child { padding-right: 18px; }
  .form { display: grid; gap: 18px; }
  fieldset { border: 0; padding: 0; margin: 0; }
  legend { font-family: var(--cond); font-weight: 700; font-size: 19px; margin-bottom: 8px; }
  .slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .slot { position: relative; display: grid; gap: 1px; padding: 10px 12px; border: 1.5px solid #c6cbe0; border-radius: 10px; cursor: pointer; }
  .slot input { position: absolute; opacity: 0; }
  .slot.on { border-color: var(--blue); background: var(--blue-soft); box-shadow: inset 0 0 0 1px var(--blue); }
  .slot small { color: var(--muted); font-size: 12.5px; }
  .slot:has(input:focus-visible) { outline: 3px solid #8fa0ea; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .pay { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .pay label { display: flex; gap: 10px; align-items: flex-start; padding: 12px; border: 1.5px solid #c6cbe0; border-radius: 10px; cursor: pointer; }
  .pay label.on { border-color: var(--blue); background: var(--blue-soft); }
  .pay span { display: grid; }
  .pay small { color: var(--muted); }
  .summary { position: sticky; top: 80px; padding: 18px; display: grid; gap: 14px; }
  dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 10px; margin: 0; }
  dd { margin: 0; text-align: right; font-weight: 600; }
  .t { font-family: var(--cond); font-size: 22px; font-weight: 700; border-top: 2px solid var(--ink); padding-top: 8px; }
  .msg { padding: 10px 12px; border-radius: 8px; font-size: 14.5px; font-weight: 500; }
  .msg.red { background: var(--red-soft); color: #8a2a1e; }
  .msg.amber { background: var(--amber-soft); color: #6b4708; }
  .msg.green { background: var(--green-soft); color: #175c3a; }
  .block { width: 100%; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } .summary { position: static; } .slots { grid-template-columns: 1fr 1fr; } .two, .pay { grid-template-columns: 1fr; } }
</style>
