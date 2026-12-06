/**
 * Native bridge contract for the future Android TV / Fire OS launcher.
 *
 * The planned wrapper is a small Android app (Leanback launcher activity with
 * a WebView) that loads CalzOS and exposes `window.CalzOSNative` through
 * `addJavascriptInterface`. Android's JS bridge only passes strings, so every
 * method takes and returns JSON strings. Nothing in this file runs on the
 * website: it is only used when the bridge exists.
 *
 *   CalzOSNative.version()                     -> "1"
 *   CalzOSNative.capabilities()                -> '{"launchNative":true,"switchInputs":false,...}'
 *   CalzOSNative.installedApps()               -> '[{"package":"com.netflix.ninja","label":"Netflix","banner":"data:image/png;base64,..."}]'
 *   CalzOSNative.launchApp(pkg)                -> '{"ok":true}' | '{"ok":false,"reason":"not-installed"}'
 *   CalzOSNative.openUrl(url)                  -> '{"ok":true}'
 *   CalzOSNative.switchInput(inputId)          -> '{"ok":false,"reason":"unsupported"}'   (TvInputManager / vendor APIs)
 *   CalzOSNative.openSystemSettings(section)   -> '{"ok":true}'
 */
import { WebPlatform } from './web.js';

export function hasNativeBridge() {
  return typeof window.CalzOSNative === 'object' && window.CalzOSNative !== null;
}

function call(method, ...args) {
  try {
    const fn = window.CalzOSNative?.[method];
    if (typeof fn !== 'function') return { ok: false, reason: 'missing-method' };
    const raw = fn.apply(window.CalzOSNative, args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))));
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
}

export const NativePlatform = {
  ...WebPlatform,
  id: 'native',
  label: 'CalzOS launcher',
  get capabilities() {
    const caps = call('capabilities');
    return { ...WebPlatform.capabilities, ...(caps && typeof caps === 'object' ? caps : {}) };
  },
  openUrl(url) { const r = call('openUrl', url); return r?.ok !== false || WebPlatform.openUrl(url); },
  async launchApp(pkg) { return call('launchApp', pkg); },
  async installedApps() { const r = call('installedApps'); return Array.isArray(r) ? r : []; },
  async switchInput(id) { return call('switchInput', id); },
  async openSystemSettings(section = '') { return call('openSystemSettings', section); }
};
