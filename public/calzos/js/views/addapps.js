import { h, icon, clear, uid } from '../core/util.js';
import { store } from '../core/store.js';
import { CATALOG } from '../data/catalog.js';
import { applyTileArt, resolveApp, homeAppIds, addToHome, removeFromHome, showApp, openApp, appInfo, addShortcut, availability } from '../ui/apps.js';
import { platform } from '../platform/index.js';
import { menu, form, toast } from '../ui/layers.js';
import { focus } from '../ui/focus.js';

export function addAppsView(shell) {
  let body;

  function draw() {
    const keep = document.activeElement && body.contains(document.activeElement) ? document.activeElement.dataset.cat : null;
    clear(body);
    const onHome = new Set(homeAppIds());
    const hidden = store.home.hidden;

    body.append(h('div', { class: 'tiles-grid', 'data-nav-group': 'add-actions' },
      action('globe', 'Website shortcut', 'Put any website on Home', async () => { const id = await addShortcut(); if (id) shell.go('home'); }),
      action('folder', 'New folder', 'Group apps together', newFolder),
      action('apps-add', platform.capabilities.listInstalledApps ? 'Installed apps' : 'Installed TV apps', platform.capabilities.listInstalledApps ? 'Pick from apps on this TV' : 'Available in the launcher', installed)));

    if (hidden.length) {
      body.append(section('Hidden from Home', hidden.map(id => {
        const a = resolveApp(id);
        if (!a) return null;
        return catTile(a, false, true, () => { showApp(id); toast(`${a.name} is back on Home`); });
      })));
    }

    const cats = [...new Set(CATALOG.map(c => c.category))];
    for (const cat of cats) {
      body.append(section(cat, CATALOG.filter(c => c.category === cat).sort((x, y) => x.name.localeCompare(y.name)).map(c => {
        const a = resolveApp(c.id);
        const on = onHome.has(c.id);
        const el = catTile(a, on, hidden.includes(c.id));
        el.addEventListener('click', () => menu(el, [
          on ? { label: 'Remove from Home', icon: 'close', onClick: () => removeFromHome(c.id) } : { label: 'Add to Home', icon: 'plus', onClick: () => addToHome(c.id) },
          { label: c.web ? 'Open web player' : 'Open', icon: 'play', onClick: () => openApp(c.id) },
          { label: 'App info', icon: 'info', onClick: () => appInfo(c.id) }
        ], { title: a.name }));
        return el;
      })));
    }
    if (keep) focus.set(body.querySelector(`[data-cat="${CSS.escape(keep)}"]`), { scroll: false });
  }

  function section(title, tiles) {
    return h('section', { class: 'set-section' }, h('h2', { class: 'set-h' }, title), h('div', { class: 'app-grid', 'data-nav-group': 'cat-' + title }, tiles.filter(Boolean)));
  }

  function catTile(a, on, isHidden, onClick) {
    const t = a.tile;
    const av = availability(a);
    const el = h('button', {
      class: 'tile', type: 'button', 'data-cat': a.id, onclick: onClick,
      'aria-label': `${a.name}. ${on ? 'On Home' : isHidden ? 'Hidden' : 'Not on Home'}. ${av.label}.`,
      vars: { '--bg': t.bg, '--bg2': t.bg2 || t.bg, '--fg': t.fg }
    },
      h('span', { class: `tile-mark mark-${t.mark || 'plain'}` }, t.text),
      h('span', { class: 'tile-label' }, a.name),
      h('span', { class: 'tile-badges' },
        on ? h('span', { class: 'badge badge-accent' }, icon('check'), 'On Home') : isHidden ? h('span', { class: 'badge' }, icon('eye-off'), 'Hidden') : h('span', { class: 'badge' }, icon('plus'), 'Add'),
        av.mode === 'unavailable' ? h('span', { class: 'badge badge-warn' }, icon('lock'), 'TV app') : null));
    applyTileArt(el, a.id);
    return el;
  }

  function action(ic, title, sub, onClick) {
    return h('button', { class: 'chan-tile', type: 'button', onclick: onClick },
      h('span', { class: 'chan-top' }, icon(ic)),
      h('span', { class: 'chan-name' }, title),
      h('span', { class: 'chan-sub' }, sub));
  }

  async function newFolder() {
    const v = await form({ title: 'New folder', icon: 'folder', submitLabel: 'Create', text: 'The folder appears on Home. Hold OK on any app and choose "Add to folder" to fill it.', fields: [{ name: 'name', label: 'Folder name', placeholder: 'e.g. Kids, Sport, Music', required: true, maxlength: 20 }] });
    if (!v) return;
    store.update('home', ({ home }) => { home.items.push({ kind: 'folder', id: uid('fd'), name: v.name, items: [] }); });
    toast(`Folder "${v.name}" added to Home`);
  }

  async function installed() {
    if (!platform.capabilities.listInstalledApps) {
      const { dialog } = await import('../ui/layers.js');
      dialog({
        title: 'Installed TV apps', icon: 'lock',
        text: 'A web page can\'t see which apps are installed on your TV. When CalzOS runs as a launcher on Android TV or Fire TV, this will list every installed app so you can add it to Home. For now, add apps from the catalogue below or make website shortcuts.',
        actions: [{ label: 'OK', kind: 'primary' }]
      });
      return;
    }
    const apps = await platform.installedApps();
    toast(`${apps.length} installed apps found`);
  }

  return {
    id: 'addapps', title: 'Add Apps',
    mount(el) {
      body = h('div', { class: 'page' });
      el.append(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', {},
          h('h1', { class: 'page-title' }, 'Add Apps'),
          h('p', { class: 'page-lede' }, 'Choose what appears on Home. Nothing here is sponsored, and the order is alphabetical within each group.'))),
        body));
      draw();
      store.on('home', draw);
      store.on('profiles', draw);
    },
    refresh: () => draw()
  };
}
