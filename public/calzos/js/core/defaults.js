import { DEFAULT_HOME, DEFAULT_INPUTS } from '../data/catalog.js';
import { defaultLineup } from '../data/channels.js';
import { uid } from './util.js';

export const SCHEMA_VERSION = 1;

export const ACCENTS = [
  { id: 'cyan', name: 'Calz cyan', value: '#22d3ee' },
  { id: 'white', name: 'White', value: '#f4f6f8' },
  { id: 'violet', name: 'Violet', value: '#a78bfa' },
  { id: 'amber', name: 'Amber', value: '#fbbf24' },
  { id: 'green', name: 'Green', value: '#4ade80' },
  { id: 'rose', name: 'Rose', value: '#fb7185' },
  { id: 'blue', name: 'Blue', value: '#60a5fa' },
  { id: 'leeds', name: 'White & gold', value: '#ffcd00' }
];

export const WALLPAPERS = [
  { id: 'charcoal', name: 'Charcoal' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'aurora', name: 'Aurora' },
  { id: 'ember', name: 'Ember' },
  { id: 'deepsea', name: 'Deep sea' },
  { id: 'graphite', name: 'Graphite' },
  { id: 'black', name: 'Pure black' }
];

export const PROFILE_COLOURS = ['#22d3ee', '#a78bfa', '#fbbf24', '#4ade80', '#fb7185', '#60a5fa', '#f97316', '#e5e7eb'];

export const HERO_ART = [
  { id: 'aurora', name: 'Aurora' },
  { id: 'horizon', name: 'Horizon' },
  { id: 'grid', name: 'Grid' },
  { id: 'dunes', name: 'Dunes' }
];

export function defaultSlides() {
  return [
    {
      id: uid('sl'), kind: 'art', art: 'aurora', enabled: true,
      eyebrow: 'CalzOS',
      title: 'Your TV, without the adverts',
      text: 'No sponsored rows, no promoted shows, no tracking. Everything on this screen is yours to change.',
      action: { label: 'Personalise', target: 'settings:appearance' }
    },
    {
      id: uid('sl'), kind: 'art', art: 'horizon', enabled: true,
      eyebrow: 'Hero banner',
      title: 'Make this space yours',
      text: 'Replace these slides with your own photos, artwork or a live info card, or switch the banner off entirely.',
      action: { label: 'Banner settings', target: 'settings:home' }
    },
    {
      id: uid('sl'), kind: 'info', art: 'dunes', enabled: true,
      eyebrow: 'Today',
      title: '', text: '',
      action: null
    },
    {
      id: uid('sl'), kind: 'art', art: 'grid', enabled: true,
      eyebrow: 'Your apps',
      title: 'Arrange it your way',
      text: 'Reorder tiles, pin favourites, make tiles wide, group apps into folders or add any website as a shortcut.',
      action: { label: 'Reorder apps', target: 'action:reorder' }
    }
  ];
}

export function defaultSettings() {
  return {
    theme: 'dark',
    accent: '#22d3ee',
    wallpaper: { kind: 'preset', value: 'charcoal' },
    dim: 0.45,
    motion: 'full',
    hero: { enabled: true, autoplay: true, interval: 8, slides: defaultSlides() },
    layout: 'grid',
    tileSize: 'm',
    showLabels: false,
    hints: true,
    clock: { show: true, h24: true, seconds: false, date: 'long' },
    widgets: {
      row: true,
      clock: { enabled: true },
      weather: { enabled: true, place: null, unit: 'c' },
      football: { enabled: true, teamId: '133635', teamName: 'Leeds United', apiKey: '123' },
      calendar: { enabled: true },
      network: { enabled: true }
    },
    web: { openIn: 'tab' },
    guide: { region: null, view: 'channels', source: '', filter: 'all', pkgDismissed: false, remind: 2, notify: false, homeRow: true }
  };
}

export function defaultHome() {
  return {
    items: DEFAULT_HOME.map(id => ({ kind: 'app', id })),
    pinned: [],
    hidden: [],
    wide: []
  };
}

export function newProfile({ name, color }) {
  const now = Date.now();
  return {
    id: uid('pr'),
    name: name.trim().slice(0, 24),
    color: color || PROFILE_COLOURS[0],
    createdAt: now,
    updatedAt: now,
    rev: 1,
    settings: defaultSettings(),
    home: defaultHome(),
    custom: {},      // id -> { id, name, url, color, kind: 'web' }
    tileArt: {},     // appId -> media ref ("media:<id>" or https URL)
    renamed: {},     // appId -> display name
    saved: [],       // { id, title, url, addedAt }
    channels: defaultLineup(),   // Live TV guide lineup
    lineupVersion: 4,
    homeVersion: 2,
    calendar: [],    // { id, title, date: 'YYYY-MM-DD', time: 'HH:MM' | '' }
    watchlist: [],   // TV programmes to watch, with reminders
    autoAdd: []      // { title } – every airing goes on the Watchlist
  };
}

export function newDevice() {
  return {
    id: uid('tv'),
    name: 'This TV',
    slot: null,           // 1–4 once assigned
    mode: 'shared',       // 'shared' = follow profile settings, 'custom' = this TV keeps its own copy
    inputs: DEFAULT_INPUTS.map(i => ({ ...i })),
    local: {},            // profileId -> { settings, home } when mode === 'custom'
    createdAt: Date.now()
  };
}

export function emptyState() {
  return {
    schema: SCHEMA_VERSION,
    device: newDevice(),
    activeProfileId: null,
    profiles: {},
    order: [],            // profile display order
    updatedAt: Date.now()
  };
}
