// The population chart of a country page.
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { formatCompact, formatNumber } from './format.js';

const HEIGHT = 220;
// A click that slips a little is not a drag. A finger moves the tooltip instead.
const ZOOM_DRAG = { x: true, y: false, dist: 8, setScale: false };

export function drawPopulationChart(element, { years, values, locale }, zoomReset) {
  const tooltip = document.createElement('div');
  let chart = null;

  tooltip.className = 'chart-tip';
  tooltip.hidden = true;

  const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function showTooltip(plot) {
    const { idx, left } = plot.cursor;

    tooltip.hidden = idx === null || idx === undefined || left < 0;

    if (tooltip.hidden) {
      return;
    }

    tooltip.replaceChildren(
      Object.assign(document.createElement('div'), { className: 'tip-date', textContent: plot.data[0][idx] }),
      Object.assign(document.createElement('b'), { textContent: formatNumber(plot.data[1][idx], locale) }),
    );

    const anchor = left + plot.over.offsetLeft;
    const flips = anchor + tooltip.offsetWidth + 16 > element.clientWidth;

    tooltip.style.left = `${Math.max(flips ? anchor - tooltip.offsetWidth - 12 : anchor + 12, 0)}px`;
    tooltip.style.top = `${plot.over.offsetTop + 8}px`;
  }

  function draw() {
    chart?.destroy();
    zoomReset.hidden = true;

    const axis = {
      stroke: cssColor('--muted'),
      grid: { stroke: cssColor('--rule'), width: 1 },
      ticks: { stroke: cssColor('--rule'), width: 1 },
    };

    chart = new uPlot(
      {
        width: element.clientWidth,
        height: HEIGHT,
        legend: { show: false },
        cursor: { y: false, drag: ZOOM_DRAG },
        hooks: {
          setCursor: [showTooltip],
          setSelect: [
            (plot) => {
              const { left, width } = plot.select;

              if (width === 0) {
                return;
              }

              plot.setSelect({ left: 0, top: 0, width: 0, height: 0 }, false);

              const [min, max] = [Math.round(plot.posToVal(left, 'x')), Math.round(plot.posToVal(left + width, 'x'))];

              // Two years are the least that make a line.
              if (max > min) {
                plot.setScale('x', { min, max });
                zoomReset.hidden = false;
              }
            },
          ],
        },
        scales: { x: { time: false } },
        series: [{}, { stroke: cssColor('--accent'), width: 1.75, points: { show: false } }],
        axes: [
          // Whole years only, without a separator in "1960".
          { ...axis, incrs: [1, 2, 5, 10, 20], values: (_, ticks) => ticks.map(String) },
          { ...axis, size: 64, values: (_, ticks) => ticks.map((tick) => formatCompact(tick, locale)) },
        ],
      },
      [years, values],
      element,
    );
    element.append(tooltip);
    chart.over.addEventListener('dblclick', draw);

    // A finger has no hover: the tooltip follows it.
    for (const type of ['pointerdown', 'pointermove']) {
      chart.over.addEventListener(type, (event) => {
        if (event.pointerType === 'touch') {
          chart.setCursor({ left: event.clientX - chart.over.getBoundingClientRect().left, top: 0 });
        }
      });
    }
  }

  zoomReset.addEventListener('click', draw);
  new ResizeObserver(() => chart?.setSize({ width: element.clientWidth, height: HEIGHT })).observe(element);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
  window.addEventListener('themechange', draw);
  draw();
}
