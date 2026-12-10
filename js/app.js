// Where Is My Stuff: track belongings across several locations.
// All data is kept in this browser's localStorage. Use Export/Import to back up or move it.

(() => {
  'use strict';

  const STORAGE_KEY = 'where-is-my-stuff:v1';

  const DEFAULT_CATEGORIES = [
    'Clothing', 'Shoes', 'Electronics', 'Documents', 'Kitchen', 'Tools',
    'Books', 'Furniture', 'Sports & Outdoor', 'Military kit', 'Surfboards', 'Sentimental', 'Other',
  ];

  const DATA_VERSION = 4;

  // ---------- State ----------

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function defaultState() {
    return {
      version: DATA_VERSION,
      locations: [],
      categories: DEFAULT_CATEGORIES.map((name) => ({ id: uid(), name })),
      items: [],
      activeLocationId: null,
    };
  }

  function isValidState(s) {
    return s && Array.isArray(s.locations) && Array.isArray(s.categories) && Array.isArray(s.items);
  }

  // Bring data saved by older versions of the app up to date.
  function migrate(s) {
    const version = s.version || 1;
    const addCategory = (name) => {
      if (!s.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        s.categories.push({ id: uid(), name });
      }
    };
    if (version < 2) addCategory('Military kit'); // v2 added "Military kit"
    if (version < 3) addCategory('Surfboards'); // v3 added "Surfboards"
    if (version < 4) addCategory('Shoes'); // v4 added "Shoes"
    s.version = DATA_VERSION;
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return isValidState(parsed) ? migrate(parsed) : defaultState();
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  let searchQuery = '';
  let categoryFilter = 'all';

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast('Could not save. Browser storage may be full or disabled.');
    }
  }

  const byId = (list, id) => list.find((x) => x.id === id);
  const byName = (a, b) => a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base' });
  const itemsIn = (locationId) => state.items.filter((i) => i.locationId === locationId);
  const categoryName = (id) => (byId(state.categories, id) || { name: 'Uncategorised' }).name;

  // ---------- DOM helpers ----------

  const $ = (sel) => document.querySelector(sel);

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  // Wrap matches of the search terms in <mark>, safely (no innerHTML).
  function highlight(text, terms) {
    const frag = document.createDocumentFragment();
    if (!text) return frag;
    if (!terms.length) { frag.append(text); return frag; }
    const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = new RegExp(`(${escaped.join('|')})`, 'gi');
    text.split(re).forEach((part, i) => {
      frag.append(i % 2 === 1 ? el('mark', {}, part) : part);
    });
    return frag;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }

  // ---------- Rendering ----------

  function render() {
    if (state.activeLocationId && !byId(state.locations, state.activeLocationId)) {
      state.activeLocationId = null;
    }
    if (!state.activeLocationId && state.locations.length) {
      state.activeLocationId = [...state.locations].sort(byName)[0].id;
    }
    renderTabs();
    const main = $('#main');
    main.replaceChildren(searchQuery.trim() ? renderSearch() : renderLocation());
  }

  function renderTabs() {
    const list = $('#tab-list');
    const searching = !!searchQuery.trim();
    list.replaceChildren(
      ...[...state.locations].sort(byName).map((loc) =>
        el('button', {
          type: 'button',
          class: 'tab',
          role: 'tab',
          'aria-selected': String(!searching && loc.id === state.activeLocationId),
          title: loc.address || null,
          onclick: () => selectLocation(loc.id),
        }, loc.name, el('span', { class: 'count' }, itemsIn(loc.id).length))
      )
    );
  }

  function renderLocation() {
    if (!state.locations.length) {
      return el('div', { class: 'empty' },
        el('p', {}, 'No locations yet. Add your first one, for example "Home" or "Storage unit".'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => openLocationDialog() }, '+ Add location'));
    }

    const loc = byId(state.locations, state.activeLocationId);
    let items = itemsIn(loc.id);
    if (categoryFilter !== 'all') items = items.filter((i) => i.categoryId === categoryFilter);

    const header = el('div', { class: 'location-header' },
      el('div', {},
        el('h2', {}, loc.name),
        loc.address ? el('p', { class: 'address' }, loc.address) : null),
      loc.description ? el('div', { class: 'location-description' }, loc.description) : null,
      el('div', { class: 'toolbar' },
        el('label', { class: 'visually-hidden', for: 'category-filter' }, 'Filter by category'),
        categorySelect('category-filter', categoryFilter, true, (e) => { categoryFilter = e.target.value; render(); }),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => openItemDialog(null, loc.id) }, '+ Add item'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openLocationDialog(loc) }, 'Edit location'),
        el('button', { type: 'button', class: 'btn btn-danger', onclick: () => deleteLocation(loc) }, 'Delete location')));

    if (!items.length) {
      const msg = categoryFilter === 'all'
        ? `Nothing recorded at ${loc.name} yet.`
        : `No ${categoryName(categoryFilter)} items at ${loc.name}.`;
      return el('section', {}, header, el('div', { class: 'empty' }, el('p', {}, msg)));
    }

    return el('section', {}, header, ...groupByCategory(items).map(([catName, list]) =>
      el('div', { class: 'category-group' },
        el('h3', {}, `${catName} (${list.length})`),
        el('ul', { class: 'item-list' }, list.map((item) => renderItem(item, []))))));
  }

  function groupByCategory(items) {
    const groups = new Map();
    for (const item of items) {
      const name = categoryName(item.categoryId);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(item);
    }
    return [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], 'en-GB'))
      .map(([name, list]) => [name, list.sort(byName)]);
  }

  function renderItem(item, terms, showLocation = false) {
    const meta = [];
    if (showLocation) meta.push(categoryName(item.categoryId));
    const loc = byId(state.locations, item.locationId);
    return el('li', { class: 'item' },
      el('div', {},
        el('div', { class: 'item-name' },
          highlight(item.name, terms),
          item.quantity > 1 ? el('span', { class: 'qty' }, ` × ${item.quantity}`) : null),
        el('div', { class: 'item-meta' },
          showLocation ? [el('strong', {}, loc ? loc.name : 'Unknown'), ' · ', highlight(categoryName(item.categoryId), terms)] : null,
          item.spot ? [showLocation ? ' · ' : '', highlight(item.spot, terms)] : null),
        item.notes ? el('div', { class: 'item-notes' }, highlight(item.notes, terms)) : null),
      el('div', { class: 'item-actions' },
        el('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => openItemDialog(item) }, 'Edit'),
        el('button', { type: 'button', class: 'btn btn-danger btn-small', onclick: () => deleteItem(item) }, 'Delete')));
  }

  function renderSearch() {
    const terms = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = state.items.filter((item) => {
      const loc = byId(state.locations, item.locationId);
      const haystack = [item.name, item.spot, item.notes, categoryName(item.categoryId), loc && loc.name]
        .filter(Boolean).join(' ').toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });

    const header = el('div', { class: 'results-header' },
      el('h2', {}, `Search results for "${searchQuery.trim()}"`),
      el('p', {}, matches.length
        ? `${matches.length} item${matches.length === 1 ? '' : 's'} found across ${new Set(matches.map((m) => m.locationId)).size} location(s).`
        : 'No items match. Try a shorter or different word.'));

    const groups = [...state.locations].sort(byName)
      .map((loc) => [loc, matches.filter((m) => m.locationId === loc.id).sort(byName)])
      .filter(([, list]) => list.length);

    return el('section', {}, header, ...groups.map(([loc, list]) =>
      el('div', { class: 'category-group' },
        el('h3', { class: 'result-location' },
          el('span', {}, `${loc.name}${loc.address ? ` (${loc.address})` : ''}`),
          el('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => { clearSearch(); selectLocation(loc.id); } }, 'Open tab')),
        el('ul', { class: 'item-list' }, list.map((item) => renderItem(item, terms, true))))));
  }

  function categorySelect(id, selected, includeAll, onchange) {
    const select = el('select', { id, onchange });
    if (includeAll) select.append(el('option', { value: 'all' }, 'All categories'));
    for (const c of [...state.categories].sort(byName)) {
      select.append(el('option', { value: c.id }, c.name));
    }
    select.value = selected;
    if (select.value !== selected && includeAll) select.value = 'all';
    return select;
  }

  // ---------- Actions ----------

  function selectLocation(id) {
    state.activeLocationId = id;
    categoryFilter = 'all';
    save();
    render();
  }

  function clearSearch() {
    searchQuery = '';
    $('#search-input').value = '';
  }

  function deleteItem(item) {
    if (!confirm(`Delete "${item.name}"?`)) return;
    state.items = state.items.filter((i) => i.id !== item.id);
    save();
    render();
    toast(`Deleted ${item.name}`);
  }

  function deleteLocation(loc) {
    const count = itemsIn(loc.id).length;
    const msg = count
      ? `Delete "${loc.name}" and the ${count} item${count === 1 ? '' : 's'} recorded there? This cannot be undone.`
      : `Delete "${loc.name}"?`;
    if (!confirm(msg)) return;
    state.locations = state.locations.filter((l) => l.id !== loc.id);
    state.items = state.items.filter((i) => i.locationId !== loc.id);
    state.activeLocationId = null;
    save();
    render();
    toast(`Deleted ${loc.name}`);
  }

  // ---------- Dialogs ----------

  function wireDialogClose(dialog) {
    dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  }

  // Item dialog
  const itemDialog = $('#item-dialog');
  const itemForm = $('#item-form');
  let editingItemId = null;

  function openItemDialog(item, locationId) {
    if (!state.locations.length) { openLocationDialog(); return; }
    editingItemId = item ? item.id : null;
    $('#item-dialog-title').textContent = item ? 'Edit item' : 'Add item';

    const locSelect = itemForm.elements.locationId;
    locSelect.replaceChildren(...[...state.locations].sort(byName).map((l) => el('option', { value: l.id }, l.name)));
    const catSelect = itemForm.elements.categoryId;
    catSelect.replaceChildren(...[...state.categories].sort(byName).map((c) => el('option', { value: c.id }, c.name)));

    const other = state.categories.find((c) => c.name === 'Other') || state.categories[0];
    itemForm.elements.name.value = item ? item.name : '';
    locSelect.value = item ? item.locationId : (locationId || state.activeLocationId);
    catSelect.value = item ? item.categoryId
      : (categoryFilter !== 'all' ? categoryFilter : (other ? other.id : ''));
    itemForm.elements.spot.value = item ? item.spot || '' : '';
    itemForm.elements.quantity.value = item ? item.quantity || 1 : 1;
    itemForm.elements.notes.value = item ? item.notes || '' : '';
    itemDialog.showModal();
    itemForm.elements.name.focus();
  }

  itemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.categories.length) { toast('Add a category first.'); return; }
    const f = itemForm.elements;
    const data = {
      name: f.name.value.trim(),
      locationId: f.locationId.value,
      categoryId: f.categoryId.value,
      spot: f.spot.value.trim(),
      quantity: Math.max(1, parseInt(f.quantity.value, 10) || 1),
      notes: f.notes.value.trim(),
      updatedAt: new Date().toISOString(),
    };
    if (!data.name) return;
    if (editingItemId) {
      Object.assign(byId(state.items, editingItemId), data);
      toast(`Updated ${data.name}`);
    } else {
      state.items.push({ id: uid(), ...data });
      toast(`Added ${data.name} to ${byId(state.locations, data.locationId).name}`);
    }
    save();
    itemDialog.close();
    render();
  });
  wireDialogClose(itemDialog);

  // Location dialog
  const locationDialog = $('#location-dialog');
  const locationForm = $('#location-form');
  let editingLocationId = null;

  function openLocationDialog(loc) {
    editingLocationId = loc ? loc.id : null;
    $('#location-dialog-title').textContent = loc ? 'Edit location' : 'Add location';
    locationForm.elements.name.value = loc ? loc.name : '';
    locationForm.elements.address.value = loc ? loc.address || '' : '';
    locationForm.elements.description.value = loc ? loc.description || '' : '';
    locationDialog.showModal();
    locationForm.elements.name.focus();
  }

  locationForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = locationForm.elements.name.value.trim();
    const address = locationForm.elements.address.value.trim();
    const description = locationForm.elements.description.value.trim();
    if (!name) return;
    const clash = state.locations.find((l) => l.name.toLowerCase() === name.toLowerCase() && l.id !== editingLocationId);
    if (clash) { toast(`You already have a location called ${clash.name}.`); return; }
    if (editingLocationId) {
      Object.assign(byId(state.locations, editingLocationId), { name, address, description });
    } else {
      const loc = { id: uid(), name, address, description };
      state.locations.push(loc);
      state.activeLocationId = loc.id;
      clearSearch();
    }
    save();
    locationDialog.close();
    render();
  });
  wireDialogClose(locationDialog);

  // Categories dialog
  const categoriesDialog = $('#categories-dialog');

  function renderCategoryList() {
    $('#category-list').replaceChildren(...[...state.categories].sort(byName).map((c) => {
      const used = state.items.filter((i) => i.categoryId === c.id).length;
      return el('li', {},
        el('span', {}, c.name, el('span', { class: 'muted' }, `${used} item${used === 1 ? '' : 's'}`)),
        el('span', { class: 'item-actions' },
          el('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => renameCategory(c) }, 'Rename'),
          el('button', { type: 'button', class: 'btn btn-danger btn-small', onclick: () => deleteCategory(c) }, 'Delete')));
    }));
  }

  function renameCategory(c) {
    const name = (prompt('Rename category', c.name) || '').trim();
    if (!name || name === c.name) return;
    if (state.categories.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) {
      toast('That category already exists.');
      return;
    }
    c.name = name;
    save();
    renderCategoryList();
    render();
  }

  function deleteCategory(c) {
    const used = state.items.filter((i) => i.categoryId === c.id);
    let target = null;
    if (used.length) {
      target = state.categories.find((x) => x.name === 'Other' && x.id !== c.id)
        || state.categories.find((x) => x.id !== c.id);
      if (!target) { toast('You need at least one category for your items.'); return; }
      if (!confirm(`"${c.name}" has ${used.length} item(s). Delete it and move them to "${target.name}"?`)) return;
      used.forEach((i) => { i.categoryId = target.id; });
    } else if (!confirm(`Delete category "${c.name}"?`)) {
      return;
    }
    state.categories = state.categories.filter((x) => x.id !== c.id);
    if (categoryFilter === c.id) categoryFilter = 'all';
    save();
    renderCategoryList();
    render();
  }

  $('#category-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#new-category');
    const name = input.value.trim();
    if (!name) return;
    if (state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast('That category already exists.');
      return;
    }
    state.categories.push({ id: uid(), name });
    input.value = '';
    save();
    renderCategoryList();
    render();
  });
  wireDialogClose(categoriesDialog);

  $('#manage-categories-btn').addEventListener('click', () => {
    renderCategoryList();
    categoriesDialog.showModal();
  });

  // ---------- Search ----------

  $('#search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    render();
  });

  // ---------- Export / Import ----------

  $('#export-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = el('a', {
      href: URL.createObjectURL(blob),
      download: `where-is-my-stuff-${new Date().toISOString().slice(0, 10)}.json`,
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup downloaded');
  });

  $('#import-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!isValidState(data)) throw new Error('bad format');
      if (!confirm(`Replace your current data with ${data.items.length} items from ${data.locations.length} locations in this file?`)) return;
      state = migrate(data);
      categoryFilter = 'all';
      clearSearch();
      save();
      render();
      toast('Backup imported');
    } catch {
      toast('That file is not a valid Where Is My Stuff backup.');
    }
  });

  $('#add-location-btn').addEventListener('click', () => openLocationDialog());

  render();

  // Offline support / installable app. Service workers only run over http(s).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
