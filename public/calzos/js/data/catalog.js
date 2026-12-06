/**
 * App catalogue.
 *
 * Each entry describes one service that can sit on the home screen.
 *
 *   web      Where the app opens in the browser build (null = no web player).
 *   native   Android TV / Fire OS package name the future launcher would try
 *            to start. These are candidate IDs: confirm them on each device
 *            with `adb shell pm list packages` before relying on them.
 *   tile     Visual treatment. Tiles use brand colours and the service name
 *            set in type. No logo artwork is bundled. Users can attach their
 *            own tile image in the app's options if they want the real logo.
 *
 * Wordmark styles (tile.mark) map to CSS classes in calzos.css:
 *   condensed | rounded | lower | spaced | heavy | plain | numeral
 */

export const CATALOG = [
  {
    id: 'netflix', name: 'Netflix', category: 'Streaming',
    web: 'https://www.netflix.com/browse',
    native: { android: 'com.netflix.ninja', fire: 'com.netflix.ninja' },
    tile: { bg: '#e50914', bg2: '#b20710', fg: '#ffffff', mark: 'condensed', text: 'NETFLIX' }
  },
  {
    id: 'disneyplus', name: 'Disney+', category: 'Streaming',
    web: 'https://www.disneyplus.com/',
    native: { android: 'com.disney.disneyplus', fire: 'com.disney.disneyplus' },
    tile: { bg: '#0e2e7a', bg2: '#1a5fb4', fg: '#ffffff', mark: 'rounded', text: 'Disney+' }
  },
  {
    id: 'primevideo', name: 'Prime Video', category: 'Streaming',
    web: 'https://www.primevideo.com/',
    native: { android: 'com.amazon.amazonvideo.livingroom', fire: 'com.amazon.firebat' },
    tile: { bg: '#1399ff', bg2: '#0a6fd1', fg: '#ffffff', mark: 'lower', text: 'prime video' }
  },
  {
    id: 'youtube', name: 'YouTube', category: 'Video',
    web: 'https://www.youtube.com/',
    native: { android: 'com.google.android.youtube.tv', fire: 'com.amazon.firetv.youtube' },
    tile: { bg: '#ffffff', bg2: '#ececec', fg: '#ff0033', mark: 'heavy', text: 'YouTube' }
  },
  {
    id: 'iplayer', name: 'BBC iPlayer', category: 'UK TV',
    web: 'https://www.bbc.co.uk/iplayer',
    native: { android: 'uk.co.bbc.iplayer', fire: 'uk.co.bbc.iplayer' },
    tile: { bg: '#f54997', bg2: '#c2177a', fg: '#ffffff', mark: 'plain', text: 'BBC iPlayer' }
  },
  {
    id: 'itvx', name: 'ITVX', category: 'UK TV',
    web: 'https://www.itv.com/',
    native: { android: 'air.ITVMobilePlayer', fire: 'air.ITVMobilePlayer' },
    tile: { bg: '#101010', bg2: '#262626', fg: '#dfff4f', mark: 'heavy', text: 'ITVX' }
  },
  {
    id: 'channel4', name: 'Channel 4', category: 'UK TV',
    web: 'https://www.channel4.com/',
    native: { android: 'com.channel4.ondemand', fire: 'com.channel4.ondemand' },
    tile: { bg: '#262a33', bg2: '#11131a', fg: '#ffffff', mark: 'plain', text: 'Channel 4' }
  },
  {
    id: 'appletv', name: 'Apple TV', category: 'Streaming',
    web: 'https://tv.apple.com/',
    native: { android: 'com.apple.atve.androidtv.appletv', fire: 'com.apple.atve.amazon.appletv' },
    tile: { bg: '#0b0b0d', bg2: '#2a2a2e', fg: '#ffffff', mark: 'plain', text: 'Apple TV' }
  },
  {
    id: 'now', name: 'NOW', category: 'Streaming',
    web: 'https://www.nowtv.com/',
    native: { android: 'com.nowtv.player', fire: 'com.nowtv.player' },
    tile: { bg: '#0b1b2e', bg2: '#00a0a0', fg: '#ffffff', mark: 'heavy', text: 'NOW' }
  },
  {
    id: 'plex', name: 'Plex', category: 'Media',
    web: 'https://app.plex.tv/',
    native: { android: 'com.plexapp.android', fire: 'com.plexapp.android' },
    tile: { bg: '#1f1f1f', bg2: '#2d2d2d', fg: '#e5a00d', mark: 'lower', text: 'plex' }
  },
  {
    id: 'spotify', name: 'Spotify', category: 'Music',
    web: 'https://open.spotify.com/',
    native: { android: 'com.spotify.tv.android', fire: 'com.spotify.tv.android' },
    tile: { bg: '#1ed760', bg2: '#169c46', fg: '#0b0b0b', mark: 'rounded', text: 'Spotify' }
  },

  // Extra apps available from Add Apps (not on the home screen by default)
  {
    id: 'my5', name: '5', category: 'UK TV',
    web: 'https://www.channel5.com/',
    native: { android: 'com.channel5.my5', fire: 'com.channel5.my5' },
    tile: { bg: '#4b2bd6', bg2: '#2a1494', fg: '#ffffff', mark: 'numeral', text: '5' }
  },
  {
    id: 'uktvplay', name: 'U', category: 'UK TV',
    web: 'https://u.co.uk/',
    native: { android: 'uk.co.uktv.dave', fire: 'uk.co.uktv.dave' },
    tile: { bg: '#111111', bg2: '#333333', fg: '#ffffff', mark: 'heavy', text: 'U' }
  },
  {
    id: 'bbcsounds', name: 'BBC Sounds', category: 'Music',
    web: 'https://www.bbc.co.uk/sounds',
    native: { android: 'com.bbc.sounds', fire: 'com.bbc.sounds' },
    tile: { bg: '#ff4900', bg2: '#d43a00', fg: '#ffffff', mark: 'plain', text: 'BBC Sounds' }
  },
  {
    id: 'globalplayer', name: 'Global Player', category: 'Music',
    web: 'https://www.globalplayer.com/',
    native: { android: 'com.thisisglobal.player', fire: 'com.thisisglobal.player' },
    tile: { bg: '#111111', bg2: '#2b2b2b', fg: '#ffffff', mark: 'lower', text: 'global player' }
  },
  {
    id: 'paramountplus', name: 'Paramount+', category: 'Streaming',
    web: 'https://www.paramountplus.com/',
    native: { android: 'com.cbs.ca', fire: 'com.cbs.ott' },
    tile: { bg: '#0064ff', bg2: '#0041b8', fg: '#ffffff', mark: 'plain', text: 'Paramount+' }
  },
  {
    id: 'hbomax', name: 'HBO Max', category: 'Streaming',
    web: 'https://www.hbomax.com/gb',
    native: { android: 'com.wbd.stream', fire: 'com.wbd.stream' },
    tile: { bg: '#0a0a12', bg2: '#2b1cc7', fg: '#ffffff', mark: 'heavy', text: 'HBO Max' }
  },
  {
    id: 'discoveryplus', name: 'discovery+', category: 'Streaming',
    web: 'https://www.discoveryplus.com/gb',
    native: { android: 'com.discovery.discoveryplus.androidtv', fire: 'com.discovery.discoveryplus.firetv' },
    tile: { bg: '#0a3dff', bg2: '#0026a8', fg: '#ffffff', mark: 'lower', text: 'discovery+' }
  },
  {
    id: 'twitch', name: 'Twitch', category: 'Video',
    web: 'https://www.twitch.tv/',
    native: { android: 'tv.twitch.android.app', fire: 'tv.twitch.android.viewer' },
    tile: { bg: '#9146ff', bg2: '#6a1fd6', fg: '#ffffff', mark: 'heavy', text: 'Twitch' }
  },
  {
    id: 'crunchyroll', name: 'Crunchyroll', category: 'Streaming',
    web: 'https://www.crunchyroll.com/',
    native: { android: 'com.crunchyroll.crunchyroid', fire: 'com.crunchyroll.crunchyroid' },
    tile: { bg: '#ff640a', bg2: '#d14a00', fg: '#ffffff', mark: 'rounded', text: 'Crunchyroll' }
  },
  {
    id: 'dazn', name: 'DAZN', category: 'Sport',
    web: 'https://www.dazn.com/',
    native: { android: 'com.dazn', fire: 'com.dazn' },
    tile: { bg: '#0c161c', bg2: '#1b2a33', fg: '#f7ff1a', mark: 'heavy', text: 'DAZN' }
  },
  {
    id: 'amazonmusic', name: 'Amazon Music', category: 'Music',
    web: 'https://music.amazon.co.uk/',
    native: { android: 'com.amazon.music.tv', fire: 'com.amazon.bueller.music' },
    tile: { bg: '#0b2f3a', bg2: '#25d1da', fg: '#ffffff', mark: 'lower', text: 'amazon music' }
  },
  {
    id: 'applemusic', name: 'Apple Music', category: 'Music',
    web: 'https://music.apple.com/',
    native: { android: 'com.apple.android.music', fire: null },
    tile: { bg: '#fa2d48', bg2: '#c2142d', fg: '#ffffff', mark: 'plain', text: 'Apple Music' }
  },
  {
    id: 'kodi', name: 'Kodi', category: 'Media',
    web: null,
    native: { android: 'org.xbmc.kodi', fire: 'org.xbmc.kodi' },
    tile: { bg: '#17b2e7', bg2: '#0d7fa8', fg: '#ffffff', mark: 'heavy', text: 'Kodi' }
  },
  {
    id: 'vlc', name: 'VLC', category: 'Media',
    web: null,
    native: { android: 'org.videolan.vlc', fire: 'org.videolan.vlc' },
    tile: { bg: '#ff8800', bg2: '#d45f00', fg: '#ffffff', mark: 'heavy', text: 'VLC' }
  }
];

/** Apps placed on a brand-new profile's home screen, in order. */
export const DEFAULT_HOME = [
  // UK TV first
  'iplayer', 'itvx', 'channel4', 'my5',
  // Streaming
  'now', 'netflix', 'disneyplus', 'primevideo', 'appletv', 'paramountplus', 'discoveryplus',
  // Video & audio
  'youtube', 'bbcsounds', 'applemusic', 'globalplayer'
];

export const catalogById = new Map(CATALOG.map(a => [a.id, a]));

export const DEFAULT_INPUTS = [
  { id: 'hdmi1', name: 'HDMI 1', label: '' },
  { id: 'hdmi2', name: 'HDMI 2', label: '' },
  { id: 'hdmi3', name: 'HDMI 3', label: '' },
  { id: 'hdmi4', name: 'HDMI 4', label: '' }
];
