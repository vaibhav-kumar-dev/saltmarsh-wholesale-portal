<script>
  import { money0 } from '../lib/util.js'
  let { limit, used, overdue = 0, adding = 0, compact = false } = $props()
  const pct = (n) => Math.min(100, Math.max(0, (n / limit) * 100))
  let over = $derived(used + adding > limit)
</script>

<div class="meter" class:compact>
  <div class="label">
    <span>Credit used <b>{money0(used + adding)}</b> of {money0(limit)}</span>
    {#if overdue > 0}<span class="od">{money0(overdue)} overdue</span>{/if}
  </div>
  <div class="bar" role="meter" aria-valuemin="0" aria-valuemax={limit} aria-valuenow={used + adding} aria-label="Credit used">
    <span class="used" style="width: {pct(used - overdue)}%"></span>
    <span class="overdue" style="width: {pct(overdue)}%"></span>
    {#if adding}<span class="adding" class:over style="width: {pct(adding)}%"></span>{/if}
  </div>
</div>

<style>
  .meter { display: grid; gap: 5px; min-width: 240px; }
  .label { display: flex; justify-content: space-between; gap: 10px; font-size: 13.5px; color: var(--ink-2); }
  .od { color: var(--red); font-weight: 600; }
  .bar { display: flex; height: 8px; border-radius: 4px; background: #e6e9f3; overflow: hidden; gap: 2px; }
  .bar span { height: 100%; }
  .used { background: var(--blue); }
  .overdue { background: var(--red); }
  .adding { background: repeating-linear-gradient(135deg, #7d8be0 0 4px, #aab4ee 4px 8px); }
  .adding.over { background: repeating-linear-gradient(135deg, var(--red) 0 4px, #e9a297 4px 8px); }
  .compact { min-width: 200px; }
</style>
