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
}

export const LOCS0: Loc[] = [
  { id: 'kkp-sr', name: 'Kukatpally showroom', type: 'Showroom', area: 'Kukatpally', to: 'kkp-ins' },
  { id: 'kkp-ws', name: 'Kukatpally workshop', type: 'Workshop', area: 'Kukatpally', to: 'kkp-ins' },
  { id: 'kkp-ins', name: 'Kukatpally insurance desk', type: 'Insurance', area: 'Kukatpally', to: '' },
  { id: 'gcb-sr', name: 'Gachibowli showroom', type: 'Showroom', area: 'Gachibowli', to: 'gcb-ins' },
  { id: 'gcb-ws', name: 'Gachibowli workshop', type: 'Workshop', area: 'Gachibowli', to: 'gcb-ins' },
  { id: 'gcb-ins', name: 'Gachibowli insurance desk', type: 'Insurance', area: 'Gachibowli', to: '' },
  { id: 'scb-sr', name: 'Secunderabad showroom', type: 'Showroom', area: 'Secunderabad', to: 'scb-ins' },
  { id: 'scb-ws', name: 'Secunderabad workshop', type: 'Workshop', area: 'Secunderabad', to: 'scb-ins' },
  { id: 'scb-ins', name: 'Secunderabad insurance desk', type: 'Insurance', area: 'Secunderabad', to: '' },
  { id: 'myp-ws', name: 'Miyapur workshop', type: 'Workshop', area: 'Miyapur', to: '', since: 'Oct 2026' },
];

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
export function newPersonProblem(names: string[], mobiles: string[], name: string, mobile: string): string {
  const n = name.trim(), m = mobile.replace(/\D/g, '');
  if (!n) return 'Enter the name.';
  if (names.some((x) => x.toLowerCase() === n.toLowerCase())) return 'Someone with this name is already on the team. Add a surname or initial.';
  if (!/^[6-9]\d{9}$/.test(m)) return 'Enter a 10-digit mobile number. They sign in with it.';
  if (mobiles.indexOf(m) >= 0) return 'This mobile number is already used by someone on the team.';
  return '';
}

/** Every location with the admin's changes: added ones (locAdd), new types (locType) and lead mapping (locTo). */
export function locsOf(state: any): Loc[] {
  const s = state || {}, add: Loc[] = s.locAdd || [], ty: Record<string, LocType> = s.locType || {}, to: Record<string, string> = s.locTo || {};
  return LOCS0.concat(add).map((l) => {
    const type = ty[l.id] || l.type;
    return { ...l, type, to: type === 'Insurance' ? '' : (to[l.id] != null ? to[l.id] : l.to) };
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
