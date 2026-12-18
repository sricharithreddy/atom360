import type { MobileCtx } from '../logic';
import { plain, maskMobile } from '../profile';
import { NOW_TEXT } from '../pickup';
import { inr, listOf, nameOf, removalApprover } from '../approvals';
import { type Coupon, walletOf, unusedOf, removalReq, canUse, canAskRemove, checkOtp, otpFor, stageOf, OTP_TRIES } from '../coupons';

/** The customer's coupon wallet on a lead (m.cpw.*): issued with the policy, used with the customer's OTP,
 *  removed only when a manager approves. Rules live in ../coupons.ts. Phone (Customer → Coupons) and desktop alike. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const RM_WHY = ['Issued by mistake', 'Policy cancelled', 'Duplicate coupon', 'Customer chose another offer'];
/** At most this many OTPs for one coupon in one go: more looks like someone guessing. */
const MAX_SENDS = 3;

export default function (v: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const set = ctx.set;
  const k: number = s.sel;
  const lead = v.sel && v.sel.name ? plain(v.sel.name) : '';
  const me = nameOf(s);
  const when = 'Today ' + NOW_TEXT;
  const ow = v.ow || {};
  const canEdit = ow.pe !== 'none' && ctx.shown(ow.ctlShow);
  const w: Coupon[] = lead ? walletOf(s, k, lead) : [];
  const stage = stageOf(s, k);
  const sq = v.send || {};
  const hasQuote = Number(sq.amt) > 0;

  // the customer's registered mobile, masked as the SMS says it
  const shownMob = String(v.mobileText || '');
  const digits = shownMob.replace(/\D/g, '');
  const mob = shownMob.indexOf('•') >= 0 ? shownMob : digits.length >= 10 ? maskMobile(digits.slice(-10)) : 'their registered mobile';

  const otp: any = s.cpOtp && s.cpOtp.lead === lead ? s.cpOtp : null;
  const rmD: any = s.cpRm && s.cpRm.lead === lead ? s.cpRm : null;
  const logH = (t: string, extra: any = {}) => {
    const hadd = { ...(s.hadd || {}) };
    hadd[k] = [{ when, by: me, t, msg: true }].concat(hadd[k] || []);
    return { hadd, ...extra };
  };
  const isRenewal = (c: Coupon) => c.name === '₹500 renewal coupon';
  // the renewal coupon is used on this year's premium: before the customer pays, on a quote
  const useBlock = (c: Coupon): string => {
    if (!canEdit) return 'Only the lead’s owner can use a coupon.';
    if (isRenewal(c) && stage >= 2) return 'The renewal is already paid. Keep it for the next one.';
    if (isRenewal(c) && !hasQuote) return 'Add a quote first: the coupon is used on this renewal.';
    return '';
  };

  const startOtp = (c: Coupon) => () => {
    const why = useBlock(c);
    if (why) { ctx.note(why); return; }
    set({ cpOtp: { lead, code: c.code, sent: 0, tries: 0, val: '', ref: '', err: '' }, cpRm: null });
  };
  const sendOtp = (c: Coupon) => () => {
    const n = otp && otp.code === c.code ? otp.sent : 0;
    if (n >= MAX_SENDS) { ctx.note('Three OTPs sent already. Check the customer’s number, or try again in 30 minutes.'); return; }
    set({
      cpOtp: { lead, code: c.code, sent: n + 1, tries: 0, val: '', ref: otp ? otp.ref : '', err: '' },
      ...logH('SMS sent · Coupon OTP for ' + c.name + ' (' + c.code + ')'),
      mToast: 'OTP sent by SMS to ' + mob + '. It is valid for 10 minutes.',
    });
  };
  const verify = (c: Coupon) => () => {
    if (!otp || otp.code !== c.code) return;
    const ref = String(otp.ref || '').trim();
    if (!isRenewal(c) && !/^[A-Za-z0-9][A-Za-z0-9/-]{3,}$/.test(ref)) { set({ cpOtp: { ...otp, err: 'Type the job card or bill number first.' } }); return; }
    const r = checkOtp(c.code, otp.sent, otp.tries, otp.val);
    if (!r.ok) {
      const wrong = otp.sent > 0 && String(otp.val || '').replace(/\D/g, '').length === 6 && otp.tries < OTP_TRIES;
      set({ cpOtp: { ...otp, tries: otp.tries + (wrong ? 1 : 0), err: r.why } });
      return;
    }
    const used = { when, by: me, ref: isRenewal(c) ? 'This renewal · ' + (sq.ins || 'quote') : ref };
    const cpw = { ...(s.cpw || {}) };
    cpw[lead] = { ...(cpw[lead] || {}), [c.code]: { st: 'redeemed', used } };
    // the renewal coupon goes on this year's quote
    const cpsS = s.cps && s.cps.k === k ? s.cps : null;
    const cur: string[] = cpsS ? cpsS.list : (typeof (ctx.self as any).aprCps === 'function' ? (ctx.self as any).aprCps(lead) : []);
    const cps = isRenewal(c) && cur.indexOf(c.name) < 0 ? { cps: { k, list: cur.concat([c.name]), exp: cpsS ? cpsS.exp || {} : {} } } : {};
    set({
      cpw, cpOtp: null, ...cps,
      ...logH('Coupon redeemed · ' + c.name + ' (' + c.code + ') · ' + used.ref + ' · customer’s OTP checked'),
      mToast: isRenewal(c) ? c.name + ' used on this renewal. It is on the quote now.' : c.name + ' redeemed against ' + ref + '.',
    });
  };
  const cancelOtp = () => set({ cpOtp: null });

  const startRm = (c: Coupon) => () => {
    if (!canEdit) { ctx.note('Only the lead’s owner or a manager can ask.'); return; }
    set({ cpRm: { lead, code: c.code, why: '', tried: false }, cpOtp: null });
  };
  const sendRm = (c: Coupon) => () => {
    const why = String((rmD && rmD.why) || '').trim();
    if (!why) { set({ cpRm: { ...rmD, tried: true } }); ctx.note('Say why the coupon should be removed.'); return; }
    const vehicle = String((v.sel && v.sel.vehicle) || '').split(/\s*·\s*/);
    const req = removalReq(s, lead, c, why, when, { car: vehicle[0] || '', reg: vehicle[1] || '' });
    const to = removalApprover(s, me);
    set({
      aprQ: [req].concat(listOf(s)), cpRm: null,
      ...logH('Asked ' + to + ' to remove ' + c.name + ' (' + c.code + '): ' + why),
      mToast: 'Sent to ' + to + '. The coupon stays with the customer until ' + to + ' decides.',
    });
  };
  const withdrawRm = (c: Coupon) => () => {
    const list = listOf(s);
    const req = list.filter((r) => r.kind === 'remove' && r.code === c.code && r.st === 'wait')[0];
    if (!req) return;
    set({ aprQ: list.filter((r) => r !== req), ...logH('Removal request withdrawn · ' + c.name + ' (' + c.code + ')'), mToast: 'Request withdrawn. The coupon stays as it is.' });
  };

  const TAG: Record<string, { label: string; cls: string }> = {
    promised: { label: 'On the quote', cls: '-blue' }, unused: { label: 'Ready to use', cls: '-green' }, removing: { label: 'Removal asked', cls: '-orange' },
    redeemed: { label: 'Redeemed', cls: '' }, removed: { label: 'Removed', cls: '-red' }, expired: { label: 'Expired', cls: '' },
  };
  const rows = w.map((c) => {
    const o = otp && otp.code === c.code ? otp : null;
    const rm = rmD && rmD.code === c.code ? rmD : null;
    const left = o ? Math.max(0, OTP_TRIES - o.tries) : OTP_TRIES;
    const line = c.st === 'promised' ? 'Issued with the policy, once the customer pays · ' + inr(c.value)
      : c.st === 'redeemed' && c.used ? 'Redeemed ' + c.used.when + ' · ' + c.used.by + ' · ' + c.used.ref
        : c.st === 'removed' && c.rm ? 'Removed · approved by ' + c.rm.dBy + ' · ' + c.rm.when
          : c.from + ' · valid till ' + c.till;
    const note = c.st === 'removing' && c.rm ? c.rm.by + ' asked: “' + c.rm.why + '”. Waiting for ' + c.rm.to + '. It cannot be used meanwhile.'
      : c.st === 'removed' && c.rm ? 'Asked by ' + c.rm.by + ': “' + c.rm.why + '”'
        : c.st === 'unused' && c.rm && c.rm.dBy ? c.rm.dBy + ' kept it' + (c.rm.note ? ': “' + c.rm.note + '”' : '.')
          : c.st === 'unused' && isRenewal(c) && stage >= 2 ? 'This renewal is paid. It stays for the next one.'
            : '';
    const mineAsk = c.st === 'removing' && c.rm && c.rm.by === me;
    return {
      key: c.code, name: c.name, value: inr(c.value), line, note,
      code: c.st === 'promised' ? 'Code given at issue' : c.code,
      status: TAG[c.st].label, tagCls: TAG[c.st].cls, cls: c.st === 'unused' ? '' : '-quiet',
      // actions
      canUse: canUse(c) && canEdit && !o && !rm && !(isRenewal(c) && stage >= 2), useLabel: isRenewal(c) ? 'Use on this renewal' : 'Redeem', use: startOtp(c),
      canRm: canAskRemove(c) && !o && !rm && canEdit, rmAsk: startRm(c),
      canWd: !!mineAsk, withdraw: withdrawRm(c),
      // OTP
      otpOpen: !!o, otpSent: !!(o && o.sent), otpFresh: !!(o && !o.sent),
      otpText: 'The customer gets a 6-digit OTP by SMS on ' + mob + '. Ask them to read it out.',
      otpSentText: 'OTP sent to ' + mob + (o && o.sent > 1 ? ' (sent ' + o.sent + ' times)' : '') + '. Valid 10 minutes.',
      sendOtp: sendOtp(c), resend: sendOtp(c), resendLabel: left > 0 ? 'Resend OTP' : 'Send a new OTP',
      otpId: 'cpo' + c.code, otpVal: o ? String(o.val || '') : '', onOtp: (e: any) => o && set({ cpOtp: { ...o, val: e && e.target ? e.target.value : '', err: '' } }),
      needRef: !isRenewal(c), refId: 'cpr' + c.code, refVal: o ? String(o.ref || '') : '', onRef: (e: any) => o && set({ cpOtp: { ...o, ref: e && e.target ? e.target.value : '', err: '' } }),
      renewalText: isRenewal(c) ? 'It goes on the ' + (sq.ins || '') + ' quote for this renewal.' : '',
      locked: !!(o && o.sent && left === 0), err: o ? String(o.err || '') : '',
      verify: verify(c), cancel: cancelOtp,
      demo: o && o.sent ? 'Demo: the OTP is ' + otpFor(c.code, o.sent) : '',
      // removal
      rmOpen: !!rm, rmId: 'cpm' + c.code, rmVal: rm ? String(rm.why || '') : '', rmBad: !!(rm && rm.tried && !String(rm.why || '').trim()),
      onRm: (e: any) => rm && set({ cpRm: { ...rm, why: e && e.target ? e.target.value : '' } }),
      rmChips: RM_WHY.map((t) => ({ label: t, on: rm && rm.why === t ? 'true' : 'false', pick: () => rm && set({ cpRm: { ...rm, why: t } }) })),
      rmTo: 'Goes to ' + removalApprover(s, me) + '. Only a manager can remove an issued coupon.',
      rmSend: sendRm(c), rmCancel: () => set({ cpRm: null }),
    };
  });
  const n = unusedOf(w);
  const promised = w.filter((c) => c.st === 'promised').length;
  return {
    show: !!lead, rows, none: rows.length === 0,
    count: n, countText: String(n),
    head: rows.length === 0 ? 'No coupons yet. Coupons picked on a quote are issued with the policy.'
      : 'Issued with the policy. To use one, the customer reads out an OTP we send by SMS. Only a manager can remove an issued coupon.'
        + (promised ? ' ' + promised + ' on the quote ' + (promised === 1 ? 'is' : 'are') + ' issued when the policy is issued.' : ''),
  };
}
