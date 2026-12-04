// Auto-dialer (progressive): "Start calling" works through the queue as it is shown (filters included).
// Each lead opens with a short countdown so the caller can read the summary, then the call is placed.
// Once the outcome is saved, the next callable lead opens and its countdown starts. Leads that cannot be
// called (another caller's lead, do not call, wrong number, outside calling hours) are skipped.
// The caller can Call now, Skip, Pause or Stop at any time. Closing the lead pauses the dialer.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';
import { plainName } from './stages';

export const PREVIEW_S = 5;

interface Ad { on: true; names: string[]; i: number; phase: 'preview' | 'oncall' | 'done'; until: number; paused: boolean; k: number | null; mark: string; called: number; skipped: number }

const cardsOf = (v: any): any[] => ([] as any[]).concat(...(v.groups || []).map((g: any) => g.cards || []));
const callable = (c: any) => c.ownShow === 'none' && (c.callLabel === 'Call' || c.callLabel === 'On call');
const ev = { stopPropagation() { /* not a real click */ } };
const first = (n: any) => plainName(n).split(' ')[0];

export default function (v: any, ctx: MobileCtx): any {
  const self = ctx.self, st = self.state;
  const ad: Ad | null = st.ad && st.ad.on ? st.ad : null;
  const mem = self.__ad || (self.__ad = { timer: null as any });
  const clear = () => { if (mem.timer) { clearInterval(mem.timer); mem.timer = null; } };

  const queue = cardsOf(v).filter(callable);
  const start = () => {
    const names = queue.map((c: any) => plainName(c.name));
    if (!names.length) { ctx.note('No one to call in this view. Change the filters or wait for the next call time.'); return; }
    queue[0].pick(ev);
    ctx.set({ ad: { on: true, names, i: 0, phase: 'preview', until: Date.now() + PREVIEW_S * 1000, paused: false, k: null, mark: '', called: 0, skipped: 0 } as Ad, toast: '' });
  };
  if (!ad) { clear(); return { on: false, start, canStart: queue.length > 0, startLabel: 'Start calling', startSub: queue.length ? queue.length + ' to call' : 'No one to call now' }; }

  const fresh = () => ctx.self.state.ad as Ad;
  const cardFor = (name: string) => cardsOf(ctx.fresh()).filter((c: any) => plainName(c.name) === name)[0];
  // open the lead at position i (or the next callable one after it) and start its countdown
  const openAt = (i: number, patch: Partial<Ad> = {}) => {
    const a = { ...fresh(), ...patch };
    for (let j = i; j < a.names.length; j++) {
      const c = cardFor(a.names[j]);
      if (c && callable(c)) { c.pick(ev); ctx.set({ ad: { ...a, i: j, phase: 'preview', until: Date.now() + PREVIEW_S * 1000, paused: false, k: null, mark: '' } }); return; }
    }
    clear();
    ctx.set({ ad: { ...a, phase: 'done', paused: true }, toast: '', mToast: '' });
  };
  const dialNow = () => {
    const a = fresh(); if (!a || a.phase !== 'preview') return;
    const c = cardFor(a.names[a.i]);
    if (!c || !callable(c)) { openAt(a.i + 1, { skipped: a.skipped + 1 }); return; }
    c.call(ev);
    const k = ctx.self.state.sel;
    const top = ((ctx.self.state.hadd || {})[k] || [])[0];
    // the auto-dialer works in the full lead (the Call button on a card opens the quick call view)
    ctx.set({ qc: null, ad: { ...fresh(), phase: 'oncall', k, mark: top ? JSON.stringify(top) : '', called: a.called + 1 } });
  };

  // the countdown ticks while a lead is in preview
  const ticking = ad.phase === 'preview' && !ad.paused;
  if (ticking && !mem.timer) {
    mem.timer = setInterval(() => {
      const a = fresh();
      if (!a || a.phase !== 'preview' || a.paused) { clear(); return; }
      if (Date.now() >= a.until) { clear(); dialNow(); } else ctx.set({ adTick: Date.now() });
    }, 250);
  }
  if (!ticking) clear();

  // closing the lead pauses the dialer
  if (!v.detailOpen && !ad.paused && ad.phase !== 'done') { clear(); setTimeout(() => ctx.set({ ad: { ...fresh(), paused: true } }), 0); }

  // after the call: the saved outcome moves the dialer on to the next lead
  if (ad.phase === 'oncall' && ad.k != null) {
    const top = ((st.hadd || {})[ad.k] || [])[0];
    const saved = !!top && !!top.out && !top.pending && JSON.stringify(top) !== ad.mark;
    if (saved) setTimeout(() => { const a = fresh(); if (a && a.phase === 'oncall') openAt(a.i + 1); }, 0);
  }

  const name = ad.names[ad.i] || '';
  const left = Math.max(0, Math.ceil((ad.until - Date.now()) / 1000));
  const nextName = ad.names[ad.i + 1] || '';
  const pos = Math.min(ad.i + 1, ad.names.length) + ' of ' + ad.names.length;
  const stop = () => { clear(); const a = fresh(); ctx.set({ ad: null, mToast: '', toast: 'Auto-dialer stopped · ' + a.called + (a.called === 1 ? ' call' : ' calls') + ' made.' }); };
  const pause = () => { clear(); ctx.set({ ad: { ...fresh(), paused: true } }); };
  const resume = () => {
    const a = fresh();
    if (a.phase === 'preview') { const c = cardFor(a.names[a.i]); if (c) c.pick(ev); ctx.set({ ad: { ...fresh(), paused: false, until: Date.now() + PREVIEW_S * 1000 } }); }
    else ctx.set({ ad: { ...a, paused: false } });
  };
  const skip = () => { clear(); const a = fresh(); openAt(a.i + 1, { skipped: a.skipped + 1 }); };

  const phase = ad.phase;
  const title = phase === 'done' ? 'Queue done' : ad.paused ? 'Auto-dialer paused' : phase === 'preview' ? 'Calling ' + first(name) + ' in ' + left + ' s' : (nextName ? first(nextName) + ' is next' : 'Last call in the queue');
  const sub = phase === 'done' ? ad.called + (ad.called === 1 ? ' call' : ' calls') + ' made' + (ad.skipped ? ' · ' + ad.skipped + ' skipped' : '') + '.'
    : phase === 'preview' ? 'Lead ' + pos + '. Read the summary; the call starts on its own.'
      : '';
  return {
    on: true, start, canStart: true, startLabel: 'Auto-dialer on', startSub: pos,
    title, sub, hasSub: !!sub && !ad.paused, pos, preview: phase === 'preview', oncall: phase === 'oncall', done: phase === 'done', paused: ad.paused,
    ticking, left: String(left), pct: phase === 'preview' && !ad.paused ? Math.round(100 * (1 - left / PREVIEW_S)) + '%' : '0%',
    callNow: () => { clear(); ctx.set({ ad: { ...fresh(), paused: false } }); setTimeout(dialNow, 0); },
    skip, pause, resume, stop,
    canSkip: phase === 'preview', canPause: phase === 'preview' && !ad.paused, canResume: ad.paused && phase !== 'done',
    nextLine: nextName ? 'Next: ' + nextName : 'Last in the queue', showNext: phase === 'preview',
    oncallLine: phase === 'oncall' && !ad.paused,
  };
}
