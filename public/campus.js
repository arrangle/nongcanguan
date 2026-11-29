/* 农餐馆 · 全部菜品（按校区汇总）
 * 东校区：公一 / 公二 / 公三 / 研一 合在一起看
 * 西校区：和园一、二层 / 颐园一、二、三层 合在一起看
 * 每道菜都标注它所在的食堂与窗口，点开仍是原来的详情弹层。
 */
(function () {
  'use strict';

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.prototype.slice.call((root || document).querySelectorAll(selector));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ESC[c]);

  const CAMPUS = {
    east: { label: '东校区', ids: ['gong1', 'gong2', 'gong3', 'yan1'] },
    west: { label: '西校区', ids: ['he1', 'he2', 'yi1', 'yi2', 'yi3'] },
  };
  const PAGE_SIZE = 60;

  const view = { campus: 'east', canteen: 'all', query: '', limit: PAGE_SIZE };

  const list = () => (typeof allDishes !== 'undefined' && Array.isArray(allDishes) ? allDishes : []);
  const canteenList = () => (typeof canteens !== 'undefined' && Array.isArray(canteens) ? canteens : []);

  function dishesOfCampus(campus) {
    const ids = CAMPUS[campus].ids;
    return list().filter((dish) => ids.indexOf(dish.window.canteenId) > -1);
  }

  function canteenName(id) {
    const found = canteenList().find((c) => c.id === id);
    return found ? found.name : id;
  }

  function currentItems() {
    let items = dishesOfCampus(view.campus);
    if (view.canteen !== 'all') items = items.filter((dish) => dish.window.canteenId === view.canteen);
    const query = view.query.trim().toLowerCase();
    if (query) items = items.filter((dish) => dish.name.toLowerCase().indexOf(query) > -1);
    return items;
  }

  // ---------------------------------------------------------------- 渲染
  function renderTabs() {
    const counts = { east: dishesOfCampus('east').length, west: dishesOfCampus('west').length };
    const eastCount = $('#campusCountEast');
    const westCount = $('#campusCountWest');
    if (eastCount) eastCount.textContent = counts.east;
    if (westCount) westCount.textContent = counts.west;
    $$('#campusSwitch .campus-tab').forEach((button) => {
      const on = button.getAttribute('data-campus') === view.campus;
      button.classList.toggle('active', on);
      button.setAttribute('aria-selected', String(on));
    });
  }

  function renderChips() {
    const host = $('#canteenChips');
    if (!host) return;
    const ids = CAMPUS[view.campus].ids;
    const rows = canteenList()
      .filter((canteen) => ids.indexOf(canteen.id) > -1)
      .map((canteen) => ({
        id: canteen.id,
        name: canteen.name,
        count: list().filter((dish) => dish.window.canteenId === canteen.id).length,
      }));

    const total = rows.reduce((sum, row) => sum + row.count, 0);
    host.innerHTML = '<button class="canteen-chip' + (view.canteen === 'all' ? ' active' : '') +
      '" type="button" data-campus-canteen="all">全部食堂<b>' + total + '</b></button>' +
      rows.map((row) => {
        const pending = row.count === 0;
        return '<button class="canteen-chip' + (view.canteen === row.id ? ' active' : '') + (pending ? ' pending' : '') +
          '" type="button" data-campus-canteen="' + row.id + '">' + esc(row.name) +
          '<b>' + (pending ? '待录入' : row.count) + '</b></button>';
      }).join('');
  }

  function renderGrid() {
    const grid = $('#campusGrid');
    const more = $('#campusMore');
    const empty = $('#campusEmpty');
    const summary = $('#campusSummary');
    if (!grid) return;

    const items = currentItems();
    const shown = items.slice(0, view.limit);

    if (summary) {
      const canteensUsed = new Set(items.map((dish) => dish.window.canteenId)).size;
      summary.innerHTML = '<b>' + CAMPUS[view.campus].label + '</b> · ' +
        canteensUsed + ' 个食堂有菜 · 共 <b>' + items.length + '</b> 道' +
        (view.query ? '（关键词「' + esc(view.query) + '」）' : '') +
        (shown.length < items.length ? ' · 已显示 ' + shown.length + ' 道' : '');
    }

    grid.innerHTML = shown.map((dish) => dishCard(dish, { origin: true })).join('');
    grid.hidden = shown.length === 0;
    if (empty) empty.hidden = shown.length !== 0;
    if (more) {
      more.hidden = shown.length >= items.length;
      more.textContent = '显示更多（还有 ' + (items.length - shown.length) + ' 道）';
    }
  }

  function render() {
    renderTabs();
    renderChips();
    renderGrid();
  }

  window.renderCampusPage = render;

  // 售罄状态更新后，如果正停在这一页就跟着刷新
  window.refreshCampusIfVisible = function () {
    const page = $('.page[data-page="all"]');
    if (page && !page.hidden) render();
  };

  // ---------------------------------------------------------------- 交互
  document.addEventListener('click', (event) => {
    const tab = event.target.closest('#campusSwitch [data-campus]');
    if (tab) {
      view.campus = tab.getAttribute('data-campus');
      view.canteen = 'all';
      view.limit = PAGE_SIZE;
      const search = $('#campusSearch');
      if (search) {
        search.value = '';
        search.placeholder = '在' + CAMPUS[view.campus].label + '里搜菜品，比如“鸡胸肉”';
      }
      render();
      return;
    }

    const chip = event.target.closest('[data-campus-canteen]');
    if (chip) {
      view.canteen = chip.getAttribute('data-campus-canteen');
      view.limit = PAGE_SIZE;
      render();
      return;
    }

    if (event.target.closest('#campusMore')) {
      view.limit += PAGE_SIZE;
      renderGrid();
      return;
    }

    if (event.target.closest('#campusToWindows')) {
      if (typeof window.showWindowsPage === 'function') window.showWindowsPage();
      return;
    }

    // 菜品卡上的各种按钮：复用 app.js / contribute.js 的现成能力
    const grid = event.target.closest('#campusGrid');
    if (!grid) return;

    const photoButton = event.target.closest('[data-photo]');
    if (photoButton) {
      if (typeof window.openPhotoUpload === 'function') window.openPhotoUpload(photoButton.dataset.photo);
      return;
    }
    const soldOutButton = event.target.closest('[data-soldout-report]');
    if (soldOutButton) {
      if (typeof window.reportSoldOut === 'function') {
        window.reportSoldOut(soldOutButton.dataset.reportDish, soldOutButton.dataset.soldoutReport);
      }
      return;
    }
    const favButton = event.target.closest('[data-fav]');
    if (favButton) {
      if (typeof window.toggleFav === 'function') window.toggleFav(favButton.dataset.fav);
      return;
    }
    const addButton = event.target.closest('[data-add]');
    if (addButton) {
      if (typeof window.flyToTray === 'function') window.flyToTray(addButton.closest('.dish-card'));
      if (typeof addDish === 'function') addDish(addButton.dataset.add);
      return;
    }
    const openButton = event.target.closest('[data-open]');
    if (openButton) {
      const card = openButton.closest('.dish-card');
      if (typeof window.openDishMorph === 'function') window.openDishMorph(openButton.dataset.open, card);
      else if (typeof openDish === 'function') openDish(openButton.dataset.open);
      return;
    }
    const card = event.target.closest('[data-dish]');
    if (card) {
      if (typeof window.openDishMorph === 'function') window.openDishMorph(card.dataset.dish, card);
      else if (typeof openDish === 'function') openDish(card.dataset.dish);
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'campusSearch') {
      view.query = event.target.value || '';
      view.limit = PAGE_SIZE;
      renderGrid();
    }
  });

  // 上传了新图之后，这一页也跟着刷新
  const previousSetPhotos = window.setDishPhotos;
  if (typeof previousSetPhotos === 'function') {
    window.setDishPhotos = function (map) {
      previousSetPhotos(map);
      const page = $('.page[data-page="all"]');
      if (page && !page.hidden) render();
    };
  }
})();
