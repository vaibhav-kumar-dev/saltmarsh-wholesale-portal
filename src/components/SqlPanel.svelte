<script>
  import { dbState, runReadOnly, query } from '../lib/db.svelte.js'
  import { app } from '../lib/store.svelte.js'

  let tab = $state('log')
  let text = $state(`SELECT a.name AS account,
  ROUND(SUM(CASE WHEN i.paid_at IS NULL THEN i.amount ELSE 0 END), 2) AS open_balance,
  a.credit_limit
FROM accounts a
LEFT JOIN invoices i ON i.account_id = a.id
GROUP BY a.id
ORDER BY open_balance DESC`)
  let result = $state(null)
  let error = $state('')

  const SAMPLES = [
    ['Open balance per account', text],
    ['Best sellers, last 90 days', `SELECT p.name, SUM(l.qty) AS units, ROUND(SUM(l.qty * l.unit_price), 2) AS revenue
FROM order_lines l
JOIN orders o ON o.id = l.order_id
JOIN products p ON p.sku = l.sku
WHERE o.placed_at >= date('now', '-90 days')
GROUP BY p.sku ORDER BY revenue DESC LIMIT 8`],
    ['Orders by status', `SELECT status, COUNT(*) AS orders, ROUND(SUM(total), 2) AS value
FROM orders GROUP BY status ORDER BY orders DESC`],
    ['Low stock', `SELECT sku, name, stock FROM products WHERE stock < 20 ORDER BY stock`]
  ]

  function exec() {
    error = ''
    try { result = runReadOnly(text) } catch (e) { result = null; error = e.message }
  }
  const KW = /\b(SELECT|FROM|WHERE|JOIN|LEFT|ON|GROUP BY|ORDER BY|LIMIT|INSERT INTO|VALUES|UPDATE|SET|DELETE|AND|OR|AS|IN|SUM|COUNT|ROUND|COALESCE|CASE|WHEN|THEN|ELSE|END|IS NULL|DESC|ASC|MAX|BEGIN|COMMIT)\b/g
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
  const pretty = (s) => esc(s).replace(KW, '<b>$1</b>')
  let schema = $derived(tab === 'schema' ? query(`SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name`, [], true) : [])
</script>

<aside class="panel" aria-label="SQL panel">
  <header class="spread">
    <div>
      <h2>SQL in your browser</h2>
      <p class="small muted">SQLite compiled to WebAssembly. Every read and write in this portal runs through these statements.</p>
    </div>
    <button class="btn ghost sm" onclick={() => (app.sqlOpen = false)} aria-label="Close SQL panel">Close</button>
  </header>
  <div class="tabs" role="tablist">
    <button role="tab" aria-selected={tab === 'log'} class:on={tab === 'log'} onclick={() => (tab = 'log')}>Live log <span>{dbState.log.length}</span></button>
    <button role="tab" aria-selected={tab === 'run'} class:on={tab === 'run'} onclick={() => (tab = 'run')} data-test="sql-run-tab">Run a query</button>
    <button role="tab" aria-selected={tab === 'schema'} class:on={tab === 'schema'} onclick={() => (tab = 'schema')}>Schema</button>
  </div>

  {#if tab === 'log'}
    <ol class="log">
      {#each dbState.log as e (e.id)}
        <li class={e.kind}>
          <div class="meta"><span class="tag {e.kind === 'write' ? 'amber' : 'blue'}">{e.kind}</span><span>{e.ms} ms</span><span>{e.rows} {e.kind === 'write' ? 'changed' : 'rows'}</span>{#if e.count > 1}<span>run {e.count} times</span>{/if}</div>
          <pre>{@html pretty(e.sql)}</pre>
          {#if e.params?.length}<p class="params">params: {JSON.stringify(e.params)}</p>{/if}
        </li>
      {:else}
        <li class="muted">Click around the portal to see queries appear here.</li>
      {/each}
    </ol>
  {:else if tab === 'run'}
    <div class="samples">{#each SAMPLES as [label, sql]}<button class="btn sm" onclick={() => { text = sql; exec() }}>{label}</button>{/each}</div>
    <label class="sr-only" for="sql-text">SQL</label>
    <textarea id="sql-text" class="input code" bind:value={text} spellcheck="false" rows="8"></textarea>
    <div class="row"><button class="btn primary sm" onclick={exec} data-test="sql-exec">Run SELECT</button><span class="small muted">Read only. Writes happen through the portal itself.</span></div>
    {#if error}<p class="err">{error}</p>{/if}
    {#if result}
      <p class="small muted">{result.values.length} rows in {Math.round(result.ms * 100) / 100} ms</p>
      <div class="res">
        <table class="grid">
          <thead><tr>{#each result.columns as c}<th>{c}</th>{/each}</tr></thead>
          <tbody>{#each result.values as row}<tr>{#each row as v}<td>{v ?? 'NULL'}</td>{/each}</tr>{/each}</tbody>
        </table>
      </div>
    {/if}
  {:else}
    <ul class="schema">{#each schema as t}<li><b>{t.name}</b><pre>{t.sql}</pre></li>{/each}</ul>
  {/if}
</aside>

<style>
  .panel { position: fixed; top: 64px; right: 0; bottom: 0; width: min(560px, 100vw); z-index: 40; background: #0f1530; color: #e6e9f7; display: flex; flex-direction: column; gap: 12px; padding: 18px 18px 0; box-shadow: -20px 0 60px rgba(10, 14, 40, .35); }
  h2 { color: #fff; }
  .muted { color: #9aa3c7; }
  .btn.ghost { color: #e6e9f7; }
  .btn.ghost:hover { background: rgba(255, 255, 255, .08); }
  .tabs { display: flex; gap: 4px; border-bottom: 1px solid #2a3260; }
  .tabs button { background: none; border: 0; color: #9aa3c7; padding: 8px 12px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
  .tabs button.on { color: #fff; border-bottom-color: #8fa0ea; }
  .tabs span { font-size: 12px; background: #252d5a; border-radius: 9px; padding: 0 6px; margin-left: 4px; }
  .log, .schema { list-style: none; margin: 0; padding: 0 0 20px; overflow: auto; display: grid; gap: 10px; align-content: start; flex: 1; }
  .log li { background: #161e45; border: 1px solid #252d5a; border-radius: 8px; padding: 10px 12px; }
  .log li.write { border-color: #6b5520; }
  .meta { display: flex; gap: 10px; align-items: center; font-size: 12.5px; color: #9aa3c7; margin-bottom: 6px; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: 12.5px/1.5 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; color: #dfe4fb; }
  pre :global(b) { color: #9fb1ff; font-weight: 600; }
  .params { font: 12px ui-monospace, Menlo, monospace; color: #f3c47b; margin-top: 6px; word-break: break-all; }
  .samples { display: flex; gap: 6px; flex-wrap: wrap; }
  .samples .btn { background: #161e45; color: #dfe4fb; border-color: #39427a; }
  .code { font: 13px/1.5 ui-monospace, Menlo, monospace; background: #0b1026; color: #e6e9f7; border-color: #39427a; min-height: 150px; }
  .err { color: #ff9c8f; font-weight: 600; }
  .res { overflow: auto; flex: 1; padding-bottom: 20px; }
  .res :global(table.grid th) { color: #9aa3c7; border-bottom-color: #8fa0ea; }
  .res :global(table.grid td) { border-bottom-color: #252d5a; font-size: 13.5px; }
  .res :global(table.grid tr:hover td) { background: #161e45; }
  .schema li { background: #161e45; border-radius: 8px; padding: 10px 12px; }
  @media (max-width: 1100px) { .panel { top: 0; z-index: 45; } }
  .schema b { color: #fff; }
</style>
