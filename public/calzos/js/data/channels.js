/**
 * Live TV lineup and TV guide mapping.
 *
 * Listings: Sky's public TV guide (awk.epgsky.com), read directly by each TV,
 * by default. Backup: Freeview-EPG (https://github.com/dp247/Freeview-EPG), a
 * free XMLTV file built twice a day from UK TV providers' own data.
 * Channel `epg` values are that file's channel ids. A value starting with "@"
 * is regional and is resolved through REGIONS (e.g. "@bbcone" → BBC One Yorkshire).
 *
 * Stream URLs: BBC channels open iPlayer's live player directly. ITVX,
 * Channel 4, 5 and U don't publish stable per-channel live links, so those open
 * the service and say "choose Live". Every URL can be edited in the TV guide.
 */

export const GUIDE_SOURCE = 'https://raw.githubusercontent.com/dp247/Freeview-EPG/master/epg.xml';
export const GUIDE_SOURCE_NAME = 'Freeview-EPG';
export const SKY_GUIDE = 'https://awk.epgsky.com/hawk/linear';
export const SKY_GUIDE_NAME = 'Sky TV guide';

export const REGIONS = [
  { id: 'london', name: 'London', bbcone: 'BBCOneLondonHD.uk', itv1: 'ITV1London.uk', c4: 'Channel4London.uk' },
  { id: 'yorkshire', name: 'Yorkshire (West)', bbcone: 'BBCOneYorkshire.uk', itv1: 'ITV1YorkshireWest.uk', c4: 'Channel4North.uk' },
  { id: 'yorkslincs', name: 'Yorkshire (East) & Lincolnshire', bbcone: 'BBCOneYorksLincs.uk', itv1: 'ITV1YorkshireEast.uk', c4: 'Channel4North.uk' },
  { id: 'northwest', name: 'North West', bbcone: 'BBCOneNorthWest.uk', itv1: 'ITV1Granada.uk', c4: 'Channel4North.uk' },
  { id: 'northeast', name: 'North East', bbcone: 'BBCOneNorthEastCumbria.uk', itv1: 'ITV1TyneTees.uk', c4: 'Channel4North.uk' },
  { id: 'border', name: 'Cumbria & Borders', bbcone: 'BBCOneNorthEastCumbria.uk', itv1: 'ITV1Border.uk', c4: 'Channel4North.uk' },
  { id: 'westmids', name: 'West Midlands', bbcone: 'BBCOneWestMidlands.uk', itv1: 'ITV1CentralW.uk', c4: 'Channel4Midlands.uk' },
  { id: 'eastmids', name: 'East Midlands', bbcone: 'BBCOneEastMidlands.uk', itv1: 'ITV1CentralE.uk', c4: 'Channel4Midlands.uk' },
  { id: 'east', name: 'East of England', bbcone: 'BBCOneEast.uk', itv1: 'ITV1Anglia.uk', c4: 'Channel4South.uk' },
  { id: 'south', name: 'South', bbcone: 'BBCOneSouth.uk', itv1: 'ITV1MeridianS.uk', c4: 'Channel4South.uk' },
  { id: 'southeast', name: 'South East', bbcone: 'BBCOneSouthEast.uk', itv1: 'ITV1MeridianE.uk', c4: 'Channel4South.uk' },
  { id: 'southwest', name: 'South West', bbcone: 'BBCOneSouthWest.uk', itv1: 'ITV1WestCountry.uk', c4: 'Channel4South.uk' },
  { id: 'west', name: 'West', bbcone: 'BBCOneWest.uk', itv1: 'ITV1West.uk', c4: 'Channel4South.uk' },
  { id: 'wales', name: 'Wales', bbcone: 'BBCOneWalesHD.uk', itv1: 'ITV1Wales.uk', c4: 'Channel4South.uk', bbctwo: 'BBCTwoWales.uk' },
  { id: 'scotland', name: 'Scotland', bbcone: 'BBCOneScotHD.uk', itv1: 'STVCentral.uk', c4: 'Channel4Scotland.uk' },
  { id: 'scotnorth', name: 'Scotland (North)', bbcone: 'BBCOneScotHD.uk', itv1: 'STVNorth.uk', c4: 'Channel4Scotland.uk' },
  { id: 'ni', name: 'Northern Ireland', bbcone: 'BBCOneNorthernIreland.uk', itv1: 'UTV.uk', c4: 'Channel4Ulster.uk', bbctwo: 'BBCTwoNorthernIreland.uk' },
  { id: 'channelislands', name: 'Channel Islands', bbcone: 'BBCOneChannelIslands.uk', itv1: 'ITV1MeridianS.uk', c4: 'Channel4South.uk' }
];

const ITVX = 'https://www.itv.com/';
const C4 = 'https://www.channel4.com/';
const FIVE = 'https://www.channel5.com/';
const U = 'https://u.co.uk/';
const iplayer = (c) => `https://www.bbc.co.uk/iplayer/live/${c}`;

const NOW = 'https://www.nowtv.com/';
const DPLUS = 'https://www.discoveryplus.com/gb';
const OPEN_NOW = 'Opens NOW: choose the channel';
const OPEN_DPLUS = 'Opens discovery+: choose Live TV';

/**
 * Default lineup, in this order on the guide (Rob's order, Dec 2026).
 * pkg says which service opens the channel: freeview (free players),
 * now (NOW membership) or discoveryplus. Ids of NOW and discovery+ channels
 * match packageLineup() so adding or removing a service never duplicates them.
 */
const F = (id, name, epg, url, note) => ({ id, name, epg, url, ...(note ? { note } : {}), pkg: 'freeview' });
const N = (name, epg) => ({ id: `lc-now-${epg.replace(/\.uk$/, '').toLowerCase()}`, name, epg, url: NOW, note: OPEN_NOW, pkg: 'now' });
const D = (name, epg) => ({ id: `lc-discoveryplus-${epg.replace(/\.uk$/, '').toLowerCase()}`, name, epg, url: DPLUS, note: OPEN_DPLUS, pkg: 'discoveryplus' });
const ITVX_NOTE = 'Opens ITVX: choose Live', C4_NOTE = 'Opens Channel 4: choose Live', FIVE_NOTE = 'Opens 5: choose Live', U_NOTE = 'Opens U: choose Live';

export const DEFAULT_LINEUP = [
  F('lc-bbcone', 'BBC One', '@bbcone', iplayer('bbcone')),
  F('lc-bbctwo', 'BBC Two', '@bbctwo', iplayer('bbctwo')),
  F('lc-itv1', 'ITV1', '@itv1', ITVX, ITVX_NOTE),
  F('lc-c4', 'Channel 4', '@c4', C4, C4_NOTE),
  F('lc-5', '5', '5.uk', FIVE, FIVE_NOTE),
  F('lc-s4c', 'S4C', 'S4C.uk', 'https://www.s4c.cymru/clic/', 'Opens S4C Clic: choose Live'),
  F('lc-bbcalba', 'BBC Alba', 'BBCAlba.uk', iplayer('bbcalba')),
  F('lc-bbcscotland', 'BBC Scotland', 'BBCScotland.uk', iplayer('bbcscotland')),
  F('lc-bbcthree', 'BBC Three', 'BBCThreeHD.uk', iplayer('bbcthree')),
  F('lc-bbcfour', 'BBC Four', 'BBCFourHD.uk', iplayer('bbcfour')),
  F('lc-itv2', 'ITV2', 'ITV2.uk', ITVX, ITVX_NOTE),
  F('lc-itv3', 'ITV3', 'ITV3.uk', ITVX, ITVX_NOTE),
  F('lc-itv4', 'ITV4', 'ITV4.uk', ITVX, ITVX_NOTE),
  F('lc-itvquiz', 'ITV Quiz', 'ITVQuiz.uk', ITVX, ITVX_NOTE),
  F('lc-e4', 'E4', 'E4.uk', C4, C4_NOTE),
  F('lc-more4', 'More4', 'More4.uk', C4, C4_NOTE),
  F('lc-4seven', '4seven', '4seven.uk', C4, C4_NOTE),
  F('lc-5usa', '5USA', '5USA.uk', FIVE, FIVE_NOTE),
  F('lc-5star', '5STAR', '5Star.uk', FIVE, FIVE_NOTE),
  F('lc-5action', '5ACTION', '5Action.uk', FIVE, FIVE_NOTE),
  F('lc-5drama', '5DRAMA', '5Drama.uk', FIVE, FIVE_NOTE),
  F('lc-dave', 'U&Dave', 'UAndDave.uk', U, U_NOTE),
  F('lc-drama', 'U&Drama', 'UAndDrama.uk', U, U_NOTE),
  F('lc-uandw', 'U&W', 'UAndW.uk', U, U_NOTE),
  F('lc-yesterday', 'U&Yesterday', 'UAndYesterday.uk', U, U_NOTE),
  F('lc-alibi', 'U&Alibi', 'UAndAlibi.uk', U, U_NOTE),
  F('lc-gold', 'U&Gold', 'UAndGold.uk', U, U_NOTE),
  N('Sky One', 'SkyOne.uk'), N('Sky Atlantic', 'SkyAtlantic.uk'), N('Sky Witness', 'SkyWitness.uk'),
  N('Sky Comedy', 'SkyComedy.uk'), N('Sky Documentaries', 'SkyDocumentaries.uk'), N('Sky Crime', 'SkyCrime.uk'),
  N('Sky History', 'SkyHistory.uk'), N('Sky Sci-Fi', 'SkySciFi.uk'), N('Sky Arts', 'SkyArts.uk'), N('Sky Mix', 'SkyMix.uk'),
  N('Comedy Central', 'ComedyCentral.uk'), N('MTV', 'MTV.uk'),
  D('Discovery', 'Discovery.uk'), D('TLC', 'TLC.uk'), D('Quest', 'QuestHD.uk'), D('ID', 'InvestigationDiscovery.uk'),
  D('Really', 'Really.uk'), D('Quest Red', 'QuestRed.uk'), D('Animal Planet', 'AnimalPlanet.uk'), D('DMAX', 'DMAX.uk'),
  D('Discovery Science', 'DiscoveryScience.uk'), D('Discovery Turbo', 'DiscoveryTurbo.uk'), D('Discovery History', 'DiscoveryHistory.uk'),
  D('HGTV', 'HGTV.uk'),
  F('lc-cbbc', 'CBBC', 'CBBC.uk', iplayer('cbbc')),
  F('lc-cbeebies', 'CBeebies', 'CBeebies.uk', iplayer('cbeebies')),
  N('Sky Kids', 'SkyKids.uk'), N('Cartoon Network', 'CartoonNetwork.uk'), N('Boomerang', 'Boomerang.uk'),
  N('Nickelodeon', 'Nickelodeon.uk'), N('Nicktoons', 'Nicktoons.uk'), N('Nick Jr.', 'NickJr.uk')
];

export const defaultLineup = () => DEFAULT_LINEUP.map(c => ({ ...c }));

/** Resolve a channel's listings id for the chosen region. */
export function epgIdFor(ch, regionId) {
  if (!ch.epg) return null;
  if (!ch.epg.startsWith('@')) return ch.epg;
  const key = ch.epg.slice(1);
  const r = REGIONS.find(x => x.id === regionId) || REGIONS[0];
  if (key === 'bbctwo') return r.bbctwo || 'BBCTwoHD.uk';
  return r[key] || REGIONS[0][key] || null;
}

/* ---------- Streaming-service channel packages ---------- */

export const PACKAGES = [
  { id: 'freeview', name: 'Freeview', note: 'Free-to-air' },
  { id: 'now', name: 'NOW', note: 'Sky channels with a NOW membership', url: 'https://www.nowtv.com/', open: 'Opens NOW: choose the channel' },
  { id: 'discoveryplus', name: 'discovery+', note: 'Live channels on discovery+', url: 'https://www.discoveryplus.com/gb', open: 'Opens discovery+: choose Live TV' },
  { id: 'hbomax', name: 'HBO Max', note: 'TNT Sports on HBO Max', url: 'https://www.hbomax.com/gb', open: 'Opens HBO Max: choose TNT Sports' }
];

/**
 * Package channels (current Sky channel names, Nov 2026). Listings come from
 * Sky's guide by service ID (SKY_SIDS); the xmltv-style ids keep the rest of
 * CalzOS (favourites, Watchlist, custom XMLTV files) independent of Sky.
 */
const P = (pkg, name, epg) => ({ pkg, name, epg });
export const PACKAGE_CHANNELS = [
  // NOW Entertainment
  P('now', 'Sky One', 'SkyOne.uk'), P('now', 'Sky Atlantic', 'SkyAtlantic.uk'), P('now', 'Sky Witness', 'SkyWitness.uk'),
  P('now', 'Sky Comedy', 'SkyComedy.uk'), P('now', 'Sky Documentaries', 'SkyDocumentaries.uk'), P('now', 'Sky Crime', 'SkyCrime.uk'), P('now', 'Sky Sci-Fi', 'SkySciFi.uk'),
  P('now', 'Sky History', 'SkyHistory.uk'), P('now', 'Sky Nature', 'SkyNature.uk'), P('now', 'Sky Arts', 'SkyArts.uk'),
  P('now', 'Sky Mix', 'SkyMix.uk'), P('now', 'Comedy Central', 'ComedyCentral.uk'), P('now', 'MTV', 'MTV.uk'),
  P('now', 'National Geographic', 'NatGeo.uk'), P('now', 'Nat Geo Wild', 'NatGeoWild.uk'), P('now', 'Crime+Investigation', 'CrimeInvestigation.uk'),
  // NOW Entertainment: kids
  P('now', 'Sky Kids', 'SkyKids.uk'), P('now', 'Cartoon Network', 'CartoonNetwork.uk'), P('now', 'Boomerang', 'Boomerang.uk'),
  P('now', 'Nickelodeon', 'Nickelodeon.uk'), P('now', 'Nicktoons', 'Nicktoons.uk'), P('now', 'Nick Jr.', 'NickJr.uk'),
  // NOW Cinema
  P('now', 'Sky Premiere', 'SkyPremiere.uk'), P('now', 'Sky Family', 'SkyFamily.uk'), P('now', 'Sky Action', 'SkyAction.uk'),
  P('now', 'Sky Greats', 'SkyGreats.uk'), P('now', 'Sky Comedy (films)', 'SkyComedyFilms.uk'), P('now', 'Sky Thriller', 'SkyThriller.uk'),
  P('now', 'Sky Drama', 'SkyDrama.uk'), P('now', 'Sky Sci-Fi/Horror', 'SkySciFiHorror.uk'),
  // NOW Sports
  P('now', 'Sky Sports Main Event', 'SkySportsMainEvent.uk'), P('now', 'Sky Sports Premier League', 'SkySportsPremierLeague.uk'),
  P('now', 'Sky Sports Football', 'SkySportsFootball.uk'), P('now', 'Sky Sports+', 'SkySportsPlus.uk'), P('now', 'Sky Sports Cricket', 'SkySportsCricket.uk'),
  P('now', 'Sky Sports Golf', 'SkySportsGolf.uk'), P('now', 'Sky Sports F1', 'SkySportsF1.uk'), P('now', 'Sky Sports Tennis', 'SkySportsTennis.uk'),
  P('now', 'Sky Sports NFL', 'SkySportsNFL.uk'), P('now', 'Sky Sports Racing', 'SkySportsRacing.uk'), P('now', 'Sky Sports News', 'SkySportsNews.uk'),
  P('now', 'Sky Sports Mix', 'SkySportsMix.uk'),
  // discovery+ live channels
  P('discoveryplus', 'Discovery', 'Discovery.uk'), P('discoveryplus', 'TLC', 'TLC.uk'), P('discoveryplus', 'Quest', 'QuestHD.uk'),
  P('discoveryplus', 'Quest Red', 'QuestRed.uk'), P('discoveryplus', 'Really', 'Really.uk'), P('discoveryplus', 'DMAX', 'DMAX.uk'),
  P('discoveryplus', 'Food Network', 'FoodNetwork.uk'), P('discoveryplus', 'Animal Planet', 'AnimalPlanet.uk'), P('discoveryplus', 'ID', 'InvestigationDiscovery.uk'),
  P('discoveryplus', 'Discovery History', 'DiscoveryHistory.uk'), P('discoveryplus', 'Discovery Science', 'DiscoveryScience.uk'), P('discoveryplus', 'Discovery Turbo', 'DiscoveryTurbo.uk'),
  P('discoveryplus', 'HGTV', 'HGTV.uk'),
  // HBO Max: TNT Sports
  P('hbomax', 'TNT Sports 1', 'TNTSports1.uk'), P('hbomax', 'TNT Sports 2', 'TNTSports2.uk'),
  P('hbomax', 'TNT Sports 3', 'TNTSports3.uk'), P('hbomax', 'TNT Sports 4', 'TNTSports4.uk')
];

/**
 * Sky guide service IDs for each listings id. Checked against Sky's own UK
 * channel list and schedules (regional ITV1 by its local news programme).
 * Channels added from the Sky channel list use ids of the form "sky:<sid>".
 */
export const SKY_SIDS = {
  // BBC One regions
  'BBCOneLondonHD.uk': '3000', 'BBCOneYorkshire.uk': '3017', 'BBCOneYorksLincs.uk': '3004', 'BBCOneNorthWest.uk': '3007',
  'BBCOneNorthEastCumbria.uk': '3009', 'BBCOneWestMidlands.uk': '3003', 'BBCOneEastMidlands.uk': '3005', 'BBCOneEast.uk': '3006',
  'BBCOneSouth.uk': '3011', 'BBCOneSouthEast.uk': '3008', 'BBCOneSouthWest.uk': '3014', 'BBCOneWest.uk': '3001',
  'BBCOneWalesHD.uk': '2083', 'BBCOneScotHD.uk': '2082', 'BBCOneNorthernIreland.uk': '2081', 'BBCOneChannelIslands.uk': '3018',
  'BBCTwoHD.uk': '2075', 'BBCTwoWales.uk': '3015', 'BBCTwoNorthernIreland.uk': '3019',
  // ITV1 / STV / UTV regions
  'ITV1London.uk': '6504', 'ITV1YorkshireWest.uk': '1044', 'ITV1YorkshireEast.uk': '1214', 'ITV1Granada.uk': '6505',
  'ITV1TyneTees.uk': '1043', 'ITV1Border.uk': '1061', 'ITV1CentralW.uk': '6503', 'ITV1CentralE.uk': '1219', 'ITV1Anglia.uk': '1045',
  'ITV1MeridianS.uk': '1209', 'ITV1MeridianE.uk': '6502', 'ITV1WestCountry.uk': '1062', 'ITV1West.uk': '1063', 'ITV1Wales.uk': '6501',
  'STVCentral.uk': '4055', 'STVNorth.uk': '4055', 'UTV.uk': '6510',
  // Channel 4 regions
  'Channel4London.uk': '4075', 'Channel4North.uk': '1249', 'Channel4Midlands.uk': '1213', 'Channel4South.uk': '1202',
  'Channel4Scotland.uk': '1248', 'Channel4Ulster.uk': '1246',
  // Freeview
  '5.uk': '4058', 'ITV2.uk': '6532', 'ITV3.uk': '6533', 'ITV4.uk': '6534', 'BBCThreeHD.uk': '2080', 'BBCFourHD.uk': '2086',
  'E4.uk': '4076', 'Film4.uk': '4044', 'More4.uk': '4043', '5USA.uk': '3022', '5Star.uk': '3023', 'UAndDave.uk': '3809',
  'UAndDrama.uk': '2612', 'BBCNews.uk': '2085', 'SkyNews.uk': '4050', 'GBNews.uk': '1196', 'CBBC.uk': '2078', 'CBeebies.uk': '2088',
  'BBCParliament.uk': '3020',
  'S4C.uk': '2296', 'BBCAlba.uk': '3021', 'BBCScotland.uk': '1138', 'ITVQuiz.uk': '3026', '4seven.uk': '3150',
  '5Action.uk': '1036', '5Drama.uk': '3028', 'UAndW.uk': '2617', 'UAndYesterday.uk': '2305', 'UAndAlibi.uk': '3825', 'UAndGold.uk': '6513',
  // NOW
  'SkyOne.uk': '4061', 'SkyAtlantic.uk': '4053', 'SkyWitness.uk': '4066', 'SkyComedy.uk': '1143', 'SkyCrime.uk': '1212',
  'SkySciFi.uk': '4074', 'SkyHistory.uk': '4086', 'SkyNature.uk': '1165', 'SkyArts.uk': '4063', 'SkyMix.uk': '1831', 'SkyKids.uk': '1147',
  'MTV.uk': '3831', 'SkyDocumentaries.uk': '1136', 'ComedyCentral.uk': '4056',
  'CartoonNetwork.uk': '4077', 'Boomerang.uk': '5609', 'Nickelodeon.uk': '4069', 'Nicktoons.uk': '1849', 'NickJr.uk': '4039', 'NatGeo.uk': '4031', 'NatGeoWild.uk': '4025', 'CrimeInvestigation.uk': '4088',
  'SkyPremiere.uk': '4021', 'SkyFamily.uk': '4018', 'SkyAction.uk': '4014', 'SkyGreats.uk': '4015', 'SkyComedyFilms.uk': '4019',
  'SkyThriller.uk': '4062', 'SkyDrama.uk': '4016', 'SkySciFiHorror.uk': '4017',
  'SkySportsMainEvent.uk': '4002', 'SkySportsPremierLeague.uk': '4010', 'SkySportsFootball.uk': '3939', 'SkySportsPlus.uk': '3940',
  'SkySportsCricket.uk': '4081', 'SkySportsGolf.uk': '4026', 'SkySportsF1.uk': '3835', 'SkySportsTennis.uk': '1284',
  'SkySportsNFL.uk': '4022', 'SkySportsRacing.uk': '4032', 'SkySportsNews.uk': '4049', 'SkySportsMix.uk': '4090',
  // discovery+ and TNT Sports
  'Discovery.uk': '4003', 'TLC.uk': '3812', 'QuestHD.uk': '1128', 'QuestRed.uk': '2411', 'Really.uk': '2325', 'DMAX.uk': '3618',
  'FoodNetwork.uk': '3590', 'AnimalPlanet.uk': '2402', 'InvestigationDiscovery.uk': '2413', 'DiscoveryHistory.uk': '2407',
  'DiscoveryScience.uk': '2406', 'DiscoveryTurbo.uk': '2409',
  'TNTSports1.uk': '3625', 'TNTSports2.uk': '3627', 'TNTSports3.uk': '3629', 'TNTSports4.uk': '4040'
};

export const skySidFor = (epgId) => (!epgId ? null : epgId.startsWith('sky:') ? epgId.slice(4) : SKY_SIDS[epgId] || null);

/** Lineup entries for a package, ready to add to a profile. */
export function packageLineup(pkgId) {
  const pkg = PACKAGES.find(p => p.id === pkgId);
  return PACKAGE_CHANNELS.filter(c => c.pkg === pkgId).map(c => ({
    id: `lc-${pkgId}-${c.epg.replace(/\.uk$/, '').toLowerCase()}`,
    name: c.name, epg: c.epg, pkg: pkgId, url: pkg.url, note: pkg.open
  }));
}
