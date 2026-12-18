import type { MobileCtx } from '../logic';
import { hereFor } from '../service';
import { pkOfCard } from './today';
import { inr } from '../pickup';
import { listOf, nameOf, roleOf, askLine } from '../approvals';
import { walletOf, daysLeft, remindedOf } from '../coupons';
import { leadRows } from '../leadinfo';

/** Notifications (m.alerts.*): callback reminders and the other things that need the caller now.
 *  They are read from the whole queue, whatever tab or filter Today shows. */
/* eslint-disable @typescript-eslint/no-explicit-any */

const SNOOZE_MS = 10 * 60 * 1000;
const EMPTY_F = { preset: null, expMax: 30, months: [], ai: [], src: [], model: [], fuel: [], ins: [], ptype: [], status: [], nxt: [], ren: [], lang: [], kyc: [] };
// state the alerts depend on; when none of these change, the last list is reused
const DEPS = ['me', 'cs', 'hadd', 'renSet', 'aiq', 'aiDone', 'snz', 'own', 'dnc', 'emp', 'rules', 'pay', 'insp'];

/** The queue as "All" with no filters, computed on the side (the screen's own tab and filters stay as they are). */
function wholeQueue(ctx: MobileCtx): any[] {
  const self: any = ctx.self;
  const memo = self.__mAlerts || (self.__mAlerts = { deps: null, cards: [] });
  const now = DEPS.map((k) => self.state[k]);
  if (memo.deps && memo.deps.every((d: any, i: number) => d === now[i])) return memo.cards;
  const saved = self.state;
  let cards: any[] = [];
  try {
    self.state = { ...saved, tab: 'all', f: EMPTY_F };
    const all = ctx.fresh();
    cards = (all.groups || []).reduce((acc: any[], g: any) => acc.concat((g.cards || []).map((c: any) => ({ ...c, group: g.title }))), []);
  } finally {
    self.state = saved;
  }
  memo.deps = now; memo.cards = cards;
  return cards;
}

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const cb = v.cb || {};
  const on = ctx.shown;
  const open = (pick: () => void) => () => { if (self.state.view && self.state.view !== 'today') self.setState({ view: 'today' }); pick(); ctx.set({ mSheet: null, mTab: 'sum' }); };

  // 1. Promised callback that is due (the board tracks one: Priya Sharma, 1:00 pm)
  const dueShow = on(cb.homeShow) || on(cb.panelShow);
  const snoozed = on(cb.snoozedShow);
  const due = {
    show: dueShow, snoozed,
    title: String(cb.text || '').split(' · ')[0],
    sub: String(cb.text || '').split(' · ').slice(1).join(' · '),
    note: cb.sub || '',
    snoozeText: String(cb.snoozeText || '').replace(/\s*It comes back on its own\.?/, ''),
    call: () => { cb.callNow(); ctx.set({ mSheet: null, mTab: 'sum' }); },
    snooze: () => {
      cb.snooze();
      if (self.__mTodaySnz) clearTimeout(self.__mTodaySnz);
      self.__mTodaySnz = setTimeout(() => { self.__mTodaySnz = null; if (self.state.snz) ctx.fresh().cb.unsnooze(); }, SNOOZE_MS);
    },
    unsnooze: () => { if (self.__mTodaySnz) { clearTimeout(self.__mTodaySnz); self.__mTodaySnz = null; } cb.unsnooze(); },
  };

  // 2-4. From the queue cards
  const cards = wholeQueue(ctx);
  const dueName = due.title;
  const item = (c: any, text: string, cls: string) => ({ name: String(c.name || '').replace(/ \(\+1 car\)$/, ''), text, car: c.model + ' · ' + c.reg, cls, open: open(c.pick) });
  // the service desk: this customer is at the workshop now
  const here = cards.filter((c) => hereFor(ctx, c.name)).map((c) => { const h = hereFor(ctx, c.name)!; return item(c, (h.where === 'wait' ? 'At the workshop now' + (h.till ? ', car ready ' + h.till : '') : 'In for service, collects the car' + (h.till ? ' at ' + h.till : '')) + ' · ' + h.by + ', service desk', '-orange'); });
  // payment pickups: collected (record the renewal) or not collected (call the customer)
  const pks = cards.map((c) => ({ c, p: pkOfCard(ctx, c.name) })).filter((x) => x.p && (x.p.status === 'collected' || x.p.status === 'failed' || x.p.last))
    .map((x) => { const p = x.p!; return item(x.c, p.status === 'collected' ? (p.got!.mode === 'Cheque' ? 'Cheque ' : p.got!.mode + ' ') + inr(p.got!.amt) + ' collected by ' + p.exec + ' at ' + p.got!.at + ' · record the renewal' : p.status === 'failed' ? 'Pickup failed: ' + p.last!.why.toLowerCase() + ' · call the customer' : p.exec + ' could not collect (' + p.last!.why.toLowerCase() + ') · moved to ' + p.day.slice(8).replace(/^0/, '') + ' Nov, ' + p.slot, p.status === 'collected' ? '-green' : '-orange'); });
  const pending = cards.filter((c) => on(c.pendShow)).map((c) => item(c, 'Call made, outcome not logged', '-orange'));
  const ai = cards.filter((c) => on(c.aiShow) && c.aiText === 'AI qualified').map((c) => item(c, 'Told the AI they want to renew', '-purple'));
  const later = cards.filter((c) => on(c.cbShow) && String(c.name || '').indexOf(dueName) !== 0)
    .map((c) => item(c, c.cbText, '-blue'));

  // manager: renewals recorded with "Renewed with us" whose AI check did not match
  const isTL = /Manager|Admin/.test(String((v.me && v.me.label) || ''));
  const recs: Record<string, any> = self.state.renSet || {};
  const checks = !isTL ? [] : Object.keys(recs).filter((k) => recs[k].status === 'check').map((k) => {
    const c = cards.filter((x) => String(x.name || '').replace(/ \(\+1 car\)$/, '') === recs[k].name)[0];
    return c ? item(c, 'Renewal to check: ' + recs[k].issues.join('; '), '-orange') : null;
  }).filter(Boolean);
  // discounts and coupons: a caller hears back from the approver (the approver sees the requests on their Approvals screen)
  const apr = roleOf(self.state) !== 'Telecaller' ? [] : listOf(self.state).filter((r) => r.by === nameOf(self.state) && r.st !== 'wait' && /^Today/.test(r.dAt || '')).map((r) => {
    const c = cards.filter((x) => String(x.name || '').replace(/ \(\+1 car\)$/, '') === r.lead)[0];
    return { name: r.lead, car: r.car, cls: r.st === 'ok' ? '-green' : '-orange', text: r.kind === 'remove' ? (r.st === 'ok' ? r.dBy + ' removed ' + r.cps[0] + ' (' + r.code + ').' : r.dBy + ' kept ' + r.cps[0] + ' (' + r.code + ')' + (r.note ? ': ' + r.note : '.')) : (r.st === 'ok' ? r.dBy + ' approved ' + askLine(r.dDisc != null ? r.dDisc : r.disc, r.dCps || r.cps) + '. You can send the quote.' : r.dBy + ' declined ' + askLine(r.disc, r.cps) + (r.note ? ': ' + r.note : '.')), open: c ? open(c.pick) : () => ctx.set({ mSheet: null }) };
  });
  // coupons on the caller's leads that end within a week and nobody has reminded the customer about
  const rem: Record<string, string> = remindedOf(self.state);
  const kOf: Record<string, number> = {};
  leadRows(ctx).forEach((r) => { kOf[r.name] = r.k; });
  const cpEnd = cards.map((c) => {
    const name = String(c.name || '').replace(/ \(\+1 car\)$/, ''), k = kOf[name];
    if (k == null) return null;
    const soon = walletOf(self.state, k, name).filter((x) => x.st === 'unused' && !rem[x.code] && daysLeft(x.till) >= 0 && daysLeft(x.till) <= 7)[0];
    if (!soon) return null;
    const d = daysLeft(soon.till);
    return { name, car: c.model + ' · ' + c.reg, cls: '-orange', text: soon.name + ' ends ' + (d === 0 ? 'today' : d === 1 ? 'tomorrow' : soon.till + ' (' + d + ' days)') + '. Remind them, or redeem it on a visit.',
      open: () => { if (self.state.view && self.state.view !== 'today') self.setState({ view: 'today' }); c.pick(); ctx.set({ mSheet: null, mTab: 'cust', rec: 'cpn' }); } };
  }).filter(Boolean);
  const count = cpEnd.length + apr.length + (due.show ? 1 : 0) + here.length + pks.length + pending.length + ai.length + checks.length;
  const none = !cpEnd.length && !apr.length && !due.show && !snoozed && !here.length && !pks.length && !pending.length && !ai.length && !later.length && !checks.length;
  return {
    cpEnd, hasCpEnd: cpEnd.length > 0,
    apr, hasApr: apr.length > 0, due, here, hasHere: here.length > 0, pks, hasPks: pks.length > 0, pending, ai, later, checks, hasChecks: checks.length > 0,
    hasPending: pending.length > 0, hasAi: ai.length > 0, hasLater: later.length > 0,
    count: count > 9 ? '9+' : count ? String(count) : '',
    aria: count ? 'Alerts, ' + count + (count === 1 ? ' needs you' : ' need you') : 'Alerts',
    none,
  };
}
