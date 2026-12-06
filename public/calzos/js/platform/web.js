/** Browser implementation: everything a normal web page can honestly do. */
export const WebPlatform = {
  id: 'web',
  label: 'Web browser',
  capabilities: {
    launchNative: false,     // a web page cannot start installed TV apps
    listInstalledApps: false,
    switchInputs: false,     // HDMI/CEC control needs the TV's system APIs
    systemSettings: false,
    liveTuner: false,
    fullscreen: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
    networkInfo: 'connection' in navigator
  },

  /** Open a web destination. openIn: 'tab' | 'same' */
  openUrl(url, openIn = 'tab') {
    if (openIn === 'same') { window.location.href = url; return true; }
    const w = window.open(url, '_blank', 'noopener');
    if (!w) { window.location.href = url; }
    return true;
  },

  async launchApp() { return { ok: false, reason: 'native-unavailable' }; },
  async installedApps() { return []; },
  async switchInput() { return { ok: false, reason: 'native-unavailable' }; },
  async openSystemSettings() { return { ok: false, reason: 'native-unavailable' }; },

  async enterFullscreen() {
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      return true;
    } catch { return false; }
  },
  async exitFullscreen() {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch { /* ignore */ }
  },
  isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
};
