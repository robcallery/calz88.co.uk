/** Dialogs, option menus and toasts: every overlay is a focus layer that Back closes. */
import { h, icon } from '../core/util.js';
import { focus } from './focus.js';

const host = () => document.getElementById('layers');
const open = [];

function mount({ el, panel, onClose, returnTo }) {
  const entry = { el, onClose, returnTo: returnTo || document.activeElement };
  open.push(entry);
  host().append(el);
  focus.pushLayer(el);
  document.getElementById('app').setAttribute('aria-hidden', 'true');
  requestAnimationFrame(() => { el.classList.add('is-open'); });
  return entry;
}

export function closeTop() {
  const entry = open.pop();
  if (!entry) return false;
  finish(entry);
  return true;
}

export function closeLayer(el) {
  const i = open.findIndex(o => o.el === el);
  if (i < 0) return;
  const [entry] = open.splice(i, 1);
  finish(entry);
}

function finish(entry) {
  focus.popLayer(entry.el);
  entry.el.classList.remove('is-open');
  entry.el.classList.add('is-closing');
  setTimeout(() => entry.el.remove(), 180);
  if (!open.length) document.getElementById('app').removeAttribute('aria-hidden');
  entry.onClose?.();
  const back = entry.returnTo;
  if (back && document.contains(back) && !back.closest('[hidden]')) focus.set(back);
  else if (open.length) focus.first(open[open.length - 1].el);
  else focus.first(document.querySelector('.view.is-active') || focus.root);
}

export const anyOpen = () => open.length > 0;

/**
 * Modal dialog.
 *   title, text (string), body (Node), actions [{ label, kind: 'primary'|'danger'|'ghost', onClick(close) -> false keeps open }]
 *   wide: bigger panel
 */
export function dialog({ title, text, body, actions = [{ label: 'Close', kind: 'primary' }], wide = false, className = '', onClose, icon: ic }) {
  const titleId = 'dlg-' + Math.random().toString(36).slice(2, 8);
  let entry;
  const close = () => closeLayer(entry.el);
  const btns = actions.map(a => h('button', {
    class: `btn ${a.kind ? 'btn-' + a.kind : ''}`, type: 'button',
    'data-autofocus': a.autofocus || (a.kind === 'primary' && !actions.some(x => x.autofocus)) ? '' : null,
    onclick: async () => {
      const r = a.onClick ? await a.onClick(close) : undefined;
      if (r !== false) close();
    }
  }, a.icon ? icon(a.icon) : null, a.label));
  const panel = h('div', { class: `dialog ${wide ? 'dialog-wide' : ''} ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    h('div', { class: 'dialog-head' },
      ic ? h('span', { class: 'dialog-icon' }, icon(ic)) : null,
      h('h2', { id: titleId, class: 'dialog-title' }, title)),
    text ? h('p', { class: 'dialog-text' }, text) : null,
    body ? h('div', { class: 'dialog-body' }, body) : null,
    btns.length ? h('div', { class: 'dialog-actions' }, btns) : null
  );
  const el = h('div', { class: 'layer layer-dialog' }, h('div', { class: 'scrim', onclick: () => close() }), panel);
  entry = mount({ el, panel, onClose });
  requestAnimationFrame(() => {
    const auto = panel.querySelector('[data-autofocus]');
    focus.set(auto || focus.focusables(panel)[0]);
  });
  return { close, el, panel };
}

export function confirm({ title, text, confirmLabel = 'Confirm', danger = false, icon: ic }) {
  return new Promise(resolve => {
    let decided = false;
    dialog({
      title, text, icon: ic,
      onClose: () => { if (!decided) resolve(false); },
      actions: [
        { label: 'Cancel', kind: 'ghost', autofocus: danger, onClick: () => { decided = true; resolve(false); } },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: () => { decided = true; resolve(true); } }
      ]
    });
  });
}

/**
 * Form dialog. fields: [{ name, label, value, placeholder, type, hint, required, validate(v) -> error|null }]
 * Resolves with { name: value } or null.
 */
export function form({ title, text, fields, submitLabel = 'Save', icon: ic }) {
  return new Promise(resolve => {
    let done = false;
    const inputs = {};
    const err = h('p', { class: 'form-error', role: 'alert' });
    const body = h('form', { class: 'form', novalidate: true, onsubmit: e => { e.preventDefault(); submit(); } },
      fields.map(f => {
        const id = 'f-' + f.name + Math.random().toString(36).slice(2, 6);
        const input = h(f.type === 'textarea' ? 'textarea' : 'input', {
          id, name: f.name, class: 'input', type: f.type && f.type !== 'textarea' ? f.type : 'text',
          placeholder: f.placeholder || '', autocomplete: 'off', spellcheck: 'false',
          maxlength: f.maxlength || 300, rows: f.type === 'textarea' ? 6 : null
        });
        input.value = f.value ?? '';
        inputs[f.name] = input;
        return h('label', { class: 'field', for: id },
          h('span', { class: 'field-label' }, f.label),
          input,
          f.hint ? h('span', { class: 'field-hint' }, f.hint) : null);
      }),
      err,
      h('button', { type: 'submit', class: 'visually-hidden', tabindex: '-1' }, 'Submit')
    );
    let d;
    function submit() {
      const values = {};
      for (const f of fields) {
        const v = inputs[f.name].value.trim();
        if (f.required && !v) { err.textContent = `${f.label} is required.`; focus.set(inputs[f.name]); return false; }
        const msg = f.validate?.(v);
        if (msg) { err.textContent = msg; focus.set(inputs[f.name]); return false; }
        values[f.name] = v;
      }
      done = true;
      resolve(values);
      d.close();
      return false;
    }
    d = dialog({
      title, text, body, icon: ic,
      onClose: () => { if (!done) resolve(null); },
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        { label: submitLabel, kind: 'primary', onClick: () => submit() }
      ]
    });
    requestAnimationFrame(() => focus.set(inputs[fields[0].name]));
  });
}

/**
 * Options menu anchored to an element.
 * items: [{ label, icon, onClick, danger, disabled, hint }] or 'sep'
 */
export function menu(anchor, items, { title } = {}) {
  let entry;
  const close = () => closeLayer(entry.el);
  const list = h('div', { class: 'menu', role: 'menu', 'aria-label': title || 'Options' },
    title ? h('div', { class: 'menu-title' }, title) : null,
    items.filter(Boolean).map(it => it === 'sep'
      ? h('div', { class: 'menu-sep', role: 'separator' })
      : h('button', {
        class: `menu-item ${it.danger ? 'is-danger' : ''}`, type: 'button', role: 'menuitem',
        disabled: it.disabled || null,
        onclick: () => { close(); setTimeout(() => it.onClick?.(), 10); }
      }, it.icon ? icon(it.icon) : h('span', { class: 'ic' }), h('span', { class: 'menu-label' }, it.label), it.hint ? h('span', { class: 'menu-hint' }, it.hint) : null))
  );
  const el = h('div', { class: 'layer layer-menu' }, h('div', { class: 'scrim scrim-light', onclick: () => close() }), list);
  entry = mount({ el, returnTo: anchor });
  // Position next to the anchor, kept on-screen
  const r = anchor.getBoundingClientRect();
  requestAnimationFrame(() => {
    const m = list.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight, pad = 16;
    let x = r.right + 12, y = r.top;
    if (x + m.width > vw - pad) x = r.left - m.width - 12;
    if (x < pad) x = Math.max(pad, Math.min(vw - m.width - pad, r.left));
    if (y + m.height > vh - pad) y = Math.max(pad, vh - m.height - pad);
    list.style.setProperty('--x', `${Math.round(x)}px`);
    list.style.setProperty('--y', `${Math.round(y)}px`);
    list.classList.add('is-placed');
    focus.first(list);
  });
  return { close };
}

/** A full-screen sheet (used for folders, profile picker, calendar). */
export function sheet({ title, body, className = '', onClose, actions = [] }) {
  let entry;
  const close = () => closeLayer(entry.el);
  const panel = h('div', { class: `sheet ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' },
      h('h2', { class: 'sheet-title' }, title),
      h('div', { class: 'sheet-actions' },
        actions.map(a => h('button', { class: `btn ${a.kind ? 'btn-' + a.kind : 'btn-ghost'}`, type: 'button', onclick: () => a.onClick(close) }, a.icon ? icon(a.icon) : null, a.label)),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => close() }, icon('back'), 'Back'))),
    h('div', { class: 'sheet-body' }, body));
  const el = h('div', { class: 'layer layer-sheet' }, h('div', { class: 'scrim', onclick: () => close() }), panel);
  entry = mount({ el, onClose });
  requestAnimationFrame(() => focus.first(panel.querySelector('.sheet-body')) || focus.first(panel));
  return { close, el, panel };
}

let toastTimer;
export function toast(msg, { kind = 'info', ms = 3200 } = {}) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.dataset.kind = kind;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), ms);
}
