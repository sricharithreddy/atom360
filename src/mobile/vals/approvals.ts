import type { MobileCtx } from '../logic';
import { plain } from '../profile';
import { leadRows } from '../leadinfo';
import { NOW_TEXT } from '../pickup';
import {
  type Req, COUPONS, COUPON_VALUE, MONTH_APPROVED, REQ_MY_BRANCH, removalApprover, tierOf, minutesOf, approverOf, inr, inrShort, couponsValue, couponsOf, wantedOf,
  askLine, canDecide, discAmount, discountedPremium, listOf, maxFor, nameOf, roleOf, settingsOf, statusFor, judge,
} from '../approvals';

/** Discount and coupon approvals (m.apr.*): the approver's screen (manager and admin), the telecaller's strip on a
 *  lead, and the Admin → Approvals settings. Rules live in ../approvals.ts. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const tog = (on: boolean) => ({ press: on ? 'true' : 'false', bg: on ? '#166534' : '#C9CEE0', knob: on ? '18px' : '2px' });
/** Ready-made notes. Each set belongs to one action: the approver sees only the set for what they are doing. */
const notesChange = (r: Req, disc: number, cps: string[]): string[] => [
  ...(disc < r.disc ? [disc + '% is the most I can give on this policy'] : []),
  ...(cps.length < r.cps.length ? ['One coupon is enough with this offer'] : []),
  'Only if the customer pays today',
];
const notesDecline = (r: Req, own: number): string[] => [
  ...(r.disc > 0 ? ['Offer up to your own ' + own + '% first, then ask again'] : []),
  'Add the other insurer’s or dealer’s quote to the lead first',
  ...(r.cps.length > 1 ? ['Only one coupon per policy'] : []),
  ...(r.days < 0 ? ['The policy has lapsed: book the inspection first'] : []),
  'Ask again once the customer agrees to renew',
];
const NOTES_RM_NO = ['It was given correctly, the customer keeps it', 'Remove it only if the policy is cancelled'];
/** Who a request came from: a manager asking the admin is held to the manager limit. */
const reqRole = (r: Req) => (r.by === 'Ravi' || r.by === 'Vikram' ? 'Manager' : 'Telecaller');
const plural = (n: number, a: string, b: string) => n + ' ' + (n === 1 ? a : b);
/** What the customer saves, including GST: the one money figure everyone sees. */
const offOf = (prem: number, pct: number, car = '', od = false) => Math.round(discAmount(prem, pct, car, od) * 1.18);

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
  const waitAll = visible.filter((r) => r.st === 'wait');
  // limits raised since it was sent: the caller can give it without asking, so it leaves the queue
  const freed = waitAll.filter((r) => r.kind !== 'remove' && judge(reqRole(r), r.disc, r.cps, lim, rules).level === 'free');
  const waiting = waitAll.filter((r) => freed.indexOf(r) < 0).sort((a, b) => (a.days - b.days) || (minutesOf(a.at) - minutesOf(b.at)));
  const forMe = waiting.filter((r) => canDecide(role, r, lim, me));
  const decided = visible.filter((r) => r.st !== 'wait').sort((a, b) => minutesOf(b.dAt || '') - minutesOf(a.dAt || ''));
  const tab: 'wait' | 'done' = s.aprTab === 'done' ? 'done' : 'wait';
  const ed: Record<string, any> = s.aprEd || {};
  const setEd = (id: string, patch: any) => set({ aprEd: { ...ed, [id]: { ...(ed[id] || {}), ...patch } } });

  const decideRemove = (r: Req, ok: boolean) => {
    const e = ed[r.id] || {};
    const note = String(e.note || '').trim();
    if (!ok && e.mode !== 'decline') { setEd(r.id, { mode: 'decline', note: '' }); return; }
    if (!ok && !note) { ctx.note('Pick a reason or write one, so ' + r.by + ' knows what to tell the customer.'); return; }
    const next = list.map((x) => (x.id === r.id ? { ...x, st: ok ? 'ok' : 'no', dBy: me, dAt: when, note } as Req : x));
    const cpw = { ...(s.cpw || {}) };
    if (ok) cpw[r.lead] = { ...(cpw[r.lead] || {}), [r.code || '']: { st: 'removed', rm: { by: r.by, why: r.why, dBy: me, when, note } } };
    const rest = { ...ed }; delete rest[r.id];
    // the customer is told when a coupon of theirs is withdrawn (SMS and WhatsApp, Admin → Messages → Coupons)
    const row = ok ? leadRows(ctx).filter((x) => x.name === r.lead)[0] : null;
    const hadd = row ? { ...(s.hadd || {}), [row.k]: [{ when, by: me, t: 'SMS sent · Coupon withdrawn · ' + r.code + ' (removal approved by ' + me + ')', msg: true }].concat((s.hadd || {})[row.k] || []) } : null;
    log((ok ? 'Removed ' : 'Kept ') + r.cps[0] + ' (' + r.code + ') for ' + r.lead + ' (asked by ' + r.by + ')', {
      aprQ: next, aprEd: rest, cpw, ...(hadd ? { hadd } : {}), mToast: ok ? 'Coupon removed. ' + r.lead + ' gets an SMS that it is withdrawn.' : 'Coupon kept. ' + r.by + ' is told.',
    });
  };
  const decide = (r: Req, okIn: boolean) => () => {
    if (r.kind === 'remove') { decideRemove(r, okIn); return; }
    const e = ed[r.id] || {};
    const disc0 = Math.min(maxFor(role, lim), e.disc != null ? e.disc : r.disc);
    const cps0: string[] = e.cps || r.cps;
    // approving nothing at all is a decline
    const ok = okIn && (disc0 > 0 || cps0.length > 0);
    const disc = ok ? disc0 : 0;
    const cps: string[] = ok ? cps0 : [];
    const note = String(e.note || '').trim();
    // Decline asks for the reason first, and only then declines
    if (!ok && e.mode !== 'decline') { setEd(r.id, { mode: 'decline', note: '' }); if (okIn) ctx.note('That approves nothing, so it is a decline. Say why.'); return; }
    if (!ok && !note) { ctx.note('Pick a reason or write one, so ' + r.by + ' knows what to try next.'); return; }
    const changedAsk = ok && (disc !== r.disc || cps.length !== r.cps.length);
    if (changedAsk && !note) { ctx.note('Say why you changed it, so ' + r.by + ' knows what to tell the customer.'); return; }
    // the rules may have changed since it was sent (approvals switched off, a lower cap)
    const nowV = judge(reqRole(r), disc, cps, lim, rules);
    if (ok && nowV.level === 'no') { ctx.note('This cannot be approved under the current rules: ' + (nowV.lines[0] || 'over the limit')); return; }
    const next = list.map((x) => (x.id === r.id ? { ...x, st: ok ? 'ok' : 'no', dBy: me, dAt: when, dDisc: ok ? disc : undefined, dCps: ok ? cps : undefined, note } as Req : x));
    const changed = changedAsk;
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
    const can = canDecide(role, r, lim, me);
    const rmv = r.kind === 'remove';
    const disc = e.disc != null ? e.disc : r.disc;
    const cps: string[] = e.cps || r.cps;
    // approve up to what was asked: more than that was never asked for
    const max = Math.min(maxFor(role, lim), r.disc);
    const changed = disc !== r.disc || cps.length !== r.cps.length;
    const why = judge('Telecaller', r.disc, r.cps, lim, { ...rules, dOn: true });
    const tier = tierOf(r, lim);
    return {
      id: r.id, lead: r.lead, rowCls: r.st === 'wait' && !can ? '-other' : (r.st === 'wait' ? '' : '-done'), car: r.car + (r.reg ? ' · ' + r.reg : ''), ins: r.ins, prem: inr(r.prem), days: dayText(r.days), daysBad: r.days < 0 || r.days <= 7,
      dayCls: r.days < 0 ? '-red' : r.days <= 7 ? '-orange' : '', by: r.by, byLine: isAdmin ? r.by + ', ' + r.br : r.by, at: r.at, ask: askLine(r.disc, r.cps), off: r.disc > 0 ? '≈ ' + inr(offOf(r.prem, r.disc, r.car, r.od)) + ' less for the customer, incl. GST' : '',
      // the rules speak to the caller ("your 5% limit"); the approver reads whose limit it is
      why: r.why, over: why.lines.map((t) => ({ t: t.replace(/\byour\b/, r.by + '’s') })), hasWhy: !!r.why, waitFor: r.st === 'wait' && !can ? 'Waiting for ' + (rmv ? removalApprover(s, r.by) : approverOf(s, tier, r.by)) : '',
      open: openLead(r),
      canChange: true, actsCls: '', st: r.st, isWait: r.st === 'wait', isOk: r.st === 'ok', isNo: r.st === 'no', can,
      toTag: tier === 'Admin' ? 'Needs admin access' : 'Manager',
      // approve with changes
      hasDisc: r.disc > 0, disc: String(disc), max, discId: 'apd' + r.id,
      onDisc: (ev: any) => { const n = Math.max(0, Math.min(max, parseInt(ev && ev.target ? ev.target.value : '0', 10) || 0)); setEd(r.id, { disc: n }); },
      discMax: 'Up to ' + max + '%' + (disc > 0 ? ' · ≈ ' + inr(offOf(r.prem, disc, r.car, r.od)) + ' off' : ''),
      hasCps: r.cps.length > 0,
      cps: r.cps.map((c, x) => ({ label: c, val: c.indexOf(inr(COUPON_VALUE[c] || 0)) >= 0 ? '' : inr(COUPON_VALUE[c] || 0), on: cps.indexOf(c) >= 0, id: 'apc' + r.id + x, toggle: () => setEd(r.id, { cps: cps.indexOf(c) >= 0 ? cps.filter((y) => y !== c) : cps.concat([c]) }) })),
      note: String(e.note || ''), noteId: 'apn' + r.id, onNote: (ev: any) => setEd(r.id, { note: ev && ev.target ? ev.target.value : '' }),
      // one panel at a time: Change (what you approve, then an optional note) or Decline (the reason, needed)
      ...(() => {
        const mode = e.mode === 'decline' ? 'decline' : e.mode === 'change' || changed ? 'change' : '';
        const own = reqRole(r) === 'Manager' ? lim.tl : lim.tc;
        const pick = (t: string) => ({ label: t, pick: () => setEd(r.id, { note: t }) });
        return {
          editOpen: !!mode, editCls: mode === 'decline' ? '-decl' : '', isDecl: mode === 'decline', isChg: mode === 'change', isIdle: !mode,
          chips: (mode === 'decline' ? notesDecline(r, own) : notesChange(r, disc, cps)).map(pick),
          chipsLabel: mode === 'decline' ? 'Reasons to decline' : 'Notes for an approval with changes',
          noteLabel: mode === 'decline' ? 'Why you are declining (' + r.by + ' sees this)' : changed ? 'Why you changed it (' + r.by + ' sees this)' : 'Note to ' + r.by + ' (optional)',
          notePh: mode === 'decline' ? 'What should ' + r.by + ' try next?' : 'What to tell the customer',
        };
      })(),
      openEdit: () => setEd(r.id, { mode: 'change' }), cancel: () => { const rest = { ...ed }; delete rest[r.id]; set({ aprEd: rest }); },
      approveLabel: changed ? 'Approve with changes' : 'Approve', approve: decide(r, true), decline: decide(r, false), declineLabel: 'Decline',
      // after the decision
      doneLine: r.st === 'ok' ? 'Approved ' + askLine(r.dDisc != null ? r.dDisc : r.disc, r.dCps || r.cps) + ' · ' + r.dBy + ' · ' + r.dAt : 'Declined · ' + r.dBy + ' · ' + r.dAt,
      shrunk: r.st === 'ok' && ((r.dDisc != null && r.dDisc < r.disc) || (r.dCps && r.dCps.length < r.cps.length)),
      doneNote: r.note || '', doneCls: r.st === 'ok' ? '-ok' : '-no',
      // removing an issued coupon: nothing to change, only yes or no
      ...(rmv ? {
        ins: 'Coupon ' + r.code, prem: inr(COUPON_VALUE[r.cps[0]] || 0), days: 'Coupon removal', dayCls: '-orange', daysBad: false,
        ask: 'Remove ' + r.cps[0], off: 'An issued coupon. Only a manager can remove it.', over: [], hasDisc: false, hasCps: false,
        chips: NOTES_RM_NO.map((t) => ({ label: t, pick: () => setEd(r.id, { note: t }) })), chipsLabel: 'Reasons to keep it',
        noteLabel: 'Why the customer keeps it (' + r.by + ' sees this)', notePh: 'What should ' + r.by + ' tell the customer?',
        canChange: false, actsCls: '-two', approveLabel: 'Remove coupon', declineLabel: 'Keep coupon', isChg: false, editOpen: e.mode === 'decline', editCls: '-decl', isDecl: e.mode === 'decline', isIdle: e.mode !== 'decline',
        doneLine: (r.st === 'ok' ? 'Removed · ' : 'Kept · ') + r.dBy + ' · ' + r.dAt, shrunk: false,
      } : {}),
    };
  };
  const cards = (tab === 'wait' ? waiting : decided).map(card);
  const todayDone = decided.filter((r) => /^Today/.test(r.dAt || '')).length;
  // this month = the sample figures for 1 to 7 Nov plus what the queue holds (all of it is from 7 and 8 Nov)
  const month = MONTH_APPROVED[isAdmin ? 'all' : 'branch'];
  const okList = decided.filter((r) => r.st === 'ok' && r.kind !== 'remove');
  const monthN = month.n + okList.length;
  const monthDisc = month.disc + okList.reduce((a, r) => a + offOf(r.prem, r.dDisc != null ? r.dDisc : r.disc, r.car, r.od), 0);
  const monthCps = month.cps + okList.reduce((a, r) => a + couponsValue(r.dCps || r.cps), 0);
  const oldest = forMe.slice().sort((a, b) => minutesOf(a.at) - minutesOf(b.at))[0];
  const tabs = [
    { id: 'wait', label: 'Waiting', n: String(waiting.length), on: tab === 'wait', sel: tab === 'wait' ? 'true' : 'false', pick: () => set({ aprTab: 'wait' }) },
    { id: 'done', label: 'Decided', n: String(decided.length), on: tab === 'done', sel: tab === 'done' ? 'true' : 'false', pick: () => set({ aprTab: 'done' }) },
  ];
  const screen = {
    tabs, isWait: tab === 'wait', cards, none: cards.length === 0,
    freed: tab === 'wait' && freed.length ? plural(freed.length, 'request no longer needs', 'requests no longer need') + ' approval: the limits now allow ' + (freed.length === 1 ? 'it' : 'them') + ', so the caller can send ' + (freed.length === 1 ? 'it' : 'them') + ' (' + freed.map((r) => r.lead).join(', ') + ').' : '',
    noneText: tab === 'wait' ? 'Nothing is waiting. Callers will ask here when they want to go above their limit.' : 'No decisions yet.',
    kpis: [
      { k: 'Waiting for you', v: String(forMe.length), sub: waiting.length > forMe.length ? waiting.length - forMe.length + ' for ' + approverOf(s, 'Admin') : (oldest ? 'Oldest ' + oldest.at : 'All clear'), cls: forMe.length > 0 ? '-hot' : '' },
      { k: 'Decided today', v: String(todayDone), sub: 'Approved or declined', cls: '' },
      { k: 'Approved this month', v: String(monthN), sub: '≈ ' + inrShort(monthDisc) + ' off premiums · ' + inrShort(monthCps) + ' in coupons', cls: '' },
    ],
    // the desktop Board: the count in the strip, and the month line under the list
    waitMine: String(forMe.length), waitCls: forMe.length ? '-promised' : '', forMeAny: forMe.length > 0,
    waitSub: waiting.length > forMe.length ? waiting.length - forMe.length + ' for ' + approverOf(s, 'Admin') : (oldest ? 'Oldest ' + oldest.at.replace(/^Today /, '') : 'All clear'),
    monthLine: monthN + ' approved this month · ≈ ' + inrShort(monthDisc) + ' off premiums · ' + inrShort(monthCps) + ' in coupons',
    // buttons and fields inside a clickable card do their own job, not "open the lead"
    stop: (ev: any) => { if (ev && ev.stopPropagation) ev.stopPropagation(); },
    head: role === 'Admin' ? 'Requests from every outlet' : 'Requests from ' + REQ_MY_BRANCH,
    rule: role === 'Admin' ? 'You decide anything up to ' + lim.ad + '%.' : 'You decide up to ' + lim.tl + '%. Bigger ones go to ' + approverOf(s, 'Admin') + '.',
  };

  // ---------------------------------------------------------------- the telecaller's strip on a lead
  const lead = v.sel && v.sel.name ? plain(v.sel.name) : '';
  const wanted = lead ? wantedOf(s, lead) : 0;
  const cps = couponsOf(s, lead);
  const status = lead ? statusFor(role, me, lead, wanted, cps, lim, rules, list) : null;
  const to = status && status.verdict.to ? approverOf(s, status.verdict.to, status.req ? status.req.by : me) : '';
  const vehicle = String((v.sel && v.sel.vehicle) || '').split(/\s*·\s*/);
  const dm = /Expired\s+(\d+)/.exec(String((v.sel && v.sel.days) || '')) || null, dp = /(\d+)/.exec(String((v.sel && v.sel.days) || ''));
  const days = dm ? -Number(dm[1]) : dp ? Number(dp[1]) : 0;
  const od = /^OD only/.test(String((v.pp && v.pp.typeLine) || ''));
  const amt = v.send && Number(v.send.amt) > 0 ? Number(v.send.amt) : Number(String((v.sel && v.sel.premium) || '').replace(/\D/g, '')) || 0;
  const whyMap: Record<string, string> = s.aprWhy || {};
  const why = lead ? whyMap[lead] || '' : '';
  const ask = () => {
    if (!status || status.kind !== 'need') return;
    if (!(v.send && Number(v.send.amt) > 0)) { ctx.note('Add a quote to the lead first, so ' + to + ' can see the price.'); return; }
    if (rules.reason && !why.trim()) { ctx.note('Say why, so ' + to + ' can decide quickly.'); return; }
    const req: Req = { id: 'r' + (list.length + 1) + String(Date.now()).slice(-4), lead, car: vehicle[0] || '', reg: vehicle[1] || '', ins: (v.send && v.send.ins) || '', prem: amt, days, by: me, br: REQ_MY_BRANCH, at: when, disc: wanted, cps: cps.slice(), why: why.trim(), to: status.verdict.to as 'Manager' | 'Admin', st: 'wait', od };
    const rest = list.filter((r) => r.kind === 'remove' || !(r.lead === lead && r.by === me && r.st === 'wait'));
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
  // the board works the estimate out from the quote's own split (own damage after NCB); else a rough one
  const est = qBase && wanted > 0 ? (typeof sq.est === 'function' ? sq.est(wanted) : discountedPremium(qBase, wanted, vehicle[0] || '', !!sq.od)) : qBase;
  const rqKey = lead + '|' + sq.qi;
  const rqAll: Record<string, any> = s.aprRq || {}, rqD = rqAll[rqKey] || {};
  const setRq = (patch: any) => set({ aprRq: { ...rqAll, [rqKey]: { ...rqD, ...patch } } });
  const logH = (t: string) => {
    const k = s.sel, hadd = { ...(s.hadd || {}) };
    // an internal note: not a call, and not something the customer has seen
    hadd[k] = [{ when, by: me, t, msg: true, note: true }].concat(hadd[k] || []);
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
    // inside the caller's own limit now: an open request for more is no longer wanted
    const stale = kind === 'free' ? list.filter((r) => r.lead === lead && r.st === 'wait') : [];
    set({
      ...(stale.length ? { aprQ: list.filter((r) => stale.indexOf(r) < 0) } : {}),
      hadd: logH(wanted + '% discount on the ' + sq.ins + ' quote · ' + inr(qBase) + ' → ' + inr(amt) + (live || link ? ' · new payment link' : '')),
      aprRq: { ...rqAll, [rqKey]: {} },
      mToast: 'Quote re-priced: ' + inr(amt) + '.' + (stale.length ? ' Your open request to ' + approverOf(s, tierOf(stale[0], lim), stale[0].by) + ' is withdrawn.' : '') + (far ? ' We expected about ' + inr(est) + '; check the insurer’s figure.' : '') + (!live && !link ? ' Add the new payment link before the customer pays.' : ''),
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
  const heads: Record<string, string> = { free: wanted > 0 || cps.length ? 'Inside your limit' : 'No approval needed', no: 'Not allowed', need: earlierOk ? (asked && asked.dBy) + ' approved less than this' : 'Needs ' + to + '’s OK', wait: 'Waiting for ' + to, ok: asked && ((asked.dDisc != null && asked.dDisc < asked.disc) || (asked.dCps && asked.dCps.length < asked.cps.length)) ? asked.dBy + ' approved ' + askLine(asked.dDisc != null ? asked.dDisc : asked.disc, asked.dCps || asked.cps).toLowerCase() + ' (you asked ' + askLine(asked.disc, asked.cps).toLowerCase() + ')' : 'Approved by ' + (asked ? asked.dBy : ''), declined: (asked && asked.dBy ? asked.dBy : 'The approver') + ' declined' };
  const tones: Record<string, string> = { free: 'info', no: 'bad', need: 'warn', wait: 'warn', ok: 'good', declined: 'bad' };
  const leadVals = {
    show: !!lead && ctx.shown(v.sel && v.sel.name),
    disc: wanted ? String(wanted) : '', onDisc: (e: any) => { const n = Math.max(0, Math.min(100, parseInt(e && e.target ? e.target.value : '0', 10) || 0)); set({ aprW: { ...(s.aprW || {}), [lead]: n } }); },
    hint: free + above, discOff: wanted > 0 && amt ? '≈ ' + inr(qBase && sq.est ? qBase - sq.est(wanted) : offOf(amt, wanted, vehicle[0] || '', od)) + ' off, incl. GST' : '',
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
  // after a change, say what is still waiting under the new rules (and what no longer needs approval)
  const setRule = (patch: any, text: string, why = '') => {
    if (!isAdmin) return;
    const r2 = { ...rules, ...patch };
    const still = waitAll.filter((r) => judge(reqRole(r), r.disc, r.cps, lim, r2).level !== 'free').length;
    log(text, { aprS: { ...(s.aprS || {}), ...patch }, mToast: (why ? why + ' ' : '') + 'Saved.' + (waitAll.length ? ' ' + plural(still, 'request', 'requests') + ' still waiting under the new rules.' : '') });
  };
  const num = (key: 'cFreeN' | 'cFreeV' | 'cMax', lo: number, hi: number, label: string) => (e: any) => {
    const raw = Number(e && e.target ? e.target.value : '');
    let n = Math.max(lo, Math.min(hi, Math.round(raw) || 0)), why = n !== raw ? 'Set to ' + n + ': a whole number from ' + lo + ' to ' + hi + '.' : '';
    const patch: any = { [key]: n };
    // free coupons can't be more than the most on one renewal
    if (key === 'cFreeN' && n > rules.cMax) { n = rules.cMax; patch.cFreeN = n; why = 'Set to ' + n + ': free coupons can’t be more than the most on one renewal.'; }
    if (key === 'cMax' && n < rules.cFreeN) { patch.cFreeN = n; why = 'Free coupons lowered to ' + n + ' as well, to stay within the most.'; }
    if (e && e.target) e.target.value = String(n);
    setRule(patch, label + ': ' + (key === 'cFreeV' ? inr(n) : String(n)), why);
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

