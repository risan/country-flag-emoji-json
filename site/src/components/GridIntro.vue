<script setup>
import { icon } from '../lib/icons.js';

defineProps({
  // Short facts about the data, as HTML of this site's own texts.
  facts: { type: Array, required: true },
  downloadHref: { type: String, required: true },
  downloadLabel: { type: String, required: true },
});
</script>

<template>
  <div class="intro-bar">
    <div class="search" data-needs-js>
      <slot></slot>
    </div>
    <p class="intro-stats">
      <span v-for="fact in facts" :key="fact" v-html="fact"></span>
      <a :href="downloadHref"><span class="flex" v-html="icon('download', { size: 14 })"></span>{{ downloadLabel }}</a>
    </p>
  </div>
</template>
