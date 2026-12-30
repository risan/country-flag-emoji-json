<script setup>
import { computed } from 'vue';

const props = defineProps({
  // A TanStack Table column.
  column: { type: Object, required: true },
});

const ARROWS = {
  asc: 'M7 11V3M7 3 3.5 6.5M7 3l3.5 3.5',
  desc: 'M7 3v8m0 0 3.5-3.5M7 11 3.5 7.5',
};

const direction = computed(() => props.column.getIsSorted());
</script>

<template>
  <button class="sort" type="button" :aria-pressed="Boolean(direction)" @click="column.toggleSorting()">
    <slot></slot>
    <span class="sort-indicator" aria-hidden="true">
      <svg v-if="!direction" class="sort-pair" viewBox="0 0 14 14" focusable="false">
        <path d="m3.5 5 3.5-3 3.5 3M3.5 9l3.5 3 3.5-3" />
      </svg>
      <svg v-else class="sort-arrow" viewBox="0 0 14 14" focusable="false">
        <path :d="ARROWS[direction]" />
      </svg>
    </span>
  </button>
</template>
