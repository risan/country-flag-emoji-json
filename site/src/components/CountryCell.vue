<script setup>
import Sparkline from './Sparkline.vue';

defineProps({
  // A row of the grid: the country and its texts.
  row: { type: Object, required: true },
  labels: { type: Object, required: true },
});
</script>

<template>
  <div class="item-cell">
    <img class="flag-img" :src="`/flags/${row.country.code}.svg`" alt="" width="28" height="28" loading="lazy" />
    <div class="item-text">
      <div class="item-line">
        <a :href="row.country.href">{{ row.country.name }}</a>
        <span v-if="row.country.status !== 'member'" class="item-tags"
          ><span class="tag">{{ labels.statuses[row.country.status] }}</span></span
        >
      </div>
      <div class="item-sub mono">{{ row.country.code }}</div>
    </div>
  </div>
  <div class="card-main">
    <b v-html="row.compactPopulation"></b>
    <Sparkline
      v-if="row.country.trend.values.length"
      :series="row.country.trend.values"
      :positions="row.country.trend.years"
      :label="row.trendLabel"
      :width="64"
      :height="18"
    />
  </div>
  <div class="card-line">
    <span v-if="row.country.capital">{{ row.country.capital }}</span>
    <span v-if="row.country.area !== null">{{ row.area.replace(/<[^>]*>/g, '') }} km²</span>
    <span v-if="row.country.currency">{{ row.country.currency }}</span>
  </div>
</template>

<style scoped>
.flag-img {
  width: 28px;
  height: 28px;
}
</style>
