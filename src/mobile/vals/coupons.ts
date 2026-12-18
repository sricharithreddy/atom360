import type { MobileCtx } from '../logic';
import { plain, maskMobile } from '../profile';
import { NOW_TEXT } from '../pickup';
import { inr, listOf, nameOf, removalApprover } from '../approvals';
import { type Coupon, walletOf, unusedOf, removalReq, canUse, canAskRemove, checkOtp, otpFor, stageOf, daysLeft, remindedOf, OTP_TRIES } from '../coupons';

/** The customer's coupons (m.cpw.*): issued with the policy, used with the customer's OTP, removed only when a manager
 *  approves. The same coupon row serves the lead's Coupons tab (phone and desktop) and the service desk's
 *  "Redeem a coupon" search, so coupons issued in earlier years can be used at the workshop too. Rules: ../coupons.ts. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const RM_WHY = ['Issued by mistake', 'Policy cancelled', 'Duplicate coupon', 'Customer chose another offer'];
/** At most this many OTPs for one coupon in one go: more looks like someone guessing. */
const MAX_SENDS = 3;
/** Reminders are offered from this many days before a coupon ends. */
const REMIND_DAYS = 30;
const isRenewal = (c: Coupon) => c.name === '₹500 renewal coupon';
const norm = (t: string) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Where a wallet is shown: the open lead (with its quote) or a customer found at the service desk. */
interface Place { k: number; lead: string; mob: string; car: string; canEdit: boolean; renewalOk: boolean; ins: string; atDesk: boolean }

export default function (v: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const set = ctx.set;
  const me = nameOf(s);
  const when = 'Today ' + NOW_TEXT;
  const otp: any = s.cpOtp || null;
  const rmD: any = s.cpRm || null;
  const reminded: Record<string, string> = remindedOf(s);
  // OTP sends and wrong tries are counted per coupon and kept when the panel is closed, so Cancel does not reset them
  // n: sends in this go (3 at most), total: every OTP ever sent for the coupon (so a new OTP never repeats an old one)
  const otpLog: Record<string, { n: number; tries: number; total: number }> = s.cpOtpLog || {};

  const logH = (k: number, t: string, ch = 'msg') => {
    const hadd = { ...(s.hadd || {}) };
    hadd[k] = [{ when, by: me, t, [ch]: true }].concat(hadd[k] || []);
    return { hadd };
  };

  const TAG: Record<string, { label: string; cls: string }> = {
    promised: { label: 'On the quote', cls: '-blue' }, unused: { label: 'Ready to use', cls: '-green' }, held: { label: 'On this renewal', cls: '-blue' }, removing: { label: 'Removal asked', cls: '-orange' },
    redeemed: { label: 'Redeemed', cls: '' }, removed: { label: 'Removed', cls: '-red' }, expired: { label: 'Expired', cls: '' },
  };

  /** One coupon, with everything a person can do with it here. */
  const rowOf = (p: Place) => (c: Coupon) => {
    const panel = otp && otp.code === c.code ? otp : null;
    const lg = otpLog[c.code] || { n: 0, tries: 0, total: 0 };
    // the panel's view of the OTP: how many were sent and how many wrong tries on the latest
    const o = panel ? { ...panel, sent: lg.n, tries: lg.tries } : null;
    const rm = rmD && rmD.code === c.code ? rmD : null;
    const left = Math.max(0, OTP_TRIES - lg.tries);
    const capped = lg.n >= MAX_SENDS && left === 0;
    const d = daysLeft(c.till);
    const soon = c.st === 'unused' && d >= 0 && d <= REMIND_DAYS;
    // the renewal coupon goes on this year's premium (before payment, on a quote) or, like any coupon, on a bill
    const renewalHere = isRenewal(c) && p.renewalOk;
    const on: 'renewal' | 'bill' = o && o.on ? o.on : renewalHere ? 'renewal' : 'bill';

    const startOtp = () => set({ cpOtp: { code: c.code, k: p.k, lead: p.lead, val: '', ref: '', err: '', on }, cpRm: null });
    const sendOtp = () => {
      if (lg.n >= MAX_SENDS) { ctx.note('Three OTPs were sent for this coupon. It is locked for 30 minutes. Check the customer’s number meanwhile.'); return; }
      set({
        cpOtp: { ...(panel || {}), code: c.code, k: p.k, lead: p.lead, val: '', ref: panel ? panel.ref : '', err: '', on },
        cpOtpLog: { ...otpLog, [c.code]: { n: lg.n + 1, tries: 0, total: (lg.total || 0) + 1 } },
        ...logH(p.k, 'SMS sent · Coupon OTP · ' + c.name + ' (' + c.code + ')'),
        mToast: 'OTP sent by SMS to ' + p.mob + '. It is valid for 10 minutes.',
      });
    };
    const verify = () => {
      if (!o || !panel) return;
      // the coupon may have changed while the panel was open (removed, expired, used elsewhere)
      if (!canUse(c)) { set({ cpOtp: null }); ctx.note('This coupon is ' + TAG[c.st].label.toLowerCase() + ' now, so it cannot be redeemed.'); return; }
      const ref = String(o.ref || '').trim();
      if (on === 'bill' && !/^[A-Za-z0-9][A-Za-z0-9/-]{3,}$/.test(ref)) { set({ cpOtp: { ...o, err: 'Type the job card or bill number first.' } }); return; }
      const r = checkOtp(c.code, lg.n ? lg.total : 0, lg.tries, o.val);
      if (!r.ok) {
        const wrong = o.sent > 0 && String(o.val || '').replace(/\D/g, '').length === 6 && o.tries < OTP_TRIES;
        const nowLocked = wrong && o.tries + 1 >= OTP_TRIES;
        // three wrong tries: the customer is told at once, in case it is not them
        set({ cpOtp: { ...panel, err: r.why }, cpOtpLog: { ...otpLog, [c.code]: { ...lg, tries: lg.tries + (wrong ? 1 : 0) } }, ...(nowLocked ? logH(p.k, 'SMS sent · Coupon OTP tried 3 times · ' + c.code) : {}) });
        return;
      }
      const used = { when, by: me, ref: on === 'renewal' ? 'This renewal · ' + (p.ins || 'quote') : ref };
      const cpw = { ...(s.cpw || {}) };
      // on this renewal it is only held: it counts as used when the customer pays
      cpw[p.lead] = { ...(cpw[p.lead] || {}), [c.code]: { st: on === 'renewal' ? 'held' : 'redeemed', used } };
      const cpsS = s.cps && s.cps.k === p.k ? s.cps : null;
      const cur: string[] = cpsS ? cpsS.list : (typeof (ctx.self as any).aprCps === 'function' ? (ctx.self as any).aprCps(p.lead) : []);
      const cps = on === 'renewal' && cur.indexOf(c.name) < 0 ? { cps: { k: p.k, list: cur.concat([c.name]), exp: cpsS ? cpsS.exp || {} : {} } } : {};
      const hadd = { ...(s.hadd || {}) };
      hadd[p.k] = (on === 'renewal'
        ? [{ when, by: me, t: 'Coupon held on this renewal · ' + c.name + ' (' + c.code + ') · customer’s OTP checked · used when they pay', msg: true }]
        : [
          { when, by: me, t: 'SMS sent · Coupon used · ' + c.code + ' (sent to the customer)', msg: true },
          { when, by: me, t: 'Coupon redeemed · ' + c.name + ' (' + c.code + ') · ' + used.ref + ' · customer’s OTP checked', msg: true },
        ]).concat(hadd[p.k] || []);
      set({
        cpw, cpOtp: null, cpOtpLog: { ...otpLog, [c.code]: { ...lg, n: 0, tries: 0 } }, ...cps, hadd,
        mToast: on === 'renewal' ? c.name + ' is on this renewal. It counts as used when the customer pays.' : c.name + ' redeemed against ' + ref + '. The customer gets an SMS.',
      });
    };
    // a held renewal coupon comes off again (the customer chose not to renew with us, or the quote changed)
    const release = () => {
      const cpw = { ...(s.cpw || {}) };
      const mine = { ...(cpw[p.lead] || {}) }; delete mine[c.code]; cpw[p.lead] = mine;
      const cpsS = s.cps && s.cps.k === p.k ? s.cps : null;
      const cur: string[] = cpsS ? cpsS.list : (typeof (ctx.self as any).aprCps === 'function' ? (ctx.self as any).aprCps(p.lead) : []);
      set({ cpw, cps: { k: p.k, list: cur.filter((x) => x !== c.name), exp: cpsS ? cpsS.exp || {} : {} }, ...logH(p.k, 'Coupon taken off this renewal · ' + c.name + ' (' + c.code + ') · back in the customer’s wallet'), mToast: c.name + ' is back in the customer’s wallet, unused.' });
    };
    const remind = () => {
      const tpl = d <= 7 ? 'Coupon ending soon' : 'Coupon reminder';
      set({ cpRem: { ...reminded, [c.code]: 'Today ' + NOW_TEXT }, ...logH(p.k, 'WhatsApp sent · ' + tpl + ' · ' + c.name + ' ends ' + c.till), mToast: 'Reminder sent: ' + c.name + ' ends ' + c.till + '.' });
    };
    const startRm = () => set({ cpRm: { code: c.code, lead: p.lead, why: '', tried: false }, cpOtp: null });
    const sendRm = () => {
      const why = String((rm && rm.why) || '').trim();
      if (!why) { set({ cpRm: { ...rm, tried: true } }); ctx.note('Say why the coupon should be removed.'); return; }
      const parts = p.car.split(/\s*·\s*/);
      const req = removalReq(s, p.lead, c, why, when, { car: parts[0] || '', reg: parts[1] || '' });
      const to = removalApprover(s, me);
      set({ aprQ: [req].concat(listOf(s)), cpRm: null, ...logH(p.k, 'Asked ' + to + ' to remove ' + c.name + ' (' + c.code + '): ' + why), mToast: 'Sent to ' + to + '. The coupon stays with the customer until ' + to + ' decides.' });
    };
    const withdrawRm = () => {
      const list = listOf(s);
      const req = list.filter((r) => r.kind === 'remove' && r.code === c.code && r.st === 'wait')[0];
      if (!req) return;
      set({ aprQ: list.filter((r) => r !== req), ...logH(p.k, 'Removal request withdrawn · ' + c.name + ' (' + c.code + ')'), mToast: 'Request withdrawn. The coupon stays as it is.' });
    };

    const line = c.st === 'promised' ? 'Issued with the policy, once the customer pays'
      : c.st === 'held' && c.used ? 'On this renewal · OTP checked ' + c.used.when + ' by ' + c.used.by + ' · used when the customer pays'
      : c.st === 'redeemed' && c.used ? 'Redeemed ' + c.used.when + ' · ' + c.used.by + ' · ' + c.used.ref
        : c.st === 'removed' && c.rm ? 'Removed · approved by ' + c.rm.dBy + ' · ' + c.rm.when
          : c.st === 'expired' ? c.from + ' · ended ' + c.till
            : c.from + ' · valid till ' + c.till;
    const note = c.st === 'removing' && c.rm ? c.rm.by + ' asked: “' + c.rm.why + '”. Waiting for ' + c.rm.to + '. It cannot be used meanwhile.'
      : c.st === 'removed' && c.rm ? 'Asked by ' + c.rm.by + ': “' + c.rm.why + '”'
        : c.st === 'unused' && c.rm && c.rm.dBy ? c.rm.dBy + ' kept it' + (c.rm.note ? ': “' + c.rm.note + '”' : '.')
          : reminded[c.code] ? 'Reminder sent ' + reminded[c.code] + '.' : '';
    const mineAsk = c.st === 'removing' && c.rm && c.rm.by === me;
    const tag = soon ? { label: d === 0 ? 'Ends today' : d === 1 ? 'Ends tomorrow' : 'Ends in ' + d + ' days', cls: d <= 7 ? '-orange' : '-green' } : TAG[c.st];
    return {
      key: c.code, name: c.name, value: inr(c.value), line, note,
      code: c.st === 'promised' ? 'Code given at issue' : c.code,
      status: tag.label, tagCls: tag.cls, cls: c.st === 'unused' ? '' : '-quiet',
      // actions: anyone signed in may redeem (the customer's OTP is the check); removal is asked from the lead
      canUse: canUse(c) && !o && !rm, useLabel: 'Redeem', use: startOtp,
      canRemind: soon && !o && !rm && !reminded[c.code], remind,
      canRelease: c.st === 'held' && p.canEdit && stageOf(s, p.k) < 2, release,
      canRm: canAskRemove(c) && !o && !rm && p.canEdit && !p.atDesk, rmAsk: startRm,
      canWd: !!mineAsk, withdraw: withdrawRm,
      // OTP
      otpOpen: !!o, otpSent: !!(o && o.sent && !capped), otpFresh: !!(o && !o.sent), capped: !!o && capped,
      cappedText: 'Three OTPs were sent and all were wrong. The coupon is locked for 30 minutes; the customer has been told by SMS.',
      otpText: 'The customer gets a 6-digit OTP by SMS on ' + p.mob + '. Ask them to read it out.',
      otpSentText: 'OTP sent to ' + p.mob + (o && o.sent > 1 ? ' (sent ' + o.sent + ' times)' : '') + '. Valid 10 minutes.',
      sendOtp, resend: sendOtp, resendLabel: left > 0 ? 'Resend OTP' : 'Send a new OTP',
      otpId: 'cpo' + c.code, otpVal: o ? String(o.val || '') : '', onOtp: (e: any) => o && set({ cpOtp: { ...o, val: e && e.target ? e.target.value : '', err: '' } }),
      hasOn: renewalHere, onOpts: renewalHere ? [
        { label: 'This renewal', on: on === 'renewal' ? 'true' : 'false', pick: () => o && set({ cpOtp: { ...o, on: 'renewal', err: '' } }) },
        { label: 'A job card or bill', on: on === 'bill' ? 'true' : 'false', pick: () => o && set({ cpOtp: { ...o, on: 'bill', err: '' } }) },
      ] : [],
      needRef: on === 'bill', refId: 'cpr' + c.code, refVal: o ? String(o.ref || '') : '', onRef: (e: any) => o && set({ cpOtp: { ...o, ref: e && e.target ? e.target.value : '', err: '' } }),
      renewalText: on === 'renewal' ? 'It goes on the ' + p.ins + ' quote for this renewal and counts as used when the customer pays.' : '',
      locked: !!(o && o.sent && left === 0), err: o ? String(o.err || '') : '', canResend: lg.n < MAX_SENDS,
      verify, cancel: () => set({ cpOtp: null }),
      demo: o && o.sent && !capped ? 'Demo: the OTP is ' + otpFor(c.code, lg.total) : '',
      // removal
      rmOpen: !!rm, rmId: 'cpm' + c.code, rmVal: rm ? String(rm.why || '') : '', rmBad: !!(rm && rm.tried && !String(rm.why || '').trim()),
      onRm: (e: any) => rm && set({ cpRm: { ...rm, why: e && e.target ? e.target.value : '' } }),
      rmChips: RM_WHY.map((t) => ({ label: t, on: rm && rm.why === t ? 'true' : 'false', pick: () => rm && set({ cpRm: { ...rm, why: t } }) })),
      rmTo: 'Goes to ' + removalApprover(s, me) + '. Only a manager can remove an issued coupon.',
      rmSend: sendRm, rmCancel: () => set({ cpRm: null }),
    };
  };

  // ---------------------------------------------------------------- the open lead's Coupons tab
  const k: number = s.sel;
  const lead = v.sel && v.sel.name ? plain(v.sel.name) : '';
  const ow = v.ow || {};
  const sq = v.send || {};
  const shownMob = String(v.mobileText || '');
  const dg = shownMob.replace(/\D/g, '');
  const here: Place = {
    k, lead, car: String((v.sel && v.sel.vehicle) || ''), atDesk: false,
    mob: shownMob.indexOf('•') >= 0 ? shownMob : dg.length >= 10 ? maskMobile(dg.slice(-10)) : 'their registered mobile',
    canEdit: ow.pe !== 'none' && ctx.shown(ow.ctlShow),
    // before the payment link goes: after that the link's amount is fixed
    renewalOk: Number(sq.amt) > 0 && stageOf(s, k) < 1, ins: String(sq.ins || ''),
  };
  const w: Coupon[] = lead ? walletOf(s, k, lead) : [];
  const rows = w.map(rowOf(here));
  const n = unusedOf(w);
  const promised = w.filter((c) => c.st === 'promised').length;

  // ---------------------------------------------------------------- service desk: find a customer's coupons
  const svcLeads: any[] = (v.svc && v.svc.leads) || [];
  const q = String(s.cpQ || '').trim();
  const placeOf = (l: any): Place => ({ k: l.k, lead: l.name, mob: l.mob ? maskMobile(String(l.mob)) : 'their registered mobile', car: (l.model || '') + (l.reg ? ' · ' + l.reg : ''), canEdit: false, renewalOk: false, ins: '', atDesk: true });
  const shown = (c: Coupon) => c.st !== 'promised';
  const groupOf = (l: any, only?: (c: Coupon) => boolean) => {
    const p = placeOf(l);
    const cs = walletOf(s, l.k, l.name).filter(shown).filter(only || (() => true));
    return cs.length ? { name: l.name, car: p.car, key: 'g' + l.k, rows: cs.map(rowOf(p)) } : null;
  };
  let groups: any[] = [];
  if (q) {
    const nq = norm(q), dq = q.replace(/\D/g, ''), lq = q.toLowerCase();
    groups = svcLeads.map((l) => {
      const w2 = walletOf(s, l.k, l.name);
      const byCode = nq.length >= 4 && w2.some((c) => norm(c.code).indexOf(nq) >= 0);
      const hit = byCode || (nq.length >= 4 && norm(l.reg).indexOf(nq) >= 0) || (lq.length >= 3 && String(l.name).toLowerCase().indexOf(lq) >= 0) || (dq.length >= 4 && String(l.mob || '').indexOf(dq) >= 0);
      return hit ? groupOf(l, byCode ? (c) => norm(c.code).indexOf(nq) >= 0 : undefined) : null;
    }).filter(Boolean);
  } else {
    // nothing typed: the coupons that end within a week, so the desk can remind a customer who is in today
    groups = svcLeads.map((l) => groupOf(l, (c) => c.st === 'unused' && daysLeft(c.till) >= 0 && daysLeft(c.till) <= 7)).filter(Boolean);
  }
  const find = {
    q, onQ: (e: any) => set({ cpQ: e && e.target ? e.target.value : '' }), clear: () => set({ cpQ: '' }),
    groups, has: groups.length > 0, searching: !!q,
    head: q ? (groups.length ? '' : 'No coupons for “' + q + '”. Try the coupon code, reg no, name or the last 4 digits of the mobile.') : (groups.length ? 'Ending in the next 7 days' : 'No coupons end in the next 7 days.'),
  };

  return {
    show: !!lead, rows, none: rows.length === 0,
    count: n, countText: String(n), find,
    head: rows.length === 0 ? 'No coupons yet. Coupons picked on a quote are issued with the policy.'
      : 'To use a coupon, the customer reads out an OTP we send by SMS. Coupons from earlier policies work too. Only a manager can remove an issued coupon.'
        + (promised ? ' ' + promised + ' on the quote ' + (promised === 1 ? 'is' : 'are') + ' issued when the policy is issued.' : ''),
  };
}
