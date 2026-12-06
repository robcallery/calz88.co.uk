import { h, icon } from '../core/util.js';
import { store } from '../core/store.js';
import { renderHero } from '../ui/hero.js';
import { renderGrid, startReorder, endReorder, grid } from '../ui/apps.js';
import { renderWidgets } from '../ui/widgets.js';
import { focus } from '../ui/focus.js';
import { visibleChannels, liveCard } from '../ui/tv.js';
import { guide } from '../services/guide.js';
import { clear } from '../core/util.js';

export function homeView(shell) {
  let heroEl, gridEl, widgetsEl, reorderBtn, appsSection, tvEl, tvSection;

  const onHeroAction = (target) => {
    const i = target.indexOf(':');
    const kind = target.slice(0, i), arg = target.slice(i + 1);
    if (kind === 'url') { import('../platform/index.js').then(m => m.platform.openUrl(arg, store.settings.web.openIn)); return; }
    if (kind === 'settings') shell.go('settings', { tab: arg });
    else if (kind === 'view') shell.go(arg);
    else if (kind === 'app') import('../ui/apps.js').then(m => m.openApp(arg));
    else if (kind === 'action' && arg === 'reorder') startReorder();
  };

  return {
    id: 'home', title: 'Home',
    mount(el) {
      heroEl = h('div', { class: 'hero-wrap' });
      reorderBtn = h('button', { class: 'pill-btn', type: 'button', onclick: () => (grid.reordering ? endReorder(true) : startReorder()) }, icon('move'), 'Reorder Apps');
      gridEl = h('div', { class: 'app-grid', 'data-nav-group': 'apps', role: 'list', 'aria-label': 'Your apps' });
      appsSection = h('section', { class: 'home-apps', 'aria-labelledby': 'apps-h' },
        h('div', { class: 'section-head' },
          h('h2', { class: 'section-title', id: 'apps-h' }, 'Your Apps'),
          h('div', { class: 'section-actions' }, reorderBtn)),
        h('div', { class: 'reorder-bar', role: 'status' },
          icon('move'),
          h('p', {}, 'Reordering. Select an app with OK, move it with the arrows, then press OK to drop it. With a mouse, drag tiles. Pinned apps stay at the front.'),
          h('button', { class: 'btn btn-accent btn-sm', type: 'button', onclick: () => endReorder(true) }, icon('check'), 'Done'),
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => endReorder(false) }, 'Cancel')),
        gridEl);
      tvEl = h('div', { class: 'lc-grid home-tv-grid', 'data-nav-group': 'home-tv' });
      tvSection = h('section', { class: 'home-tv', 'aria-labelledby': 'tv-h' },
        h('div', { class: 'section-head' },
          h('h2', { class: 'section-title', id: 'tv-h' }, 'On TV now'),
          h('div', { class: 'section-actions' }, h('button', { class: 'pill-btn', type: 'button', onclick: () => shell.go('live') }, icon('tv'), 'Live TV'))),
        tvEl);
      widgetsEl = h('div', { class: 'widget-row', 'data-nav-group': 'widgets' });
      const widgets = h('section', { class: 'home-widgets', 'aria-labelledby': 'widgets-h' },
        h('div', { class: 'section-head' },
          h('h2', { class: 'section-title', id: 'widgets-h' }, 'Widgets'),
          h('div', { class: 'section-actions' }, h('button', { class: 'pill-btn', type: 'button', onclick: () => shell.go('settings', { tab: 'widgets' }) }, icon('widgets'), 'Edit widgets'))),
        widgetsEl);
      el.append(heroEl, appsSection, tvSection, widgets);
      store.on('svc:guide', () => this.renderTV());
      setInterval(() => { if (shell.current?.id === 'home' && !document.querySelector('.layer')) this.renderTV(); }, 60_000);

      grid.onReorderChange = (on) => {
        reorderBtn.classList.toggle('is-on', on);
        reorderBtn.lastChild.textContent = on ? 'Done reordering' : 'Reorder Apps';
      };
      this.render();
      store.on('home', () => renderGrid(gridEl, { onAdd: () => shell.go('addapps') }));
      store.on('settings', () => this.render(true));
      store.on('profiles', () => this.render());
    },
    render(keepFocus = false) {
      const focusedHero = keepFocus && heroEl.contains(document.activeElement);
      renderHero(heroEl, { onAction: onHeroAction });
      renderGrid(gridEl, { onAdd: () => shell.go('addapps') });
      renderWidgets(widgetsEl, { onSettings: (tab) => shell.go('settings', { tab }) });
      this.renderTV();
      appsSection.classList.toggle('layout-row', store.settings.layout === 'row');
      if (focusedHero) focus.set(heroEl.querySelector('.hero'), { scroll: false });
    },
    /** Favourite channels (or the first eight) with what's on now, like TV Launcher's Home. */
    renderTV() {
      if (!tvEl) return;
      const g = store.settings.guide;
      const on = g.homeRow !== false && !!g.region && !!guide.data;
      tvSection.hidden = !on;
      if (!on) return;
      const keep = tvEl.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      const favs = visibleChannels('fav');
      const list = (favs.length ? favs : visibleChannels('all')).slice(0, 8);
      tvSection.querySelector('.section-title').textContent = favs.length ? 'Your channels: on now' : 'On TV now';
      clear(tvEl);
      for (const { c, i } of list) tvEl.append(liveCard(c, null, { compact: true, k: `htv-${c.id}` }));
      if (keep) { const el = tvEl.querySelector(`[data-k="${CSS.escape(keep)}"]`); if (el) focus.set(el, { scroll: false }); }
    },
    focusDefault() {
      // Like the reference: land on the first app; Up reaches the banner
      const first = gridEl.querySelector('[data-key]') || gridEl.querySelector('.tile');
      return focus.set(first);
    },
    hide() { if (grid.reordering) endReorder(true); }
  };
}
