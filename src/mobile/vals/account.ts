import type { MobileCtx } from '../logic';

/** Phone values for your account (m.acc.*): the My account page (profile, password, language, devices),
 *  Log out, and the sign-in screen shown after it. The board owns the rules and the state (acct.*,
 *  signOut); the page opens as a layer so it works in both phone apps (the caller's and the service desk's). */
/* eslint-disable @typescript-eslint/no-explicit-any */

const list = (x: any): any[] => (Array.isArray(x) ? x : []);
/** Phone-only state to drop when someone signs out or a different person signs in. */
const RESET = { mSheet: null, mTab: 'sum', mAcct: false, saMenu: false, saScan: null, saQ: '', pkSheet: null, pkTab: null };

export default function (v: any, ctx: MobileCtx): any {
  const a = v.acct || {}, si = a.si || {};
  const s = ctx.self.state || {};
  const signedOut = !!s.signOut;
  const open = !!s.mAcct && !signedOut;
  const close = () => ctx.set({ mAcct: false });
  const top = () => { if (typeof window !== 'undefined') window.scrollTo(0, 0); };
  // the board lists the devices as seen from a computer; on the phone, this device is the phone
  const others = list(a.devices).length > 1;
  const devices = [{ what: 'This phone · Autoprism app', when: 'Now' }].concat(others ? [{ what: 'Computer · Chrome', when: 'Today 9:02 am' }] : []);
  const live = !!(s.cs && s.cs.st === 'live');
  const logout = () => ctx.confirm({
    title: 'Log out?',
    body: (live ? 'Your call ends and its outcome stays not logged. ' : '') + 'You sign in again with your mobile and password.',
    yes: 'Log out', danger: true,
    run: () => { ctx.set(RESET); ctx.fresh().acct.logout(); top(); },
  });
  const signIn = () => {
    const now = ctx.fresh().acct;
    if (now && now.si && now.si.go) now.si.go();
    if (!ctx.self.state.signOut) { ctx.set({ ...RESET, mToast: '' }); top(); }
  };
  return {
    open, close, signedOut,
    openIt: () => { ctx.set({ mAcct: true, mSheet: null, saMenu: false }); top(); },
    logout,
    // profile
    emailOff: !!a.emailOff, hasEmailMsg: !!a.emailMsg, emailOk: a.emailFg === '#166534',
    pwHasMsg: !!(a.pw && a.pw.msg), pwOk: !!(a.pw && a.pw.fg === '#166534'),
    devices, othersOn: others,
    // sign-in screen
    step2: si.step2 === 'flex', hasErr: !!si.err, go: signIn,
    layers: [{ id: 'account', open, close }],
  };
}
