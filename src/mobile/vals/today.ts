import type { MobileCtx } from '../logic';
import { copyText } from '../copy';
import { cleanWhy, hasTime } from '../text';
import { stageView, stageLabel, stagesByName, QUICK } from '../stages';
import { addedCards } from '../added';
import { svcCards, hereFor, hereLine } from '../service';
import { pickupFor, pkTag } from '../pickup';
import { sameIns } from '../insurers';

const SNOOZE_MS = 10 * 60 * 1000;
const LIVE_BG = '#166534';
const BLOCKED_BG = '#DDE1EE';
const MAX_TAGS = 3;

const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

// Interest (Hot / Warm / Cold) is worked out by the board per open lead only. Read it once for every
// lead from a team-lead view (it is fixed sample data); "AI qualified" always means Hot, as on the lead page.
let MOODS: Record<string, string> | null = null;
const plainName = (n: any) => String(n || '').replace(/ \(\+1 car\)$/, '').replace(/ \+1 vehicle$/, '');
function moodOf(ctx: MobileCtx, name: any): string {
  if (!MOODS) {
    const self: any = ctx.self, saved = self.state;
    MOODS = {};
    try {
      for (let k = 0; k < 40; k++) {
        self.state = { ...saved, me: 'ravi', sel: k, open: true, aiq: {} };
        const vals = ctx.fresh();
        if (!vals.sel || !vals.sel.name) break;
        const it = ((vals.pn && vals.pn.stats) || []).filter((x: any) => x.k === 'Interest')[0];
        MOODS[plainName(vals.sel.name)] = it ? String(it.v) : '';
      }
    } catch { /* fall back to grey */ } finally { self.state = saved; }
  }
  return MOODS[plainName(name)] || '';
}
const SEP2 = /\s*·\s*/;
// Priority stars (1-5): set by the app, not by the caller. A simple weighted score of what makes a
// renewal urgent and worth winning. Replace with the real prioritisation service when it exists.
function priorityOf(c: any, mood: string, blocked: boolean, lateCb: boolean, stage: string): number {
  if (blocked || stage === 'paid' || stage === 'issued') return 1;
  const dm = /(\d+)/.exec(String(c.daysLeft || ''));
  const days = dm ? parseInt(dm[1], 10) * (/expired/i.test(String(c.daysLeft || '')) ? -1 : 1) : 60;
  let score = days < 0 ? 28 : days <= 3 ? 30 : days <= 7 ? 25 : days <= 15 ? 18 : days <= 30 ? 10 : 4;
  score += mood === 'Hot' ? 25 : mood === 'Warm' ? 15 : 5;
  const cb = /^Promised/.test(String(c.cbText || '')) && String(c.cbShow) !== 'none';
  score += lateCb ? 15 : cb ? 8 : 0;
  const ncb = parseInt((/NCB (\d+)%/.exec(String(c.meta || '')) || [])[1] || '0', 10);
  score += ncb >= 45 ? 10 : ncb >= 25 ? 6 : ncb > 0 ? 3 : 0;
  const best = (c.quotes || []).filter((q: any) => q.n > 0)[0];
  const amt = best ? Number(best.n) || 0 : 0;
  score += amt >= 30000 ? 10 : amt >= 18000 ? 6 : amt > 0 ? 3 : 0;
  const src = String(c.srcLine || '');
  score += /^Own renewal/.test(src) ? 10 : /^Renewal from/.test(src) ? 8 : /^Winback/.test(src) ? 5 : /^Own lost/.test(src) ? 3 : 2;
  score += stage === 'link' ? 12 : stage === 'quote' ? 5 : 0; // closest to money first
  return score >= 70 ? 5 : score >= 58 ? 4 : score >= 46 ? 3 : score >= 30 ? 2 : 1;
}

/** Priority (1-5) and sponsored flag for a board queue card, as the phone works them out. */
export function cardPriority(ctx: MobileCtx, c: any): { prio: number; sponsored: boolean } {
  const s = ctx.self.state;
  const blocked = c.callBg === '#DDE1EE';
  const mood = blocked ? '' : (c.aiText === 'AI qualified' ? 'Hot' : moodOf(ctx, c.name));
  const late = String(c.cbShow) !== 'none' && /late/.test(String(c.cbText || ''));
  const sponsored = !!s.mSponsor && sameIns(String(c.prevCo || '').split(/\s*·\s*/)[0], s.mSponsor);
  const p0 = priorityOf(c, mood, blocked, late, stagesByName(ctx)[plainName(c.name)] || 'new');
  const here = hereFor(ctx, c.name);
  const pk = pkBump(ctx, c.name);
  const p1 = here && !blocked ? Math.max(p0, here.where === 'wait' ? 5 : 4) : sponsored && !blocked ? Math.min(5, Math.max(4, p0 + 1)) : p0;
  return { prio: pk && !blocked ? Math.max(p1, pk) : p1, sponsored };
}

/** A payment pickup that needs the caller: collected (record the renewal) or failed (call the customer). */
export function pkOfCard(ctx: MobileCtx, name: any) {
  const p = pickupFor(ctx, null, plainName(name));
  if (!p) return null;
  const done = Object.keys(ctx.self.state.renSet || {}).some((k) => (ctx.self.state.renSet[k] || {}).name === plainName(name));
  return done ? null : p;
}
function pkBump(ctx: MobileCtx, name: any): number {
  const p = pkOfCard(ctx, name);
  return !p ? 0 : p.status === 'collected' ? 5 : p.status === 'failed' ? 4 : 0;
}

const MOOD_CLS: Record<string, string> = { Hot: '-hot', Warm: '-warm', Cold: '-cold' };

/** Phone values for the Today queue (m.today.*). Thin: regroups board values for the phone card and wraps a few handlers. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function (v: any, ctx: MobileCtx): any {
  const self = ctx.self;
  const s = self.state;
  const on = ctx.shown;
  const isTeam = on(v.adm && v.adm.navShow);
  const cb = v.cb || {};

  // A lead opened from the queue always starts on its Overview tab.
  const landed = () => ctx.set({ mTab: 'sum', mSheet: null });
  const liveCall = s.cs && s.cs.st === 'live' ? s.cs : null;

  const card = (c: any) => {
    const live = c.callBg === LIVE_BG;
    const blocked = c.callBg === BLOCKED_BG;

    // Tags: only what the summary box, the streak and the circle do not already say.
    const tags: any[] = [];
    // a sponsoring insurer's renewal leads go first (Admin → Targets and rules)
    const sponsored = !!s.mSponsor && sameIns(String(c.prevCo || '').split(/\s*·\s*/)[0], s.mSponsor);
    if (sponsored) tags.push({ text: 'Priority', cls: 'm-spon-tag', ai: false });
    // Renewal type (from the previous policy) and lead type, as on the desktop card
    const ptype = (/·\s*(OD only|TP only|OD\+TP)\s*$/.exec(String(c.prevCo || '')) || [])[1] || '';
    const rtypeText = ptype === 'OD+TP' ? 'OD + TP' : ptype || 'Type not known';
    const rtypeCls = ptype === 'OD only' ? '-od' : ptype === 'TP only' ? '-tp' : ptype ? '-both' : '-unknown';
    // Previous policy cover period; when there is no earlier policy, the expected expiry date alone
    const period = (t: any) => (/^\d/.test(String(t || '')) && /–/.test(String(t)) ? String(t) : '');
    const odP = period(c.odCover), tpP = period(c.tpCover);
    const tpEnd = tpP ? tpP.split(/\s*–\s*/)[1] : '';
    const cover = !odP ? 'Expected expiry ' + (c.polDate || 'not known')
      : ptype === 'OD only' ? 'OD ' + odP + (tpEnd ? ' · TP till ' + tpEnd : '')
      : ptype === 'TP only' ? 'TP ' + (tpP || odP)
      : odP;
    const coverKnown = !!odP;
    const leadType = String(c.srcLine || '').replace(/^Renewal from /, 'From ').split(/\s*·\s*/).filter((x) => x && x !== 'Not known').join(' · ');
    // the service desk says the customer is at the workshop: the best moment to call
    const here = hereFor(ctx, c.name);
    if (here) tags.unshift({ text: here.where === 'wait' ? 'At workshop now' : 'In for service', cls: '-orange', ai: false });
    // payment pickup by a field executive
    const pk = pkOfCard(ctx, c.name);
    if (pk) { const t = pkTag(pk); tags.unshift({ text: t.label, cls: t.cls, ai: false }); }
    if (on(c.pendShow)) tags.push({ text: 'Outcome not logged', cls: '-orange', ai: false });
    if (on(c.aiShow) && c.aiText !== 'AI qualified') tags.push({ text: /^With AI/.test(c.aiText) ? 'With AI' : c.aiText, cls: '-purple', ai: true });
    if (on(c.kycShow)) tags.push({ text: 'KYC pending', cls: '-orange', ai: false });

    // The quote the board ranks first among those that have a price.
    const best = (c.quotes || []).filter((q: any) => q.n > 0)[0] || null;

    // "Next call 3:15 pm" -> "3:15 pm". "Call now" repeats the group heading, so it is not shown.
    const rawTime = on(c.timeShow) ? String(c.timeChip || '') : '';
    const time = rawTime === 'Call now' ? '' : rawTime.replace(/^Next call\s+/, '');

    const mood = blocked ? '' : (c.aiText === 'AI qualified' ? 'Hot' : moodOf(ctx, c.name));
    const moodCls = MOOD_CLS[mood] || '-none';
    const moodSay = blocked ? 'Calling blocked' : mood ? mood + ' lead' : 'Interest not known';

    // One summary line: the reason, without what the circle or the tags show
    const reason = cleanWhy(c.why);
    const late = on(c.cbShow) && /late/.test(String(c.cbText || '')) ? (String(c.cbText).split(SEP2).filter((x: string) => /late/.test(x))[0] || '') : '';

    // Vehicle: one slim line (model · reg) that opens to the chassis and engine/motor numbers, each copyable
    const key = plainName(c.name);
    const vehOpen = !!((s.mCardVeh || {})[key]);
    const carRows: any[] = c.car || [];
    const vnum = (re: RegExp) => carRows.filter((x: any) => re.test(x.k))[0] || null;
    const copiedKey = s.mCopied || '';
    const vrows = [vnum(/^Reg/), vnum(/^Chassis/), vnum(/^(Engine|Motor)/)].filter(Boolean).map((x: any) => {
      const id = key + ':' + x.k;
      return { k: x.k, v: x.v, copied: copiedKey === id, label: 'Copy ' + String(x.k).toLowerCase() + ' ' + x.v, copy: () => copyText(ctx, x.v, x.k + ' copied', id) };
    });

    const prio0 = priorityOf(c, mood, blocked, !!late, stagesByName(ctx)[plainName(c.name)] || 'new');
    const prio1 = here && !blocked ? Math.max(prio0, here.where === 'wait' ? 5 : 4) : sponsored && !blocked ? Math.min(5, Math.max(4, prio0 + 1)) : prio0;
    const prio = pk && !blocked ? Math.max(prio1, pkBump(ctx, c.name)) : prio1;

    return {
      sponsored, atShop: here ? here.where : '',
      moodCls, moodSay,
      rtypeText, rtypeCls, leadType, hasLeadType: !!leadType, cover, coverKnown,
      summary: here ? hereLine(here) + (reason ? ' · ' + reason : '') : reason, hasSummary: !!(here || reason),
      boxTime: here || (reason && hasTime(reason)) ? '' : time, late,
      pulseCls: mood === 'Hot' ? '-good' : mood === 'Warm' ? '-warn' : '',
      vehOpen, vehOpenStr: vehOpen ? 'true' : 'false', vrows,
      toggleVeh: () => { const all = { ...(ctx.self.state.mCardVeh || {}) }; all[key] = !vehOpen; ctx.set({ mCardVeh: all }); },
      stars: [1, 2, 3, 4, 5].map((n) => ({ cls: n <= prio ? '-on' : '' })),
      prio, prioLabel: 'Priority ' + prio + ' of 5',
      name: String(c.name || '').replace(/ \(\+1 car\)$/, ' +1'), model: c.model, reg: c.reg,
      why: c.why, whyFg: c.whyFg,
      daysLeft: c.daysLeft, daysFg: c.daysFg, polDate: c.polDate,
      time: here ? '' : time, hasTime: !!time && !here,
      tags: tags.slice(0, MAX_TAGS), hasTags: tags.length > 0, hasMeta: tags.length > 0,
      hasQuote: !!best, quoteIns: best ? best.ins : '', quoteAmt: best ? best.amt : '',
      live, blocked, ready: !live && !blocked,
      callText: c.callLabel,
      callCls: live ? '-good' : blocked ? '-off' : '-primary',
      callAria: live ? 'On call with ' + c.name + '. Open the call' : blocked ? 'Calling is blocked: ' + c.callLabel + '. Open ' + c.name : 'Call ' + c.name,
      open: () => { c.pick(); landed(); },
      call: () => {
        const other = !!liveCall && !live && !blocked;
        c.call();
        landed();
        if (blocked) ctx.note('Calling is blocked for this lead: ' + String(c.callLabel).toLowerCase() + '.');
        else if (other) ctx.note('Your earlier call was ended. Its outcome is not logged yet.');
      },
      wa: () => {
        c.wa();
        landed();
        if (!self.state.msg) {
          // Same words as the lead page uses for this block.
          const why = (self.state.dnc || {})[self.state.sel];
          ctx.note('Messages are off for this lead.' + (why === 'num' ? ' This number is marked wrong. Messages stop until the correct number is added.'
            : why === 'all' ? ' The customer asked for no calls and no messages.' : ''));
        }
      },
    };
  };

  const sv = stageView(v, ctx);
  const groups = sv.groups.map((g: any) => ({
    title: g.title, fg: g.fg, count: g.count, caption: cap(g.caption),
    cards: (g.cards || []).map(card).sort((x: any, y: any) => (x.sponsored === y.sponsored ? 0 : x.sponsored ? -1 : 1)),
  }));
  // A customer the service desk says is at the workshop goes to the top: the best moment to reach them
  const atShop: any[] = [];
  groups.forEach((g: any) => { g.cards = g.cards.filter((c: any) => { if (c.atShop) { atShop.push(c); return false; } return true; }); g.count = g.cards.length === 1 ? '1 lead' : g.cards.length + ' leads'; });
  for (let i = groups.length - 1; i >= 0; i--) if (!groups[i].cards.length) groups.splice(i, 1);
  if (atShop.length) groups.unshift({ title: 'Customer at the workshop', fg: '#9A3412', count: atShop.length === 1 ? '1 lead' : atShop.length + ' leads', caption: '', cards: atShop.sort((x: any, y: any) => (x.atShop === 'wait' ? 0 : 1) - (y.atShop === 'wait' ? 0 : 1)) });

  // Policies added on the phone: their own group on top, following the quick views and the Stage filter
  const quickId: string = self.state.mQuick || 'all';
  const stagePicked: string[] = self.state.mStage || [];
  const added = addedCards(ctx).filter((c: any) => (quickId === 'all' || (quickId === 'due7' && c.daysNum != null && c.daysNum <= 7))
    && (!stagePicked.length || stagePicked.indexOf('new') >= 0) && !v.hasChips);
  if (added.length) groups.unshift({ title: 'Added by you', fg: '#0B1A47', count: added.length === 1 ? '1 lead' : added.length + ' leads', caption: '', cards: added });
  // Leads the service desk made from a policy scan, for their caller (team lead and admin: all)
  const fromDesk = svcCards(ctx, v).filter((c: any) => (quickId === 'all' || (quickId === 'due7' && c.daysNum != null && c.daysNum <= 7))
    && (!stagePicked.length || stagePicked.indexOf('new') >= 0) && !v.hasChips);
  if (fromDesk.length) groups.unshift({ title: 'From the service desk', fg: '#0B1A47', count: fromDesk.length === 1 ? '1 lead' : fromDesk.length + ' leads', caption: '', cards: fromDesk });

  // One line of quick views replaces the board's tabs and pinned key filters. The board's own tab
  // stays on All so the quick views and the Filters sheet see every lead.
  const allTab = (v.tabs || []).filter((t: any) => t.id === 'all')[0] || null;
  if (self.__alt && allTab && allTab.selected !== 'true' && !self.__mTodayAll) { self.__mTodayAll = true; setTimeout(() => { self.__mTodayAll = false; allTab.pick(); }, 0); }
  const quickNow = sv.quick;
  const quickList = QUICK.map((q) => ({
    label: q.label, count: sv.quickCounts[q.id] || 0, showCount: q.id !== 'all', selected: quickNow === q.id ? 'true' : 'false',
    countCls: q.id === 'due7' && (sv.quickCounts[q.id] || 0) > 0 ? 'm-today-due' : '',
    pick: () => ctx.set({ mQuick: q.id }),
  }));
  const quickLabel = (QUICK.filter((q) => q.id === quickNow)[0] || QUICK[0]).label;
  const onAll = quickNow === 'all';

  const filtered = !!v.hasChips || sv.picked.length > 0;
  const setStage = (list: string[]) => ctx.set({ mStage: list });
  const stageChips = sv.picked.map((id: string) => ({ label: stageLabel(id), remove: () => setStage(sv.picked.filter((x: string) => x !== id)) }));
  const clearAll = () => { v.clearAll(); setStage([]); };
  const empty = groups.length === 0;
  const emptyTitle = filtered ? 'No leads match these filters' : onAll ? 'No leads in your queue' : 'No leads in ' + quickLabel;
  const emptyBody = filtered
    ? (onAll ? 'Clear the filters to see all your leads.' : 'Clear the filters, or look in All.')
    : onAll ? 'New leads appear here when they are given to you.' : 'Nothing needs you here right now.';

  // The board's snooze has no timer. Bring the banner back after 10 minutes, as the button promises.
  const snooze = () => {
    cb.snooze();
    if (self.__mTodaySnz) clearTimeout(self.__mTodaySnz);
    self.__mTodaySnz = setTimeout(() => {
      self.__mTodaySnz = null;
      if (self.state.snz) ctx.fresh().cb.unsnooze();
    }, SNOOZE_MS);
  };
  const unsnooze = () => {
    if (self.__mTodaySnz) { clearTimeout(self.__mTodaySnz); self.__mTodaySnz = null; }
    cb.unsnooze();
  };

  return {
    scope: isTeam ? 'Team today' : 'Your day so far',
    callsW: (() => { const c = parseInt(String(v.hs && v.hs.calls).replace(/[^0-9]/g, ''), 10) || 0, t = parseInt(String(v.hs && v.hs.callsT).replace(/[^0-9]/g, ''), 10) || 0; return t ? Math.min(100, Math.round((c / t) * 100)) + '%' : '0%'; })(),
    hasPills: (v.chips || []).length > 0 || stageChips.length > 0,
    stageChips, clearAll, shown: sv.shown,
    // callback banner
    cbShow: on(cb.homeShow), cbSnoozed: on(cb.snoozedShow),
    cbSnoozeText: String(cb.snoozeText || '').replace(/\s*It comes back on its own\.?/, ''),
    cbCall: () => { cb.callNow(); landed(); },
    snooze, unsnooze,
    // tabs and filters
    tabs: quickList,
    fOn: Number(v.fCount) > 0,
    quick: (v.quick || []).map((q: any) => ({ label: q.label, count: q.count, press: q.press, pick: q.pick, ai: on(q.sparkShow), cls: on(q.sparkShow) ? '-ai' : '' })),
    filtered,
    // queue
    groups, empty, emptyTitle, emptyBody,
    emptyClear: empty && filtered,
    emptyAll: empty && !onAll,
    showAll: () => ctx.set({ mQuick: 'all' }),
  };
}
