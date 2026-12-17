import type { MobileCtx } from '../logic';
import { plain } from '../profile';
import { leadRows } from '../leadinfo';
import { NOW_TEXT } from '../pickup';
import {
  type Req, COUPONS, COUPON_VALUE, MONTH_GIVEN, REQ_MY_BRANCH, approverOf, inr, inrShort, couponsValue, couponsOf, wantedOf,
  askLine, canDecide, discAmount, listOf, maxFor, nameOf, roleOf, settingsOf, statusFor, judge,
} from '../approvals';

/** Discount and coupon approvals (m.apr.*): the approver's screen (manager and admin), the telecaller's strip on a
 *  lead, and the Admin → Approvals settings. Rules live in ../approvals.ts. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const tog = (on: boolean) => ({ press: on ? 'true' : 'false', bg: on ? '#166534' : '#C9CEE0', knob: on ? '18px' : '2px' });
const NOTES = ['Customer is a repeat buyer', 'Match what you said on the call', 'Too high for this car', 'Ask for less'];
const plural = (n: number, a: string, b: string) => n + ' ' + (n === 1 ? a : b);

export default function (v: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const role = roleOf(s), me = nameOf(s);
  const isTeam = ctx.shown(v.adm && v.adm.navShow);
  const isAdmin = role === 'Admin';
  const { lim, rules } = settingsOf(s);
  const list = listOf(s);
  const set = ctx.set;
  const when = 'Today ' + NOW_TEXT;
  const log = (t: string, extra: any = {}) => set({ adLog: [{ when, by: me, t }].concat(s.adLog || []), ...extra });

  // ---------------------------------------------------------------- the approver's screen
  const mine = (r: Req) => isAdmin || r.br === REQ_MY_BRANCH;
  const visible = list.filter(mine);
  const waiting = visible.filter((r) => r.st === 'wait');
  const forMe = waiting.filter((r) => canDecide(role, r, lim));
  const decided = visible.filter((r) => r.st !== 'wait');
  const tab: 'wait' | 'done' = s.aprTab === 'done' ? 'done' : 'wait';
  const ed: Record<string, any> = s.aprEd || {};
  const setEd = (id: string, patch: any) => set({ aprEd: { ...ed, [id]: { ...(ed[id] || {}), ...patch } } });

  const decide = (r: Req, ok: boolean) => () => {
    const e = ed[r.id] || {};
    const disc = ok ? Math.min(maxFor(role, lim), e.disc != null ? e.disc : r.disc) : 0;
    const cps: string[] = ok ? (e.cps || r.cps) : [];
    const note = String(e.note || '').trim();
    const next = list.map((x) => (x.id === r.id ? { ...x, st: ok ? 'ok' : 'no', dBy: me, dAt: when, dDisc: ok ? disc : undefined, dCps: ok ? cps : undefined, note } as Req : x));
    const changed = ok && (disc !== r.disc || cps.length !== r.cps.length);
    const what = (ok ? 'Approved ' : 'Declined ') + askLine(ok ? disc : r.disc, ok ? cps : r.cps).toLowerCase() + ' for ' + r.lead + ' (asked by ' + r.by + ')';
    const rest = { ...ed }; delete rest[r.id];
    log(what, { aprQ: next, aprEd: rest, mToast: ok ? (changed ? 'Approved with changes. ' : 'Approved. ') + r.by + ' can send it now.' : 'Declined. ' + r.by + ' is told.' });
  };
  const openLead = (r: Req) => () => {
    const row = leadRows(ctx).filter((x) => x.name === r.lead)[0];
    if (!row) { ctx.note('Search for ' + r.lead + ' to open the lead.'); return; }
    ctx.self.setState({ view: 'today', sel: row.k, open: true, msg: null });
  };
  const dayText = (d: number) => (d < 0 ? 'Expired ' + -d + (d === -1 ? ' day ago' : ' days ago') : d + (d === 1 ? ' day left' : ' days left'));

  const card = (r: Req) => {
    const e = ed[r.id] || {};
    const can = canDecide(role, r, lim);
    const disc = e.disc != null ? e.disc : r.disc;
    const cps: string[] = e.cps || r.cps;
    const max = maxFor(role, lim);
    const changed = disc !== r.disc || cps.length !== r.cps.length;
    const why = judge('Telecaller', r.disc, r.cps, lim, { ...rules, dOn: true });
    return {
      id: r.id, lead: r.lead, car: r.car + (r.reg ? ' · ' + r.reg : ''), ins: r.ins, prem: inr(r.prem), days: dayText(r.days), daysBad: r.days < 0 || r.days <= 7,
      dayCls: r.days < 0 ? '-red' : r.days <= 7 ? '-orange' : '', by: r.by, at: r.at, ask: askLine(r.disc, r.cps), off: r.disc > 0 ? '≈ ' + inr(discAmount(r.prem, r.disc)) + ' off the own-damage premium' : '',
      why: r.why, over: why.lines.map((t) => ({ t })), hasWhy: !!r.why, waitFor: r.st === 'wait' && !can ? 'Waiting for ' + approverOf(s, r.to) : '',
      open: openLead(r),
      st: r.st, isWait: r.st === 'wait', isOk: r.st === 'ok', isNo: r.st === 'no', can,
      toTag: r.to === 'Admin' ? 'Needs admin access' : 'Manager',
      // approve with changes
      hasDisc: r.disc > 0, disc: String(disc), max, discMax: 'Up to ' + max + '%', discId: 'apd' + r.id,
      onDisc: (ev: any) => { const n = Math.max(0, Math.min(max, parseInt(ev && ev.target ? ev.target.value : '0', 10) || 0)); setEd(r.id, { disc: n }); },
      discOff: disc > 0 ? '≈ ' + inr(discAmount(r.prem, disc)) + ' off' : '',
      hasCps: r.cps.length > 0,
      cps: r.cps.map((c, x) => ({ label: c, val: inr(COUPON_VALUE[c] || 0), on: cps.indexOf(c) >= 0, id: 'apc' + r.id + x, toggle: () => setEd(r.id, { cps: cps.indexOf(c) >= 0 ? cps.filter((y) => y !== c) : cps.concat([c]) }) })),
      note: String(e.note || ''), noteId: 'apn' + r.id, onNote: (ev: any) => setEd(r.id, { note: ev && ev.target ? ev.target.value : '' }),
      chips: NOTES.map((t) => ({ label: t, pick: () => setEd(r.id, { note: t }) })),
      approveLabel: changed ? 'Approve with changes' : 'Approve', approve: decide(r, true), decline: decide(r, false),
      // after the decision
      doneLine: r.st === 'ok' ? 'Approved ' + askLine(r.dDisc != null ? r.dDisc : r.disc, r.dCps || r.cps) + ' · ' + r.dBy + ' · ' + r.dAt : 'Declined · ' + r.dBy + ' · ' + r.dAt,
      shrunk: r.st === 'ok' && ((r.dDisc != null && r.dDisc < r.disc) || (r.dCps && r.dCps.length < r.cps.length)),
      doneNote: r.note || '', doneCls: r.st === 'ok' ? '-ok' : '-no',
    };
  };
  const cards = (tab === 'wait' ? waiting : decided).map(card);
  const todayDone = decided.filter((r) => /^Today/.test(r.dAt || '')).length;
  const liveGiven = decided.filter((r) => r.st === 'ok' && /^Today/.test(r.dAt || '')).reduce((a, r) => a + discAmount(r.prem, r.dDisc != null ? r.dDisc : r.disc), 0);
  const liveCps = decided.filter((r) => r.st === 'ok' && /^Today/.test(r.dAt || '')).reduce((a, r) => a + couponsValue(r.dCps || r.cps), 0);
  const tabs = [
    { id: 'wait', label: 'Waiting', n: String(waiting.length), on: tab === 'wait', sel: tab === 'wait' ? 'true' : 'false', pick: () => set({ aprTab: 'wait' }) },
    { id: 'done', label: 'Decided', n: String(decided.length), on: tab === 'done', sel: tab === 'done' ? 'true' : 'false', pick: () => set({ aprTab: 'done' }) },
  ];
  const screen = {
    tabs, isWait: tab === 'wait', cards, none: cards.length === 0,
    noneText: tab === 'wait' ? 'Nothing is waiting. Callers will ask here when they want to go above their limit.' : 'No decisions yet.',
    kpis: [
      { k: 'Waiting for you', v: String(forMe.length), sub: waiting.length > forMe.length ? waiting.length - forMe.length + ' for ' + approverOf(s, 'Admin') : (forMe.length ? 'Oldest ' + (waiting.filter((r) => canDecide(role, r, lim))[0] || ({} as any)).at : 'All clear'), cls: forMe.length > 0 ? '-hot' : '' },
      { k: 'Decided today', v: String(todayDone), sub: 'Approved or declined', cls: '' },
      { k: 'Given this month', v: inrShort(MONTH_GIVEN.disc + liveGiven + MONTH_GIVEN.cps + liveCps), sub: 'Discounts ' + inrShort(MONTH_GIVEN.disc + liveGiven) + ' · coupons ' + inrShort(MONTH_GIVEN.cps + liveCps), cls: '' },
    ],
    head: role === 'Admin' ? 'Requests from every outlet' : 'Requests from ' + REQ_MY_BRANCH,
    rule: role === 'Admin' ? 'You decide anything up to ' + lim.ad + '%.' : 'You decide up to ' + lim.tl + '%. Bigger ones go to ' + approverOf(s, 'Admin') + '.',
  };

  // ---------------------------------------------------------------- the telecaller's strip on a lead
  const lead = v.sel && v.sel.name ? plain(v.sel.name) : '';
  const wanted = lead ? wantedOf(s, lead) : 0;
  const cps = couponsOf(s);
  const status = lead ? statusFor(role, me, lead, wanted, cps, lim, rules, list) : null;
  const to = status && status.verdict.to ? approverOf(s, status.verdict.to) : '';
  const vehicle = String((v.sel && v.sel.vehicle) || '').split(/\s*·\s*/);
  const dm = /Expired\s+(\d+)/.exec(String((v.sel && v.sel.days) || '')) || null, dp = /(\d+)/.exec(String((v.sel && v.sel.days) || ''));
  const days = dm ? -Number(dm[1]) : dp ? Number(dp[1]) : 0;
  const amt = v.send && Number(v.send.amt) > 0 ? Number(v.send.amt) : Number(String((v.sel && v.sel.premium) || '').replace(/\D/g, '')) || 0;
  const whyMap: Record<string, string> = s.aprWhy || {};
  const why = lead ? whyMap[lead] || '' : '';
  const ask = () => {
    if (!status || status.kind !== 'need') return;
    if (rules.reason && !why.trim()) { ctx.note('Say why, so ' + to + ' can decide quickly.'); return; }
    const req: Req = { id: 'r' + (list.length + 1) + String(Date.now()).slice(-4), lead, car: vehicle[0] || '', reg: vehicle[1] || '', ins: (v.send && v.send.ins) || '', prem: amt, days, by: me, br: REQ_MY_BRANCH, at: when, disc: wanted, cps: cps.slice(), why: why.trim(), to: status.verdict.to as 'Manager' | 'Admin', st: 'wait' };
    const rest = list.filter((r) => !(r.lead === lead && r.by === me && r.st === 'wait'));
    set({ aprQ: [req].concat(rest), mToast: 'Sent to ' + to + '. You can send the quote when it is approved.' });
  };
  const withdraw = () => { const req = status && status.req; if (!req) return; set({ aprQ: list.filter((r) => r.id !== req.id), mToast: 'Request withdrawn.' }); };
  const useApproved = () => {
    const req = status && status.req;
    if (!req || req.st !== 'ok') return;
    const d = req.dDisc != null ? req.dDisc : req.disc, c = req.dCps || req.cps;
    set({ aprW: { ...(s.aprW || {}), [lead]: d }, cps: { k: s.sel, list: c.slice() } });
  };
  const kind = status ? status.kind : 'free';
  const earlier = status && status.req && status.req.st === 'ok' && kind === 'need';
  const asked = status && status.req;
  const free = role === 'Telecaller'
    ? 'Up to ' + lim.tc + '% and ' + plural(rules.cOn ? rules.cFreeN : rules.cMax, 'coupon', 'coupons') + (rules.cOn ? ' (up to ' + inr(rules.cFreeV) + ')' : '') + ' without asking.'
    : 'Up to ' + (role === 'Admin' ? lim.ad : lim.tl) + '% and ' + plural(rules.cMax, 'coupon', 'coupons') + ' without asking.';
  const above = rules.dOn && role === 'Telecaller' ? ' ' + approverOf(s, 'Manager') + ' approves up to ' + lim.tl + '%, ' + approverOf(s, 'Admin') + ' up to ' + lim.ad + '%.' : (rules.dOn && role === 'Manager' ? ' ' + approverOf(s, 'Admin') + ' approves up to ' + lim.ad + '%.' : (!rules.dOn ? ' Bigger discounts are switched off.' : ''));
  const heads: Record<string, string> = { free: wanted > 0 || cps.length ? 'Inside your limit' : 'No approval needed', no: 'Not allowed', need: 'Needs ' + to + '’s OK', wait: 'Waiting for ' + to, ok: 'Approved by ' + (asked ? asked.dBy : ''), declined: (asked && asked.dBy ? asked.dBy : 'The approver') + ' declined' };
  const tones: Record<string, string> = { free: 'info', no: 'bad', need: 'warn', wait: 'warn', ok: 'good', declined: 'bad' };
  const leadVals = {
    show: !!lead && ctx.shown(v.sel && v.sel.name),
    disc: wanted ? String(wanted) : '', onDisc: (e: any) => { const n = Math.max(0, Math.min(100, parseInt(e && e.target ? e.target.value : '0', 10) || 0)); set({ aprW: { ...(s.aprW || {}), [lead]: n } }); },
    hint: free + above, discOff: wanted > 0 && amt ? '≈ ' + inr(discAmount(amt, wanted)) + ' off' : '',
    head: heads[kind], tone: tones[kind], kind,
    lines: (status && (kind === 'need' || kind === 'no') ? status.verdict.lines : []).map((t) => ({ t })), cls: '-' + tones[kind],
    meta: asked && kind === 'wait' ? 'Asked ' + asked.at + ' · ' + askLine(asked.disc, asked.cps) : (asked && (kind === 'ok' || kind === 'declined') ? (asked.dAt || '') + (asked.note ? ' · “' + asked.note + '”' : '') : ''),
    isNeed: kind === 'need', isWait: kind === 'wait', isOk: kind === 'ok', isDeclined: kind === 'declined', isNo: kind === 'no', hasHead: wanted > 0 || cps.length > 0 || kind !== 'free', noHead: !(wanted > 0 || cps.length > 0 || kind !== 'free'),
    needWhy: kind === 'need' && rules.reason, why, whyId: 'apw', onWhy: (e: any) => set({ aprWhy: { ...whyMap, [lead]: e && e.target ? e.target.value : '' } }),
    askLabel: 'Ask ' + to, ask, withdraw, earlier: !!earlier, useApproved,
    useText: earlier && asked ? asked.dBy + ' approved ' + askLine(asked.dDisc != null ? asked.dDisc : asked.disc, asked.dCps || asked.cps) + '. More than that needs a new ask.' : '',
  };

  // ---------------------------------------------------------------- settings (Admin → Approvals)
  const setRule = (patch: any, text: string) => { if (!isAdmin) return; log(text, { aprS: { ...(s.aprS || {}), ...patch }, mToast: 'Saved.' }); };
  const num = (key: 'cFreeN' | 'cFreeV' | 'cMax', lo: number, hi: number, label: string) => (e: any) => {
    const n = Math.max(lo, Math.min(hi, parseInt(e && e.target ? e.target.value : '', 10) || 0));
    setRule({ [key]: n }, label + ': ' + (key === 'cFreeV' ? inr(n) : String(n)));
  };
  const dOn = rules.dOn;
  const settings = {
    dSw: tog(dOn), flipD: () => { if (isAdmin) v.adm.onDiscOver({ target: { value: dOn ? 'no' : 'tl' } }); },
    cSw: tog(rules.cOn), flipC: () => setRule({ cOn: !rules.cOn }, 'Coupon approval ' + (rules.cOn ? 'switched off' : 'switched on')),
    rSw: tog(rules.reason), flipR: () => setRule({ reason: !rules.reason }, 'A reason is ' + (rules.reason ? 'no longer needed' : 'needed') + ' when asking'),
    cFreeN: String(rules.cFreeN), onFreeN: num('cFreeN', 0, 5, 'Coupons a caller may give without asking'),
    cFreeV: String(rules.cFreeV), onFreeV: num('cFreeV', 0, 20000, 'Coupon value a caller may give without asking'),
    cMax: String(rules.cMax), onMax: num('cMax', 1, 6, 'Most coupons on one renewal'),
    dOnly: dOn, cOnly: rules.cOn,
    example: [
      'A telecaller can give ' + lim.tc + '% and ' + plural(rules.cOn ? rules.cFreeN : rules.cMax, 'coupon', 'coupons') + (rules.cOn ? ' (up to ' + inr(rules.cFreeV) + ')' : '') + ' without asking.',
      dOn ? 'Above that, up to ' + lim.tl + '%, their manager decides. Up to ' + lim.ad + '%, a manager with admin access decides (' + approverOf(s, 'Admin') + ').' : 'Above ' + lim.tc + '% is not allowed.',
      rules.cOn ? 'More than ' + plural(rules.cFreeN, 'coupon', 'coupons') + ', or coupons worth more than ' + inr(rules.cFreeV) + ', needs their manager.' : 'Telecallers choose coupons freely.',
      'Nobody can give more than ' + plural(rules.cMax, 'coupon', 'coupons') + ' or ' + lim.ad + '%.',
    ].map((t) => ({ t })),
    waitN: waiting.length,
  };

  return {
    isTeam, role, me, waitN: forMe.length, badge: forMe.length ? String(forMe.length) : '',
    badgeShow: forMe.length ? 'inline-flex' : 'none', sub: forMe.length ? forMe.length + ' waiting for you' : 'Nothing waiting',
    screen, lead: leadVals, set: settings, COUPONS,
  };
}

