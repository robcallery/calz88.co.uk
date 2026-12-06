/** Profile picker ("Who's watching?"), new-profile flow and first-run setup. */
import { h, icon, initials } from '../core/util.js';
import { store } from '../core/store.js';
import { PROFILE_COLOURS } from '../core/defaults.js';
import { sheet, form, toast, closeLayer } from '../ui/layers.js';
import { focus } from '../ui/focus.js';

export function openProfilePicker() {
  const active = store.state.activeProfileId;
  let s;
  const body = h('div', { class: 'who' },
    h('h2', { class: 'who-title' }, 'Who\'s watching?'),
    h('div', { class: 'who-row', 'data-nav-group': 'who' },
      store.profiles().map(p => h('button', {
        class: 'who-card', type: 'button', 'data-autofocus': p.id === active ? '' : null,
        onclick: () => { closeLayer(s.el); if (p.id !== active) { store.switchProfile(p.id); toast(`Hello, ${p.name}`); } }
      }, h('span', { class: 'avatar', vars: { '--av': p.color } }, initials(p.name)), h('span', { class: 'who-name' }, p.name))),
      h('button', { class: 'who-card who-add', type: 'button', onclick: () => { closeLayer(s.el); setTimeout(createProfileFlow, 200); } },
        h('span', { class: 'avatar' }, icon('plus')), h('span', { class: 'who-name' }, 'Add profile'))),
    h('p', { class: 'muted' }, 'Each profile has its own apps, layout, banner, widgets and look. Manage profiles in Settings › Profiles.'));
  s = sheet({ title: 'Profiles', body });
  requestAnimationFrame(() => focus.set(body.querySelector('[data-autofocus]') || body.querySelector('.who-card')));
}

export async function createProfileFlow() {
  const v = await form({
    title: 'Add a profile', icon: 'user', submitLabel: 'Create profile',
    text: 'A new profile starts with the standard apps. You can change everything afterwards.',
    fields: [{ name: 'name', label: 'Name', placeholder: 'e.g. Sam', required: true, maxlength: 24 }]
  });
  if (!v) return;
  const used = new Set(store.profiles().map(p => p.color));
  const color = PROFILE_COLOURS.find(c => !used.has(c)) || PROFILE_COLOURS[store.profiles().length % PROFILE_COLOURS.length];
  const p = store.addProfile({ name: v.name, color });
  store.switchProfile(p.id);
  toast(`Profile ${p.name} created`);
}

/** First run: no profiles yet. Resolves once one exists. */
export function onboarding() {
  return new Promise(resolve => {
    const name = h('input', { class: 'input', type: 'text', placeholder: 'Your name', maxlength: 24, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Profile name' });
    const err = h('p', { class: 'form-error', role: 'alert' });
    const finish = (n) => {
      store.addProfile({ name: n, color: PROFILE_COLOURS[0] });
      el.remove();
      resolve();
    };
    const go = (e) => {
      e?.preventDefault();
      const n = name.value.trim();
      if (!n) { err.textContent = 'Enter a name, or choose "Continue as Guest".'; name.focus(); return; }
      finish(n);
    };
    const el = h('div', { class: 'onboard layer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ob-title' },
      h('div', { class: 'onboard-card' },
        h('p', { class: 'onboard-brand', id: 'ob-title' }, 'Welcome to Calz', h('strong', {}, 'OS')),
        h('p', { class: 'page-lede' }, 'A clean, advert-free home screen for your TV. Create a profile to begin. Everything is saved on this TV only.'),
        h('form', { class: 'form', onsubmit: go },
          h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Profile name'), name),
          err,
          h('div', { class: 'dialog-actions' },
            h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => finish('Guest') }, 'Continue as Guest'),
            h('button', { class: 'btn btn-primary', type: 'submit' }, 'Get started', icon('chevron'))))));
    document.body.append(el);
    focus.pushLayer(el);
    const done = resolve;
    resolve = () => { focus.popLayer(el); done(); };
    requestAnimationFrame(() => focus.set(name));
  });
}
