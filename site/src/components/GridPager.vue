<script setup>
import { computed } from 'vue';
import GridSelect from './GridSelect.vue';

const props = defineProps({
  // A TanStack Table instance.
  table: { type: Object, required: true },
  count: { type: String, required: true },
  labels: { type: Object, required: true },
});
const emit = defineEmits(['turn']);

const SIZES = ['10', '25', '50', '100'].map((value) => ({ value, label: value }));

const pagination = computed(() => props.table.getState().pagination);
const pageCount = computed(() => props.table.getPageCount());

function turn(step) {
  props.table[step]();
  emit('turn');
}
</script>

<template>
  <div class="pager flex flex-wrap items-center gap-2">
    <span class="pager-count muted">{{ count }}</span>
    <GridSelect
      id="size"
      :label="labels.pageSize"
      :options="SIZES"
      :model-value="String(pagination.pageSize)"
      @update:model-value="table.setPageSize(Number($event))"
    />
    <div class="flex items-center gap-1">
      <button
        class="btn"
        type="button"
        :aria-label="labels.first"
        :disabled="!table.getCanPreviousPage()"
        @click="turn('firstPage')"
      >
        «
      </button>
      <button
        class="btn"
        type="button"
        :aria-label="labels.prev"
        :disabled="!table.getCanPreviousPage()"
        @click="turn('previousPage')"
      >
        ‹
      </button>
      <span class="mono" aria-live="polite">{{ pageCount ? pagination.pageIndex + 1 : 0 }} / {{ pageCount }}</span>
      <button
        class="btn"
        type="button"
        :aria-label="labels.next"
        :disabled="!table.getCanNextPage()"
        @click="turn('nextPage')"
      >
        ›
      </button>
      <button
        class="btn"
        type="button"
        :aria-label="labels.last"
        :disabled="!table.getCanNextPage()"
        @click="turn('lastPage')"
      >
        »
      </button>
    </div>
  </div>
</template>
