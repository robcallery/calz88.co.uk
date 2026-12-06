/**
 * Football fixtures and results from TheSportsDB (https://www.thesportsdb.com).
 * Default team: Leeds United (TheSportsDB team id 133635).
 * The free key ("123") is rate-limited and is not a live-score feed: results
 * appear after TheSportsDB updates them. A personal key can be set in Settings.
 */
import { store } from '../core/store.js';
import { createService, getJSON } from './service.js';

const cfg = () => store.settings?.widgets?.football;
const base = () => `https://www.thesportsdb.com/api/v1/json/${encodeURIComponent(cfg()?.apiKey || '123')}`;

function mapEvent(e) {
  const ts = e.strTimestamp ? Date.parse(e.strTimestamp.endsWith('Z') || /[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? e.strTimestamp : e.strTimestamp + 'Z') : Date.parse(`${e.dateEvent}T${e.strTime || '15:00:00'}Z`);
  return {
    id: e.idEvent,
    home: e.strHomeTeam, away: e.strAwayTeam,
    homeId: e.idHomeTeam, awayId: e.idAwayTeam,
    hs: e.intHomeScore != null && e.intHomeScore !== '' ? Number(e.intHomeScore) : null,
    as: e.intAwayScore != null && e.intAwayScore !== '' ? Number(e.intAwayScore) : null,
    ts: Number.isFinite(ts) ? ts : null,
    league: e.strLeague || '',
    venue: e.strVenue || '',
    status: e.strStatus || ''
  };
}

export const football = createService({
  name: 'football',
  source: 'TheSportsDB',
  ttl: 30 * 60_000,
  isEnabled: () => !!cfg()?.enabled,
  isConfigured: () => !!cfg()?.teamId,
  cacheKey: () => `${cfg()?.teamId}|${cfg()?.apiKey}`,
  async fetcher() {
    const id = encodeURIComponent(cfg().teamId);
    const [next, last] = await Promise.allSettled([
      getJSON(`${base()}/eventsnext.php?id=${id}`),
      getJSON(`${base()}/eventslast.php?id=${id}`)
    ]);
    if (next.status === 'rejected' && last.status === 'rejected') throw next.reason;
    const upcoming = (next.value?.events || []).map(mapEvent).filter(e => e.ts).sort((a, b) => a.ts - b.ts).slice(0, 3);
    const results = (last.value?.results || []).map(mapEvent).filter(e => e.hs != null).sort((a, b) => b.ts - a.ts).slice(0, 3);
    return { upcoming, results, teamId: cfg().teamId, partial: next.status === 'rejected' || last.status === 'rejected' };
  }
});

export async function searchTeams(q) {
  const j = await getJSON(`${base()}/searchteams.php?t=${encodeURIComponent(q)}`);
  return (j.teams || []).filter(t => (t.strSport || 'Soccer') === 'Soccer').map(t => ({ id: t.idTeam, name: t.strTeam, league: t.strLeague, country: t.strCountry }));
}

export function outcome(ev, teamId) {
  if (ev.hs == null || ev.as == null) return null;
  const mine = ev.homeId === teamId ? ev.hs : ev.as;
  const theirs = ev.homeId === teamId ? ev.as : ev.hs;
  return mine > theirs ? 'win' : mine < theirs ? 'loss' : 'draw';
}
