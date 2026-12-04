import type { MobileCtx } from '../logic';
import { relCount } from '../relationship';

/** History tab (m.hist.*): calls and messages from the board, and the customer's relationship with us
 *  (sales, service, insurance: m.rel, see ../relationship.ts). */
/* eslint-disable @typescript-eslint/no-explicit-any */

export default function (v: any, ctx: MobileCtx): any {
  const s = ctx.self.state;
  const seg: string = s.mHistSeg === 'rel' || s.mHistSeg === 'svc' ? 'rel' : 'comm';
  const pick = (id: string) => () => ctx.set({ mHistSeg: id });

  const comm = (v.histRows || []).map((h: any) => {
    const t = String(h.t || '');
    const msg = /^(WhatsApp|Email|SMS)\b/.test(t) || /WhatsApp sent/.test(t);
    const ai = h.by === 'AI';
    return {
      when: h.when, by: h.by, t: h.title || t, meta: h.meta,
      // what the board knows about each entry: status, detail, the caller's remark, next call, recording
      chip: h.chip || '', chipBg: h.chipBg || '', chipFg: h.chipFg || '',
      detail: h.detail || '', hasDetail: !!h.detail, next: h.nextT || '', hasNext: !!h.nextT,
      rmk: h.rmk || '', rmkBy: h.rmkBy || '', hasRmk: !!h.rmk,
      hasRec: ctx.shown(h.recShow), recDur: h.recDur || '', recBtn: h.recBtn || '', playing: h.recState === 'Playing', play: h.play,
      barAnim: h.barAnim || 'none', barW: h.barW || '0%', hasMeta: !ctx.shown(h.recShow) && !!h.meta,
      kind: ai ? 'ai' : msg ? 'msg' : 'call', cls: ai ? '-ai' : msg ? '-msg' : '-call',
    };
  });

  return {
    segComm: seg === 'comm', segRel: seg === 'rel',
    segs: [
      { id: 'comm', label: 'Calls & messages', n: comm.length, on: seg === 'comm' ? 'true' : 'false', pick: pick('comm') },
      { id: 'rel', label: 'Relationship', n: relCount(s.sel), on: seg === 'rel' ? 'true' : 'false', pick: pick('rel') },
    ],
    comm, hasComm: comm.length > 0,
    sum: v.histSum || '',
  };
}
