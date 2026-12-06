import { h, icon, clear } from '../core/util.js';
import { store } from '../core/store.js';
import { platform } from '../platform/index.js';
import { dialog, form, menu, toast } from '../ui/layers.js';

export function inputsView() {
  let gridEl;

  function draw() {
    const inputs = store.state.device.inputs;
    const can = platform.capabilities.switchInputs;
    clear(gridEl);
    for (const inp of inputs) {
      const el = h('button', { class: 'chan-tile input-tile', type: 'button', 'data-longpress': '', 'aria-label': `${inp.name}${inp.label ? ', ' + inp.label : ''}. Hold OK to rename.` },
        icon('input', 'ic-big'),
        h('span', { class: 'chan-top' }, h('span', { class: 'chan-num' }, inp.name), can ? null : h('span', { class: 'badge badge-warn' }, icon('lock'), 'Launcher')),
        h('span', { class: 'chan-name' }, inp.label || inp.name),
        h('span', { class: 'chan-sub' }, inp.label ? inp.name : 'Hold OK to name this input'));
      el.addEventListener('click', async () => {
        if (can) {
          const r = await platform.switchInput(inp.id);
          if (!r?.ok) toast(`Couldn't switch to ${inp.name}`, { kind: 'error' });
          return;
        }
        dialog({
          title: `Switch to ${inp.label || inp.name}`, icon: 'input',
          text: 'Changing HDMI input needs access to your TV\'s system controls, which web pages don\'t have. Use your TV remote\'s Input or Source button for now. In the CalzOS launcher, selecting this tile will switch input on TVs that allow it.',
          actions: [{ label: 'Rename input', kind: 'ghost', onClick: () => { setTimeout(() => rename(inp), 200); } }, { label: 'OK', kind: 'primary' }]
        });
      });
      el.addEventListener('longpress', () => menu(el, [
        { label: 'Rename', icon: 'edit', onClick: () => rename(inp) },
        inp.label && { label: 'Clear name', icon: 'close', onClick: () => { store.update('device', ({ device }) => { device.inputs.find(i => i.id === inp.id).label = ''; }); draw(); } }
      ], { title: inp.name }));
      gridEl.append(el);
    }
  }

  async function rename(inp) {
    const v = await form({ title: `Name ${inp.name}`, icon: 'edit', text: 'Names are saved for this TV only, since each TV has different things plugged in.', fields: [{ name: 'label', label: 'What\'s connected?', value: inp.label, placeholder: 'e.g. Sky Q, PlayStation 5, Apple TV', maxlength: 24 }] });
    if (!v) return;
    store.update('device', ({ device }) => { device.inputs.find(i => i.id === inp.id).label = v.label; });
    draw();
  }

  return {
    id: 'inputs', title: 'Inputs',
    mount(el) {
      gridEl = h('div', { class: 'tiles-grid', 'data-nav-group': 'inputs' });
      gridEl.style.setProperty('--cols', '4');
      el.append(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', {},
          h('h1', { class: 'page-title' }, 'Inputs'),
          h('p', { class: 'page-lede' }, 'Name each HDMI input after what\'s plugged in. Hold OK on an input to rename it.'))),
        platform.capabilities.switchInputs ? null : h('div', { class: 'notice notice-warn' }, icon('lock'), h('div', {},
          h('p', {}, 'Input switching works in the CalzOS launcher only. Browsers can\'t control your TV\'s HDMI inputs.'),
          h('p', {}, 'The names you set here are saved for this TV and will carry over to the launcher.'))),
        gridEl));
      draw();
      store.on('device', draw);
    },
    refresh: () => draw()
  };
}
