// Locations: the dealer's showrooms, workshops and insurance desks, who works at each, and where leads go.
// A showroom or workshop makes renewal leads (cars sold, cars serviced). It sends them to one insurance
// location, and the telecallers mapped to that insurance location call them, by the lead rules.
// A person can work at more than one location. Only a manager with admin access changes any of this.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type LocType = 'Showroom' | 'Workshop' | 'Insurance';
export const LOC_TYPES: LocType[] = ['Showroom', 'Workshop', 'Insurance'];

export interface Loc {
  id: string;
  name: string;
  type: LocType;
  area: string;
  /** Showroom or workshop: the insurance location its leads go to ('' = not mapped yet). */
  to: string;
  /** When it opened, for a new location. */
  since?: string;
  /** Contact details, as in the sales CRM's Locations: postal address, map link, two phone and two WhatsApp numbers, email. */
  address?: string; maps?: string; c1?: string; c2?: string; w1?: string; w2?: string; email?: string;
}

export const LOC_FIELDS: { k: keyof Loc; label: string; hint: string }[] = [
  { k: 'address', label: 'Address', hint: 'Full postal address' }, { k: 'maps', label: 'Google Maps link', hint: 'https://maps.google.com/…' },
  { k: 'c1', label: 'Contact no. 1', hint: '040 …' }, { k: 'c2', label: 'Contact no. 2', hint: 'Optional' },
  { k: 'w1', label: 'WhatsApp no. 1', hint: '+91 …' }, { k: 'w2', label: 'WhatsApp no. 2', hint: 'Optional' },
  { k: 'email', label: 'Email ID', hint: 'name@autoprismmotors.in' },
];

// Autoprism Motors is a fictional dealer; addresses and numbers are illustrative.
const MAP = (q: string) => 'https://maps.google.com/?q=' + q;
export const LOCS0: Loc[] = [
  { id: 'kkp-sr', name: 'Kukatpally showroom', type: 'Showroom', area: 'Kukatpally', to: 'kkp-ins', address: 'Plot 41, JNTU–Hitec City Road, KPHB Colony, Kukatpally, Hyderabad, Telangana 500072', maps: MAP('KPHB+Colony+Kukatpally+Hyderabad'), c1: '040 4455 8100', c2: '040 4455 8101', w1: '+91 90300 41100', w2: '', email: 'kukatpally.sales@autoprismmotors.in' },
  { id: 'kkp-ws', name: 'Kukatpally workshop', type: 'Workshop', area: 'Kukatpally', to: 'kkp-ins', address: 'Survey No. 58, Balanagar–Kukatpally Road, Moosapet, Hyderabad, Telangana 500018', maps: MAP('Moosapet+Hyderabad'), c1: '040 4455 8150', c2: '', w1: '+91 90300 41150', w2: '+91 90300 41151', email: 'kukatpally.service@autoprismmotors.in' },
  { id: 'kkp-ins', name: 'Kukatpally insurance desk', type: 'Insurance', area: 'Kukatpally', to: '', address: 'First floor, Plot 41, JNTU–Hitec City Road, KPHB Colony, Kukatpally, Hyderabad, Telangana 500072', maps: MAP('KPHB+Colony+Kukatpally+Hyderabad'), c1: '040 4455 8120', c2: '', w1: '+91 90300 41120', w2: '', email: 'kukatpally.insurance@autoprismmotors.in' },
  { id: 'gcb-sr', name: 'Gachibowli showroom', type: 'Showroom', area: 'Gachibowli', to: 'gcb-ins', address: 'Plot 7, Old Mumbai Highway, Gachibowli, Hyderabad, Telangana 500032', maps: MAP('Gachibowli+Hyderabad'), c1: '040 4455 8200', c2: '', w1: '+91 90300 42200', w2: '', email: 'gachibowli.sales@autoprismmotors.in' },
  { id: 'gcb-ws', name: 'Gachibowli workshop', type: 'Workshop', area: 'Gachibowli', to: 'gcb-ins', address: 'Survey No. 115, Nanakramguda Road, Gachibowli, Hyderabad, Telangana 500032', maps: MAP('Nanakramguda+Hyderabad'), c1: '040 4455 8250', c2: '', w1: '+91 90300 42250', w2: '', email: 'gachibowli.service@autoprismmotors.in' },
  { id: 'gcb-ins', name: 'Gachibowli insurance desk', type: 'Insurance', area: 'Gachibowli', to: '', address: 'First floor, Plot 7, Old Mumbai Highway, Gachibowli, Hyderabad, Telangana 500032', maps: MAP('Gachibowli+Hyderabad'), c1: '040 4455 8220', c2: '', w1: '+91 90300 42220', w2: '', email: 'gachibowli.insurance@autoprismmotors.in' },
  { id: 'scb-sr', name: 'Secunderabad showroom', type: 'Showroom', area: 'Secunderabad', to: 'scb-ins', address: '1-7-88, Sardar Patel Road, Secunderabad, Telangana 500003', maps: MAP('SP+Road+Secunderabad'), c1: '040 4455 8300', c2: '040 4455 8301', w1: '+91 90300 43300', w2: '', email: 'secunderabad.sales@autoprismmotors.in' },
  { id: 'scb-ws', name: 'Secunderabad workshop', type: 'Workshop', area: 'Secunderabad', to: 'scb-ins', address: 'Plot 22, Industrial Estate, Sanathnagar, Hyderabad, Telangana 500018', maps: MAP('Sanathnagar+Industrial+Estate+Hyderabad'), c1: '040 4455 8350', c2: '', w1: '+91 90300 43350', w2: '', email: 'secunderabad.service@autoprismmotors.in' },
  { id: 'scb-ins', name: 'Secunderabad insurance desk', type: 'Insurance', area: 'Secunderabad', to: '', address: 'First floor, 1-7-88, Sardar Patel Road, Secunderabad, Telangana 500003', maps: MAP('SP+Road+Secunderabad'), c1: '040 4455 8320', c2: '', w1: '+91 90300 43320', w2: '', email: 'secunderabad.insurance@autoprismmotors.in' },
  { id: 'myp-ws', name: 'Miyapur workshop', type: 'Workshop', area: 'Miyapur', to: '', since: 'Oct 2026', address: 'Survey No. 160, Miyapur Main Road, Miyapur, Hyderabad, Telangana 500049', maps: '', c1: '040 4455 8450', c2: '', w1: '', w2: '', email: 'miyapur.service@autoprismmotors.in' },
];

/** Sign-in mobile and work email for the sample team (illustrative). */
export const PEOPLE_INFO0: Record<string, { mob: string; email: string }> = {
  Anitha: { mob: '9848012301', email: 'anitha.k@autoprismmotors.in' }, Harsha: { mob: '9848012302', email: 'harsha.v@autoprismmotors.in' },
  Meghana: { mob: '9848012303', email: 'meghana.r@autoprismmotors.in' }, Ravi: { mob: '9848012310', email: 'ravi.teja@autoprismmotors.in' },
  Vikram: { mob: '9848012300', email: 'vikram.rao@autoprismmotors.in' }, Naresh: { mob: '9848012320', email: 'naresh.p@autoprismmotors.in' },
  Prakash: { mob: '9848012330', email: 'prakash.m@autoprismmotors.in' }, Gopi: { mob: '9848012331', email: 'gopi.k@autoprismmotors.in' },
};

/** Where each person works. Vikram is the general manager of every outlet; Gopi collects payments in Kukatpally and Miyapur. */
export const PEOPLE_LOCS0: Record<string, string[]> = {
  Anitha: ['kkp-ins'], Harsha: ['kkp-ins'], Meghana: ['kkp-ins'],
  Ravi: ['kkp-ins'], Vikram: LOCS0.map((l) => l.id),
  Naresh: ['kkp-ws'], Prakash: ['kkp-ins'], Gopi: ['kkp-ins', 'myp-ws'],
};

/** The parts of the dealer's software a person uses. One login; each module is switched on per person. */
export type Module = 'Sales' | 'Insurance' | 'Service';
export const MODULES: { id: Module; sub: string; at: LocType }[] = [
  { id: 'Sales', sub: 'Showroom enquiries and bookings', at: 'Showroom' },
  { id: 'Insurance', sub: 'Renewals, quotes and payments', at: 'Insurance' },
  { id: 'Service', sub: 'Service desk, job cards and coupons', at: 'Workshop' },
];
export const PEOPLE_MODS0: Record<string, Module[]> = {
  Anitha: ['Insurance'], Harsha: ['Insurance'], Meghana: ['Insurance'],
  Ravi: ['Insurance'], Vikram: ['Sales', 'Insurance', 'Service'],
  Naresh: ['Service'], Prakash: ['Insurance'], Gopi: ['Insurance'],
};
/** Privileges on top of the role, as in the sales CRM. Admin is for managers only; Uploader and Reports for anyone. */
export type Priv = 'admin' | 'upload' | 'reports';
export const PRIVS: { id: Priv; label: string; sub: string }[] = [
  { id: 'admin', label: 'Admin', sub: 'The Admin menu: team, locations, lead rules, targets, messages, payouts, wallet and security' },
  { id: 'upload', label: 'Uploader', sub: 'Data upload: add renewal lists from the DMS, an insurer or Hyundai' },
  { id: 'reports', label: 'Reports', sub: 'Download Stats and lead lists as spreadsheets' },
];
/** Uploader and Reports by person (Admin is kept with the login's admin access). Ravi uploads the insurers' renewal notices. */
export const PEOPLE_PRIV0: Record<string, Priv[]> = { Vikram: ['upload', 'reports'], Ravi: ['upload', 'reports'] };
export function personPrivs(state: any, name: string): Priv[] {
  const s = state || {};
  return (s.pPriv && s.pPriv[name]) || PEOPLE_PRIV0[name] || [];
}

export const ROLE_MODS: Record<string, Module[]> = { Telecaller: ['Insurance'], Manager: ['Insurance'], 'Service advisor': ['Service'], 'Field executive': ['Insurance'] };

export function personMods(state: any, name: string): Module[] {
  const s = state || {};
  return (s.pMod && s.pMod[name]) || PEOPLE_MODS0[name] || [];
}

/** Why this person's modules and locations do not fit together, or ''. Each module needs a location of its kind. */
export function personProblem(locs: Loc[], role: string, mods: Module[], ids: string[]): string {
  if (!mods.length) return 'Pick at least one module.';
  if (role === 'Telecaller' && mods.indexOf('Insurance') < 0) return 'A telecaller needs the Insurance module.';
  if (role === 'Service advisor' && mods.indexOf('Service') < 0) return 'A service advisor needs the Service module.';
  const lp = personLocsProblem(locs, role, ids);
  if (lp) return lp;
  const types = ids.map((id) => (locById(locs, id) || { type: '' }).type);
  const miss = MODULES.filter((m) => mods.indexOf(m.id) >= 0 && types.indexOf(m.at) < 0);
  if (miss.length) return miss.map((m) => m.id + ' needs ' + (m.at === 'Insurance' ? 'an insurance location' : 'a ' + m.at.toLowerCase())).join('. ') + '.';
  return '';
}

/** Why a new person cannot be added, or ''. */
export function newPersonProblem(names: string[], mobiles: string[], name: string, mobile: string, email = ''): string {
  const n = name.trim();
  if (!n) return 'Enter the name.';
  if (names.some((x) => x.toLowerCase() === n.toLowerCase())) return 'Someone with this name is already on the team. Add a surname or initial.';
  return contactProblem(mobiles, mobile, email);
}

/** Why this sign-in mobile or email cannot be used, or ''. Mobiles are those of everyone else on the team. */
export function contactProblem(mobiles: string[], mobile: string, email: string): string {
  const m = mobile.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(m)) return 'Enter a 10-digit mobile number. They sign in with it.';
  if (mobiles.indexOf(m) >= 0) return 'This mobile number is already used by someone on the team.';
  if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return 'The email ID does not look right.';
  return '';
}

/** Every location with the admin's changes: added ones (locAdd), new types (locType) and lead mapping (locTo). */
export function locsOf(state: any): Loc[] {
  const s = state || {}, add: Loc[] = s.locAdd || [], ty: Record<string, LocType> = s.locType || {}, to: Record<string, string> = s.locTo || {};
  const det: Record<string, Partial<Loc>> = s.locDet || {};
  return LOCS0.concat(add).map((l) => {
    const type = ty[l.id] || l.type;
    return { ...l, ...(det[l.id] || {}), type, to: type === 'Insurance' ? '' : (to[l.id] != null ? to[l.id] : l.to) };
  });
}

export const locById = (locs: Loc[], id: string): Loc | null => locs.filter((l) => l.id === id)[0] || null;
export const locName = (locs: Loc[], id: string): string => { const l = locById(locs, id); return l ? l.name : ''; };

/** The insurance location that calls this location's leads: itself for an insurance desk, else its mapping ('' if none). */
export function deskOf(locs: Loc[], id: string): string {
  const l = locById(locs, id);
  if (!l) return '';
  if (l.type === 'Insurance') return l.id;
  const t = locById(locs, l.to);
  return t && t.type === 'Insurance' ? t.id : '';
}

/** Where a lead came from: service leads from the area's workshop, sales leads from its showroom, the rest from its
 *  insurance desk. An area without that kind of location uses the one it has (Miyapur has only a workshop). */
export function fromOf(locs: Loc[], area: string, leadType: string): string {
  const here = locs.filter((l) => l.area === area);
  const want: LocType = leadType === 'Renewal from service' ? 'Workshop' : leadType === 'Renewal from sales' ? 'Showroom' : 'Insurance';
  const order: LocType[] = [want].concat(LOC_TYPES.filter((t) => t !== want) as LocType[]);
  for (const t of order) { const l = here.filter((x) => x.type === t)[0]; if (l) return l.id; }
  return '';
}

/** The locations a person works at, with the admin's changes (pLoc), leaving out any that no longer exist. */
export function personLocs(state: any, name: string): string[] {
  const s = state || {}, mine: string[] = (s.pLoc && s.pLoc[name]) || PEOPLE_LOCS0[name] || [];
  const ids = locsOf(s).map((l) => l.id);
  return mine.filter((id) => ids.indexOf(id) >= 0);
}

export const peopleAt = (state: any, id: string, names: string[]): string[] => names.filter((n) => personLocs(state, n).indexOf(id) >= 0);

/** Why this set of locations does not suit the person's role, or ''. */
export function personLocsProblem(locs: Loc[], role: string, ids: string[]): string {
  if (!ids.length) return 'Pick at least one location.';
  const types = ids.map((id) => (locById(locs, id) || { type: '' }).type);
  if (role === 'Telecaller' && types.indexOf('Insurance') < 0) return 'A telecaller gets leads at an insurance location. Pick at least one.';
  if (role === 'Service advisor' && types.indexOf('Workshop') < 0) return 'A service advisor works at a workshop. Pick at least one.';
  return '';
}

/** Why the location cannot change to this type, or ''. */
export function typeProblem(state: any, id: string, type: LocType, names: string[], roles: Record<string, string>): string {
  const locs = locsOf(state), l = locById(locs, id);
  if (!l || l.type === type) return '';
  if (l.type === 'Insurance') {
    const feeding = locs.filter((x) => x.type !== 'Insurance' && x.to === id);
    if (feeding.length) return feeding.map((x) => x.name).join(', ') + (feeding.length === 1 ? ' sends' : ' send') + ' leads here. Map ' + (feeding.length === 1 ? 'it' : 'them') + ' elsewhere first.';
    const only = names.filter((n) => roles[n] === 'Telecaller' && personLocs(state, n).filter((x) => (locById(locs, x) || { type: '' }).type === 'Insurance').join() === id);
    if (only.length) return only.join(', ') + ' get' + (only.length === 1 ? 's' : '') + ' leads only here. Add them to another insurance location first.';
  }
  if (l.type === 'Workshop') {
    const only = names.filter((n) => roles[n] === 'Service advisor' && personLocs(state, n).filter((x) => (locById(locs, x) || { type: '' }).type === 'Workshop').join() === id);
    if (only.length) return only.join(', ') + ' works only at this workshop. Add another workshop for them first.';
  }
  return '';
}

/** Why a new location cannot be added, or ''. */
export function addProblem(locs: Loc[], name: string, area: string): string {
  const n = name.trim();
  if (!n) return 'Enter a name.';
  if (!area.trim()) return 'Enter the area.';
  if (locs.some((l) => l.name.toLowerCase() === n.toLowerCase())) return 'There is already a location with this name.';
  return '';
}

/** A short id for a new location: area letters, type and a number, never one in use. */
export function newLocId(locs: Loc[], area: string, type: LocType): string {
  const base = (area.replace(/[^a-z]/gi, '').slice(0, 3) || 'loc').toLowerCase() + '-' + (type === 'Insurance' ? 'ins' : type === 'Workshop' ? 'ws' : 'sr');
  let id = base, n = 2;
  while (locs.some((l) => l.id === id)) id = base + n++;
  return id;
}

/** Why these contact details cannot be saved, or ''. Address is required, as in the sales CRM; the rest is checked only when filled. */
export function detailProblem(d: Partial<Loc>): string {
  if (!String(d.address || '').trim()) return 'Enter the address.';
  const ph = (k: keyof Loc, label: string) => { const v = String(d[k] || '').replace(/[\s-]/g, ''); return v && !/^(\+91)?0?\d{10}$/.test(v) ? label + ' is not a phone number.' : ''; };
  const bad = ph('c1', 'Contact no. 1') || ph('c2', 'Contact no. 2') || ph('w1', 'WhatsApp no. 1') || ph('w2', 'WhatsApp no. 2');
  if (bad) return bad;
  if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email).trim())) return 'The email ID does not look right.';
  if (d.maps && !/^https?:\/\//.test(String(d.maps).trim())) return 'The map link should start with https://';
  return '';
}

/** A person's sign-in mobile and email, with the admin's changes (pInfo). */
export function personInfo(state: any, name: string): { mob: string; email: string } {
  const s = state || {};
  const base: { mob: string; email: string } = PEOPLE_INFO0[name] || { mob: '', email: '' };
  return { ...base, ...((s.pInfo && s.pInfo[name]) || {}) };
}
