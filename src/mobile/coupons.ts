// Coupons a customer holds (the wallet): issued, redeemed with an OTP, removed only with a manager's approval.
// Pure: the lead's Coupons tab (phone and desktop), the service desk and the Approvals queue all read it.
//
// How it works
//  - A coupon offered on a quote is only a promise. It is issued (with its own code and expiry) when the policy is
//    issued, so nothing reaches the customer before they have bought the policy.
//  - To use a coupon, the customer gets an OTP by SMS on their registered mobile. Staff type it in with the job card or
//    bill number; three wrong tries and a new OTP is needed. A redeemed coupon cannot be used again.
//  - Nobody can delete an issued coupon. Anyone can ask to remove one, with a reason; a manager who did not ask decides
//    in Approvals. A used or expired coupon cannot be removed.
import { type Req, COUPON_VALUE, listOf, latestFor, removalApprover, nameOf } from './approvals';

/** held: confirmed with the customer's OTP for this renewal; it counts as used when the customer pays, and comes off
 *  again if they do not renew with us. */
export type CpState = 'promised' | 'unused' | 'held' | 'removing' | 'redeemed' | 'removed' | 'expired';
export interface Coupon {
  code: string; name: string; value: number;
  /** Where it came from: the policy it was issued with. */
  from: string;
  /** Issue date and expiry, as shown ('' while only promised). */
  issued: string; till: string;
  st: CpState;
  /** Redeemed: when, who, the job card or bill, and that the customer's OTP was checked. */
  used?: { when: string; by: string; ref: string };
  /** Removal: who asked, why, who decided, and (when declined) the approver's note. */
  rm?: { by: string; why: string; to?: string; dBy?: string; when?: string; note?: string };
}

/** How long a coupon issued today is valid. */
export const VALID_DAYS: Record<string, number> = { '₹1,000 service coupon': 365, 'Accessories ₹750': 365, 'Free interior cleaning': 90, '₹500 renewal coupon': 365 };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TODAY = new Date(2026, 10, 8);
const fmtD = (d: Date) => d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
export const tillFor = (name: string) => { const d = new Date(TODAY); d.setDate(d.getDate() + (VALID_DAYS[name] || 90)); return fmtD(d); };

const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** A coupon's own code, the same every time for the same lead and coupon: KKP-7Q2M8. */
export const codeFor = (lead: string, name: string) => 'KKP-' + (hash(lead + '|' + name) % 60466176).toString(36).toUpperCase().padStart(5, '0');
/** The OTP the customer gets for the nth send (demo: worked out, not random, so the demo can show it). */
export const otpFor = (code: string, n: number) => String(100000 + (hash(code + ':' + n) % 900000));
export const OTP_TRIES = 3;

/**
 * What customers already hold: coupons issued with last year's policy (renewed with us, or the new-car policy sold
 * with the car). Leads lost to others or new to us hold none. Sample until the backend keeps the wallet.
 */
/** One coupon issued earlier (its code includes the issue date, so a second coupon of the same kind gets its own). */
const P = (lead: string, name: string, value: number, from: string, issued: string, till: string, used?: { when: string; by: string; ref: string }): Coupon =>
  ({ code: codeFor(lead, name + '|' + issued), name, value, from, issued, till, st: used ? 'redeemed' : 'unused', ...(used ? { used } : {}) });
const S = (lead: string, issued: string, pol: string, used?: { when: string; by: string; ref: string }, more: Coupon[] = []): Coupon[] => [
  ...more,
  P(lead, '₹500 renewal coupon', 500, 'Issued with policy ' + pol, issued, '31 Dec 2026'),
  ...(used ? [P(lead, 'Free car wash', 300, 'Issued with policy ' + pol, issued, '30 Sep 2026', used)] : []),
];
export const SAMPLE: Record<string, Coupon[]> = {
  'Priya Sharma': S('Priya Sharma', '21 Nov 2025', '10110182226262', { when: '12 Aug 2026', by: 'Naresh', ref: 'JC-2608-1187' },
    [P('Priya Sharma', 'Free interior cleaning', 600, 'Given at the service visit · JC-2609-0904', '22 Sep 2026', '21 Dec 2026')]),
  'Mohammed Irfan': S('Mohammed Irfan', '26 Nov 2025', '20240371155820', undefined,
    [P('Mohammed Irfan', '₹1,000 service coupon', 1000, 'Issued with policy 20240371155820', '26 Nov 2025', '25 Nov 2026')]),
  'Sunita Rao': S('Sunita Rao', '5 Nov 2025', '31008827614492', { when: '2 Jul 2026', by: 'Naresh', ref: 'JC-2607-0412' }),
  'Ramesh Kumar': S('Ramesh Kumar', '15 Nov 2025', '10110234118801', { when: '19 Aug 2026', by: 'Naresh', ref: 'JC-2608-1530' },
    [P('Ramesh Kumar', '₹1,000 service coupon', 1000, 'Issued with policy 10110234118801', '15 Nov 2025', '15 Nov 2026')]),
  'Suresh Babu': S('Suresh Babu', '16 Nov 2025', '40227719300456', undefined,
    [P('Suresh Babu', 'Free interior cleaning', 600, 'Issued with policy 40227719300456', '16 Nov 2025', '14 Feb 2026')]),
  'Kavya Nair': S('Kavya Nair', '7 Dec 2025', '51200683447712', undefined,
    [P('Kavya Nair', 'Accessories ₹750', 750, 'Came with the new car', '7 Dec 2025', '6 Dec 2026')]),
  'Venkat Swamy': S('Venkat Swamy', '2 Dec 2025', '10110245560098', { when: '24 Sep 2026', by: 'Naresh', ref: 'JC-2609-0877' },
    [P('Venkat Swamy', 'Accessories ₹750', 750, 'Issued with policy 10110245560098', '2 Dec 2025', '1 Dec 2026')]),
  'Rahul Verma': S('Rahul Verma', '23 Nov 2025', '10110199207734', undefined,
    [P('Rahul Verma', '₹1,000 service coupon', 1000, 'Issued with policy 10110199207734', '23 Nov 2025', '22 Nov 2026')]),
};
/** "31 Dec 2026" → days from today (8 Nov 2026); NaN if not a date. */
export function daysLeft(till: string): number {
  const m = /^(\d{1,2}) (\w{3}) (\d{4})$/.exec(till || '');
  if (!m) return NaN;
  const d = new Date(Number(m[3]), MON.indexOf(m[2]), Number(m[1]));
  return Math.round((d.getTime() - TODAY.getTime()) / 86400000);
}

/** The pay stage of a lead (board state.pay: 0 none, 1 link sent, 2 paid, 3 policy issued, 4 copy sent). */
export const stageOf = (state: any, k: number) => { const p = (state && state.pay) || {}; return p[k] != null ? p[k] : (k === 1 ? 1 : 0); };
/** Coupons offered on this lead's quote: the caller's pick for the open lead, else what was last asked for or approved. */
export function promisedOf(state: any, k: number, lead: string): string[] {
  if (state && state.cps && state.cps.k === k && Array.isArray(state.cps.list)) return state.cps.list;
  const r = latestFor(state, lead);
  return r ? (r.st === 'ok' && r.dCps ? r.dCps : r.cps).slice() : [];
}

/** Removal requests for coupons (in the Approvals queue). */
export const removals = (state: any): Req[] => listOf(state).filter((r) => r.kind === 'remove');

/** The renewal coupon the customer already holds (issued with last year's policy): it is used on this renewal from the
 *  wallet, with their OTP, never issued again. Other earlier coupons (service, accessories) do not stop a new one. */
export const heldNames = (lead: string) => (SAMPLE[lead] || []).filter((c) => c.name === '₹500 renewal coupon').map((c) => c.name);
/** "2026-12-31" → "31 Dec 2026" */
const fromYmd = (t: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ''); return m ? Number(m[3]) + ' ' + MON[Number(m[2]) - 1] + ' ' + m[1] : ''; };

/**
 * When the policy is issued, the quote's coupons are issued: kept per lead (the board holds one coupon pick at a time),
 * with their expiry. Returns the state to merge and a line for History, or nothing if already issued.
 */
export function issuePatch(state: any, k: number, lead: string, stage: number): { cpIss?: any; line: string } {
  if (stage < 3 || ((state && state.cpIss) || {})[k]) return { line: '' };
  const held = heldNames(lead);
  const list = promisedOf(state, k, lead).filter((n) => held.indexOf(n) < 0);
  const exp = state && state.cps && state.cps.k === k ? state.cps.exp || {} : {};
  return {
    cpIss: { ...((state && state.cpIss) || {}), [k]: { lead, list, exp } },
    line: list.length ? 'Issued with the policy: ' + list.join(', ') + '. Codes sent to the customer by SMS.' : '',
  };
}

/** Everything the customer on lead `k` holds or has been promised, newest first. */
export function walletOf(state: any, k: number, lead: string): Coupon[] {
  const iss = ((state && state.cpIss) || {})[k];
  const issuedNow = !!iss || stageOf(state, k) >= 3;
  const held = heldNames(lead);
  const exp: Record<string, string> = iss ? iss.exp || {} : (state && state.cps && state.cps.k === k ? state.cps.exp || {} : {});
  // a coupon the customer already holds (the renewal coupon) is used from the wallet; the rest of the quote's are new
  const names: string[] = iss ? iss.list : promisedOf(state, k, lead).filter((n) => held.indexOf(n) < 0);
  const fresh: Coupon[] = names.map((n) => ({
    code: codeFor(lead, n + '|' + fmtD(TODAY)), name: n, value: COUPON_VALUE[n] || 0,
    from: issuedNow ? 'Issued with this year’s policy' : 'Offered on the quote', issued: issuedNow ? fmtD(TODAY) : '', till: issuedNow ? fromYmd(exp[n]) || tillFor(n) : '',
    st: issuedNow ? 'unused' : 'promised',
  }));
  const kept: Record<string, any> = ((state && state.cpw) || {})[lead] || {};
  const asks = removals(state).filter((r) => r.lead === lead);
  return fresh.concat((SAMPLE[lead] || []).map((c) => ({ ...c }))).map((c) => {
    const x = kept[c.code];
    let out: Coupon = x ? { ...c, ...x } : c;
    // held on this renewal: used once the customer pays
    if (out.st === 'held' && stageOf(state, k) >= 2) out = { ...out, st: 'redeemed' };
    if (out.st === 'unused' && daysLeft(out.till) < 0) out = { ...out, st: 'expired' };
    if (out.st === 'unused') {
      const ask = asks.filter((r) => r.code === c.code)[0];
      if (ask && ask.st === 'wait') return { ...out, st: 'removing', rm: { by: ask.by, why: ask.why, to: removalApprover(state, ask.by) } };
      if (ask && ask.st === 'no') return { ...out, rm: { by: ask.by, why: ask.why, dBy: ask.dBy, when: ask.dAt, note: ask.note } };
    }
    return out;
  });
}
/** Issued and still usable: the count on the Coupons tab. */
export const unusedOf = (w: Coupon[]) => w.filter((c) => c.st === 'unused').length;

/** A request to remove an issued coupon. Any manager but the one who asked decides it. */
export function removalReq(state: any, lead: string, c: Coupon, why: string, when: string, extra: Partial<Req> = {}): Req {
  const me = nameOf(state);
  return {
    id: 'rm' + c.code + String(listOf(state).length), kind: 'remove', code: c.code,
    lead, car: '', reg: '', ins: '', prem: 0, days: 0, by: me, br: 'Kukatpally', at: when,
    disc: 0, cps: [c.name], why, to: 'Manager', st: 'wait', ...extra,
  };
}

/** Reminders the journey already sent by itself (Admin → Messages → Sent log), so nobody sends a second one. */
export const AUTO_REMINDED: Record<string, string> = {
  [codeFor('Ramesh Kumar', '₹1,000 service coupon|15 Nov 2025')]: 'today 11:00 am (automatic, 7 days before)',
  [codeFor('Kavya Nair', 'Accessories ₹750|7 Dec 2025')]: '6 Nov 11:00 am (automatic, 30 days before)',
};
/** When the customer was last reminded about each coupon: automatic sends and the ones staff sent by hand. */
export const remindedOf = (state: any): Record<string, string> => ({ ...AUTO_REMINDED, ...((state && state.cpRem) || {}) });

/** Can this coupon be used, or asked to be removed? */
export const canUse = (c: Coupon) => c.st === 'unused';
export const canAskRemove = (c: Coupon) => c.st === 'unused';

/** The customer's mobile, masked as the OTP message says it: +91 98•••••345 */
export const maskMob = (d: string) => (d && d.length >= 10 ? '+91 ' + d.slice(0, 2) + '•••••' + d.slice(-3) : 'their registered mobile');

/** Check an OTP. `sent` is how many were sent (the latest is valid); `tries` the wrong ones so far. */
export function checkOtp(code: string, sent: number, tries: number, typed: string): { ok: boolean; left: number; why: string } {
  const t = String(typed || '').replace(/\D/g, '');
  if (!sent) return { ok: false, left: OTP_TRIES, why: 'Send the OTP to the customer first.' };
  if (tries >= OTP_TRIES) return { ok: false, left: 0, why: 'Too many wrong tries. Send a new OTP.' };
  if (t.length !== 6) return { ok: false, left: OTP_TRIES - tries, why: 'Type the 6-digit OTP the customer got.' };
  if (t === otpFor(code, sent)) return { ok: true, left: OTP_TRIES - tries, why: '' };
  const left = OTP_TRIES - tries - 1;
  return { ok: false, left, why: left > 0 ? 'Wrong OTP. ' + left + (left === 1 ? ' try' : ' tries') + ' left.' : 'Wrong OTP again. Send a new OTP.' };
}
