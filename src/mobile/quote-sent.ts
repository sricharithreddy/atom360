// Quote sent → outcome. Sending a quote (card or text, WhatsApp or email) is logged in History as
// "Quote sent · insurer ₹X · channel" and the lead moves to Quote shared. Outside a call the caller
// then picks when the next call is (10 min, 30 min, 1 hour, next day) and the lead moves in the queue.
// During a call, or with a call whose outcome is not saved yet, the quote joins that call's outcome
// instead, so it is never a second outcome and never counts as a call attempt.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';
import { selectedQuote } from './shares';
import { plainName } from './stages';

const NOW = 13 * 60 + 10; // the board's demo clock: 1:10 pm
const LAST = 18 * 60;     // calls 8 am to 6 pm
const clock = (m: number) => { const h = Math.floor(m / 60), mi = m % 60; return (h % 12 === 0 ? 12 : h % 12) + ':' + String(mi).padStart(2, '0') + ' ' + (h >= 12 ? 'pm' : 'am'); };

interface Pick { id: string; label: string; next: string; nxt: string; when: string }
/** The four choices, with the time each one lands on. A time after 6 pm moves to the next day. */
export function nextChoices(): Pick[] {
  const tom: Pick = { id: 'day', label: 'Next day', next: 'Tom 11 am', nxt: 'Tomorrow', when: 'tomorrow 11 am' };
  const mins = (id: string, label: string, n: number): Pick => {
    const m = NOW + n;
    return m > LAST ? { ...tom, id, label } : { id, label, next: clock(m), nxt: 'Today', when: clock(m) };
  };
  return [mins('10', '10 min', 10), mins('30', '30 min', 30), mins('60', '1 hour', 60), tom];
}

interface Pending { k: number; name: string; line: string; note: string }

/** Call right after the board has sent the quote. Returns true when the next-call picker opened. */
export function afterQuoteSent(ctx: MobileCtx, v: any, ch: 'WhatsApp' | 'SMS' | 'Email', note = ''): boolean {
  const s = ctx.self.state, k = s.sel;
  const q = selectedQuote(v);
  const line = 'Quote sent · ' + [q.insurer, q.amt].filter(Boolean).join(' ') + (q.insurer || q.amt ? ' · ' : '') + ch;
  // the board wrote "WhatsApp sent · Quote details": say what was sent instead
  const hadd = { ...(s.hadd || {}) };
  const list = (hadd[k] || []).slice();
  if (list[0] && list[0].msg && /sent · Quote/.test(String(list[0].t || ''))) { list[0] = { ...list[0], t: line, qs: true }; hadd[k] = list; }
  const co = v.co || {};
  const inCall = ctx.shown(co.liveShow) || ctx.shown(co.endedShow) || ctx.shown(co.pendShow);
  const name = plainName(v.sel && v.sel.name);
  if (inCall) {
    const oc0 = s.oc && s.oc.k === k ? s.oc : { k, s1: null, out: null, rsn: null, date: null, time: null, note: '', plink: null };
    const add = 'Quote sent on ' + ch;
    const noteNow = String(oc0.note || '');
    ctx.set({ hadd, oc: { ...oc0, note: noteNow.indexOf(add) >= 0 ? noteNow : (noteNow ? noteNow + ' · ' : '') + add }, toast: '', mToast: (note ? note + ' ' : '') + 'Quote sent. It is added to this call\'s outcome.' });
    return false;
  }
  ctx.set({ hadd, toast: '', mToast: '', mQs: { k, name, line, note } as Pending });
  return true;
}

/** m.qs.*: "When should the next call be?" */
export default function (v: any, ctx: MobileCtx): any {
  const p: Pending | null = ctx.self.state.mQs || null;
  const close = () => ctx.set({ mQs: null });
  if (!p) return { open: false, layers: [{ id: 'qsent', open: false, close }] };
  const choose = (c: Pick) => () => {
    const s = ctx.self.state;
    const hadd = { ...(s.hadd || {}) };
    const list = (hadd[p.k] || []).slice();
    const i = list.findIndex((e: any) => e && e.qs);
    if (i >= 0) { list[i] = { ...list[i], t: String(list[i].t).replace(/ · next call .*$/, '') + ' · next call ' + c.when }; hadd[p.k] = list; }
    const nxtSet = { ...(s.nxtSet || {}), [p.k]: { next: c.next, nxt: c.nxt, txt: 'Call ' + c.when + ' · after the quote' } };
    ctx.set({ mQs: null, hadd, nxtSet, toast: '', mToast: 'Next call with ' + p.name + ': ' + c.when + '.' });
  };
  void v;
  return {
    open: true, close,
    title: 'Quote sent to ' + p.name,
    line: p.line, note: p.note, hasNote: !!p.note,
    opts: nextChoices().map((c) => ({ label: c.label, when: c.when === 'tomorrow 11 am' ? 'Tomorrow 11 am' : 'Today ' + c.when, pick: choose(c) })),
    layers: [{ id: 'qsent', open: true, close }],
  };
}
