// The behaviour that every grid shares. This file is the same in saham-id, reksadana-id and fx: change all three together.
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue';

const FIELDS = 'input, textarea, select';

// Keeps the head of the table under the toolbar, whose height changes with the width of the page.
function followToolbar(root) {
  const toolbar = root.querySelector('.toolbar');
  const frame = root.querySelector('.table-scroll');
  const table = frame.querySelector('table');
  const header = document.querySelector('.site-header');

  const follow = () => {
    const { top, bottom } = toolbar.getBoundingClientRect();

    toolbar.dataset.stuck = String(top <= header.offsetHeight + 1);
    // The head of a wide table sticks to its frame, so it needs to know how far the frame is under the toolbar.
    root.style.setProperty('--head-offset', `${Math.max(0, bottom - frame.getBoundingClientRect().top)}px`);
  };
  const measure = () => {
    root.style.setProperty('--toolbar-h', `${toolbar.offsetHeight}px`);
    frame.dataset.wide = String(table.offsetWidth > frame.clientWidth);
    follow();
  };
  const observer = new ResizeObserver(measure);

  // The size of the root changes when something above the table does, which moves the table too.
  for (const element of [root, toolbar, frame, table]) {
    observer.observe(element);
  }

  measure();
  addEventListener('scroll', follow, { passive: true });

  return () => {
    observer.disconnect();
    removeEventListener('scroll', follow);
  };
}

// Scrolls a row of choices sideways, never the page, until the selected one is in view.
export function showSelected(list) {
  const selected = list.querySelector('[aria-pressed="true"]');

  if (!selected) {
    return;
  }

  const left = selected.offsetLeft - list.scrollLeft;
  const right = left + selected.offsetWidth - list.clientWidth;

  if (left < 0) {
    list.scrollLeft += left;
  } else if (right > 0) {
    list.scrollLeft += right;
  }
}

// `getOrder` returns what decides the rows and their order: the filters and the sorting.
export function useGrid(root, getOrder) {
  let stopFollowing;

  function focusSearch(event) {
    if (event.key !== '/' || event.target.closest(FIELDS)) {
      return;
    }

    // Also in an open list, which keeps the focus: Firefox would open its quick find.
    event.preventDefault();

    if (!event.target.closest('[role="listbox"]')) {
      root.value.querySelector('#q').focus();
    }
  }

  onMounted(() => {
    stopFollowing = followToolbar(root.value);
    document.addEventListener('keydown', focusSearch);
  });
  onBeforeUnmount(() => {
    stopFollowing();
    document.removeEventListener('keydown', focusSearch);
  });

  // Brings the first row back in view when the reader has scrolled past it.
  function showTop() {
    const body = root.value.querySelector('.grid-body');

    root.value.querySelector('.table-scroll').scrollTop = 0;

    if (body.getBoundingClientRect().top < document.querySelector('.site-header').offsetHeight) {
      body.scrollIntoView({ block: 'start' });
    }
  }

  // Starts after the first render, because the address can set the filters then.
  onMounted(async () => {
    await nextTick();
    // As text, because a change of anything else in the table can give a new object with the same content.
    watch(() => JSON.stringify(getOrder()), showTop, { flush: 'post' });
  });

  return { showTop };
}

// A click on a row opens its item. A link, a field, or the end of a text selection keeps its own meaning.
export function openRow(event, href) {
  if (event.target.closest('a, button, label, input, .c-compare') || getSelection().toString()) {
    return;
  }

  if (event.metaKey || event.ctrlKey) {
    window.open(href, '_blank');
  } else {
    location.href = href;
  }
}
