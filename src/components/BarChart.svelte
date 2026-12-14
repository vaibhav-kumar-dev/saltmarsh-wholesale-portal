<script>
  // Thin wrapper around Chart.js: one series, one hue, the latest value highlighted.
  import { onMount } from 'svelte'
  import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
  import { money0 } from '../lib/util.js'
  Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

  let { labels, values, horizontal = false, height = 260, label = 'Value' } = $props()
  let canvas
  let chart

  function config() {
    const last = values.length - 1
    return {
      type: 'bar',
      data: { labels, datasets: [{ label, data: values, backgroundColor: values.map((_, i) => (horizontal || i === last ? '#2537a6' : '#9fabe6')), borderRadius: 4, borderSkipped: 'start', maxBarThickness: horizontal ? 22 : 46 }] },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#131a3b', padding: 10, titleFont: { family: 'Barlow', weight: '600' }, bodyFont: { family: 'Barlow' }, callbacks: { label: (c) => ` ${money0(c.parsed[horizontal ? 'x' : 'y'])}` } } },
        scales: {
          x: { grid: { display: horizontal, color: '#eceef5' }, border: { display: false }, ticks: { color: '#646b88', font: { family: 'Barlow', size: 12.5 }, ...(horizontal ? { callback: (v) => money0(v), maxTicksLimit: 6 } : {}) } },
          y: { grid: { display: !horizontal, color: '#eceef5' }, border: { display: false }, ticks: { color: horizontal ? '#131a3b' : '#646b88', font: { family: 'Barlow', size: horizontal ? 14 : 12.5, weight: horizontal ? '600' : '400' }, ...(horizontal ? {} : { callback: (v) => money0(v), maxTicksLimit: 6 }) } }
        }
      }
    }
  }
  onMount(() => {
    chart = new Chart(canvas, config())
    return () => chart.destroy()
  })
  $effect(() => {
    values; labels
    if (chart) { chart.data.labels = labels; chart.data.datasets[0].data = values; chart.data.datasets[0].backgroundColor = config().data.datasets[0].backgroundColor; chart.update() }
  })
</script>

<div style="height: {height}px; position: relative"><canvas bind:this={canvas} aria-label={label} role="img"></canvas></div>
