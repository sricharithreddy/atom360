// Service desk: the login for service advisors and reception. They see the cars in the workshop today,
// search any vehicle, and scan a customer's insurance policy so it becomes a renewal lead "From service".
// Sample version: the workshop list stands in for today's job cards from the DMS, and what the desk saves
// lives in state until a backend exists. A service advisor sees no mobile numbers, quotes or premiums.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';
import { DEMO_TODAY, emptyPolicy, fmtDate, daysTo, normReg, digits, insurerOf, policyCard, type Policy } from './added';
import { plain } from './profile';

/** A car with an open job card today. `lead` = a board lead's reg no; `iib` = policy found on IIB by reg no. */
export interface ShopCar {
  job: string; inAt: string; ready: string; delivered?: boolean; work: string; adv: string;
  name: string; model: string; reg: string; wait: boolean;
  ours?: string; iib?: { ins: string; end: string }; scan?: Partial<Policy>;
}

export const SHOP: ShopCar[] = [
  { job: 'JC-24118', inAt: '8:30 am', ready: '12:30 pm', delivered: true, work: 'Periodic service · 40,000 km', adv: 'Prasad', name: 'Ravi Teja', model: 'Alcazar Signature', reg: 'TG08 RT 5050', wait: false, ours: 'Renewed with us on 2 Nov · HDFC ERGO till 1 Nov 2027' },
  { job: 'JC-24121', inAt: '8:45 am', ready: '6:00 pm', work: 'Accident repair · Bajaj Allianz claim', adv: 'Naresh', name: 'Mahesh Yadav', model: 'Venue N Line', reg: 'TG10 AP 3392', wait: false,
    iib: { ins: 'Bajaj Allianz', end: '2027-01-02' },
    scan: { mobile: '98661 20457', insurer: 'Bajaj Allianz', polNo: 'OG-26-1802-1801-00004517', ptype: 'OD+TP', odEnd: '2027-01-02', tpEnd: '2027-01-02', ncb: '25', idv: '880000', chassis: 'MALCU81CLPM311062', engine: 'G3LCPM311062' } },
  { job: 'JC-24124', inAt: '9:10 am', ready: '4:30 pm', work: 'Periodic service · 50,000 km', adv: 'Naresh', name: 'Ramesh Kumar', model: 'Creta SX Diesel', reg: 'TS09 EX 4521', wait: true },
  { job: 'JC-24126', inAt: '9:25 am', ready: '1:30 pm', work: 'First free service · 1,000 km', adv: 'Prasad', name: 'Sai Krishna', model: 'Exter SX', reg: 'TG09 HD 1187', wait: true, ours: 'Insured by us with the car · ICICI Lombard till 14 Oct 2027' },
  { job: 'JC-24129', inAt: '9:50 am', ready: '6:30 pm', work: 'Periodic service · 20,000 km', adv: 'Naresh', name: 'Arjun Reddy', model: 'i20 Asta', reg: 'TS07 HK 2210', wait: false },
  { job: 'JC-24131', inAt: '10:05 am', ready: '5:30 pm', work: 'Periodic service · 30,000 km', adv: 'Naresh', name: 'Naveen Goud', model: 'Creta SX(O)', reg: 'TG07 KM 4415', wait: false,
    scan: { mobile: '99851 33702', insurer: 'Digit', polNo: 'D104558213', ptype: 'OD+TP', odEnd: '2026-11-26', tpEnd: '2026-11-26', ncb: '25', idv: '1320000', chassis: 'MALPC81CLRM204417', engine: 'G4FLRM204417' } },
  { job: 'JC-24133', inAt: '10:12 am', ready: '4:00 pm', work: 'Wheel alignment and balancing', adv: 'Prasad', name: 'Fatima Begum', model: 'Venue', reg: 'TG13 FB 5521', wait: true },
  { job: 'JC-24135', inAt: '10:30 am', ready: '3:00 pm', work: 'Running repair · AC not cooling', adv: 'Naresh', name: 'Padma Lakshmi', model: 'Grand i10 Nios', reg: 'TS11 EU 2290', wait: true,
    scan: { mobile: '90002 61834', insurer: 'New India', polNo: '61010031250100004417', ptype: 'OD+TP', odEnd: '2026-12-03', tpEnd: '2026-12-03', ncb: '35', idv: '410000', chassis: 'MALB341CLMM118920', engine: 'G4LAMM118920' } },
  { job: 'JC-24140', inAt: '11:15 am', ready: '5:00 pm', work: 'Body work · rear bumper', adv: 'Naresh', name: 'Swathi Rao', model: 'i20 N Line', reg: 'TS08 HJ 6620', wait: false,
    iib: { ins: 'Tata AIG', end: '2027-06-18' },
    scan: { mobile: '97010 88214', insurer: 'Tata AIG', polNo: '6203114587 00 00', ptype: 'OD+TP', odEnd: '2027-06-18', tpEnd: '2027-06-18', ncb: '45', idv: '690000', chassis: 'MALBM51CLNM402268', engine: 'G3LCNM402268' } },
];

/** The demo clock (the board's: 1:10 pm). */
export const NOW_TEXT = '1:10 pm';

export type Where = 'wait' | 'pickup' | 'gone';
/** What the desk saved. lead = new lead for a caller; held = goes to a caller later; nocall = customer said no; attach = added to a lead we had. */
export interface SvcRec {
  id: string; at: string; by: string; f: Policy; job: string; ready: string; where: Where; consent: 'yes' | 'no';
  kind: 'lead' | 'held' | 'nocall' | 'attach'; owner: string; holdOn: string;
  /** a telecaller took the lead off Today; the desk's record stays */
  removed?: { by: string; at: string };
}
/** A board lead whose customer the desk says is at the workshop, by customer name. */
export interface HereRec { at: string; by: string; till: string; where: Where }

export const recsOf = (ctx: MobileCtx): SvcRec[] => ctx.self.state.svcMade || [];
export const hereOf = (ctx: MobileCtx): Record<string, HereRec> => ctx.self.state.svcHere || {};

const addDays = (iso: string, n: number) => { const d = new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000); return d.toISOString().slice(0, 10); };
export const isoIn = (days: number) => addDays(DEMO_TODAY, days);
/** "14 Nov" for this year and next, with the year when it is not 2026. */
export const dShort = (iso: string) => { const t = fmtDate(iso); return /2026$/.test(t) ? t.replace(/ 2026$/, '') : t; };
export const daysText = (n: number | null) => (n == null ? '' : n < 0 ? 'expired ' + -n + (n === -1 ? ' day ago' : ' days ago') : n === 0 ? 'ends today' : n + (n === 1 ? ' day left' : ' days left'));

/** Who is signed in, from the board's label ("Signed in as Naresh, Service advisor"). */
export function whoAmI(v: any): { name: string; role: string } {
  const m = /Signed in as ([^,]+), (.+)$/.exec(String((v.me && v.me.label) || ''));
  return m ? { name: m[1], role: m[2] } : { name: '', role: '' };
}

/** The next caller for a new service-desk lead, by the Lead rules method: fewest open leads first
 *  (the board's counts include the desk's leads), or an equal share in turn. Only active telecallers. */
export function nextCaller(ctx: MobileCtx, svc: any): string {
  const callers: string[] = (svc && svc.callers) || [];
  if (!callers.length) return '';
  if (svc.method === 'equal') { const n = recsOf(ctx).filter((r) => r.kind === 'lead').length; return callers[n % callers.length]; }
  const open: Record<string, number> = svc.open || {};
  return callers.slice().sort((a, b) => (open[a] || 0) - (open[b] || 0))[0];
}

/** How the caller should treat it, in one line. */
export function whereLine(where: Where, ready: string, delivered?: boolean): string {
  if (where === 'wait') return 'At the workshop now' + (ready ? ', car ready ' + ready : '');
  if (where === 'pickup') return ready && !delivered ? 'Comes back for the car at ' + ready : 'Comes back to collect the car';
  return 'Not at the workshop';
}

/** Leads from the service desk as Today cards, for their caller (a team lead and the admin see all). */
export function svcCards(ctx: MobileCtx, v: any): any[] {
  const me = whoAmI(v);
  const all = me.role === 'Team lead' || me.role === 'Admin';
  const W: Record<string, number> = { wait: 0, pickup: 1, gone: 2 };
  return recsOf(ctx).filter((r) => r.kind === 'lead' && !r.removed && (all || r.owner === me.name)).sort((a, b) => W[a.where] - W[b.where]).map((r) => {
    const c = policyCard(ctx, r.f);
    const days = daysTo(r.f.odEnd);
    const here = r.where === 'wait', pickup = r.where === 'pickup';
    const prio = here || (days != null && days <= 7) ? 5 : pickup ? 4 : c.prio;
    const why = here ? 'At the workshop now' + (r.ready ? ' till ' + r.ready : '') + ' · call while the customer is here'
      : pickup ? 'Collects the car' + (r.ready ? ' at ' + r.ready : '') + ' · call before then'
        : 'Scanned at the service desk by ' + r.by + ' at ' + r.at;
    const tags = [{ text: 'Service desk', cls: '-blue', ai: false }].concat(here ? [{ text: 'At workshop now', cls: '-orange', ai: false }] : []);
    return {
      ...c, svc: true, prio, prioLabel: 'Priority ' + prio + ' of 5',
      stars: [1, 2, 3, 4, 5].map((n) => ({ cls: n <= prio ? '-on' : '' })),
      moodSay: 'New lead', leadType: 'From service · ' + insurerOf(r.f) + (all ? ' · ' + r.owner : ''),
      tags, summary: (days != null && days < 0 ? 'Policy expired ' + -days + (days === -1 ? ' day' : ' days') + ' ago, inspection needed · ' : '') + why,
      open: () => ctx.set({ mAdd: { step: 'form', mode: 'edit', f: { ...r.f }, svcId: r.id, tried: false } }),
    };
  });
}

/** A board lead's queue card gets "At workshop now" when the desk says the customer is here. */
export function hereFor(ctx: MobileCtx, name: any): HereRec | null {
  const h = hereOf(ctx)[plain(name)];
  return h && h.where !== 'gone' ? h : null;
}
/** The same without what the card's tag already says. */
export const hereLine = (h: HereRec) => (h.till ? (h.where === 'wait' ? 'Car ready ' + h.till : 'Collects the car at ' + h.till) + ' · ' : '') + 'told by ' + h.by + ', service desk, at ' + h.at;
export const hereText = (h: HereRec) => (h.where === 'wait' ? 'At the workshop now' + (h.till ? ', car ready ' + h.till : '') : 'In for service, collects the car' + (h.till ? ' at ' + h.till : '')) + ' · told by ' + h.by + ' at ' + h.at;

/** The policy the scan reads for a car (sample version: what is on the car's copy, or from the lead). */
export function scanFor(car: ShopCar | null, lead: any): Partial<Policy> {
  if (car && car.scan) return car.scan;
  if (lead) {
    const end = isoIn(Number(lead.dn) || 0);
    const pt = lead.ptype === 'OD only' ? 'OD only' : 'OD+TP';
    // what the copy says; the mobile is left out: the lead already has it, and the desk does not see CRM numbers
    return { name: lead.name, model: lead.model, insurer: lead.ins === 'Not known' ? '' : lead.ins, ptype: pt as Policy['ptype'], odEnd: end, tpEnd: pt === 'OD only' ? addDays(end, 365 * 2) : end,
      ncb: NCB_OK.indexOf(String(lead.ncb)) >= 0 ? String(lead.ncb) : '0', polNo: lead.polNo || '', idv: lead.idv ? String(Math.round(parseFloat(lead.idv) * 100000)) : '' };
  }
  return {};
}
const NCB_OK = ['0', '20', '25', '35', '45', '50'];
export const blankFor = (car: { name: string; model: string; reg: string } | null): Policy => ({ ...emptyPolicy(), leadType: 'From service', name: car ? car.name : '', model: car ? car.model : '', reg: car ? car.reg : '' });
export { normReg, digits };
