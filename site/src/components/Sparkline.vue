<script setup>
import { computed } from 'vue';
import { sparklineGeometry } from '../lib/sparkline-geometry.js';

const props = defineProps({
  series: {
    type: Array,
    default: () => [],
  },
  positions: {
    type: Array,
    default: undefined,
  },
  label: {
    type: String,
    required: true,
  },
  title: {
    type: String,
    default: undefined,
  },
  width: {
    type: Number,
    default: 96,
  },
  height: {
    type: Number,
    default: 24,
  },
});

const colors = {
  gain: 'var(--up)',
  loss: 'var(--down)',
  flat: 'var(--muted)',
};

const geometry = computed(() => sparklineGeometry(props.series, props.width, props.height, 3, props.positions));
</script>

<template>
  <span
    class="sparkline"
    role="img"
    :aria-label="label"
    :title="title"
    :style="{ width: `${width}px`, height: `${height}px` }"
  >
    <svg
      v-if="geometry"
      class="sparkline-chart"
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      aria-hidden="true"
      :style="{ color: colors[geometry.tone] }"
    >
      <line class="sparkline-start" x1="0" :x2="width" :y1="geometry.start.y" :y2="geometry.start.y" />
      <path
        :d="geometry.path"
        fill="none"
        stroke="currentColor"
        stroke-width="1.25"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle :cx="geometry.end.x" :cy="geometry.end.y" r="2" fill="currentColor" />
    </svg>
    <span v-else class="sparkline-missing" aria-hidden="true">—</span>
  </span>
</template>

<style scoped>
.sparkline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
}

.sparkline-chart {
  display: block;
  overflow: visible;
}

/* The level at the start, so that a rise and a fall are easy to see. */
.sparkline-start {
  stroke: var(--rule-strong);
  stroke-dasharray: 2 2;
}

.sparkline-missing {
  color: var(--muted);
  font-size: var(--fs-sm);
  line-height: 1;
}
</style>
