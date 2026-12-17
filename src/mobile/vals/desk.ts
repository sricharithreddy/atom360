import type { MobileCtx } from '../logic';
import { logShare } from '../shares';
import { afterQuoteSent } from '../quote-sent';
import { addedCards } from '../added';
import { svcCards, hereFor, hereText } from '../service';
import { pkTag, pkLine } from '../pickup';
import { STAGES, stagesByName, plainName } from '../stages';
import { cardPriority, pkOfCard } from './today';
import { profileOf, plain } from '../profile';
import { msgGate } from '../approvals';

/** Values the desktop board uses for features that started on the phone (m.dk.*). The desktop parts
 *  that use them are added to the board's template by src/desk/inject.ts. */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** The board's own queue, adjusted the way the phone adjusts it: app-set priority stars (the caller
 *  cannot change them), a sponsored insurer's leads first, and the Stage filter. Also an updated
 *  mobile number or email in the contact rows. */
export function deskPatch(v: any, m: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const picked: string[] = s.mStage || [];
  const stages = picked.length ? stagesByName(ctx) : {};
  const groups = (v.groups || []).map((g: any) => {
    const cards = (g.cards || [])
      .filter((c: any) => !picked.length || picked.indexOf(stages[plainName(c.name)] || 'new') >= 0)
      .map((c: any) => {
        const { prio, sponsored } = cardPriority(ctx, c);
        const label = 'Priority ' + prio + ' of 5, set by the app';
        return {
          ...c, dSponsor: sponsored, starLabel: label, dHere: !!hereFor(ctx, c.name), dHereWait: !!(hereFor(ctx, c.name) && hereFor(ctx, c.name)!.where === 'wait'), dHereLabel: hereFor(ctx, c.name) && hereFor(ctx, c.name)!.where !== 'wait' ? 'In for service' : 'At workshop now', dHereText: hereFor(ctx, c.name) ? hereText(hereFor(ctx, c.name)!) : '',
          ...(() => { const p = pkOfCard(ctx, c.name); return p ? { dPk: pkTag(p).label, dPkCls: pkTag(p).cls, dPkText: pkLine(p) } : { dPk: '', dPkCls: '', dPkText: '' }; })(),
          stars: [1, 2, 3, 4, 5].map((n) => ({ label, press: 'false', fill: n <= prio ? '#F5A623' : 'none', stroke: n <= prio ? '#E08E0B' : '#B6BDD6', pick: (e: any) => { if (e && e.stopPropagation) e.stopPropagation(); } })),
        };
      })
      .sort((a: any, b: any) => (a.dSponsor === b.dSponsor ? 0 : a.dSponsor ? -1 : 1));
    return { ...g, cards, count: cards.length };
  }).filter((g: any) => g.cards.length > 0);
  // a customer the service desk says is at the workshop goes to the top
  const atShop: any[] = [];
  const rest = groups.map((g: any) => { const cards = g.cards.filter((c: any) => { if (c.dHere) { atShop.push(c); return false; } return true; }); return { ...g, cards, n: cards.length, count: cards.length }; }).filter((g: any) => g.cards.length > 0);
  const top = atShop.length ? [{ ...(groups[0] || {}), title: 'Customer at the workshop', caption: '', fg: '#9A3412', n: atShop.length, count: atShop.length, cards: atShop.sort((x: any, y: any) => (x.dHereWait ? 0 : 1) - (y.dHereWait ? 0 : 1)) }] : [];
  const cust = m.cust || {};
  return { groups: top.concat(rest), mobileText: cust.mobileText || v.mobileText, emailText: cust.emailText || v.emailText };
}

export default function (v: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const picked: string[] = s.mStage || [];
  // added policies are new leads: they follow the Stage filter like the rest
  const added = picked.length && picked.indexOf('new') < 0 ? [] : addedCards(ctx);
  const svc = picked.length && picked.indexOf('new') < 0 ? [] : svcCards(ctx, v);
  const counts: Record<string, number> = {};
  if (!ctx.self.__alt) {
    const map = stagesByName(ctx);
    (v.groups || []).forEach((g: any) => (g.cards || []).forEach((c: any) => { const st = map[plainName(c.name)] || 'new'; counts[st] = (counts[st] || 0) + 1; }));
  }
  const prof = profileOf(ctx, (v.sel || {}).name);
  return {
    svc, hasSvc: svc.length > 0, svcCount: svc.length === 1 ? '1 lead' : svc.length + ' leads',
    added, hasAdded: added.length > 0, addedCount: added.length === 1 ? '1 lead' : added.length + ' leads',
    stageOpts: [{ val: '', label: 'Any stage', on: !picked.length }].concat(STAGES.map((st) => ({ val: st.id, label: st.label + ' (' + (counts[st.id] || 0) + ')', on: picked.length === 1 && picked[0] === st.id }))),
    onStage: (e: any) => { const val = e && e.target ? String(e.target.value) : ''; ctx.set({ mStage: val ? [val] : [] }); },
    stageOn: picked.length > 0,
    // Send in the board's composer: a quote goes into the share log and becomes an outcome
    sendMsg: () => {
      const st = ctx.self.state, msg = st.msg;
      const gate = msg ? msgGate(st, plain((v.sel && v.sel.name) || ''), msg.tpl, v.send) : '';
      if (gate) { ctx.note(gate + '.'); return; }
      const quote = !!msg && msg.tpl === 'quote', ch = msg && msg.ch === 'mail' ? 'Email' : msg && msg.ch === 'sms' ? 'SMS' : 'WhatsApp';
      if (quote) logShare(ctx, ctx.fresh(), 'Text', ch);
      ctx.fresh().mg.send();
      if (quote) afterQuoteSent(ctx, ctx.fresh(), ch);
    },
    soldChip: prof.sold === 'us' ? 'Sold by us' + (prof.soldYear ? ' · ' + prof.soldYear : '') : 'Bought elsewhere', soldUs: prof.sold === 'us',
  };
}
