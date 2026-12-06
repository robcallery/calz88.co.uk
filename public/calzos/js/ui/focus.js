/**
 * Remote-control focus engine (spatial navigation).
 *
 * - Arrow keys move to the nearest focusable element in that direction
 *   within the top-most layer (a dialog, menu or the main screen).
 * - [data-nav-group] remembers its last focused child, so going back into the
 *   sidebar or a grid returns you to where you were.
 * - OK/Enter: short press = select (click); hold ≈0.6s = options (long-press).
 * - Back: Escape, Backspace (outside text fields), BrowserBack/GoBack and the
 *   common TV back key codes. Menu: ContextMenu key, Shift+F10 or "O".
 * - Mouse/touch: hovering with a mouse moves focus, so pointer and remote
 *   users see the same highlight.
 */

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"], [data-focus]';
const BACK_CODES = new Set([461, 10009, 166]); // LG webOS, Tizen, BrowserBack
const LONG_PRESS_MS = 600;

const layers = [];          // stack of { el, onBack }
let interceptor = null;     // fn(e, action) -> true if handled (e.g. reorder mode)
let backHandler = () => false;
let menuHandler = () => false;
let enterTimer = null;
let enterTarget = null;
let longFired = false;

export const focus = {
  init({ root, onBack, onMenu }) {
    this.root = root;
    backHandler = onBack;
    menuHandler = onMenu;
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', () => document.body.classList.add('using-pointer'), { passive: true });
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('focusin', onFocusIn);
    setupTouchLongPress();
  },

  scope() { return layers.length ? layers[layers.length - 1].el : this.root; },
  pushLayer(el, opts = {}) { layers.push({ el, ...opts }); },
  popLayer(el) {
    const i = layers.findIndex(l => l.el === el);
    if (i >= 0) layers.splice(i, 1);
  },
  hasLayers() { return layers.length > 0; },
  setInterceptor(fn) { interceptor = fn; },

  /** Focus an element without the browser jumping the page. */
  set(el, { scroll = true } = {}) {
    if (!el) return false;
    el.focus({ preventScroll: true });
    if (scroll) reveal(el);
    return document.activeElement === el;
  },

  /** Focus the first sensible element inside a container. */
  first(container = this.scope()) {
    const pref = container.querySelector('[data-autofocus]');
    const el = (pref && isVisible(pref) ? pref : null) || focusables(container)[0];
    return this.set(el);
  },

  focusables,
  move,
  reveal
};

function isVisible(el) {
  if (el.closest('[hidden], [inert]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
}

function focusables(container = focus.scope()) {
  return [...container.querySelectorAll(FOCUSABLE)].filter(el => {
    if (el.tabIndex < 0 && !el.hasAttribute('data-focus')) return false;
    if (el.hasAttribute('data-nofocus')) return false;
    // Elements inside another open layer are not part of the main screen
    if (container === focus.root && el.closest('.layer')) return false;
    return isVisible(el);
  });
}

function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
}

/** Score candidates in a direction; lower is better. */
function best(from, dir, candidates) {
  const a = rectOf(from);
  let bestEl = null, bestScore = Infinity;
  for (const el of candidates) {
    if (el === from) continue;
    const b = rectOf(el);
    let main, cross, overlap;
    switch (dir) {
      case 'right': if (b.l < a.r - 4 && b.cx <= a.cx + 1) continue; main = Math.max(0, b.l - a.r); cross = Math.abs(b.cy - a.cy); overlap = Math.min(a.b, b.b) - Math.max(a.t, b.t); break;
      case 'left': if (b.r > a.l + 4 && b.cx >= a.cx - 1) continue; main = Math.max(0, a.l - b.r); cross = Math.abs(b.cy - a.cy); overlap = Math.min(a.b, b.b) - Math.max(a.t, b.t); break;
      case 'down': if (b.t < a.b - 4 && b.cy <= a.cy + 1) continue; main = Math.max(0, b.t - a.b); cross = Math.abs(b.cx - a.cx); overlap = Math.min(a.r, b.r) - Math.max(a.l, b.l); break;
      case 'up': if (b.b > a.t + 4 && b.cy >= a.cy - 1) continue; main = Math.max(0, a.t - b.b); cross = Math.abs(b.cx - a.cx); overlap = Math.min(a.r, b.r) - Math.max(a.l, b.l); break;
    }
    // Strongly prefer elements that line up with the current one
    const aligned = overlap > 0;
    const score = main + cross * (aligned ? 0.3 : 2.2) + (aligned ? 0 : 400);
    if (score < bestScore) { bestScore = score; bestEl = el; }
  }
  return bestEl;
}

function move(dir) {
  const scope = focus.scope();
  const cur = document.activeElement;
  const list = focusables(scope);
  if (!cur || cur === document.body || !scope.contains(cur)) { focus.first(scope); return true; }

  // Grids/rows can declare wrap-free linear behaviour for left/right
  let target = best(cur, dir, list);
  if (!target) return false;

  // Group memory: entering a group from outside goes to its remembered child
  const g = target.closest('[data-nav-group]');
  if (g && !g.contains(cur)) {
    if (g.hasAttribute('data-nav-entry')) {
      // Enter at the top-most visible control (e.g. a settings panel)
      const inView = list.filter(el => g.contains(el)).filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
      inView.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      if (inView[0]) target = inView[0];
    } else if (g._navLast && g.contains(g._navLast) && isVisible(g._navLast) && !g.hasAttribute('data-nav-nomemory')) {
      target = g._navLast;
    }
  }
  focus.set(target);
  return true;
}

function reveal(el) {
  if (el.closest('[data-scroll-top]') && el.closest('.scroller')) {
    el.closest('.scroller').scrollTo({ top: 0, behavior: smooth() });
    return;
  }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth() });
}

const smooth = () => (document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth');

function onFocusIn(e) {
  const g = e.target.closest?.('[data-nav-group]');
  if (g) g._navLast = e.target;
}

function isTextField(el) {
  return el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type)));
}

function keyAction(e) {
  const k = e.key;
  if (k === 'ArrowUp' || k === 'Up') return 'up';
  if (k === 'ArrowDown' || k === 'Down') return 'down';
  if (k === 'ArrowLeft' || k === 'Left') return 'left';
  if (k === 'ArrowRight' || k === 'Right') return 'right';
  if (k === 'Enter' || k === 'Select' || e.keyCode === 23) return 'enter';
  if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || BACK_CODES.has(e.keyCode)) return 'back';
  if (k === 'Backspace') return 'backspace';
  if (k === 'ContextMenu' || (k === 'F10' && e.shiftKey) || e.keyCode === 82 && !e.key) return 'menu';
  if ((k === 'o' || k === 'O') && !e.ctrlKey && !e.metaKey && !e.altKey) return 'menu-key';
  return null;
}

function onKeyDown(e) {
  let action = keyAction(e);
  if (!action) return;
  document.body.classList.remove('using-pointer');
  const el = document.activeElement;
  const inText = isTextField(el);

  if (action === 'backspace') { if (inText) return; action = 'back'; }
  if (action === 'menu-key') { if (inText) return; action = 'menu'; }

  if (interceptor && interceptor(e, action)) { e.preventDefault(); return; }
  // Element-level handlers (e.g. the hero banner uses left/right to change slide)
  if (el && typeof el._onNav === 'function' && el._onNav(action, e)) { e.preventDefault(); return; }

  if (inText) {
    // Let the caret move inside text; only leave the field at its edges
    if (action === 'left' && !(el.selectionStart === 0 && el.selectionEnd === 0)) return;
    if (action === 'right' && !(el.selectionStart === el.value.length)) return;
    if (el.tagName === 'TEXTAREA' && (action === 'up' || action === 'down')) return;
    if (action === 'enter') return;
  }

  switch (action) {
    case 'up': case 'down': case 'left': case 'right':
      if (el && el.tagName === 'SELECT' && (action === 'up' || action === 'down')) return;
      e.preventDefault();
      move(action);
      return;
    case 'enter': {
      if (!el || el === document.body) { e.preventDefault(); focus.first(); return; }
      e.preventDefault();
      if (e.repeat) return;
      enterTarget = el;
      longFired = false;
      clearTimeout(enterTimer);
      if (el.hasAttribute('data-longpress')) {
        enterTimer = setTimeout(() => {
          longFired = true;
          el.classList.remove('pressing');
          el.dispatchEvent(new CustomEvent('longpress', { bubbles: true }));
        }, LONG_PRESS_MS);
        el.classList.add('pressing');
      } else {
        activate(el);
        enterTarget = null;
      }
      return;
    }
    case 'back':
      e.preventDefault();
      backHandler();
      return;
    case 'menu':
      e.preventDefault();
      if (el && el.hasAttribute('data-longpress')) el.dispatchEvent(new CustomEvent('longpress', { bubbles: true }));
      else menuHandler(el);
      return;
  }
}

function onKeyUp(e) {
  if (keyAction(e) !== 'enter' || !enterTarget) return;
  clearTimeout(enterTimer);
  const el = enterTarget;
  enterTarget = null;
  el.classList.remove('pressing');
  if (!longFired) activate(el);
}

function activate(el) {
  if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) { el.click(); return; }
  if (el.tagName === 'SELECT') return;
  el.click();
}

let lastMove = 0;
function onPointerMove(e) {
  if (e.pointerType !== 'mouse') return;
  const now = performance.now();
  if (now - lastMove < 30) return;
  lastMove = now;
  document.body.classList.add('using-pointer');
  const t = e.target.closest?.(FOCUSABLE);
  if (!t || t === document.activeElement || isTextField(document.activeElement) || isTextField(t)) return;
  if (!focus.scope().contains(t)) return;
  if (t.closest('[data-hover-nofocus]')) return;
  t.focus({ preventScroll: true });
}

function onContextMenu(e) {
  const t = e.target.closest?.('[data-longpress]');
  if (!t) return;
  e.preventDefault();
  t.focus({ preventScroll: true });
  t.dispatchEvent(new CustomEvent('longpress', { bubbles: true }));
}

/** Touch: press and hold a tile to open its options. */
function setupTouchLongPress() {
  let timer = null, start = null, target = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    target = e.target.closest?.('[data-longpress]');
    if (!target) return;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      target.dataset.suppressClick = '1';
      target.dispatchEvent(new CustomEvent('longpress', { bubbles: true }));
    }, LONG_PRESS_MS);
  }, { passive: true });
  const cancel = () => { clearTimeout(timer); timer = null; };
  document.addEventListener('pointermove', e => {
    if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  }, { passive: true });
  document.addEventListener('pointerup', cancel, { passive: true });
  document.addEventListener('pointercancel', cancel, { passive: true });
  document.addEventListener('click', e => {
    const t = e.target.closest?.('[data-suppress-click]');
    if (t) { e.preventDefault(); e.stopPropagation(); delete t.dataset.suppressClick; }
  }, true);
}
