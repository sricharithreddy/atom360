import type { MobileCtx } from '../logic';
import { DEMO_TODAY } from '../added';
import { plain } from '../profile';
import {
  pickupsOf, savePickup, pickupFor, execsOf, payeeOf, dayIso, dayText, whenText, slotGone, inr,
  SLOTS, DOCS, MODES, NOW_TEXT, type Pickup, type PkMode,
} from '../pickup';

/** Payment pickups on the caller's side (m.pk.*):
 *  - form: the fields under "Agreed to renew → Collect from customer" in the call outcome (phone and desktop)
 *  - lead: where the pickup is, on the lead (with the cheque photo once collected)
 *  - team: all pickups for the manager's Stats */
/* eslint-disable @typescript-eslint/no-explicit-any */

interface Draft { k: number; exec?: string; day?: string; slot?: string; place?: 'Home' | 'Office'; addr?: string; meet?: string; amt?: string; mode?: PkMode; docs?: string[]; note?: string; tried?: boolean }

const rupees = (t: any) => +String(t || '').replace(/[^\d]/g, '') || 0;
const press = (b: boolean) => (b ? 'true' : 'false');

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const meLabel = String((v.me && v.me.label) || '');
  const me = (/Signed in as ([^,]+)/.exec(meLabel) || [])[1] || 'You';
  const isTL = /Manager|Admin/.test(meLabel);
  const all = pickupsOf(ctx);
  const execs = execsOf(v);
  const openOn = (n: string, day: string) => all.filter((p) => p.exec === n && p.status === 'new' && p.day === day).length;

  // ---------------- the form in the call outcome
  const k: number = s.sel;
  const lead: any = ((v.svc && v.svc.leads) || [])[k] || {};
  const d: Draft = s.pkDraft && s.pkDraft.k === k ? s.pkDraft : { k };
  const put = (p: Partial<Draft>) => ctx.set({ pkDraft: { ...d, ...p }, mToast: '' });
  const rows: any[] = v.panelQuotes || [];
  const q = rows.filter((r) => r.checked === 'true')[0] || rows.filter((r) => r.n > 0).sort((a, b) => a.n - b.n)[0] || null;
  const ins = q ? String(q.ins) : lead.ins && lead.ins !== 'Not known' ? String(lead.ins) : '';
  const todayLeft = SLOTS.some((x) => !slotGone(DEMO_TODAY, x.id));
  const day = d.day || (todayLeft ? DEMO_TODAY : dayIso(1));
  const exec = d.exec && execs.indexOf(d.exec) >= 0 ? d.exec : execs.slice().sort((a, b) => openOn(a, day) - openOn(b, day))[0] || '';
  const slot = d.slot && !slotGone(day, d.slot) ? d.slot : '';
  const adText = String((v.ad && v.ad.text) || '');
  const addr = d.addr != null ? d.addr : adText && adText !== 'Not added' ? adText : '';
  const amtT = d.amt != null ? d.amt : q && q.n ? String(q.n) : '';
  const amt = rupees(amtT);
  const mode: PkMode = d.mode || 'Cheque';
  const docs = d.docs || ['Signed proposal form'].concat(lead.kyc && lead.kyc !== 'Complete' ? ['PAN copy'] : []);
  const name = plain(lead.name || (v.sel && v.sel.name) || '');
  const meet = d.meet != null ? d.meet : name;
  const err: Record<string, string> = {};
  if (!execs.length) err.exec = 'No one can take payment pickups. Ask a manager with admin access to turn it on in Admin → Team.';
  if (!slot) err.slot = 'Pick a time the customer agreed to.';
  if (!d.place) err.place = 'Home or office?';
  if (addr.trim().length < 12) err.addr = 'Add the full address with a landmark.';
  if (!amt) err.amt = 'Enter the amount to collect.';
  else if (amt < 1000 || amt > 500000) err.amt = 'Check the amount.';
  const tried = !!d.tried;
  const e = (key: string) => (tried && err[key] ? err[key] : '');
  const nErr = Object.keys(err).length;
  const shortWhen = (dayText(day) === 'Today' ? 'today ' : dayText(day) === 'Tomorrow' ? 'tomorrow ' : dayText(day) + ', ') + slot;
  self.__pkCommit = (kk: number): string => {
    if (kk !== k) return '';
    if (nErr) { put({ tried: true }); ctx.note(err.exec || (nErr === 1 ? 'One pickup detail needs a look.' : nErr + ' pickup details need a look.')); return ''; }
    const n = all.filter((p) => /^PU-/.test(p.id)).length;
    const p: Pickup = {
      id: 'PU-' + (3110 + n), k, name, car: [lead.model, lead.reg].filter(Boolean).join(' · '), owner: lead.owner || me, exec, day, slot, place: d.place!, addr: addr.trim(), meet: meet.trim() || name,
      amt, ins, payee: payeeOf(ins), mode, docs, note: (d.note || '').trim(), at: 'Today ' + NOW_TEXT, status: 'new',
    };
    // an earlier open pickup for this lead is replaced
    const old = all.filter((x) => x.k === k && x.status === 'new')[0];
    const list = (self.state.pkList || []).filter((x: Pickup) => !old || x.id !== old.id);
    ctx.set({ pkList: [p].concat(old ? [{ ...old, status: 'cancelled', cancelled: { by: me, at: NOW_TEXT } }] : []).concat(list), pkDraft: null, mToast: '' });
    return 'Pickup ' + shortWhen + ' · ' + exec + ' · ' + mode.toLowerCase().replace('upi', 'UPI') + ' ' + inr(amt) + ' · ' + d.place!.toLowerCase();
  };
  const days = [0, 1, 2].map((n) => dayIso(n)).filter((x) => x !== DEMO_TODAY || todayLeft);
  const form = {
    show: ctx.shown(v.co && v.co.pkShow),
    execs: execs.map((n) => ({ label: n, sub: openOn(n, day) ? openOn(n, day) + (openOn(n, day) === 1 ? ' pickup' : ' pickups') : 'Free', press: press(n === exec), pick: () => put({ exec: n }) })),
    noExec: !execs.length,
    // the third day shows its weekday ("Tue"); each has its date underneath
    days: days.map((x) => ({ label: dayText(x).replace(/ \d+ \w+$/, ''), sub: new Date(x + 'T00:00:00Z').getUTCDate() + ' Nov', press: press(x === day), pick: () => put({ day: x, slot: '' }) })),
    slots: SLOTS.filter((x) => !slotGone(day, x.id)).map((x) => ({ label: x.id, press: press(x.id === slot), pick: () => put({ slot: x.id }) })),
    places: (['Home', 'Office'] as const).map((x) => ({ label: x, press: press(d.place === x), pick: () => put({ place: x }) })),
    addr, onAddr: (ev: any) => put({ addr: String(ev.target.value) }),
    meet, onMeet: (ev: any) => put({ meet: String(ev.target.value) }),
    amt: amtT, onAmt: (ev: any) => put({ amt: String(ev.target.value).replace(/\D/g, '').slice(0, 7) }),
    amtFrom: q && q.n ? (String(q.ins) + ' quote') : 'No quote yet',
    modes: MODES.map((x) => ({ label: x, press: press(x === mode), pick: () => put({ mode: x }) })),
    payee: mode === 'Cheque' && ins ? 'Cheque in favour of ' + payeeOf(ins) : mode === 'Cash' ? 'The executive gives the dealer’s cash receipt' : mode === 'UPI' ? 'The executive shows the insurer’s payment QR' : '',
    docs: DOCS.map((x) => ({ label: x, press: press(docs.indexOf(x) >= 0), pick: () => put({ docs: docs.indexOf(x) >= 0 ? docs.filter((y) => y !== x) : docs.concat([x]) }) })),
    note: d.note || '', onNote: (ev: any) => put({ note: String(ev.target.value) }),
    sum: exec && slot ? exec + ' · ' + shortWhen + (d.place ? ' · ' + d.place.toLowerCase() : '') + (amt ? ' · ' + mode + ' ' + inr(amt) : '') : '',
    err: { exec: err.exec || '', slot: e('slot'), place: e('place'), addr: e('addr'), amt: e('amt') },
  };

  // ---------------- on the lead
  const p = pickupFor(ctx, k);
  const cancel = () => {
    if (!p) return;
    ctx.confirm({ title: 'Cancel this pickup?', body: p.exec + ' is told not to go to ' + p.name + '.', yes: 'Cancel pickup', danger: true, run: () => {
      const hadd = self.state.hadd || {};
      savePickup(ctx, { ...p, status: 'cancelled', cancelled: { by: me, at: NOW_TEXT } }, {
        hadd: { ...hadd, [k]: [{ when: 'Today ' + NOW_TEXT, by: me, t: 'Pickup cancelled · ' + p.exec + ' told', msg: true }].concat(hadd[k] || []) },
        mToast: 'Pickup cancelled. ' + p.exec + ' is told.',
      });
    } });
  };
  const record = () => {
    if (!p || !p.got) return;
    const g = p.got;
    ctx.set({ mRen: { k, call: false, f: { ins: p.ins, amt: String(g.amt), method: g.mode, utr: g.chqNo || g.ref || '', paidOn: g.chqDate || DEMO_TODAY, file: '' }, reading: false, read: null, tried: false } });
  };
  // with no pickup the values still exist (worked out on a stand-in) for the template
  const pp: Pickup = p || all[0];
  const g = pp.got;
  const leadPk = {
    on: !!p, id: pp.id,
    cls: pp.status === 'collected' ? '-ok' : pp.status === 'failed' ? '-bad' : '-wait',
    title: pp.status === 'collected' ? (g!.mode === 'Cheque' ? 'Cheque collected' : 'Payment collected') + ' by ' + pp.exec : pp.status === 'failed' ? 'Pickup failed · ' + pp.last!.why : 'Payment pickup · ' + pp.exec,
    line: pp.status === 'collected' ? inr(g!.amt) + ' · ' + g!.mode + (g!.chqNo ? ' no ' + g!.chqNo : '') + (g!.bank ? ' · ' + g!.bank : '') + ' · ' + g!.at
      : pp.status === 'failed' ? (pp.last!.note || 'Call the customer and book another pickup if they still want one.')
        : whenText(pp) + ' · ' + pp.place.toLowerCase() + ' · ' + pp.mode + ' ' + inr(pp.amt),
    sub: pp.status === 'collected' ? (pp.recd ? 'Accounts confirmed it at ' + pp.recd.at + '. ' : pp.handed ? 'Given to accounts at ' + pp.handed + '. Accounts has not confirmed it yet. ' : 'With ' + pp.exec + ' until it reaches accounts. ') + 'Record the renewal once the insurer issues the policy.'
      : pp.status === 'failed' ? 'Tried ' + pp.last!.at + '.'
        : (pp.last ? 'Moved: ' + pp.last.why.toLowerCase() + ' (tried ' + pp.last.at + '). ' : '') + pp.addr,
    hasPhoto: !!(g && g.thumb), photo: (g && g.thumb) || '', photoName: (g && g.photo) || '', hasFile: !!(g && g.photo && !g.thumb),
    rows: g ? [
      ['Amount', inr(g.amt)], ['Paid by', g.mode + (g.chqNo ? ' · no ' + g.chqNo : g.ref ? ' · ' + g.ref : '')],
      ...(g.bank ? [['Bank', g.bank]] : []), ...(g.chqDate ? [['Cheque date', dayText(g.chqDate).replace('Today', 'Today, 8 Nov')]] : []),
      ...(g.payee ? [['In favour of', g.payee]] : []), ['Documents', g.docs.length ? g.docs.join(', ') : 'None'],
    ].map((r) => ({ k: r[0], v: r[1] })) : [],
    issues: ((g && g.issues) || []).map((t) => ({ t })), hasIssues: !!(g && g.issues && g.issues.length),
    canCancel: !!p && pp.status === 'new', cancel, canRecord: !!p && pp.status === 'collected' && !(s.renSet || {})[k], record,
  };

  // ---------------- manager: every pickup
  const vis = all.filter((x) => x.status !== 'cancelled');
  const today = vis.filter((x) => x.status === 'new' || x.day === DEMO_TODAY || (x.status === 'collected' && !x.recd));
  const got = vis.filter((x) => x.status === 'collected');
  const withExec = got.filter((x) => !x.recd);   // not confirmed by accounts yet, whoever holds it
  const confirmRecd = (x: Pickup) => ctx.confirm({
    title: 'Accounts has received it?', body: (x.got ? x.got.mode + ' ' + inr(x.got.amt) : 'The payment') + ' from ' + x.name + ', collected by ' + x.exec + '. Confirm only after accounts has counted it or holds the cheque.', yes: 'Accounts has it',
    run: () => {
      const hadd = { ...(self.state.hadd || {}) };
      if (x.k != null) hadd[x.k] = [{ when: 'Today ' + NOW_TEXT, by: me, t: 'Payment pickup: accounts confirmed ' + (x.got ? x.got.mode.toLowerCase() + ' ' + inr(x.got.amt) : 'the payment'), msg: true }].concat(hadd[x.k] || []);
      savePickup(ctx, { ...x, handed: x.handed || NOW_TEXT, recd: { by: me, at: NOW_TEXT } }, { hadd, mToast: 'Confirmed: accounts has it.' });
    },
  });
  const open = vis.filter((x) => x.status === 'new');
  const team = {
    on: isTL,
    kpis: [
      { k: 'To collect', v: String(open.length), s: inr(open.reduce((a, x) => a + x.amt, 0)) },
      { k: 'Collected', v: String(got.length), s: inr(got.reduce((a, x) => a + (x.got ? x.got.amt : 0), 0)) },
      { k: 'Not yet with accounts', v: String(withExec.length), s: withExec.length ? inr(withExec.reduce((a, x) => a + (x.got ? x.got.amt : 0), 0)) : 'Accounts has confirmed all' },
    ],
    rows: today.slice().sort((a, b) => rank(a) - rank(b)).map((x) => ({
      name: x.name, car: x.car, who: x.exec + ' · for ' + x.owner,
      line: teamLine(x), amt: inr(x.got ? x.got.amt : x.amt),
      canConfirm: isTL && x.status === 'collected' && !x.recd, confirm: () => confirmRecd(x),
      tag: x.status === 'collected' ? (x.recd ? 'With accounts' : x.handed ? 'Accounts to confirm' : 'With ' + x.exec) : x.status === 'failed' ? 'Failed' : x.last ? 'Moved' : slotGone(x.day, x.slot) ? 'Late' : 'Open',
      cls: x.status === 'collected' ? (x.recd ? '-green' : '-orange') : x.status === 'failed' || (x.status === 'new' && slotGone(x.day, x.slot)) ? '-magenta' : x.last ? '-orange' : '-blue',
    })),
  };
  team.rows = team.rows.slice(0, 12);

  return { form, lead: leadPk, team, hasTeamRows: team.rows.length > 0 };
}

/** The row's second line: the executive is already named above it. */
function teamLine(p: Pickup): string {
  if (p.status === 'collected' && p.got) return p.got.mode + ' · ' + p.got.at + (p.got.chqNo ? ' · no ' + p.got.chqNo : '');
  if (p.status === 'failed') return p.last ? p.last.why : 'Could not collect';
  const when = whenText(p);
  return p.last ? 'Moved to ' + when + ' · ' + p.last.why.toLowerCase() : when + ' · ' + p.place.toLowerCase();
}

function rank(p: Pickup): number {
  if (p.status === 'failed') return 0;
  if (p.status === 'new' && slotGone(p.day, p.slot)) return 1;
  if (p.status === 'new') return 2;
  return p.handed ? 4 : 3;
}
