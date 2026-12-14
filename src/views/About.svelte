<script>
  import { app } from '../lib/store.svelte.js'
</script>

<div class="page about">
  <header class="page-head"><h1>How this portal works</h1><p>A demo B2B ordering portal for a coffee and café supplies wholesaler. Café groups order at their own prices, inside their credit limit, with an approval step for big orders. Staff run the warehouse queue and chase overdue balances.</p></header>

  <div class="cols">
    <section class="sheet pad">
      <h2>Try it</h2>
      <ol>
        <li>As the location manager, add the standing order, then type a few codes into the quick order pad.</li>
        <li>Review the order. Push it over {'€750'} and it is sent to the owner for approval instead.</li>
        <li>Switch to Owner, approve it from Orders, then pay an overdue invoice and watch the credit meter move.</li>
        <li>Switch to Sales desk and move orders through picking and onto the van. Shipping creates the invoice.</li>
        <li>Open the SQL panel at any point to see every query, or run your own SELECT.</li>
      </ol>
      <button class="btn primary" onclick={() => (app.sqlOpen = true)}>Open the SQL panel</button>
    </section>
    <section class="sheet pad">
      <h2>Business rules in the demo</h2>
      <ul>
        <li>Account tiers: Standard, Silver 4% off, Gold 8% off list.</li>
        <li>Case price: 5% more off at 10 or more of the same item.</li>
        <li>Credit limit checked against open invoices plus orders not yet invoiced. Card payment skips it.</li>
        <li>Manager orders over the account's limit need the owner's approval.</li>
        <li>Deliveries on Tuesdays and Fridays, ordering closes at 14:00 the day before.</li>
        <li>Invoices are created when the van leaves, due on the account's terms. Aging in 30-day buckets.</li>
      </ul>
    </section>
    <section class="sheet pad">
      <h2>Built with</h2>
      <ul>
        <li><b>Svelte 5</b> with runes for state</li>
        <li><b>SQLite</b> in the browser through sql.js (WebAssembly), saved to local storage</li>
        <li><b>Chart.js</b> for the spend charts</li>
        <li><b>Vite</b>, deployed as static files on GitHub Pages</li>
      </ul>
      <p class="small muted">In a production build the same schema runs on Postgres behind an API (Laravel, Node or Supabase), with real logins per account and location, and invoices synced to Xero or QuickBooks.</p>
      <p class="small" style="margin-top: 10px">Designed and built by Vaibhav Kumar. <a href="https://github.com/vaibhav-kumar-dev/saltmarsh-wholesale-portal" target="_blank" rel="noopener">Source on GitHub</a></p>
    </section>
  </div>
</div>

<style>
  .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; align-items: start; }
  ol, ul { padding-left: 18px; display: grid; gap: 8px; margin: 12px 0; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
