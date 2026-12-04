// Renewed with us: the customer paid and the policy was issued on the insurer's portal (not through the app).
// The caller records the payment (amount, method, transaction ID, date) and uploads the policy copy. AI reads
// the policy and checks it against the lead: the customer, the car, the insurer and policy no, that cover
// starts without a gap, and that the premium is what was paid.
// - Everything matches: the lead closes as Converted, credited to the caller and counted in Stats. The next
//   expiry comes from the policy, and the lead comes back to the queue about 60 days before it.
// - Something does not match: the record goes to the team lead to check ("Needs check") instead.
// Opens from Call outcome › Connected › Renewed with us, and from "Mark as renewed" on the lead.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';
import { plainName } from './stages';
import { vehicleOf } from './vals/lead-summary';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TODAY = '2026-11-08'; // the board's demo date
const BACK_DAYS = 60;       // back in the queue this many days before the next expiry
const INSURERS = ['Cholamandalam', 'ICICI Lombard', 'HDFC ERGO', 'Bajaj Allianz', 'Tata AIG', 'IndusInd General', 'SBI General', 'Digit', 'Acko', 'New India', 'United India', 'Royal Sundaram'];
const METHODS = ['UPI', 'Card', 'Net banking', 'Cheque', 'Cash'];
const READ_MS = 1600;
// what a failed check means, in plain words (for the team lead and the toast)
const ISSUE: Record<string, string> = {
  'Customer': 'the policy is in another name', 'Car': 'the car on the policy is different', 'Insurer and policy no': 'the insurer is not the one picked',
  'No break in cover': 'there is a gap in cover', 'Premium = payment': 'the premium differs from the payment',
};

const rupees = (t: any) => +String(t || '').replace(/[^\d]/g, '') || 0;
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const fromYmd = (t: string) => { const p = String(t).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const pretty = (d: Date) => d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** "20 Nov" (this year's expiry) → a date */
function endOf(t: any): Date | null {
  const m = /(\d{1,2})\s+([A-Z][a-z]{2})(?:\s+(\d{4}))?/.exec(String(t || ''));
  if (!m) return null;
  const mi = MON.indexOf(m[2]);
  return mi < 0 ? null : new Date(m[3] ? +m[3] : 2026, mi, +m[1]);
}

interface Form { ins: string; amt: string; method: string; utr: string; paidOn: string; file: string }
interface Read { name: string; reg: string; chassis: string; ins: string; polNo: string; start: string; end: string; prem: number }
interface Draft { k: number; call: boolean; f: Form; reading: boolean; read: Read | null; tried: boolean }
export interface RenRec {
  status: 'converted' | 'check'; own: string; prem: number; ins: string; polNo: string; method: string; utr: string; paidOn: string;
  next: string; back: string; issues: string[]; at: string; name: string;
}

/** m.ren.*: the sheet, plus the status line on the lead. */
export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const sel = v.sel || {};
  const name = plainName(sel.name);
  const meLabel = String((v.me && v.me.label) || '');
  const me = (/Signed in as ([^,]+)/.exec(meLabel) || [])[1] || 'You';
  const isTL = /Team lead|Admin/.test(meLabel);
  const recs: Record<string, RenRec> = s.renSet || {};
  const rec: RenRec | null = recs[s.sel] || null;

  // ---- on the lead: what was recorded, and the team lead's check
  const decide = (ok: boolean) => () => {
    const cur = (self.state.renSet || {})[s.sel]; if (!cur) return;
    const all = { ...(self.state.renSet || {}) };
    if (ok) all[s.sel] = { ...cur, status: 'converted', issues: [] }; else delete all[s.sel];
    const hadd = { ...(self.state.hadd || {}) };
    const t = ok ? 'Renewal checked by ' + me + ' · closed as converted' : 'Renewal check: not accepted by ' + me + ' · ' + cur.issues.join('; ') + ' · ask ' + cur.own + ' to fix it';
    hadd[s.sel] = [{ when: 'Today 1:10 pm', by: me, t, msg: true, qs: true }].concat(hadd[s.sel] || []);
    ctx.set({ renSet: all, hadd, mToast: ok ? name + ': closed as converted, credited to ' + cur.own + '.' : name + ': sent back to ' + cur.own + ' to fix.' });
  };
  const status = rec ? {
    on: true, ok: rec.status === 'converted', check: rec.status === 'check', cls: rec.status === 'converted' ? '-ok' : '-check',
    title: rec.status === 'converted' ? 'Renewed with us · converted' : 'Renewed with us · needs a check',
    line: rec.ins + ' · ' + inr(rec.prem) + ' · policy ' + rec.polNo + ' · paid by ' + rec.method + (rec.utr ? ' ' + rec.utr : '') + ' on ' + rec.paidOn,
    short: rec.status === 'converted' ? rec.ins + ' ' + inr(rec.prem) + ' · credited to ' + rec.own + ' · next expiry ' + rec.next + ' · back in the queue ' + rec.back : 'Waiting for the team lead: ' + rec.issues.join('; '),
    sub: rec.status === 'converted' ? 'Credited to ' + rec.own + '. Next expiry ' + rec.next + '; back in the queue ' + rec.back + '.' : 'Waiting for the team lead: ' + rec.issues.join('; ') + '.',
    canDecide: rec.status === 'check' && isTL, approve: decide(true), reject: decide(false),
  } : { on: false, cls: '', short: '' };

  // ---- the sheet
  const close = () => ctx.set({ mRen: null });
  const tabs: any[] = v.qTabs || [];
  const firstIns = (() => {
    const live = tabs.filter((t) => t.live && rupees(t.amt) > 0)[0] || tabs.filter((t) => rupees(t.amt) > 0)[0];
    return live ? INSURERS.filter((x) => x.indexOf(String(live.name)) === 0)[0] || String(live.name) : '';
  })();
  // the board's outcome option opens it with only { k, call }: fill in the empty form
  const norm = (x: any): Draft | null => (!x ? null : x.f ? x : { k: x.k, call: !!x.call, f: { ins: firstIns, amt: '', method: '', utr: '', paidOn: TODAY, file: '' }, reading: false, read: null, tried: false });
  const d: Draft | null = s.mRen && s.mRen.k === s.sel ? norm(s.mRen) : null;
  const openSheet = (call: boolean) => () => {
    if (rec && rec.status === 'converted') { ctx.note(name + ' is already closed as renewed with us.'); return; }
    ctx.set({ mRen: { k: s.sel, call, f: { ins: firstIns, amt: '', method: '', utr: '', paidOn: TODAY, file: '' }, reading: false, read: null, tried: false } });
  };
  const base = { status, mark: openSheet(false), canMark: !rec, layers: [{ id: 'renew', open: !!d, close }] };
  if (!d) return { ...base, open: false };

  const f = d.f;
  // a change after the policy is read is checked against what was read (a different insurer shows as a mismatch)
  const put = (p: Partial<Form>, more?: Partial<Draft>) => { const cur = norm(self.state.mRen); if (cur && cur.k === d.k) ctx.set({ mRen: { ...cur, ...(more || {}), f: { ...cur.f, ...p } } }); };
  const val = (e: any) => String((e && e.target && e.target.value) || '');
  const veh = vehicleOf(ctx, sel.name) || {};
  const cv = (re: RegExp) => (((veh.car || []).filter((x: any) => re.test(x.k))[0] || {}).v || '');
  const reg = cv(/^Reg/), chassis = cv(/^Chassis/);
  const oldEnd = endOf(sel.end);
  const quoteOf = (ins: string) => { const t = tabs.filter((x) => ins.indexOf(String(x.name)) === 0 && rupees(x.amt) > 0)[0]; return t ? rupees(t.amt) : 0; };

  // AI reads the policy copy. (Here: what a correct policy for this lead would say. The premium is the
  // insurer's quote when there is one, else the amount paid.)
  const upload = (e: any) => {
    const file = e && e.target && e.target.files && e.target.files[0];
    if (!file) return;
    if (!/pdf|image/.test(String(file.type || '')) && !/\.(pdf|jpe?g|png)$/i.test(file.name)) { ctx.note('Use the policy PDF or a photo of it.'); return; }
    put({ file: file.name }, { reading: true, read: null });
    setTimeout(() => {
      const cur = norm(self.state.mRen); if (!cur || cur.k !== d.k) return;
      const start = oldEnd ? addDays(oldEnd, 1) : fromYmd(cur.f.paidOn || TODAY);
      const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1);
      const ins = cur.f.ins || firstIns || 'Cholamandalam';
      const seed = [...(reg + name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
      const read: Read = {
        name, reg, chassis, ins, polNo: ins.slice(0, 3).toUpperCase() + '/' + (3000000 + (seed % 6999999)) + '/26',
        start: pretty(start), end: pretty(end), prem: quoteOf(ins) || rupees(cur.f.amt),
      };
      ctx.set({ mRen: { ...cur, reading: false, read } });
    }, READ_MS);
  };

  const amt = rupees(f.amt);
  const isCash = f.method === 'Cash';
  const r = d.read;
  const checks = r ? [
    { k: 'Customer', ok: r.name === name, v: r.name, why: r.name === name ? 'Same as the lead' : 'The policy is in another name' },
    { k: 'Car', ok: r.reg === reg && r.chassis === chassis, v: [r.reg, r.chassis ? 'chassis …' + r.chassis.slice(-6) : ''].filter(Boolean).join(' · '), why: 'Reg and chassis no match the lead' },
    { k: 'Insurer and policy no', ok: r.ins === f.ins && !!r.polNo, v: r.ins + ' · ' + r.polNo, why: r.ins === f.ins ? 'As picked above' : 'You picked ' + (f.ins || 'no insurer') + '; the policy is from ' + r.ins },
    (() => { const st = endOf(r.start), gap = st && oldEnd ? Math.round((st.getTime() - oldEnd.getTime()) / 86400000) - 1 : 0; const ok = gap <= 0; return { k: 'No break in cover', ok, v: 'Starts ' + r.start + ' · ends ' + r.end, why: ok ? 'Old policy ends ' + (oldEnd ? pretty(oldEnd) : 'not known') : gap + ' days without cover after the old policy' }; })(),
    { k: 'Premium = payment', ok: !!amt && Math.abs(r.prem - amt) <= 1, v: 'Policy ' + inr(r.prem) + ' · paid ' + (amt ? inr(amt) : '—'), why: !amt ? 'Add the amount paid' : Math.abs(r.prem - amt) <= 1 ? 'Same amount' : 'Differs by ' + inr(Math.abs(r.prem - amt)) },
  ].map((c) => ({ ...c, cls: c.ok ? '-ok' : '-bad', mark: c.ok ? '✓' : '✗', say: (c.ok ? 'Matches: ' : 'Does not match: ') + c.k, issue: ISSUE[c.k] + (c.k === 'Premium = payment' && amt ? ' by ' + inr(Math.abs(r.prem - amt)) : '') })) : [];
  const bad = checks.filter((c) => !c.ok);
  const missing = [!f.ins && 'insurer', !amt && 'amount paid', !f.method && 'payment method', !isCash && !f.utr.trim() && 'transaction ID', !f.paidOn && 'payment date', !f.file && 'policy copy'].filter(Boolean) as string[];
  const err = d.tried && missing.length ? 'Add the ' + missing.join(', ') + '.' : '';

  const save = () => {
    if (missing.length || !r) { put({}, { tried: true }); return; }
    if (d.reading) return;
    const next = endOf(r.end) || addDays(new Date(2026, 10, 8), 365);
    const rr: RenRec = {
      status: bad.length ? 'check' : 'converted', own: me, prem: r.prem || amt, ins: r.ins, polNo: r.polNo, method: f.method, utr: f.utr.trim(),
      paidOn: pretty(fromYmd(f.paidOn)), next: pretty(next), back: pretty(addDays(next, -BACK_DAYS)), issues: bad.map((c) => c.issue), at: '1:10 pm', name,
    };
    const st = self.state, k = d.k;
    const hadd = { ...(st.hadd || {}) };
    // during a call, or with a call not logged yet, this is that call's outcome
    const cs = st.cs && st.cs.k === k ? st.cs : null;
    const dur = cs ? (cs.st === 'ended' ? cs.dur : Math.max(1, Math.round((Date.now() - cs.t0) / 1000))) : null;
    const t = 'Renewed with us · ' + r.ins + ' ' + inr(rr.prem) + ' · ' + f.method + (rr.utr ? ' ' + rr.utr : '') + ' · ' + (bad.length ? 'sent to the team lead to check' : 'policy checked by AI · converted');
    hadd[k] = [cs ? { when: 'Today 1:10 pm', by: me, t, dur } : { when: 'Today 1:10 pm', by: me, t, msg: true, qs: true }].concat(hadd[k] || []);
    ctx.set({
      renSet: { ...(st.renSet || {}), [k]: rr }, hadd, mRen: null,
      ...(cs ? { cs: null, calling: false } : {}), ...(st.oc && st.oc.k === k ? { oc: null } : {}), ...(st.mSheet === 'outcome' ? { mSheet: null } : {}),
      mToast: bad.length ? 'Sent to the team lead to check: ' + bad.map((c) => c.issue).join('; ') + '.' : name + ' closed as converted. Next expiry ' + rr.next + '; back in your queue ' + rr.back + '.',
    });
  };

  return {
    ...base, open: true, close, save,
    title: 'Renewed with us', who: name + (reg ? ' · ' + reg : ''),
    insOpts: [{ val: '', label: 'Pick the insurer', on: !f.ins }].concat(INSURERS.map((x) => ({ val: x, label: x, on: f.ins === x }))),
    onIns: (e: any) => put({ ins: val(e) }),
    amt: f.amt, onAmt: (e: any) => { const n = rupees(val(e)); put({ amt: n ? n.toLocaleString('en-IN') : '' }); },
    methods: METHODS.map((m) => ({ label: m, press: f.method === m ? 'true' : 'false', pick: () => put({ method: m }) })),
    utr: f.utr, onUtr: (e: any) => put({ utr: val(e).toUpperCase() }), utrK: isCash ? 'Receipt no (optional)' : f.method === 'Cheque' ? 'Cheque no' : 'Transaction ID / UTR',
    paidOn: f.paidOn, today: TODAY, onPaidOn: (e: any) => put({ paidOn: val(e) || TODAY }),
    upload, file: f.file, hasFile: !!f.file, noFile: !f.file, reading: d.reading,
    hasRead: !!r, checks, allOk: !!r && !bad.length, someBad: !!r && bad.length > 0,
    verdict: !r ? '' : bad.length ? bad.length + (bad.length === 1 ? ' thing does' : ' things do') + ' not match. Saving sends it to the team lead to check.' : 'Everything matches. Saving closes the lead as converted.',
    verdictCls: r && bad.length ? '-bad' : '-ok',
    saveLabel: r && bad.length ? 'Send to team lead' : 'Close as converted',
    err, hasErr: !!err,
  };
}
