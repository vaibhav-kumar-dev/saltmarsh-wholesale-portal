<script>
  import { dbState, resetDb } from './lib/db.svelte.js'
  import { app, setRole, roleInfo, account, credit, cartLines, locations, go, pendingCount } from './lib/store.svelte.js'
  import { money } from './lib/util.js'
  import CreditMeter from './components/CreditMeter.svelte'
  import SqlPanel from './components/SqlPanel.svelte'
  import Order from './views/Order.svelte'
  import Checkout from './views/Checkout.svelte'
  import Done from './views/Done.svelte'
  import Orders from './views/Orders.svelte'
  import OrderDetail from './views/OrderDetail.svelte'
  import Invoices from './views/Invoices.svelte'
  import Reports from './views/Reports.svelte'
  import Desk from './views/Desk.svelte'
  import About from './views/About.svelte'

  const ROLE_TABS = [['buyer', 'Location manager', 'Manager'], ['owner', 'Owner', 'Owner'], ['desk', 'Sales desk', 'Desk']]

  let path = $derived(app.route.replace(/^#/, '') || '/order')
  let parts = $derived(path.split('/').filter(Boolean))
  let acc = $derived(dbState.ready && app.role !== 'desk' ? account('acc-north') : null)
  let cr = $derived(dbState.ready && app.role !== 'desk' ? credit('acc-north') : null)
  let lines = $derived(dbState.ready && acc ? cartLines(acc.discount_pct) : [])
  let cartCount = $derived(lines.reduce((s, l) => s + l.qty, 0))
  let cartTotal = $derived(lines.reduce((s, l) => s + l.line, 0))
  let pending = $derived(dbState.ready && app.role === 'owner' ? pendingCount() : 0)
  let locs = $derived(dbState.ready && acc ? locations('acc-north') : [])

  const nav = $derived(app.role === 'desk'
    ? [['/desk', 'Sales desk'], ['/about', 'How it works']]
    : [['/order', 'Order'], ['/orders', 'Orders'], ['/invoices', 'Invoices'], ['/reports', 'Reports'], ['/about', 'How it works']])
  const active = (p) => path === p || (p !== '/order' && path.startsWith(p)) || (p === '/order' && (path.startsWith('/checkout') || path.startsWith('/done')))
</script>

<header class="top">
  <a class="brand" href="#/order" aria-label="Saltmarsh Wholesale home">
    <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="6" width="48" height="52" rx="6" fill="#fff" stroke="currentColor" stroke-width="5" /><path d="M18 22h28M18 32h28M18 42h18" stroke="currentColor" stroke-width="5" stroke-linecap="round" /></svg>
    <span><b>Saltmarsh</b> <i>Wholesale</i></span>
  </a>
  <nav aria-label="Main">
    {#each nav as [p, label]}
      <a href={'#' + p} class:active={active(p)}>{label}{#if p === '/orders' && pending}<span class="nb">{pending}</span>{/if}</a>
    {/each}
  </nav>
  <div class="right">
    <button class="sqlbtn" onclick={() => (app.sqlOpen = !app.sqlOpen)} aria-pressed={app.sqlOpen} data-test="sql-toggle">
      <span class="dot"></span> SQL <span class="count">{dbState.log.length}</span>
    </button>
    <div class="roles" role="radiogroup" aria-label="Demo role">
      {#each ROLE_TABS as [id, label, short]}
        <button role="radio" aria-checked={app.role === id} class:on={app.role === id} data-role={id} onclick={() => setRole(id)}><span class="long">{label}</span><span class="short">{short}</span></button>
      {/each}
    </div>
    {#if app.role !== 'desk'}
      <a class="cart" href="#/checkout" data-test="cart">
        <span class="n">{cartCount}</span>
        <span class="t">{cartCount ? money(cartTotal) : 'Order sheet'}</span>
      </a>
    {/if}
  </div>
</header>

{#if acc && cr}
  <section class="strip">
    <div class="who">
      <b>{acc.name}</b>
      <span class="tag blue">{acc.tier} tier, {acc.discount_pct}% off list</span>
      <span class="tag">Net {acc.terms_days} on account</span>
      {#if app.role === 'buyer'}
        <span class="small muted">Ordering for {locs.find((l) => l.id === app.location)?.name} as {roleInfo().name}</span>
      {:else}
        <label class="small loc">Location
          <select bind:value={app.location} data-test="location">{#each locs as l}<option value={l.id}>{l.name}</option>{/each}</select>
        </label>
      {/if}
    </div>
    <CreditMeter limit={cr.credit_limit} used={cr.open_balance} overdue={cr.overdue} compact />
  </section>
{/if}

<main>
  {#if dbState.error}
    <div class="page"><p class="err">Could not start the database: {dbState.error}</p></div>
  {:else if !dbState.ready}
    <div class="page loading"><p>Loading the database into your browser…</p></div>
  {:else if parts[0] === 'checkout'}<Checkout />
  {:else if parts[0] === 'done'}<Done id={Number(parts[1])} />
  {:else if parts[0] === 'orders' && parts[1]}<OrderDetail id={Number(parts[1])} />
  {:else if parts[0] === 'orders'}<Orders />
  {:else if parts[0] === 'invoices'}<Invoices />
  {:else if parts[0] === 'reports'}<Reports />
  {:else if parts[0] === 'desk'}<Desk />
  {:else if parts[0] === 'about'}<About />
  {:else}<Order />
  {/if}
</main>

<footer class="foot small">
  <span>Demo with made-up businesses and prices. No real orders or payments.</span>
  <button class="link" onclick={async () => { await resetDb(); go(roleInfo().home) }}>Reset demo data</button>
  <a href="https://github.com/vaibhav-kumar-dev/saltmarsh-wholesale-portal" target="_blank" rel="noopener">Source code</a>
</footer>

{#if app.sqlOpen && dbState.ready}<SqlPanel />{/if}
{#if app.toast}{#key app.toast.id}<div class="toast {app.toast.tone}" role="status">{app.toast.text}</div>{/key}{/if}

<style>
  .top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 22px; padding: 0 clamp(14px, 2.5vw, 28px); height: 64px; background: var(--blue); color: #fff; }
  .brand { display: flex; align-items: center; gap: 10px; color: #fff; text-decoration: none; }
  .brand svg { color: var(--blue); }
  .brand b { font-family: var(--cond); font-size: 25px; font-weight: 700; letter-spacing: .01em; }
  .brand i { font-style: normal; font-family: var(--cond); font-weight: 500; font-size: 19px; opacity: .75; }
  nav { display: flex; gap: 2px; height: 100%; }
  .short { display: none; }
  nav a { white-space: nowrap; display: flex; align-items: center; padding: 0 13px; color: #dfe4ff; text-decoration: none; font-weight: 600; border-bottom: 3px solid transparent; border-top: 3px solid transparent; }
  nav a:hover { color: #fff; background: rgba(255, 255, 255, .07); }
  nav a.active { color: #fff; border-bottom-color: #fff; }
  .nb { margin-left: 6px; min-width: 20px; height: 20px; border-radius: 10px; background: #f3b13f; color: #2b1d00; font-size: 12px; font-weight: 700; display: inline-grid; place-items: center; padding: 0 5px; }
  .right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
  .sqlbtn { display: inline-flex; align-items: center; gap: 7px; border: 1.5px solid rgba(255, 255, 255, .45); background: transparent; color: #fff; border-radius: 8px; height: 36px; padding: 0 11px; font-weight: 700; cursor: pointer; }
  .sqlbtn[aria-pressed='true'] { background: #fff; color: var(--blue); }
  .sqlbtn .dot { width: 8px; height: 8px; border-radius: 50%; background: #7ef0b2; }
  .sqlbtn .count { font-size: 12px; background: rgba(255, 255, 255, .2); border-radius: 9px; padding: 0 6px; }
  .sqlbtn[aria-pressed='true'] .count { background: var(--blue-soft); }
  .roles { display: flex; background: rgba(0, 0, 0, .18); border-radius: 9px; padding: 3px; }
  .roles button { border: 0; background: transparent; color: #dfe4ff; padding: 6px 10px; border-radius: 7px; font-weight: 600; font-size: 14px; cursor: pointer; }
  .roles button.on { background: #fff; color: var(--blue-ink); }
  .cart { display: flex; align-items: center; gap: 8px; background: #fff; color: var(--ink); border-radius: 8px; height: 38px; padding: 0 12px 0 6px; text-decoration: none; font-weight: 700; }
  .cart .n { min-width: 26px; height: 26px; border-radius: 6px; background: var(--blue); color: #fff; display: grid; place-items: center; font-size: 13px; padding: 0 5px; }
  .strip { display: flex; justify-content: space-between; align-items: center; gap: 18px; flex-wrap: wrap; padding: 10px clamp(14px, 2.5vw, 28px); background: var(--sheet); border-bottom: 1px solid var(--rule); }
  .who { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .who b { font-family: var(--cond); font-size: 20px; }
  .loc { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
  .loc select { border: 1.5px solid #c6cbe0; border-radius: 7px; padding: 3px 6px; background: #fff; font-weight: 600; }
  main { min-height: calc(100vh - 200px); }
  .loading { color: var(--muted); }
  .err { color: var(--red); font-weight: 600; }
  .foot { display: flex; gap: 18px; flex-wrap: wrap; align-items: center; padding: 18px clamp(14px, 2.5vw, 28px) 30px; color: var(--muted); border-top: 1px solid var(--rule); }
  .foot .link { background: none; border: 0; padding: 0; color: var(--blue); cursor: pointer; font-weight: 600; }
  .foot a { font-weight: 600; }
  .toast { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 60; background: var(--ink); color: #fff; padding: 12px 18px; border-radius: 10px; font-weight: 600; box-shadow: 0 14px 34px rgba(19, 26, 59, .3); animation: up .2s ease; max-width: calc(100vw - 30px); }
  .toast.green { background: var(--green); }
  .toast.red { background: var(--red); }
  @keyframes up { from { transform: translate(-50%, 8px); opacity: 0; } }
  @media (max-width: 1100px) {
    .top { height: auto; flex-wrap: wrap; padding-top: 8px; padding-bottom: 8px; row-gap: 6px; }
    nav { order: 3; width: 100%; overflow-x: auto; height: 40px; }
    .right { gap: 8px; }
    .roles button { padding: 5px 7px; font-size: 13px; }
  }
  @media (max-width: 640px) {
    .long { display: none; }
    .short { display: inline; }
    .brand i { display: none; }
    .sqlbtn .count { display: none; }
    .cart .t { display: none; }
  }
</style>
