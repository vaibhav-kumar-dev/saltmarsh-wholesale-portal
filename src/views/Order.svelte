<script>
  import { app, account, catalog, cartLines, setQty, addToCart, locations, roleInfo } from '../lib/store.svelte.js'
  import { query, dbState } from '../lib/db.svelte.js'
  import { money, niceDate, deliverySlots, unitPrice, CASE_BREAK } from '../lib/util.js'
  import Qty from '../components/Qty.svelte'

  let acc = $derived(account('acc-north'))
  let products = $derived(catalog(acc.discount_pct))
  let cats = $derived(['All', ...new Set(products.map((p) => p.category))])
  let cat = $state('All')
  let q = $state('')
  let shown = $derived(products.filter((p) => (cat === 'All' || p.category === cat) && (!q || (p.name + ' ' + p.sku).toLowerCase().includes(q.toLowerCase()))))
  let lines = $derived(cartLines(acc.discount_pct))
  let total = $derived(lines.reduce((s, l) => s + l.line, 0))
  let saved = $derived(lines.reduce((s, l) => s + (l.listLine - l.line), 0))
  let slot = deliverySlots(1)[0]
  let locName = $derived(locations('acc-north').find((l) => l.id === app.location)?.name)

  // Repeat orders
  let standing = $derived.by(() => { dbState.version; return query(`SELECT s.name, s.weekday, l.sku, l.qty FROM standing_orders s JOIN standing_lines l ON l.standing_id = s.id WHERE s.location_id = ?`, [app.location]) })
  let lastOrder = $derived.by(() => { dbState.version; return query(`SELECT o.id, o.placed_at, l.sku, l.qty FROM orders o JOIN order_lines l ON l.order_id = o.id
    WHERE o.id = (SELECT id FROM orders WHERE location_id = ? AND status != 'rejected' ORDER BY placed_at DESC LIMIT 1)`, [app.location]) })
  function repeat(rows) { rows.forEach((r) => addToCart(r.sku, r.qty)) }

  // Quick order pad
  let pad = $state('')
  let padResult = $state(null)
  function addPad() {
    const ok = []; const bad = []
    pad.split(/\n+/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
      const m = line.match(/^([A-Za-z0-9-]+)[\s,x*]+(\d+)$/) || line.match(/^(\d+)[\s,x*]+([A-Za-z0-9-]+)$/)
      if (!m) { bad.push(line); return }
      const [sku, qty] = /^\d+$/.test(m[1]) ? [m[2], Number(m[1])] : [m[1], Number(m[2])]
      const p = products.find((x) => x.sku.toLowerCase() === sku.toLowerCase())
      if (!p) { bad.push(line); return }
      addToCart(p.sku, qty); ok.push(`${qty} x ${p.name}`)
    })
    padResult = { ok, bad }
    if (!bad.length) pad = ''
  }
  const stockTag = (p) => (p.stock === 0 ? ['red', p.restock_note || 'Out of stock'] : p.stock < 20 ? ['amber', `Only ${p.stock} left`] : ['green', 'In stock'])
</script>

<div class="page">
  <header class="page-head spread wrap">
    <div>
      <h1>Order for {locName}</h1>
      <p>Your {acc.tier} prices are shown, with 5% more off when you take {CASE_BREAK} or more of an item. Order before 14:00 {niceDate(slot.cutoff.toISOString(), { weekday: 'long' })} for delivery on {niceDate(slot.date, { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
    </div>
  </header>

  <div class="cols">
    <div class="left">
      <section class="sheet pad repeat">
        <h3>Repeat an order</h3>
        <div class="row wrap">
          {#if standing.length}
            <button class="btn sm" onclick={() => repeat(standing)} data-test="add-standing">Standing order: {standing[0].name} ({standing.length} items)</button>
          {/if}
          {#if lastOrder.length}
            <button class="btn sm" onclick={() => repeat(lastOrder)} data-test="add-last">Last order, {niceDate(lastOrder[0].placed_at)} ({lastOrder.length} items)</button>
          {/if}
        </div>
      </section>

      <section class="sheet quick">
        <div class="spread pad-h"><h3>Quick order by code</h3><span class="small muted">One line each: code and quantity</span></div>
        <label class="sr-only" for="pad">Quick order lines</label>
        <textarea id="pad" class="notepad" bind:value={pad} rows="4" spellcheck="false" placeholder={'BEAN-HOUSE-1K 6\nMILK-OAT-6 8\nCUP-12-1000 2'} data-test="quick-pad"></textarea>
        <div class="spread pad-h pad-b">
          <div class="small">
            {#if padResult?.ok.length}<span class="ok">Added {padResult.ok.length} {padResult.ok.length === 1 ? 'line' : 'lines'}.</span>{/if}
            {#if padResult?.bad.length}<span class="bad"> Not recognised: {padResult.bad.join(', ')}</span>{/if}
          </div>
          <button class="btn primary sm" onclick={addPad} disabled={!pad.trim()} data-test="quick-add">Add to order sheet</button>
        </div>
      </section>

      <section class="sheet catalog">
        <div class="filters pad-h">
          <div class="cats" role="tablist" aria-label="Category">
            {#each cats as c}<button role="tab" aria-selected={cat === c} class:on={cat === c} onclick={() => (cat = c)}>{c}</button>{/each}
          </div>
          <input class="input search" placeholder="Search products or codes" bind:value={q} aria-label="Search products" />
        </div>
        <div class="tablewrap">
          <table class="grid">
            <thead><tr><th>Product</th><th>Stock</th><th class="num">List</th><th class="num">Your price</th><th class="num">{CASE_BREAK}+ price</th><th class="num">Qty</th></tr></thead>
            <tbody>
              {#each shown as p (p.sku)}
                {@const [tone, label] = stockTag(p)}
                <tr class:inorder={app.cart[p.sku]}>
                  <td><b>{p.name}</b><div class="small muted">{p.sku}, {p.pack}</div></td>
                  <td><span class="tag {tone}">{label}</span></td>
                  <td class="num muted"><s>{money(p.list_price)}</s></td>
                  <td class="num"><b>{money(p.your_price)}</b></td>
                  <td class="num muted">{money(unitPrice(p.list_price, acc.discount_pct, CASE_BREAK))}</td>
                  <td class="num"><Qty value={app.cart[p.sku] || 0} label={`Quantity of ${p.name}`} onchange={(v) => setQty(p.sku, v)} /></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <aside class="sheet ordersheet" aria-label="Order sheet">
      <div class="osh-head">
        <h2>Order sheet</h2>
        <p class="small muted">{locName}, delivery {niceDate(slot.date)}</p>
      </div>
      {#if lines.length}
        <ul class="olines">
          {#each lines as l (l.sku)}
            <li>
              <div class="grow"><b>{l.name}</b><span class="small muted">{l.qty} x {money(l.price)}{#if l.qty >= CASE_BREAK} (case price){/if}</span>
                {#if l.short}<span class="small warn">Only {l.stock} in stock, the rest follows on the next van</span>{/if}
              </div>
              <span class="num">{money(l.line)}</span>
            </li>
          {/each}
        </ul>
        <dl class="totals">
          <dt>You save vs list</dt><dd class="save">{money(saved)}</dd>
          <dt>Delivery</dt><dd>{total >= 150 ? 'Free' : money(12)}</dd>
          <dt class="t">Order total, ex VAT</dt><dd class="t">{money(total + (total >= 150 ? 0 : 12))}</dd>
        </dl>
        {#if app.role === 'buyer' && total > acc.approval_over}
          <p class="note">Orders over {money(acc.approval_over)} go to the owner for approval before they are picked.</p>
        {/if}
        <a class="btn primary block" href="#/checkout" data-test="review-order">Review order</a>
      {:else}
        <p class="empty muted">Your order sheet is empty. Add items from the list, type codes in the quick order box, or repeat a past order.</p>
      {/if}
    </aside>
  </div>
</div>

<style>
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
  .left { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
  .repeat h3 { margin-bottom: 10px; }
  .pad-h { padding: 14px 18px 10px; }
  .pad-b { padding-top: 10px; padding-bottom: 14px; }
  /* The quick order box is drawn like a ruled order pad with a red margin line. */
  .notepad { display: block; width: 100%; border: 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); resize: vertical; padding: 0 16px 0 64px; font: 600 17px/32px var(--body); letter-spacing: .02em; color: var(--blue-ink); background: linear-gradient(90deg, transparent 47px, #e8a59b 47px, #e8a59b 49px, transparent 49px), repeating-linear-gradient(180deg, #fff 0 31px, var(--rule-blue) 31px 32px); min-height: 130px; }
  .notepad:focus { outline: none; background-color: #fbfcff; }
  .notepad::placeholder { color: #a9b2d6; }
  .ok { color: var(--green); font-weight: 600; }
  .bad { color: var(--red); font-weight: 600; }
  .filters { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
  .cats { display: flex; gap: 4px; flex-wrap: wrap; }
  .cats button { border: 1.5px solid #c6cbe0; background: #fff; border-radius: 7px; padding: 4px 10px; font-weight: 600; font-size: 14px; cursor: pointer; }
  .cats button.on { background: var(--ink); color: #fff; border-color: var(--ink); }
  .search { max-width: 260px; min-height: 36px; }
  .tablewrap { overflow-x: auto; }
  .catalog table td:first-child, .catalog table th:first-child { padding-left: 18px; }
  .catalog table td:last-child, .catalog table th:last-child { padding-right: 18px; }
  tr.inorder td { background: #f5f7ff; }
  tr.inorder td:first-child { box-shadow: inset 4px 0 0 var(--blue); }
  .ordersheet { position: sticky; top: 80px; display: grid; gap: 0; overflow: hidden; }
  .osh-head { padding: 16px 18px 12px; border-bottom: 2px solid var(--ink); }
  .olines { list-style: none; margin: 0; padding: 0 18px; max-height: 340px; overflow: auto; }
  .olines li { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px dashed var(--rule); }
  .olines .grow { flex: 1; display: grid; gap: 1px; }
  .warn { color: var(--amber); font-weight: 600; }
  .totals { display: grid; grid-template-columns: 1fr auto; gap: 6px 10px; margin: 0; padding: 12px 18px; }
  .totals dd { margin: 0; text-align: right; font-weight: 600; }
  .totals .save { color: var(--green); }
  .totals .t { font-family: var(--cond); font-size: 21px; font-weight: 700; border-top: 2px solid var(--ink); padding-top: 8px; color: var(--ink); }
  .note { margin: 0 18px 12px; padding: 10px 12px; background: var(--amber-soft); color: #6b4708; border-radius: 8px; font-size: 14px; }
  .btn.block { margin: 0 18px 18px; }
  .empty { padding: 18px; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } .ordersheet { position: static; } }
</style>
