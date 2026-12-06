import { h, icon, clear, uid, normaliseUrl, hostOf } from '../core/util.js';
import { store } from '../core/store.js';
import { platform } from '../platform/index.js';
import { appTile, togglePin } from '../ui/apps.js';
import { form, menu, confirm, toast } from '../ui/layers.js';

export function savedView(shell) {
  let pinsEl, linksEl;

  function draw() {
    const home = store.home;
    const p = store.profile();
    clear(pinsEl);
    if (!home.pinned.length) {
      pinsEl.append(h('div', { class: 'empty' }, icon('pin'), h('h3', {}, 'No pinned apps yet'), h('p', {}, 'On Home, hold OK on an app and choose "Pin to front". Pinned apps appear here and stay first on Home.')));
      pinsEl.classList.remove('app-grid');
    } else {
      pinsEl.classList.add('app-grid');
      for (const id of home.pinned) { const t = appTile(id, { pinned: true }); if (t) pinsEl.append(t); }
    }

    clear(linksEl);
    linksEl.append(h('button', { class: 'row', type: 'button', onclick: addLink },
      h('span', { class: 'row-icon' }, icon('plus')),
      h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, 'Save a link'), h('span', { class: 'row-sub' }, 'Recipes, match highlights, a show to watch later: any web page')),
      h('span', { class: 'row-end' }, icon('chevron'))));
    for (const s of p.saved) {
      const el = h('button', { class: 'row', type: 'button', 'data-longpress': '' },
        h('span', { class: 'row-icon' }, icon('bookmark')),
        h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, s.title), h('span', { class: 'row-sub' }, hostOf(s.url))),
        h('span', { class: 'row-end' }, h('span', { class: 'small' }, 'Hold OK for options'), icon('external')));
      el.addEventListener('click', () => platform.openUrl(s.url, store.settings.web.openIn));
      el.addEventListener('longpress', () => menu(el, [
        { label: 'Open', icon: 'external', onClick: () => platform.openUrl(s.url, store.settings.web.openIn) },
        { label: 'Add to Home as a tile', icon: 'apps-add', onClick: () => toHome(s) },
        { label: 'Edit', icon: 'edit', onClick: () => edit(s) },
        'sep',
        { label: 'Delete', icon: 'trash', danger: true, onClick: () => del(s) }
      ], { title: s.title }));
      linksEl.append(el);
    }
  }

  async function addLink() {
    const v = await form({ title: 'Save a link', icon: 'bookmark', submitLabel: 'Save', fields: [
      { name: 'title', label: 'Title', required: true, maxlength: 60 },
      { name: 'url', label: 'Web address', required: true, validate: v => normaliseUrl(v) ? null : 'Enter a web address like example.com' }
    ] });
    if (!v) return;
    store.update('profile', ({ profile }) => { profile.saved.unshift({ id: uid('sv'), title: v.title, url: normaliseUrl(v.url), addedAt: Date.now() }); });
    toast('Link saved');
    draw();
  }

  async function edit(s) {
    const v = await form({ title: 'Edit link', icon: 'edit', fields: [
      { name: 'title', label: 'Title', value: s.title, required: true, maxlength: 60 },
      { name: 'url', label: 'Web address', value: s.url, required: true, validate: v => normaliseUrl(v) ? null : 'Enter a web address' }
    ] });
    if (!v) return;
    store.update('profile', ({ profile }) => { Object.assign(profile.saved.find(x => x.id === s.id), { title: v.title, url: normaliseUrl(v.url) }); });
    draw();
  }

  async function del(s) {
    if (!await confirm({ title: `Delete "${s.title}"?`, confirmLabel: 'Delete', danger: true })) return;
    store.update('profile', ({ profile }) => { profile.saved = profile.saved.filter(x => x.id !== s.id); });
    draw();
  }

  function toHome(s) {
    const id = uid('web');
    store.update('home', ({ profile, home }) => {
      profile.custom[id] = { id, kind: 'web', name: s.title.slice(0, 24), url: s.url, color: '#1d4ed8' };
      home.items.push({ kind: 'app', id });
    });
    toast(`${s.title} added to Home`);
  }

  return {
    id: 'saved', title: 'Saved',
    mount(el) {
      pinsEl = h('div', { class: 'app-grid', 'data-nav-group': 'pins' });
      linksEl = h('div', { class: 'list', 'data-nav-group': 'links' });
      el.append(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', {},
          h('h1', { class: 'page-title' }, 'Saved'),
          h('p', { class: 'page-lede' }, 'Your pinned apps and saved links, kept with this profile.'))),
        h('section', { class: 'set-section' }, h('h2', { class: 'set-h' }, 'Pinned apps'), pinsEl),
        h('section', { class: 'set-section' }, h('h2', { class: 'set-h' }, 'Saved links'), linksEl)));
      draw();
      store.on('home', draw);
      store.on('profiles', draw);
    },
    refresh: () => draw()
  };
}
