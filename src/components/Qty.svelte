<script>
  let { value = 0, onchange, label = 'Quantity', max = 999 } = $props()
</script>

<div class="qty" role="group" aria-label={label}>
  <button type="button" aria-label="One less" onclick={() => onchange(value - 1)} disabled={value <= 0}>−</button>
  <input type="number" min="0" {max} value={value} aria-label={label} onchange={(e) => onchange(e.currentTarget.value)} />
  <button type="button" aria-label="One more" onclick={() => onchange(value + 1)}>+</button>
</div>

<style>
  .qty { display: inline-grid; grid-template-columns: 30px 46px 30px; border: 1.5px solid #c6cbe0; border-radius: 8px; overflow: hidden; background: #fff; height: 34px; }
  button { border: 0; background: #f1f3f9; font-size: 18px; font-weight: 600; cursor: pointer; line-height: 1; }
  button:hover:not([disabled]) { background: var(--blue-soft); color: var(--blue); }
  button[disabled] { color: #b5bacb; cursor: default; }
  input { border: 0; text-align: center; font-weight: 700; width: 100%; -moz-appearance: textfield; appearance: textfield; }
  input::-webkit-inner-spin-button { -webkit-appearance: none; }
  input:focus { outline: none; background: var(--blue-soft); }
</style>
