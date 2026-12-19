import type { MobileCtx } from '../logic';

/** Phone values for All leads and Recent calls (m.lst.*), the two pages the menu adds next to Today,
 *  as in the sales CRM's Leads menu. The board builds the rows, filters and counts (allL, recC);
 *  this file only turns its display strings into booleans and makes "open a lead" land on the lead page. */
/* eslint-disable @typescript-eslint/no-explicit-any */

const list = (x: any): any[] => (Array.isArray(x) ? x : []);

export default function (v: any, ctx: MobileCtx): any {
  const al = v.allL || {}, rc = v.recC || {};
  // The board opens a lead on Today. On the phone the lead is a page over the list, so keep the list
  // underneath: Back from the lead returns to All leads or Recent calls.
  const open = (fn: any) => () => {
    const from = ctx.self.state.view;
    if (typeof fn === 'function') fn();
    ctx.set({ mTab: 'sum', mSheet: null, ...(ctx.self.__alt && (from === 'leads' || from === 'calls') ? { view: from } : {}) });
  };
  const ownOn = ctx.shown(al.ownShow);
  return {
    al: {
      ownOn, dlOn: ctx.shown(al.dlShow), clearOn: ctx.shown(al.clearShow), none: ctx.shown(al.noneShow),
      // The phone puts "Order" above the select, so drop the board's "Sort: " prefix to fit the half-width field.
      sortOpts: list(al.sortOpts).map((o: any) => ({ ...o, label: String(o.label || '').replace(/^Sort: /, '') })),
      rows: list(al.rows).map((r: any) => ({
        ...r, ownOn, open: open(r.open),
        lastLine: r.lastWhen ? r.last + ' · ' + r.lastWhen : r.last,
      })),
    },
    rc: {
      clearOn: ctx.shown(rc.clearShow), none: ctx.shown(rc.noneShow),
      // Same reason as sortOpts: the label "Called by" is already above the select.
      whoOpts: list(rc.whoOpts).map((o: any) => ({ ...o, label: o.val === 'all' ? 'Anyone' : o.label })),
      rows: list(rc.rows).map((c: any) => ({
        ...c, open: open(c.open), hasRmk: !!c.rmk, hasDur: !!c.dur,
        kindCls: c.kind === 'Spoke' ? '-green' : (c.kind === 'Not logged' ? '-orange' : ''),
        byCls: c.by === 'AI' ? '-purple' : (c.by === 'You' ? '-blue' : ''),
      })),
    },
  };
}
