import type { MobileCtx } from '../logic';
import { plain } from '../profile';
import { leadRows } from '../leadinfo';
import { NOW_TEXT } from '../pickup';
import {
  type Req, COUPONS, COUPON_VALUE, MONTH_APPROVED, REQ_MY_BRANCH, tierOf, minutesOf, approverOf, inr, inrShort, couponsValue, couponsOf, wantedOf,
  askLine, canDecide, discAmount, discountedPremium, listOf, maxFor, nameOf, roleOf, settingsOf, statusFor, judge,
} from '../approvals';

/** Discount and coupon approvals (m.apr.*): the approver's screen (manager and admin), the telecaller's strip on a
 *  lead, and the Admin → Approvals settings. Rules live in ../approvals.ts. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const tog = (on: boolean) => ({ press: on ? 'true' : 'false', bg: on ? '#166534' : '#C9CEE0', knob: on ? '18px' : '2px' });
const NOTES = ['Close it today', 'Match add-ons before price', 'Offer a coupon instead', 'Too high for this car'];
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
  // most urgent first: expired, then fewest days left, then waiting longest
  const waiting = visible.filter((r) => r.st === 'wait').sort((a, b) => (a.days - b.days) || (minutesOf(a.at) - minutesOf(b.at)));
  const forMe = waiting.filter((r) => canDecide(role, r, lim));
  const decided = visible.filter((r) => r.st !== 'wait').sort((a, b) => minutesOf(b.dAt || '') - minutesOf(a.dAt || ''));
  const tab: 'wait' | 'done' = s.aprTab === 'done' ? 'done' : 'wait';
  const ed: Record<string, any> = s.aprEd || {};
  const setEd = (id: string, patch: any) => set({ aprEd: { ...ed, [id]: { ...(ed[id] || {}), ...patch } } });

  const decide = (r: Req, ok: boolean) => () => {
    const e = ed[r.id] || {};
    const disc = ok ? Math.min(maxFor(role, lim), e.disc != null ? e.disc : r.disc) : 0;
    const cps: string[] = ok ? (e.cps || r.cps) : [];
    const note = String(e.note || '').trim();
    if (!ok && !note) { ctx.note('Say why you are declining, so ' + r.by + ' knows what to try next.'); return; }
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
    // approve up to what was asked: more than that was never asked for
    const max = Math.min(maxFor(role, lim), r.disc);
    const changed = disc !== r.disc || cps.length !== r.cps.length;
    const why = judge('Telecaller', r.disc, r.cps, lim, { ...rules, dOn: true });
    const tier = tierOf(r, lim);
    return {
      id: r.id, lead: r.lead, car: r.car + (r.reg ? ' · ' + r.reg : ''), ins: r.ins, prem: inr(r.prem), days: dayText(r.days), daysBad: r.days < 0 || r.days <= 7,
      dayCls: r.days < 0 ? '-red' : r.days <= 7 ? '-orange' : '', by: r.by, byLine: isAdmin ? r.by + ', ' + r.br : r.by, at: r.at, ask: askLine(r.disc, r.cps), off: r.disc > 0 ? '≈ ' + inr(discAmount(r.prem, r.disc, r.car, r.od)) + ' off the own-damage premium' : '',
      // the rules speak to the caller ("your 5% limit"); the approver reads whose limit it is
      why: r.why, over: why.lines.map((t) => ({ t: t.replace(/\byour\b/, r.by + '’s') })), hasWhy: !!r.why, waitFor: r.st === 'wait' && !can ? 'Waiting for ' + approverOf(s, tier) : '',
      open: openLead(r),
      st: r.st, isWait: r.st === 'wait', isOk: r.st === 'ok', isNo: r.st === 'no', can,
      toTag: tier === 'Admin' ? 'Needs admin access' : 'Manager',
      // approve with changes
      hasDisc: r.disc > 0, disc: String(disc), max, discId: 'apd' + r.id,
      onDisc: (ev: any) => { const n = Math.max(0, Math.min(max, parseInt(ev && ev.target ? ev.target.value : '0', 10) || 0)); setEd(r.id, { disc: n }); },
      discMax: 'Up to ' + max + '%' + (disc > 0 ? ' · ≈ ' + inr(discAmount(r.prem, disc, r.car, r.od)) + ' off' : ''),
      hasCps: r.cps.length > 0,
      cps: r.cps.map((c, x) => ({ label: c, val: c.indexOf(inr(COUPON_VALUE[c] || 0)) >= 0 ? '' : inr(COUPON_VALUE[c] || 0), on: cps.indexOf(c) >= 0, id: 'apc' + r.id + x, toggle: () => setEd(r.id, { cps: cps.indexOf(c) >= 0 ? cps.filter((y) => y !== c) : cps.concat([c]) }) })),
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
  // this month = the sample figures for 1 to 7 Nov plus what the queue holds (all of it is from 7 and 8 Nov)
  const month = MONTH_APPROVED[isAdmin ? 'all' : 'branch'];
  const okList = decided.filter((r) => r.st === 'ok');
  const monthN = month.n + okList.length;
  const monthDisc = month.disc + okList.reduce((a, r) => a + discAmount(r.prem, r.dDisc != null ? r.dDisc : r.disc, r.car, r.od), 0);
  const monthCps = month.cps + okList.reduce((a, r) => a + couponsValue(r.dCps || r.cps), 0);
  const oldest = forMe.slice().sort((a, b) => minutesOf(a.at) - minutesOf(b.at))[0];
  const tabs = [
    { id: 'wait', label: 'Waiting', n: String(waiting.length), on: tab === 'wait', sel: tab === 'wait' ? 'true' : 'false', pick: () => set({ aprTab: 'wait' }) },
    { id: 'done', label: 'Decided', n: String(decided.length), on: tab === 'done', sel: tab === 'done' ? 'true' : 'false', pick: () => set({ aprTab: 'done' }) },
  ];
  const screen = {
    tabs, isWait: tab === 'wait', cards, none: cards.length === 0,
    noneText: tab === 'wait' ? 'Nothing is waiting. Callers will ask here when they want to go above their limit.' : 'No decisions yet.',
    kpis: [
      { k: 'Waiting for you', v: String(forMe.length), sub: waiting.length > forMe.length ? waiting.length - forMe.length + ' for ' + approverOf(s, 'Admin') : (oldest ? 'Oldest ' + oldest.at : 'All clear'), cls: forMe.length > 0 ? '-hot' : '' },
      { k: 'Decided today', v: String(todayDone), sub: 'Approved or declined', cls: '' },
      { k: 'Approved this month', v: String(monthN), sub: '≈ ' + inrShort(monthDisc) + ' off premiums · ' + inrShort(monthCps) + ' in coupons', cls: '' },
    ],
    head: role === 'Admin' ? 'Requests from every outlet' : 'Requests from ' + REQ_MY_BRANCH,
    rule: role === 'Admin' ? 'You decide anything up to ' + lim.ad + '%.' : 'You decide up to ' + lim.tl + '%. Bigger ones go to ' + approverOf(s, 'Admin') + '.',
  };

  // ---------------------------------------------------------------- the telecaller's strip on a lead
  const lead = v.sel && v.sel.name ? plain(v.sel.name) : '';
  const wanted = lead ? wantedOf(s, lead) : 0;
  const cps = couponsOf(s, lead);
  const status = lead ? statusFor(role, me, lead, wanted, cps, lim, rules, list) : null;
  const to = status && status.verdict.to ? approverOf(s, status.verdict.to) : '';
  const vehicle = String((v.sel && v.sel.vehicle) || '').split(/\s*·\s*/);
  const dm = /Expired\s+(\d+)/.exec(String((v.sel && v.sel.days) || '')) || null, dp = /(\d+)/.exec(String((v.sel && v.sel.days) || ''));
  const days = dm ? -Number(dm[1]) : dp ? Number(dp[1]) : 0;
  const od = /^OD only/.test(String((v.pp && v.pp.typeLine) || ''));
  const amt = v.send && Number(v.send.amt) > 0 ? Number(v.send.amt) : Number(String((v.sel && v.sel.premium) || '').replace(/\D/g, '')) || 0;
  const whyMap: Record<string, string> = s.aprWhy || {};
  const why = lead ? whyMap[lead] || '' : '';
  const ask = () => {
    if (!status || status.kind !== 'need') return;
    if (rules.reason && !why.trim()) { ctx.note('Say why, so ' + to + ' can decide quickly.'); return; }
    const req: Req = { id: 'r' + (list.length + 1) + String(Date.now()).slice(-4), lead, car: vehicle[0] || '', reg: vehicle[1] || '', ins: (v.send && v.send.ins) || '', prem: amt, days, by: me, br: REQ_MY_BRANCH, at: when, disc: wanted, cps: cps.slice(), why: why.trim(), to: status.verdict.to as 'Manager' | 'Admin', st: 'wait', od };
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
  // ---------------------------------------------------------------- the discount on the quote itself
  // A discount is the insurer's: once it may be given, the quote is re-priced with it. A live quote re-prices
  // online; a quote from an insurer portal is re-quoted there and the caller types the new premium and link.
  const sq = v.send || {};
  const qDisc = Number(sq.disc) || 0, qBase = Number(sq.base) || 0, live = sq.kind === 'live';
  const mayGive = !!status && (kind === 'free' || kind === 'ok');
  const est = qBase && wanted > 0 ? discountedPremium(qBase, wanted, vehicle[0] || '', !!sq.od) : qBase;
  const rqKey = lead + '|' + sq.qi;
  const rqAll: Record<string, any> = s.aprRq || {}, rqD = rqAll[rqKey] || {};
  const setRq = (patch: any) => set({ aprRq: { ...rqAll, [rqKey]: { ...rqD, ...patch } } });
  const logH = (t: string) => {
    const k = s.sel, hadd = { ...(s.hadd || {}) };
    hadd[k] = [{ when, by: me, t }].concat(hadd[k] || []);
    return hadd;
  };
  const applyQ = () => {
    if (!mayGive || !sq.applyDisc || !qBase) return;
    if (wanted === 0) {
      sq.applyDisc(0);
      set({ hadd: logH('Discount taken off the ' + sq.ins + ' quote · back to ' + inr(qBase)), aprRq: { ...rqAll, [rqKey]: {} }, mToast: 'Discount taken off. The quote is back to ' + inr(qBase) + '.' });
      return;
    }
    let amt = est, link = '';
    if (!live) {
      amt = Number(String(rqD.amt || '').replace(/[^\d]/g, '')) || 0;
      link = String(rqD.link || '').trim();
      if (!amt) { setRq({ tried: true }); ctx.note('Type the new premium from the ' + sq.ins + ' portal.'); return; }
      if (amt >= qBase) { setRq({ tried: true }); ctx.note('The new premium should be below ' + inr(qBase) + '. Check the discount was applied on the portal.'); return; }
      if (amt < qBase * 0.6) { setRq({ tried: true }); ctx.note('That is more than 40% off. Check the figure.'); return; }
      if (link && !/^https?:\/\/\S+\.\S+/.test(link)) { setRq({ tried: true }); ctx.note('The payment link should start with https://'); return; }
    }
    sq.applyDisc(wanted, amt, link);
    const far = !live && Math.abs(amt - est) > est * 0.05;
    set({
      hadd: logH(wanted + '% discount on the ' + sq.ins + ' quote · ' + inr(qBase) + ' → ' + inr(amt) + (live || link ? ' · new payment link' : '')),
      aprRq: { ...rqAll, [rqKey]: {} },
      mToast: 'Quote re-priced: ' + inr(amt) + '.' + (far ? ' We expected about ' + inr(est) + '; check the insurer’s figure.' : '') + (!live && !link ? ' Add the new payment link before the customer pays.' : ''),
    });
  };
  const rq = {
    show: !!lead && qBase > 0 && mayGive && wanted !== qDisc,
    live, manual: !live && wanted > 0, takeOff: wanted === 0,
    head: wanted > 0 ? 'Put ' + wanted + '% on the ' + sq.ins + ' quote' : 'Take the ' + qDisc + '% off the ' + sq.ins + ' quote',
    text: wanted === 0 ? 'The quote goes back to ' + inr(qBase) + ' with its old payment link.'
      : live ? sq.ins + ' re-prices it online: about ' + inr(est) + ' instead of ' + inr(qBase) + ', with a new payment link.'
        : 'Re-quote on the ' + sq.ins + ' portal with ' + wanted + '% own-damage discount, then type the new premium and payment link here. Expect about ' + inr(est) + '.',
    amt: String(rqD.amt || ''), onAmt: (e: any) => setRq({ amt: e && e.target ? e.target.value : '' }),
    link: String(rqD.link || ''), onLink: (e: any) => setRq({ link: e && e.target ? e.target.value : '' }),
    amtBad: !!rqD.tried && !(Number(String(rqD.amt || '').replace(/[^\d]/g, '')) > 0),
    btn: wanted === 0 ? 'Take the discount off' : live ? 'Re-price at ' + wanted + '%' : 'Save the new premium',
    apply: applyQ,
    // already on the quote
    on: !!lead && qDisc > 0 && wanted === qDisc,
    onLine: qDisc + '% off is on the ' + sq.ins + ' quote: ' + inr(qBase) + ' → ' + inr(Number(sq.amt) || 0) + (live || sq.link ? ' · new payment link' : ' · no payment link yet'),
    noLink: qDisc > 0 && !live && !sq.link,
  };

  const earlierOk = !!(status && status.req && status.req.st === 'ok' && status.kind === 'need');
  const heads: Record<string, string> = { free: wanted > 0 || cps.length ? 'Inside your limit' : 'No approval needed', no: 'Not allowed', need: earlierOk ? (asked && asked.dBy) + ' approved less than this' : 'Needs ' + to + '’s OK', wait: 'Waiting for ' + to, ok: 'Approved by ' + (asked ? asked.dBy : ''), declined: (asked && asked.dBy ? asked.dBy : 'The approver') + ' declined' };
  const tones: Record<string, string> = { free: 'info', no: 'bad', need: 'warn', wait: 'warn', ok: 'good', declined: 'bad' };
  const leadVals = {
    show: !!lead && ctx.shown(v.sel && v.sel.name),
    disc: wanted ? String(wanted) : '', onDisc: (e: any) => { const n = Math.max(0, Math.min(100, parseInt(e && e.target ? e.target.value : '0', 10) || 0)); set({ aprW: { ...(s.aprW || {}), [lead]: n } }); },
    hint: free + above, discOff: wanted > 0 && amt ? '≈ ' + inr(discAmount(amt, wanted, vehicle[0] || '', od)) + ' off' : '',
    head: heads[kind], tone: tones[kind], kind,
    lines: (status && (kind === 'need' || kind === 'no') ? status.verdict.lines : []).map((t) => ({ t })), cls: '-' + tones[kind],
    meta: asked && kind === 'wait' ? 'Asked ' + asked.at + ' · ' + askLine(asked.disc, asked.cps) : (asked && (kind === 'ok' || kind === 'declined') ? (asked.dAt || '') + (asked.note ? ' · “' + asked.note + '”' : '') : ''),
    isNeed: kind === 'need', isWait: kind === 'wait', isOk: kind === 'ok', isDeclined: kind === 'declined', isNo: kind === 'no', hasHead: kind !== 'free', noHead: kind === 'free',
    needWhy: kind === 'need' && rules.reason, why, whyId: 'apw', onWhy: (e: any) => set({ aprWhy: { ...whyMap, [lead]: e && e.target ? e.target.value : '' } }),
    askLabel: 'Ask ' + to, ask, withdraw, earlier: !!earlier, useApproved,
    rq,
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
      dOn ? 'Nobody can give more than ' + plural(rules.cMax, 'coupon', 'coupons') + ' or ' + lim.ad + '%.' : 'Nobody can give more than ' + plural(rules.cMax, 'coupon', 'coupons') + '. Managers give up to ' + lim.tl + '% themselves.',
    ].map((t) => ({ t })),
    waitN: waiting.length,
  };

  return {
    isTeam, role, me, waitN: forMe.length, badge: forMe.length ? String(forMe.length) : '',
    badgeShow: forMe.length ? 'inline-flex' : 'none', sub: forMe.length ? forMe.length + ' waiting for you' : 'Nothing waiting',
    screen, lead: leadVals, set: settings, COUPONS,
  };
}

