// Discount and coupon approvals: the rules, and the sample requests.
// One place for the rules so the desktop board, the phone, the settings card and the tests all agree.
//
// How it works
//  - A telecaller may give a discount up to their own limit, and coupons up to a free amount, without asking.
//  - Above that, if approvals are on, the team lead decides. Above the team lead's limit the admin decides.
//  - Above the admin's limit, or more coupons than the hard cap, it is not allowed at all.
//  - If approvals are off, there is nobody to ask: a discount above the telecaller's limit is not allowed,
//    and a telecaller may give coupons up to the hard cap.
//  - A team lead giving a discount is held to the team lead's limit, and above it asks the admin.
// The limits come from Admin → Approvals (state.payo.disc and state.aprS).

export type Role = 'Telecaller' | 'Team lead' | 'Admin';
export type Level = 'free' | 'ask' | 'no';

/** The most each role may give or approve, in percent off the own-damage premium. */
export interface Limits { tc: number; tl: number; ad: number }
export interface Rules {
  /** Bigger discounts go to the team lead (and the admin above that). Off: above the telecaller's limit is not allowed. */
  dOn: boolean;
  /** Extra coupons go to the team lead. Off: telecallers may give up to the most per renewal. */
  cOn: boolean;
  /** Coupons a telecaller may give without asking, and what they may be worth in all. */
  cFreeN: number; cFreeV: number;
  /** The most on one renewal, even with approval. */
  cMax: number;
  /** The telecaller must say why when asking. */
  reason: boolean;
}

export const LIMITS0: Limits = { tc: 5, tl: 10, ad: 15 };
export const RULES0: Rules = { dOn: true, cOn: true, cFreeN: 1, cFreeV: 1000, cMax: 3, reason: true };

/** What each coupon is worth to the customer (the dealership's cost). */
export const COUPON_VALUE: Record<string, number> = { '₹500 renewal coupon': 500, '₹1,000 service coupon': 1000, 'Accessories ₹750': 750, 'Free interior cleaning': 600 };
export const COUPONS = Object.keys(COUPON_VALUE);

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
/** ₹1.88 L, ₹52.6k, ₹900 */
export const inrShort = (n: number) => (n >= 100000 ? '₹' + (n / 100000).toFixed(2).replace(/\.?0+$/, '') + ' L' : n >= 10000 ? '₹' + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : inr(n));
export const couponsValue = (cps: string[]) => cps.reduce((a, c) => a + (COUPON_VALUE[c] || 0), 0);
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

export interface Verdict {
  level: Level;
  /** Who has to say yes, when level is 'ask'. */
  to: '' | 'Team lead' | 'Admin';
  /** Why, in plain words: one line per thing that is over. */
  lines: string[];
  /** For the telecaller: the discount alone and the coupons alone. */
  disc: Level; cps: Level;
}

const own = (role: Role, l: Limits) => (role === 'Admin' ? l.ad : role === 'Team lead' ? l.tl : l.tc);

/**
 * Where a discount of `pct` and a set of coupons stand for someone in `role`.
 * Never throws; `pct` below zero counts as zero.
 */
export function judge(role: Role, pctIn: number, cps: string[], lim: Limits, r: Rules): Verdict {
  const pct = Math.max(0, Number(pctIn) || 0);
  const lines: string[] = [];
  let disc: Level = 'free', cpl: Level = 'free';
  let to: '' | 'Team lead' | 'Admin' = '';
  const raise = (who: 'Team lead' | 'Admin') => { if (to !== 'Admin') to = who; };

  // ---- discount
  const mine = own(role, lim);
  if (pct > mine) {
    const word = role === 'Telecaller' ? 'your' : 'the';
    if (!r.dOn) { disc = 'no'; lines.push(pct + '% is above ' + word + ' ' + mine + '% limit. Approvals are off, so it cannot be given.'); }
    else if (role === 'Telecaller' && pct <= lim.tl) { disc = 'ask'; raise('Team lead'); lines.push(pct + '% is above your ' + mine + '% limit.'); }
    else if (role !== 'Admin' && pct <= lim.ad) { disc = 'ask'; raise('Admin'); lines.push(pct + '% is above ' + (role === 'Telecaller' ? 'what a team lead may approve (' + lim.tl + '%)' : 'the team lead limit of ' + mine + '%') + '.'); }
    else { disc = 'no'; lines.push(pct + '% is more than the most that can be approved (' + lim.ad + '%).'); }
  }

  // ---- coupons
  const n = cps.length, val = couponsValue(cps);
  if (n > r.cMax) { cpl = 'no'; lines.push(plural(n, 'coupon', 'coupons') + ' is more than the most on one renewal (' + r.cMax + ').'); }
  else if (role === 'Telecaller') {
    // with approvals off there is nobody to ask: a telecaller gives up to the hard cap
    const over = r.cOn && (n > r.cFreeN || val > r.cFreeV);
    if (over) { cpl = 'ask'; raise('Team lead'); lines.push(plural(n, 'coupon', 'coupons') + ' worth ' + inr(val) + ' is above ' + plural(r.cFreeN, 'coupon', 'coupons') + ' or ' + inr(r.cFreeV) + '.'); }
  }
  // (a team lead or the admin gives coupons up to the hard cap without asking)

  const level: Level = disc === 'no' || cpl === 'no' ? 'no' : disc === 'ask' || cpl === 'ask' ? 'ask' : 'free';
  return { level, to: level === 'ask' ? to : '', lines, disc, cps: cpl };
}

// ---------------------------------------------------------------- requests
export type ReqStatus = 'wait' | 'ok' | 'no';
export interface Req {
  id: string;
  lead: string; car: string; reg: string; ins: string; prem: number;
  /** Days left on the old policy (negative: expired). */
  days: number;
  /** The telecaller and their outlet. */
  by: string; br: string; at: string;
  disc: number; cps: string[]; why: string;
  to: 'Team lead' | 'Admin';
  st: ReqStatus;
  /** What the approver decided. */
  dBy?: string; dAt?: string; dDisc?: number; dCps?: string[]; note?: string;
}

/** The sample queue: what Ravi and Vikram see on a normal working day. */
export const SEED: Req[] = [
  { id: 'a1', lead: 'Suresh Babu', car: 'Tucson', reg: 'TS09 SB 1010', ins: 'HDFC ERGO', prem: 31900, days: 7, by: 'Anitha', br: 'Kukatpally', at: 'Today 12:48 pm', disc: 9, cps: [], why: 'Another dealer quoted ₹2,000 less. He will pay today if we match it.', to: 'Team lead', st: 'wait' },
  { id: 'a2', lead: 'Venkat Swamy', car: 'Creta EX', reg: 'TG11 MK 4410', ins: 'ICICI Lombard', prem: 20450, days: 23, by: 'Harsha', br: 'Kukatpally', at: 'Today 12:21 pm', disc: 5, cps: ['₹1,000 service coupon', 'Accessories ₹750'], why: 'Third renewal with us. Asked for something extra for staying.', to: 'Team lead', st: 'wait' },
  { id: 'a3', lead: 'Mohammed Irfan', car: 'Verna SX', reg: 'TG08 JQ 9012', ins: 'SBI General', prem: 25100, days: 17, by: 'Anitha', br: 'Kukatpally', at: 'Today 11:40 am', disc: 14, cps: [], why: 'Says the online price is ₹2,900 lower. Agreed to renew on a call at 3:30 pm if matched.', to: 'Admin', st: 'wait' },
  { id: 'a4', lead: 'Sunita Rao', car: 'Venue SX', reg: 'TS10 GA 7781', ins: 'Tata AIG', prem: 15250, days: -4, by: 'Meghana', br: 'Kukatpally', at: 'Yesterday 5:05 pm', disc: 0, cps: ['₹500 renewal coupon', '₹1,000 service coupon'], why: 'Policy expired 4 days ago. A coupon may bring her back before the inspection.', to: 'Team lead', st: 'wait' },
  { id: 'd1', lead: 'Rahul Verma', car: 'Creta Electric', reg: 'TG09 RV 7720', ins: 'Bajaj Allianz', prem: 32050, days: 14, by: 'Anitha', br: 'Kukatpally', at: 'Today 10:12 am', disc: 8, cps: [], why: 'Compared with another dealer’s quote.', to: 'Team lead', st: 'ok', dBy: 'Ravi', dAt: 'Today 10:31 am', dDisc: 8, dCps: [] },
  { id: 'd2', lead: 'Priya Sharma', car: 'Venue S(O)', reg: 'TG08 GH 1123', ins: 'IndusInd General', prem: 10640, days: 12, by: 'Harsha', br: 'Kukatpally', at: 'Yesterday 4:50 pm', disc: 9, cps: ['Free interior cleaning'], why: 'Wants the same price as last year.', to: 'Team lead', st: 'ok', dBy: 'Ravi', dAt: 'Yesterday 5:20 pm', dDisc: 6, dCps: ['Free interior cleaning'], note: 'Gave 6%, not 9%. The cleaning stays.' },
  { id: 'd3', lead: 'Kavya Nair', car: 'Exter SX', reg: 'TG09 FB 3301', ins: 'Cholamandalam', prem: 9850, days: 28, by: 'Anitha', br: 'Kukatpally', at: 'Yesterday 2:15 pm', disc: 7, cps: [], why: 'First renewal. Asked for a discount.', to: 'Team lead', st: 'no', dBy: 'Ravi', dAt: 'Yesterday 2:40 pm', note: 'Premium is already low and she has 28 days. Offer the ₹500 coupon instead.' },
  { id: 'd4', lead: 'Ramesh Kumar', car: 'Creta SX D', reg: 'TS09 EX 4521', ins: 'ICICI Lombard', prem: 18920, days: 6, by: 'Harsha', br: 'Kukatpally', at: '6 Nov 6:02 pm', disc: 13, cps: [], why: 'Five renewals with us. Threatens to move.', to: 'Admin', st: 'ok', dBy: 'Vikram', dAt: '6 Nov 6:30 pm', dDisc: 13, dCps: [] },
];

export const REQ_MY_BRANCH = 'Kukatpally';

/** Sample figures for the approver's header: what was given this month on top of the live queue. */
export const MONTH_GIVEN = { disc: 186400, cps: 52600, approved: 41, declined: 7 };

export function listOf(state: any): Req[] { return Array.isArray(state && state.aprQ) ? state.aprQ : SEED; }

/** What the approver may decide: the team lead those sent to the team lead, the admin everything. */
export function canDecide(role: Role, r: Req, lim: Limits): boolean {
  if (r.st !== 'wait') return false;
  if (role === 'Admin') return true;
  return role === 'Team lead' && r.to === 'Team lead' && r.disc <= lim.tl;
}

/** The most the approver may give for this request (a team lead is held to the team lead limit). */
export const maxFor = (role: Role, lim: Limits) => (role === 'Admin' ? lim.ad : lim.tl);

/**
 * Does an approved request already cover what the telecaller now wants?
 * (Raising the discount or adding a coupon after approval needs a new approval.)
 */
export function covers(r: Req, pct: number, cps: string[]): boolean {
  if (r.st !== 'ok') return false;
  const d = r.dDisc != null ? r.dDisc : r.disc, c = r.dCps || r.cps;
  return pct <= d && cps.every((x) => c.indexOf(x) >= 0);
}

/** The same wants as a waiting request (so asking twice does nothing). */
export function sameAsk(r: Req, pct: number, cps: string[]): boolean {
  return r.st === 'wait' && r.disc === pct && r.cps.length === cps.length && cps.every((x) => r.cps.indexOf(x) >= 0);
}

/** "12% off · 2 coupons (₹1,750)" */
export function askLine(disc: number, cps: string[]): string {
  const p: string[] = [];
  if (disc > 0) p.push(disc + '% off');
  if (cps.length) p.push(plural(cps.length, 'coupon', 'coupons') + ' (' + inr(couponsValue(cps)) + ')');
  return p.join(' · ') || 'Nothing';
}

/** Rough rupees a discount takes off: own damage is about three quarters of the premium before GST. */
export const discAmount = (prem: number, pct: number) => Math.round((prem / 1.18) * 0.75 * pct / 100);

// ---------------------------------------------------------------- one lead, one caller
/** free: send as it is · no: cannot be given · need: ask first · wait: asked, no answer yet · ok: approved · declined: asked and refused */
export type Kind = 'free' | 'no' | 'need' | 'wait' | 'ok' | 'declined';
export interface Status { kind: Kind; verdict: Verdict; req?: Req }

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.indexOf(x) >= 0);

/**
 * Where a caller stands on one lead. `list` has the newest request first, so the first one for this
 * caller and lead is the latest. Changing the ask after an answer needs a new request.
 */
export function statusFor(role: Role, me: string, lead: string, pct: number, cps: string[], lim: Limits, rules: Rules, list: Req[]): Status {
  const verdict = judge(role, pct, cps, lim, rules);
  if (verdict.level === 'free') return { kind: 'free', verdict };
  if (verdict.level === 'no') return { kind: 'no', verdict };
  const mine = list.filter((r) => r.lead === lead && r.by === me)[0];
  if (!mine) return { kind: 'need', verdict };
  if (covers(mine, pct, cps)) return { kind: 'ok', verdict, req: mine };
  if (sameAsk(mine, pct, cps)) return { kind: 'wait', verdict, req: mine };
  if (mine.st === 'no' && mine.disc === pct && sameSet(mine.cps, cps)) return { kind: 'declined', verdict, req: mine };
  return { kind: 'need', verdict, req: mine };
}

// ---------------------------------------------------------------- from the board's state
const NAME_OF: Record<string, string> = { anitha: 'Anitha', harsha: 'Harsha', ravi: 'Ravi', vikram: 'Vikram', naresh: 'Naresh', prakash: 'Prakash' };
export const nameOf = (state: any): string => NAME_OF[state && state.me] || 'Anitha';
/** Admin is access added to a manager's own login, not a login of its own (state.admAcc, Admin → Team). */
export const adminAccess = (state: any): Record<string, boolean> => ({ vikram: true, ...((state && state.admAcc) || {}) });
export const roleOf = (state: any): Role => {
  const me = state && state.me;
  if (me !== 'ravi' && me !== 'vikram') return 'Telecaller';
  return adminAccess(state)[me] ? 'Admin' : 'Team lead';
};
/** Team lead and admin names, for "Ask Ravi". The admin is the first manager who has admin access. */
export const approverOf = (state: any, tier: 'Team lead' | 'Admin'): string => {
  if (tier === 'Team lead') return 'Ravi';
  const a = adminAccess(state);
  return a.vikram ? 'Vikram' : a.ravi ? 'Ravi' : 'Vikram';
};

/** The limits and rules in force. The discount limits and the discount switch live with the insurer settings (state.payo). */
export function settingsOf(state: any): { lim: Limits; rules: Rules } {
  const p = (state && state.payo) || {};
  return { lim: { ...LIMITS0, ...(p.disc || {}) }, rules: { ...RULES0, ...((state && state.aprS) || {}), dOn: p.over !== 'no' } };
}

/** The coupons chosen for the selected lead (the board keeps one list, for one lead at a time). */
export const couponsOf = (state: any): string[] => (state && state.cps && state.cps.k === state.sel && Array.isArray(state.cps.list) ? state.cps.list : []);
export const wantedOf = (state: any, lead: string): number => Math.max(0, Number(((state && state.aprW) || {})[lead]) || 0);

/** Why Send is blocked for this lead, or '' when the discount and coupons can go. */
export function gateReason(state: any, lead: string): string {
  const { lim, rules } = settingsOf(state);
  const role = roleOf(state);
  const s = statusFor(role, nameOf(state), lead, wantedOf(state, lead), couponsOf(state), lim, rules, listOf(state));
  const to = s.verdict.to ? approverOf(state, s.verdict.to) : '';
  switch (s.kind) {
    case 'no': return 'Not allowed: ' + (s.verdict.lines[0] || 'over the limit');
    case 'need': return 'Ask ' + to + ' to approve the ' + (s.verdict.disc === 'ask' && s.verdict.cps === 'ask' ? 'discount and coupons' : s.verdict.disc === 'ask' ? 'discount' : 'coupons') + ' first';
    case 'wait': return 'Waiting for ' + to + ' to approve';
    case 'declined': return (s.req && s.req.dBy ? s.req.dBy : 'The approver') + ' declined this. Change the discount or coupons';
    default: return '';
  }
}
