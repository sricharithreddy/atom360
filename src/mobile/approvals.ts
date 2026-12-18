// Discount and coupon approvals: the rules, and the sample requests.
// One place for the rules so the desktop board, the phone, the settings card and the tests all agree.
//
// How it works
//  - A telecaller may give a discount up to their own limit, and coupons up to a free amount, without asking.
//  - Above that, if approvals are on, the manager decides. Above the manager's limit the admin decides.
//  - Above the admin's limit, or more coupons than the hard cap, it is not allowed at all.
//  - If approvals are off, there is nobody to ask: a discount above the telecaller's limit is not allowed,
//    and a telecaller may give coupons up to the hard cap.
//  - A manager giving a discount is held to the manager's limit, and above it asks the admin.
// The limits come from Admin → Approvals (state.payo.disc and state.aprS).

export type Role = 'Telecaller' | 'Manager' | 'Admin';
export type Level = 'free' | 'ask' | 'no';

/** The most each role may give or approve, in percent off the own-damage premium. */
export interface Limits { tc: number; tl: number; ad: number }
export interface Rules {
  /** Bigger discounts go to the manager (and the admin above that). Off: above the telecaller's limit is not allowed. */
  dOn: boolean;
  /** Extra coupons go to the manager. Off: telecallers may give up to the most per renewal. */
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
/**
 * Coupons the customer has already earned (the loyalty coupon every returning customer gets). They are not a
 * concession, so they do not use up the caller's free coupons; they still count towards the most on one renewal.
 */
export const EARNED: Record<string, boolean> = { '₹500 renewal coupon': true };

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
/** ₹1.88 L, ₹52.6k, ₹900 */
export const inrShort = (n: number) => (n >= 100000 ? '₹' + (n / 100000).toFixed(2).replace(/\.?0+$/, '') + ' L' : n >= 10000 ? '₹' + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : inr(n));
export const couponsValue = (cps: string[]) => cps.reduce((a, c) => a + (COUPON_VALUE[c] || 0), 0);
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
const isAre = (n: number) => (n === 1 ? ' is ' : ' are ');

export interface Verdict {
  level: Level;
  /** Who has to say yes, when level is 'ask'. */
  to: '' | 'Manager' | 'Admin';
  /** Why, in plain words: one line per thing that is over. */
  lines: string[];
  /** For the telecaller: the discount alone and the coupons alone. */
  disc: Level; cps: Level;
}

const own = (role: Role, l: Limits) => (role === 'Admin' ? l.ad : role === 'Manager' ? l.tl : l.tc);

/**
 * Where a discount of `pct` and a set of coupons stand for someone in `role`.
 * Never throws; `pct` below zero counts as zero.
 */
export function judge(role: Role, pctIn: number, cps: string[], lim: Limits, r: Rules): Verdict {
  const pct = Math.max(0, Number(pctIn) || 0);
  const lines: string[] = [];
  let disc: Level = 'free', cpl: Level = 'free';
  let to: '' | 'Manager' | 'Admin' = '';
  const raise = (who: 'Manager' | 'Admin') => { if (to !== 'Admin') to = who; };

  // ---- discount
  const mine = own(role, lim);
  if (pct > mine) {
    const word = role === 'Telecaller' ? 'your' : 'the';
    if (!r.dOn) { disc = 'no'; lines.push(pct + '% is above ' + word + ' ' + mine + '% limit. Approvals are off, so it cannot be given.'); }
    else if (role === 'Telecaller' && pct <= lim.tl) { disc = 'ask'; raise('Manager'); lines.push(pct + '% is above your ' + mine + '% limit.'); }
    else if (role !== 'Admin' && pct <= lim.ad) { disc = 'ask'; raise('Admin'); lines.push(pct + '% is above ' + (role === 'Telecaller' ? 'what a manager may approve (' + lim.tl + '%)' : 'the manager limit of ' + mine + '%') + '.'); }
    else { disc = 'no'; lines.push(pct + '% is more than the most that can be approved (' + lim.ad + '%).'); }
  }

  // ---- coupons
  const n = cps.length;
  if (n > r.cMax) { cpl = 'no'; lines.push(plural(n, 'coupon', 'coupons') + isAre(n) + 'more than the most on one renewal (' + r.cMax + ').'); }
  else if (role === 'Telecaller') {
    // with approvals off there is nobody to ask: a telecaller gives up to the hard cap
    // coupons the customer already earned do not use up the free allowance
    const given = cps.filter((c) => !EARNED[c]), gn = given.length, gv = couponsValue(given);
    const over = r.cOn && (gn > r.cFreeN || gv > r.cFreeV);
    if (over) {
      cpl = 'ask'; raise('Manager');
      const byN = gn > r.cFreeN, byV = gv > r.cFreeV;
      lines.push(byN && byV ? plural(gn, 'coupon', 'coupons') + ' worth ' + inr(gv) + isAre(gn) + 'above your ' + plural(r.cFreeN, 'coupon', 'coupons') + ' and ' + inr(r.cFreeV) + ' limit.'
        : byN ? plural(gn, 'coupon', 'coupons') + isAre(gn) + 'above your limit of ' + r.cFreeN + '.'
          : 'Coupons worth ' + inr(gv) + ' are above your ' + inr(r.cFreeV) + ' limit.');
    }
  }
  // (a manager or the admin gives coupons up to the hard cap without asking)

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
  to: 'Manager' | 'Admin';
  st: ReqStatus;
  /** What the approver decided. */
  dBy?: string; dAt?: string; dDisc?: number; dCps?: string[]; note?: string;
  /** Own damage only (third party already paid): the whole premium before GST is own damage and add-ons. */
  od?: boolean;
  /** A request to remove an issued coupon (coupons.ts), not a discount or coupon offer. `code` is the coupon's. */
  kind?: 'remove'; code?: string;
}
const isOffer = (r: Req) => r.kind !== 'remove';

/** The sample queue: what Ravi and Vikram see on a normal working day. */
export const SEED: Req[] = [
  { id: 'a1', lead: 'Arjun Reddy', car: 'i20 Asta', reg: 'TS07 HK 2210', ins: 'Cholamandalam', prem: 17200, days: 21, by: 'Anitha', br: 'Kukatpally', at: 'Today 12:35 pm', disc: 8, cps: [], why: 'Acko quoted him ₹16,400 online for this year. 8% brings ours to about ₹16,550, within ₹150 of it, with zero dep and RSA, which the Acko one does not have. Calling him at 3:40 pm.', to: 'Manager', st: 'wait' },
  { id: 'a2', lead: 'Venkat Swamy', od: true, car: 'Creta EX', reg: 'TG11 MK 4410', ins: 'Cholamandalam', prem: 19900, days: 23, by: 'Harsha', br: 'Kukatpally', at: 'Today 11:05 am', disc: 5, cps: ['₹1,000 service coupon', 'Accessories ₹750'], why: 'Another dealer quoted about ₹1,200 less. 5% with a service coupon and accessories should keep him. Calling him at 4:40 pm.', to: 'Manager', st: 'wait' },
  { id: 'a3', lead: 'Fatima Begum', od: true, car: 'Venue', reg: 'TG13 FB 5521', ins: 'Cholamandalam', prem: 16300, days: 19, by: 'Anitha', br: 'Kukatpally', at: 'Today 12:58 pm', disc: 11, cps: [], why: 'Insured with New India, not with us. New India offered her ₹14,900 to renew; ours is ₹16,300. 11% brings it to about ₹14,860, just under theirs, with zero dep. Want this ready for the 5 pm call.', to: 'Admin', st: 'wait' },
  { id: 'a4', lead: 'Sunita Rao', car: 'Venue SX', reg: 'TS10 GA 7781', ins: 'Cholamandalam', prem: 14800, days: -4, by: 'Anitha', br: 'Kukatpally', at: 'Today 11:34 am', disc: 0, cps: ['₹1,000 service coupon', 'Accessories ₹750'], why: 'Expired 4 Nov and not answering. She services with us; a service coupon and accessories in the WhatsApp may get her to book the inspection.', to: 'Manager', st: 'wait' },
  { id: 'd1', lead: 'Rahul Verma', od: true, car: 'Creta Electric', reg: 'TG09 RV 7720', ins: 'Cholamandalam', prem: 31400, days: 14, by: 'Meghana', br: 'Kukatpally', at: 'Yesterday 4:25 pm', disc: 12, cps: [], why: 'His wife found an online quote about ₹3,000 lower. They decide after seeing ours on WhatsApp.', to: 'Admin', st: 'ok', dBy: 'Vikram', dAt: 'Today 10:20 am', dDisc: 10, dCps: [], note: 'Gave 10%. Send it with the cover side by side; the online one has no zero dep.' },
  { id: 'd2', lead: 'Suresh Babu', car: 'Tucson', reg: 'TS09 SB 1010', ins: 'Cholamandalam', prem: 32160, days: 7, by: 'Anitha', br: 'Kukatpally', at: 'Yesterday 4:05 pm', disc: 5, cps: ['₹1,000 service coupon', 'Accessories ₹750'], why: 'Asked for more than 5%. Two coupons on top of 5% should close it today.', to: 'Manager', st: 'ok', dBy: 'Ravi', dAt: 'Yesterday 4:30 pm', dDisc: 5, dCps: ['₹1,000 service coupon', 'Accessories ₹750'] },
  { id: 'd3', lead: 'Lakshmi Devi', car: 'Grand i10 Nios', reg: 'TS12 LD 0921', ins: 'Digit · last year', prem: 9400, days: 25, by: 'Anitha', br: 'Kukatpally', at: 'Yesterday 6:10 pm', disc: 10, cps: [], why: 'Lost to Digit online last year. On DND, so WhatsApp only. 10% off may win her back.', to: 'Manager', st: 'no', dBy: 'Ravi', dAt: 'Yesterday 6:40 pm', note: 'There is no quote on her lead yet. Get one first; if she replies and price is the issue, ask again with it.' },
];

export const REQ_MY_BRANCH = 'Kukatpally';

/**
 * Sample figures for the approver's header: what was approved earlier this month (1 to 7 Nov), before the
 * requests in the live queue. Only what went above a caller's own limit is here; Stats has every coupon given.
 */
export const MONTH_APPROVED: Record<'branch' | 'all', { n: number; no: number; disc: number; cps: number }> = {
  branch: { n: 21, no: 4, disc: 18600, cps: 11900 },
  all: { n: 38, no: 7, disc: 34200, cps: 21400 },
};

export function listOf(state: any): Req[] { return Array.isArray(state && state.aprQ) ? state.aprQ : SEED; }

/** What the approver may decide: the manager those sent to the manager, the admin everything. */
export function canDecide(role: Role, r: Req, lim: Limits, me = ''): boolean {
  if (r.st !== 'wait') return false;
  // nobody approves their own request
  if (me && r.by === me) return false;
  // removing an issued coupon: any manager who did not ask
  if (r.kind === 'remove') return role === 'Manager' || role === 'Admin';
  if (role === 'Admin') return true;
  return role === 'Manager' && tierOf(r, lim) === 'Manager';
}

/** The most the approver may give for this request (a manager is held to the manager limit). */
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

/** Third party per year (IRDAI): over 1,500 cc ₹7,897 (Tucson), electric ₹6,712, else ₹3,416; plus ₹750 owner-driver cover (₹15 lakh, IRDAI 2018). */
const tpFor = (car: string) => (/tucson/i.test(car) ? 7897 : /electric|ioniq|kona/i.test(car) ? 6712 : 3416) + 750;
/**
 * Rough rupees a discount takes off. The discount is on own damage only: the premium before GST, less third party
 * (none when it is own damage only) and the usual zero dep, RSA and engine protect add-ons (₹3,567).
 */
export const discAmount = (prem: number, pct: number, car = '', od = false) => {
  const net = prem / 1.18, base = Math.max(net * 0.3, net - (od ? 0 : tpFor(car)) - 3567);
  return Math.round(base * Math.max(0, pct) / 100);
};
/** Who decides a request now: the manager limit may have been lowered since it was sent. */
export const tierOf = (r: Req, lim: Limits): 'Manager' | 'Admin' => (r.to === 'Admin' || (isOffer(r) && r.disc > lim.tl) ? 'Admin' : 'Manager');
/** Minutes since 1 Nov, from "Today 12:35 pm", "Yesterday 4:05 pm" or "6 Nov 6:02 pm" (today is 8 Nov). */
export function minutesOf(at: string): number {
  const m = /^(Today|Yesterday|(\d+) \w+)\s+(\d+):(\d+)\s*(am|pm)/i.exec(String(at || ''));
  if (!m) return 0;
  const day = m[1] === 'Today' ? 8 : m[1] === 'Yesterday' ? 7 : Number(m[2]);
  const h = (Number(m[3]) % 12) + (m[5].toLowerCase() === 'pm' ? 12 : 0);
  return day * 1440 + h * 60 + Number(m[4]);
}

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
  // a request belongs to the lead, not to whoever asked: a moved lead or a manager opening it sees the same answer
  void me;
  const mine = list.filter((r) => r.lead === lead && isOffer(r))[0];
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
  return adminAccess(state)[me] ? 'Admin' : 'Manager';
};
/** Manager and admin names, for "Ask Ravi". The admin is the first manager who has admin access. */
export const approverOf = (state: any, tier: 'Manager' | 'Admin', by = ''): string => {
  // the caller's own manager (Admin → Team → Reports to)
  if (tier === 'Manager') return ((state && state.adRep) || {})[by || nameOf(state)] || 'Ravi';
  const a = adminAccess(state);
  return a.vikram ? 'Vikram' : a.ravi ? 'Ravi' : 'Vikram';
};
/** Who decides a coupon removal: the asker's manager, or for a manager's own request the other manager. */
export const removalApprover = (state: any, by: string): string => (by === 'Ravi' ? 'Vikram' : by === 'Vikram' ? 'Ravi' : approverOf(state, 'Manager', by));

/** The limits and rules in force. The discount limits and the discount switch live with the insurer settings (state.payo). */
export function settingsOf(state: any): { lim: Limits; rules: Rules } {
  const p = (state && state.payo) || {};
  return { lim: { ...LIMITS0, ...(p.disc || {}) }, rules: { ...RULES0, ...((state && state.aprS) || {}), dOn: p.over !== 'no' } };
}

/** The caller's latest request for a lead: until they change anything, the lead shows what they asked for. */
const ownLatest = (state: any, lead: string): Req | undefined => (lead ? listOf(state).filter((r) => r.lead === lead && isOffer(r))[0] : undefined);
/** The latest request on a lead, whoever asked. */
export const latestFor = ownLatest;
/** The coupons chosen for the selected lead (the board keeps one list, for one lead at a time), else those last asked for. */
export const couponsOf = (state: any, lead = ''): string[] => {
  if (state && state.cps && state.cps.k === state.sel && Array.isArray(state.cps.list)) return state.cps.list;
  const r = ownLatest(state, lead);
  return r ? (r.st === 'ok' && r.dCps ? r.dCps : r.cps).slice() : [];
};
/** The discount typed for a lead, else the one last asked for (or what was approved). */
export const wantedOf = (state: any, lead: string): number => {
  const w = ((state && state.aprW) || {})[lead];
  if (w != null) return Math.max(0, Number(w) || 0);
  const r = ownLatest(state, lead);
  return r ? (r.st === 'ok' && r.dDisc != null ? r.dDisc : r.disc) : 0;
};

/**
 * A discount is the insurer's own: the quote has to be re-priced with it (a new premium and a new payment link)
 * before it goes to the customer. `q` is the quote about to be sent, with the discount already on it (`disc`).
 */
export function quoteReason(wanted: number, q: { disc?: number; kind?: string; ins?: string; amt?: number | null } | null | undefined): string {
  if (!q || q.amt == null || !q.ins) return '';
  const d = Number(q.disc) || 0;
  if (wanted === d) return '';
  if (wanted > 0) return (q.kind === 'live' ? 'Put the ' + wanted + '% discount on the ' + q.ins + ' quote' : 'Get the ' + q.ins + ' quote re-priced at ' + wanted + '% off') + ' first';
  return 'The ' + q.ins + ' quote still has ' + d + '% off. Take it off, or set the discount back to ' + d + '%';
}
/** The new premium once the insurer takes `pct` off own damage (the discount is before GST). */
export const discountedPremium = (base: number, pct: number, car = '', od = false) => Math.round(base - discAmount(base, pct, car, od) * 1.18);

/** Messages that carry the price or the payment link wait for approval like Send does; the link also waits for the inspection and needs a live link. */
export const msgGate = (state: any, lead: string, tpl: string, q?: any): string => (tpl === 'quote' || tpl === 'pay' ? gateReason(state, lead) || quoteReason(wantedOf(state, lead), q) || (tpl === 'pay' && q && q.payHold ? String(q.payHold) : '') : '');

/** Why Send is blocked for this lead, or '' when the discount and coupons can go. */
export function gateReason(state: any, lead: string): string {
  const { lim, rules } = settingsOf(state);
  const role = roleOf(state);
  const s = statusFor(role, nameOf(state), lead, wantedOf(state, lead), couponsOf(state, lead), lim, rules, listOf(state));
  const to = s.verdict.to ? approverOf(state, s.verdict.to, s.req ? s.req.by : '') : '';
  switch (s.kind) {
    case 'no': return 'Not allowed: ' + (s.verdict.lines[0] || 'over the limit');
    case 'need':
      if (s.req && s.req.st === 'ok') return s.req.dBy + ' approved ' + askLine(s.req.dDisc != null ? s.req.dDisc : s.req.disc, s.req.dCps || s.req.cps).toLowerCase() + '. Use that, or ask again';
      return 'Ask ' + to + ' to approve the ' + (s.verdict.disc === 'ask' && s.verdict.cps === 'ask' ? 'discount and coupons' : s.verdict.disc === 'ask' ? 'discount' : 'coupons') + ' first';
    case 'wait': return 'Waiting for ' + to + ' to approve';
    case 'declined': return (s.req && s.req.dBy ? s.req.dBy : 'The approver') + ' declined this. Change the discount or coupons';
    default: return '';
  }
}
