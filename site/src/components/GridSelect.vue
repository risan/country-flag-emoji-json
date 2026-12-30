<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui';

interface GridSelectOption {
  value: string;
  label: string;
}

const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    options: GridSelectOption[];
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const value = defineModel<string>({ required: true });
const open = ref(false);
const labelId = computed(() => `${props.id}-label`);
// Reka knows the label of a choice only in the browser, so the first HTML would show an empty button.
const chosen = computed(() => props.options.find((option) => option.value === value.value)?.label);
</script>

<template>
  <div class="grid-select">
    <label v-if="!props.compact" :id="labelId" class="grid-select__label" :for="props.id">
      {{ props.label }}
    </label>

    <SelectRoot v-model="value" v-model:open="open">
      <!-- A screen reader can send a click alone, and Reka opens the list only for a pointer or a key. -->
      <SelectTrigger
        :id="props.id"
        class="btn grid-select__trigger"
        :aria-label="props.compact ? props.label : undefined"
        :aria-labelledby="props.compact ? undefined : labelId"
        @click="open = open || $event.detail === 0"
      >
        <SelectValue class="grid-select__value">{{ chosen }}</SelectValue>

        <svg aria-hidden="true" class="grid-select__chevron" viewBox="0 0 16 16" fill="none">
          <path
            d="m4.5 6 3.5 3.5L11.5 6"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.5"
          />
        </svg>
      </SelectTrigger>

      <SelectPortal>
        <!-- Enter closes the list, and must not also click the button, which has the focus by then. -->
        <SelectContent
          class="grid-select__content"
          :aria-label="props.label"
          position="popper"
          :side-offset="4"
          :collision-padding="8"
          @keydown.enter.prevent
        >
          <SelectViewport class="grid-select__viewport">
            <SelectGroup>
              <SelectLabel class="grid-select__group-label">
                {{ props.label }}
              </SelectLabel>

              <SelectItem
                v-for="option in props.options"
                :key="option.value"
                :value="option.value"
                class="grid-select__item"
              >
                <SelectItemText class="grid-select__item-text">
                  {{ option.label }}
                </SelectItemText>

                <SelectItemIndicator class="grid-select__item-indicator">
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
                    <path
                      d="m3.5 8.25 3 3L12.5 5"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                  </svg>
                </SelectItemIndicator>
              </SelectItem>
            </SelectGroup>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>

<style>
.grid-select {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  gap: var(--s-3);
}

.grid-select__label {
  flex: none;
  color: var(--ink-2);
  font-size: var(--fs-sm);
  font-weight: var(--fw-label);
  white-space: nowrap;
}

.grid-select__trigger {
  min-width: 0;
  max-width: 100%;
  justify-content: space-between;
  gap: var(--s-3);
  padding-right: 10px;
  padding-left: 10px;
  border-radius: 8px;
  text-align: left;
}

.grid-select__trigger:hover:not(:disabled) {
  border-color: var(--rule-strong);
  background: var(--panel);
}

.grid-select__trigger[aria-expanded='true'] {
  border-color: var(--accent);
}

.grid-select__value {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-select__chevron {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--muted);
  transition: transform var(--t-fast) var(--ease);
}

.grid-select__trigger[aria-expanded='true'] .grid-select__chevron {
  transform: rotate(180deg);
}

.grid-select__content {
  z-index: 50;
  width: max-content;
  min-width: min(var(--reka-select-trigger-width, 0px), calc(100vw - 16px));
  max-width: min(var(--reka-select-content-available-width, calc(100vw - 16px)), calc(100vw - 16px));
  max-height: min(var(--reka-select-content-available-height, calc(100vh - 16px)), calc(100vh - 16px));
  overflow: hidden;
  border: 1px solid var(--rule-strong);
  border-radius: var(--r-2);
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-pop);
  transform-origin: var(--reka-select-content-transform-origin);
}

.grid-select__content[data-state='open'] {
  animation: grid-select-enter var(--t-fast) var(--ease);
}

.grid-select__viewport {
  width: 100%;
  max-height: inherit;
  padding: 5px;
  overscroll-behavior: contain;
}

.grid-select__group-label {
  display: block;
  overflow: hidden;
  padding: 4px 9px;
  color: var(--muted);
  font-size: var(--fs-xs);
  font-weight: var(--fw-label);
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-select__item {
  position: relative;
  display: flex;
  min-height: var(--option-h);
  align-items: center;
  padding: 3px 34px 3px 9px;
  border-radius: var(--r-1);
  color: var(--ink);
  cursor: pointer;
  font-size: var(--fs-sm);
  line-height: 1.4;
  outline: none;
  user-select: none;
}

.grid-select__item[data-highlighted] {
  /* Seen only in the high contrast mode of Windows, which drops the background. */
  outline: 2px solid transparent;
  outline-offset: -2px;
  background: var(--option-active);
  color: var(--ink);
}

.grid-select__item[data-state='checked'] {
  font-weight: var(--fw-strong);
}

.grid-select__item[data-disabled] {
  color: var(--faint);
  cursor: not-allowed;
}

.grid-select__item-text {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-select__item-indicator {
  position: absolute;
  top: 50%;
  right: 10px;
  display: grid;
  width: 16px;
  height: 16px;
  place-items: center;
  transform: translateY(-50%);
}

.grid-select__item-indicator svg {
  display: block;
  width: 16px;
  height: 16px;
}

@keyframes grid-select-enter {
  from {
    opacity: 0;
    transform: scale(0.98);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 719px) {
  .grid-select__content {
    max-height: min(var(--reka-select-content-available-height, calc(100dvh - 16px)), calc(100dvh - 16px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .grid-select__trigger,
  .grid-select__chevron {
    transition: none;
  }

  .grid-select__content[data-state='open'] {
    animation: none;
  }
}
</style>
