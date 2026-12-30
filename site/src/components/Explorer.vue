<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { getCoreRowModel, getPaginationRowModel, getSortedRowModel, useVueTable } from '@tanstack/vue-table';
import CountryCell from './CountryCell.vue';
import GridIntro from './GridIntro.vue';
import GridPager from './GridPager.vue';
import GridSelect from './GridSelect.vue';
import SegFilter from './SegFilter.vue';
import SortButton from './SortButton.vue';
import SortPicker from './SortPicker.vue';
import Sparkline from './Sparkline.vue';
import { OPTIONAL_COLUMNS, columnsForWidth, countriesToCsv, exportColumns, parseColumns } from '../lib/columns.js';
import { formatArea, formatCompact, formatDensity, formatNumber, tightenSeparators } from '../lib/format.js';
import { intlLocale } from '../lib/i18n.js';
import { icon } from '../lib/icons.js';
import { createCountrySearch } from '../lib/search.js';
import { openRow, useGrid } from '../lib/use-grid.js';

const { countries, labels } = defineProps({
  // In the order of their names.
  countries: { type: Array, required: true },
  labels: { type: Object, required: true },
});
const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 50;
const NUMBERS = ['population', 'area', 'density'];

const { locale } = labels;
const statusValues = labels.statusFilters.map((option) => option.value);
const search = createCountrySearch(countries);
const query = ref('');
// On a slow phone, a reader can type before Vue starts, which then empties the box.
const typed = import.meta.env.SSR ? '' : (document.querySelector('#q')?.value ?? '');
const status = ref('all');
const continent = ref('');
const sorting = ref([]);
const pagination = ref({ pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE });
const mounted = ref(false);
const filtered = computed(() =>
  search(query.value).filter(
    (country) =>
      (status.value === 'all' || country.status === status.value) &&
      (continent.value === '' || country.continent === continent.value),
  ),
);

// A choice of the list cannot be an empty string.
const continentOptions = [
  { value: 'all', label: labels.continentAll },
  ...Object.entries(labels.continents).map(([value, label]) => ({ value, label })),
];

const collator = new Intl.Collator(intlLocale(locale));
const byText = (a, b, id) => collator.compare(a.getValue(id), b.getValue(id));
const textColumn = (id, value) => ({ id, accessorFn: value, sortingFn: byText, sortUndefined: 'last' });
const columns = [
  textColumn('code', (country) => country.code),
  textColumn('name', (country) => country.name),
  textColumn('capital', (country) => country.capital ?? undefined),
  ...NUMBERS.map((id) => ({
    id,
    accessorFn: (country) => country[id] ?? undefined,
    meta: { isNumber: true },
    sortDescFirst: true,
    sortUndefined: 'last',
  })),
  { id: 'trend', accessorFn: () => undefined, enableSorting: false },
  textColumn('currency', (country) => country.currency ?? undefined),
  textColumn('continent', (country) => labels.continents[country.continent]),
].map((column) => ({ sortDescFirst: false, header: labels.columns[column.id], ...column }));
// The order of the columns in the table.
const COLUMN_ORDER = ['code', 'name', 'capital', 'population', 'trend', 'area', 'density', 'currency', 'continent'];

const STORAGE_KEY = 'explorer-columns';
// The first HTML has every column; until the page knows its width, the styles hide the ones that do not fit.
const width = ref(Infinity);
const ownColumns = ref(null);
const shownColumns = computed(() => ownColumns.value ?? columnsForWidth(width.value));
const isShown = (id) => shownColumns.value.includes(id);
// The first column shows the name too, so the name has no column of its own; it is there to sort by.
const columnVisibility = computed(() => ({
  name: false,
  ...Object.fromEntries(OPTIONAL_COLUMNS.map((id) => [id, isShown(id)])),
}));

const table = useVueTable({
  get data() {
    return filtered.value;
  },
  columns,
  getRowId: (country) => country.code,
  state: {
    columnOrder: COLUMN_ORDER,
    get columnVisibility() {
      return columnVisibility.value;
    },
    get sorting() {
      return sorting.value;
    },
    get pagination() {
      return pagination.value;
    },
  },
  onSortingChange: (updater) => {
    sorting.value = typeof updater === 'function' ? updater(sorting.value) : updater;
    pagination.value = { ...pagination.value, pageIndex: 0 };
  },
  onPaginationChange: (updater) => {
    pagination.value = typeof updater === 'function' ? updater(pagination.value) : updater;
  },
  enableMultiSort: false,
  autoResetPageIndex: false,
  getCoreRowModel: getCoreRowModel(),
  getSortedRowModel: getSortedRowModel(),
  getPaginationRowModel: getPaginationRowModel(),
});

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
const sortOptions = computed(() => [
  { id: '', label: labels.sortDefault },
  ...table
    .getAllLeafColumns()
    .filter((column) => column.getCanSort())
    .map((column) => ({ id: column.id, label: column.columnDef.header })),
]);
// The first column sorts by its code and by its name.
function ariaSort(column) {
  const [sort] = sorting.value;
  const ids = column.id === 'code' ? ['code', 'name'] : [column.id];

  return ids.includes(sort?.id) ? (sort.desc ? 'descending' : 'ascending') : undefined;
}
// A link, or a change of the width, can leave the list sorted by a column that does not show.
const isSortHidden = computed(() => {
  const [sort] = sorting.value;

  return OPTIONAL_COLUMNS.includes(sort?.id) && !isShown(sort.id);
});
const columnOptions = computed(() =>
  OPTIONAL_COLUMNS.map((id) => ({ id, label: labels.columnOptions[id], isShown: isShown(id) })),
);

function toggleColumn(id) {
  ownColumns.value = OPTIONAL_COLUMNS.filter((other) => (other === id ? !isShown(id) : isShown(other)));

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ownColumns.value));
  } catch {
    // Keep the choice in memory when storage is disabled.
  }
}

function readOwnColumns() {
  try {
    ownColumns.value = parseColumns(localStorage.getItem(STORAGE_KEY));
  } catch {
    // Storage may be disabled.
  }
}

function followWidth() {
  width.value = window.innerWidth;
}

function exportCsv() {
  const list = table.getPrePaginationRowModel().rows.map((row) => row.original);
  const csv = countriesToCsv(list, exportColumns(width.value, shownColumns.value));
  const file = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');

  link.href = URL.createObjectURL(file);
  link.download = 'countries.csv';
  link.click();
  // Safari reads the file only after its own question to the reader.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

const countLabel = computed(() =>
  filtered.value.length === 1 ? labels.rowsShownOne : fill(labels.rowsShown, { count: filtered.value.length }),
);
const root = ref(null);
const { showTop } = useGrid(root, () => [query.value, status.value, continent.value, sorting.value]);

const isSorted = (id) => sorting.value[0]?.id === id;
const figure = (value, format) => tightenSeparators(format(value, locale));

const rows = computed(() =>
  table.getRowModel().rows.map(({ original: country }) => ({
    country,
    population: figure(country.population, formatNumber),
    populationHint: country.year ? String(country.year) : undefined,
    compactPopulation: figure(country.population, formatCompact),
    area: figure(country.area, formatArea),
    density: figure(country.density, formatDensity),
    trendLabel: country.trend.values.length
      ? fill(labels.trend, { name: country.name, start: country.trend.years[0], end: country.year })
      : labels.trendUnavailable,
  })),
);

function reset() {
  query.value = '';
  status.value = 'all';
  continent.value = '';
}

function restoreUrl() {
  const params = new URLSearchParams(location.search);
  const sort = columns.find((column) => column.enableSorting !== false && column.id === params.get('sort'));
  const size = Number(params.get('size'));
  const page = Number(params.get('page'));

  query.value = params.get('q') ?? '';
  status.value = statusValues.includes(params.get('status')) ? params.get('status') : 'all';
  continent.value = Object.hasOwn(labels.continents, params.get('continent')) ? params.get('continent') : '';
  sorting.value = sort ? [{ id: sort.id, desc: params.get('direction') === 'desc' }] : [];

  const pageSize = PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE;
  const lastPage = Math.max(1, Math.ceil(filtered.value.length / pageSize));

  pagination.value = {
    pageSize,
    pageIndex: Number.isSafeInteger(page) && page > 0 ? Math.min(page, lastPage) - 1 : 0,
  };
}

function saveUrl() {
  if (!mounted.value) {
    return;
  }

  const { pageIndex, pageSize } = pagination.value;
  const [sort] = sorting.value;
  const url = new URL(location.href);
  const values = {
    q: query.value,
    status: status.value === 'all' ? '' : status.value,
    continent: continent.value,
    sort: sort?.id,
    direction: sort?.desc ? 'desc' : '',
    size: pageSize === DEFAULT_PAGE_SIZE ? '' : String(pageSize),
    page: pageIndex === 0 ? '' : String(pageIndex + 1),
  };

  for (const [key, value] of Object.entries(values)) {
    if (value) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  }

  history.replaceState(history.state, '', url);
}

// Runs at once, so that a page number from the address, which is set after the filters, is not lost.
watch(
  [query, status, continent],
  () => {
    pagination.value = { ...pagination.value, pageIndex: 0 };
  },
  { flush: 'sync' },
);
watch([query, status, continent, sorting, pagination], saveUrl);

onMounted(() => {
  restoreUrl();

  // A browser can restore the same words after a reload, and then the page number must stay.
  if (typed) {
    query.value = typed;
  }

  readOwnColumns();
  followWidth();
  mounted.value = true;
  window.addEventListener('popstate', restoreUrl);
  window.addEventListener('resize', followWidth);
});
onUnmounted(() => {
  window.removeEventListener('popstate', restoreUrl);
  window.removeEventListener('resize', followWidth);
});
</script>

<template>
  <section ref="root" class="grid-explorer" :aria-label="labels.search">
    <GridIntro :facts="labels.facts" :download-href="labels.downloadHref" :download-label="labels.downloadAll">
      <div class="combo-anchor">
        <span class="lens" v-html="icon('search', { size: 16 })"></span>
        <input
          id="q"
          v-model="query"
          class="combo-search"
          type="text"
          :aria-label="labels.search"
          :placeholder="labels.placeholder"
          autocomplete="off"
          spellcheck="false"
          @keydown.esc="query = ''"
        />
        <button
          v-if="query"
          type="button"
          class="combo-clear"
          :aria-label="labels.clearSearch"
          @click="query = ''"
          v-html="icon('x', { size: 15 })"
        ></button>
        <kbd aria-hidden="true">/</kbd>
      </div>
    </GridIntro>
    <div class="grid-body">
      <div class="toolbar">
        <span id="count" class="result-count" aria-live="polite">{{ countLabel }}</span>
        <SegFilter v-model="status" :options="labels.statusFilters" :label="labels.status" />
        <GridSelect
          id="continent"
          class="toolbar-item"
          compact
          :label="labels.continent"
          :options="continentOptions"
          :model-value="continent || 'all'"
          @update:model-value="continent = $event === 'all' ? '' : $event"
        />
        <SortPicker :class="{ 'is-needed': isSortHidden }" :table="table" :options="sortOptions" :labels="labels" />
        <div class="toolbar-actions">
          <PopoverRoot>
            <PopoverTrigger id="columns-btn" class="btn btn-columns"
              ><span v-html="icon('columns-3', { size: 14 })"></span>{{ labels.chooseColumns }}</PopoverTrigger
            >
            <PopoverPortal>
              <PopoverContent
                class="columns-pop columns-short"
                align="end"
                :side-offset="6"
                :collision-padding="10"
                :aria-label="labels.chooseColumns"
              >
                <label v-for="option in columnOptions" :key="option.id" class="flex items-center gap-2">
                  <input type="checkbox" :checked="option.isShown" @change="toggleColumn(option.id)" />
                  {{ option.label }}
                </label>
              </PopoverContent>
            </PopoverPortal>
          </PopoverRoot>
          <button
            id="export"
            class="btn"
            type="button"
            data-pagepulse-click="Download data"
            :title="labels.csvTitle"
            :aria-label="labels.csvTitle"
            :disabled="!filtered.length"
            @click="exportCsv"
          >
            <span v-html="icon('download', { size: 14 })"></span><span class="btn-label">CSV</span>
          </button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="tbl">
          <caption class="visually-hidden">
            {{ labels.caption }}
          </caption>
          <thead>
            <tr>
              <th
                v-for="column in table.getVisibleLeafColumns()"
                :key="column.id"
                scope="col"
                :class="{
                  'c-main': column.id === 'code',
                  num: column.columnDef.meta?.isNumber,
                  'medium-only': !mounted && ['trend', 'density'].includes(column.id),
                  'wide-only': !mounted && ['currency', 'continent'].includes(column.id),
                }"
                :aria-sort="ariaSort(column)"
              >
                <div v-if="column.id === 'code'" class="sort-pair-group">
                  <SortButton v-for="id in ['name', 'code']" :key="id" :column="table.getColumn(id)">{{
                    labels.columns[id]
                  }}</SortButton>
                </div>
                <SortButton v-else-if="column.getCanSort()" :column="column">{{ column.columnDef.header }}</SortButton>
                <template v-else>{{ column.columnDef.header }}</template>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="row.country.code"
              :data-href="row.country.href"
              @click="openRow($event, row.country.href)"
            >
              <td class="c-main">
                <CountryCell :row="row" :labels="labels" />
              </td>
              <td v-if="isShown('capital')" :class="['c-capital', { 'is-sorted': isSorted('capital') }]">
                {{ row.country.capital ?? '–' }}
              </td>
              <td
                v-if="isShown('population')"
                :class="['num', { 'is-sorted': isSorted('population') }]"
                :title="row.populationHint"
                v-html="row.population"
              ></td>
              <td v-if="isShown('trend')" :class="{ 'medium-only': !mounted }">
                <Sparkline
                  :series="row.country.trend.values"
                  :positions="row.country.trend.years"
                  :label="row.trendLabel"
                  :title="row.trendLabel"
                />
              </td>
              <td v-if="isShown('area')" :class="['num', { 'is-sorted': isSorted('area') }]" v-html="row.area"></td>
              <td
                v-if="isShown('density')"
                :class="['num', { 'medium-only': !mounted, 'is-sorted': isSorted('density') }]"
                v-html="row.density"
              ></td>
              <td
                v-if="isShown('currency')"
                :class="['mono', { 'wide-only': !mounted, 'is-sorted': isSorted('currency') }]"
                :title="row.country.currencyName ?? undefined"
              >
                {{ row.country.currency ?? '–' }}
              </td>
              <td v-if="isShown('continent')" :class="{ 'wide-only': !mounted, 'is-sorted': isSorted('continent') }">
                {{ labels.continents[row.country.continent] }}
              </td>
            </tr>
            <tr v-if="!rows.length">
              <td :colspan="table.getVisibleLeafColumns().length" class="empty">
                {{ labels.empty }}
                <button class="btn" type="button" @click="reset">{{ labels.reset }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <GridPager :table="table" :count="countLabel" :labels="labels" @turn="showTop" />
    <p class="muted small">{{ labels.note }}</p>
  </section>
</template>

<style scoped>
.is-needed {
  display: flex;
}
/* A long name of a capital wraps instead of widening the table. */
.tbl td.c-capital {
  max-width: 220px;
  white-space: normal;
}
/* Only for the first HTML; later the script knows the width. The widths are the ones of columns.js. */
@media (max-width: 959px) {
  .medium-only {
    display: none;
  }
}
@media (max-width: 1179px) {
  .wide-only {
    display: none;
  }
}
@media (max-width: 719px) {
  .toolbar .toolbar-item,
  .toolbar .toolbar-item :deep(.grid-select__trigger) {
    flex: 1 1 100%;
  }
}
</style>

<style>
/* The menu renders outside this component. */
.columns-pop.columns-short {
  width: 220px;
}
</style>
