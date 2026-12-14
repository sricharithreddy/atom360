import type { MobileCtx } from '../logic';
import { DEMO_TODAY } from '../added';
import { whoAmI } from '../service';
import {
  pickupsOf, savePickup, execsOf, dayIso, dayText, whenText, slotGone, inr, readCheque,
  SLOTS, MODES, NOW_TEXT, type Pickup, type PkMode, type PkGot,
} from '../pickup';

/** Payment pickups in the service desk app (m.fe.*), for anyone with Admin → Team → Payment pickups on:
 *  today's pickups, collecting one (cheque photo read by AI, cash receipt or UPI reference), couldn't collect
 *  (with a new day if the customer asked), and handing what was collected to accounts. */
/* eslint-disable @typescript-eslint/no-explicit-any */

const READ_MS = 1300;
const WHY = ['Not at home or office', 'Asked for another day', 'Will pay online instead', 'Not renewing with us', 'Address not found'];
const press = (b: boolean) => (b ? 'true' : 'false');
const rupees = (t: any) => +String(t || '').replace(/[^\d]/g, '') || 0;

interface Sheet {
  id: string; res: '' | 'got' | 'fail'; mode: PkMode; step: 'form' | 'reading' | 'done';
  amt: string; chqNo: string; bank: string; chqDate: string; payee: string; drawer: string; signed: boolean; ref: string;
  file: string; thumb: string; read: boolean; docs: string[];
  why: string; day: string; slot: string; note: string; tried: boolean; touched?: boolean;
}

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const me = whoAmI(v);
  const deskApp = me.role === 'Service advisor' || me.role === 'Field executive';
  const all = pickupsOf(ctx);
  const mine = all.filter((p) => p.exec === me.name && p.status !== 'cancelled');
  // Admin → Team → Payment pickups. Someone switched off keeps the tab while they still hold pickups.
  const can = deskApp && (execsOf(v).indexOf(me.name) >= 0 || mine.some((p) => p.status === 'new' || (p.status === 'collected' && !p.handed)));
  const tab: string = can ? (s.pkTab || 'pk') : 'shop';

  // ---------------- lists
  const slotIx = (p: Pickup) => SLOTS.map((x) => x.id).indexOf(p.slot);
  const due = mine.filter((p) => p.status === 'new' && p.day <= DEMO_TODAY).sort((a, b) => a.day.localeCompare(b.day) || slotIx(a) - slotIx(b));
  const later = mine.filter((p) => p.status === 'new' && p.day > DEMO_TODAY).sort((a, b) => a.day.localeCompare(b.day) || slotIx(a) - slotIx(b));
  const done = mine.filter((p) => p.status === 'collected' || p.status === 'failed');
  const held = mine.filter((p) => p.status === 'collected' && !p.handed);
  const sum = (l: Pickup[]) => l.reduce((a, p) => a + (p.got ? p.got.amt : p.amt), 0);
  const mapsUrl = (p: Pickup) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.addr);
  const callNote = (p: Pickup) => () => ctx.note('Calling ' + p.meet.replace(/ \(.*\)$/, '') + ' through the dealer line. Neither number is shown.');
  const card = (p: Pickup) => {
    const late = p.status === 'new' && slotGone(p.day, p.slot);
    const g = p.got;
    const status = p.status === 'collected' ? (g!.mode === 'Cheque' ? 'Cheque collected ' : g!.mode + ' collected ') + g!.at + (p.recd ? ' · accounts has it' : p.handed ? ' · given to accounts, not confirmed yet' : '')
      : p.status === 'failed' ? 'Not collected · ' + p.last!.why.toLowerCase()
        : late ? 'Slot over · update it' : p.last ? 'Tried ' + (p.last.from || '').replace(/^Today, /, 'today ').replace(/ – \d+ \w+$/, '') + ': ' + p.last.why.toLowerCase() : '';
    return {
      id: p.id, name: p.name, car: p.car, when: whenText(p), place: p.place, addr: p.addr, meet: p.meet,
      amt: inr(g ? g.amt : p.amt), mode: g ? g.mode : p.mode, from: 'For ' + p.owner, ins: p.ins,
      docs: p.docs.length ? 'Also collect: ' + p.docs.join(', ') : '', hasDocs: p.docs.length > 0 && p.status === 'new',
      note: p.note, hasNote: !!p.note && p.status === 'new',
      status, hasStatus: !!status, statusCls: p.status === 'collected' ? '-green' : p.status === 'failed' || late ? '-magenta' : '-orange',
      open: p.status === 'new', maps: mapsUrl(p), call: callNote(p), collect: () => openSheet(p),
      cls: p.status === 'new' ? (late ? '-late' : '') : '-done',
    };
  };
  const chips = [['pk', 'Pickups', due.length], ['shop', 'Workshop', null]].map((x) => ({ label: x[1] as string, count: x[2] == null ? '' : String(x[2]), hasCount: x[2] != null, on: press(tab === x[0]), pick: () => ctx.set({ pkTab: x[0], saQ: '' }) }));
  const kpis = [
    { k: 'To collect today', v: String(due.length), s: due.length ? inr(sum(due)) : 'Nothing left today' },
    { k: 'Collected today', v: String(mine.filter((p) => p.status === 'collected').length), s: inr(sum(mine.filter((p) => p.status === 'collected'))) },
  ];
  const nChq = held.filter((p) => p.got!.mode === 'Cheque').length, nCash = held.filter((p) => p.got!.mode === 'Cash').length, nUpi = held.length - nChq - nCash;
  const heldWhat = [nChq ? nChq + (nChq === 1 ? ' cheque' : ' cheques') : '', nCash ? 'cash ' + inr(sum(held.filter((p) => p.got!.mode === 'Cash'))) : '', nUpi ? nUpi + ' UPI receipt' + (nUpi === 1 ? '' : 's') : ''].filter(Boolean).join(' and ');
  const handOver = () => ctx.confirm({
    title: 'Hand over to accounts?', body: heldWhat + ' (' + inr(sum(held)) + ') for ' + held.map((p) => p.name).join(', ') + '. It stays in your name until accounts confirms it on their screen.', yes: 'Given to accounts',
    run: () => {
      const ids: Record<string, boolean> = {}; held.forEach((p) => { ids[p.id] = true; });
      const list: Pickup[] = (self.state.pkList || []).filter((x: Pickup) => !ids[x.id]);
      const hadd = { ...(self.state.hadd || {}) };
      held.forEach((p) => { if (p.k != null) hadd[p.k] = [{ when: 'Today ' + NOW_TEXT, by: me.name, t: 'Payment pickup: ' + (p.got!.mode === 'Cheque' ? 'cheque ' + p.got!.chqNo : p.got!.mode.toLowerCase()) + ' given to accounts, waiting for accounts to confirm', msg: true }].concat(hadd[p.k] || []); });
      ctx.set({ pkList: held.map((p): Pickup => ({ ...p, handed: NOW_TEXT })).concat(list), hadd, mToast: 'Given to accounts: ' + heldWhat + '. It stays in your name until accounts confirms.' });
    },
  });

  // ---------------- the collect sheet
  const blank = (x: Pickup): Sheet => ({
    id: x.id, res: '', mode: x.mode, step: 'form', amt: x.mode === 'Cheque' ? '' : String(x.amt), chqNo: '', bank: '', chqDate: '', payee: '', drawer: '', signed: false, ref: '',
    file: '', thumb: '', read: false, docs: [], why: '', day: '', slot: '', note: '', tried: false,
  });
  const shS: Sheet | null = s.pkSheet || null;
  const pS = shS ? all.filter((x) => x.id === shS.id)[0] || null : null;
  const isOpen = !!(shS && pS);
  // with no sheet open the values are still worked out (on a stand-in) so the template always has them
  const p: Pickup = pS || all[0];
  const sh: Sheet = isOpen ? shS! : blank(p);
  const openSheet = (x: Pickup) => ctx.set({ pkSheet: blank(x) });
  const put = (patch: Partial<Sheet>) => { const cur = self.state.pkSheet; if (cur) ctx.set({ pkSheet: { ...cur, ...patch, touched: true }, mToast: '' }); };
  const val = (e: any) => String((e && e.target && e.target.value) || '');
  const onPhoto = (e: any) => {
    const file = e && e.target && e.target.files ? e.target.files[0] : null;
    if (!file || !isOpen) return;
    const thumb = /^image\//.test(file.type || '') && typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
    const n = (self.__pkReads = (self.__pkReads || 0) + 1);
    put({ step: 'reading', file: file.name, thumb });
    setTimeout(() => {
      const cur: Sheet = self.state.pkSheet;
      if (!cur || cur.id !== p.id || cur.step !== 'reading') return;
      const r = readCheque(p, n - 1);
      ctx.set({ pkSheet: { ...cur, step: 'form', read: cur.mode === 'Cheque', ...(cur.mode === 'Cheque' ? { chqNo: r.chqNo, bank: r.bank, chqDate: r.chqDate, payee: r.payee, drawer: r.drawer, amt: String(r.amt) } : {}) } });
    }, READ_MS);
  };

  let form: any;
  {
    const isChq = sh.mode === 'Cheque';
    const amt = rupees(sh.amt);
    // what the AI and the executive check on a cheque before leaving the customer
    const old = sh.chqDate && sh.chqDate < dayIso(-90);
    const checks = isChq && sh.read ? [
      { k: 'Amount', ok: amt === p.amt, v: amt === p.amt ? inr(amt) + ', same as asked' : inr(amt) + ' · asked ' + inr(p.amt) },
      { k: 'In favour of', ok: sh.payee.trim().toLowerCase() === p.payee.toLowerCase(), v: sh.payee || 'Blank' },
      { k: 'Date', ok: !!sh.chqDate && sh.chqDate <= DEMO_TODAY && !old, v: !sh.chqDate ? 'No date' : sh.chqDate > DEMO_TODAY ? 'Post-dated ' + dayText(sh.chqDate) + ': the insurer needs it dated today or earlier' : old ? 'Older than 3 months: the bank will refuse it' : dayText(sh.chqDate).replace('Today', 'Today, 8 Nov') },
      { k: 'Signed', ok: sh.signed, v: sh.signed ? 'Signed by the customer' : 'Tick once you see the signature' },
    ].map((c) => ({ ...c, cls: c.ok ? '-ok' : '-bad', mark: c.ok ? '✓' : '!', say: c.ok ? 'Fine:' : 'Check:' })) : [];
    const issues = checks.filter((c) => !c.ok && c.k !== 'Signed').map((c) => c.k + ': ' + c.v);
    const err: Record<string, string> = {};
    if (!sh.res) err.res = 'Collected, or could not collect?';
    if (sh.res === 'got') {
      if (isChq && !sh.file) err.photo = 'Take a photo of the cheque.';
      if (isChq && sh.file && !/^\d{6}$/.test(sh.chqNo)) err.chqNo = 'A cheque number has 6 digits.';
      if (isChq && sh.file && !sh.bank.trim()) err.bank = 'Enter the bank and branch.';
      if (isChq && sh.file && !sh.signed) err.signed = 'Make sure the customer has signed the cheque.';
      if (!amt) err.amt = 'Enter the amount.';
      if (sh.mode === 'Cash' && !sh.ref.trim()) err.ref = 'Enter the receipt number you gave.';
      if (sh.mode === 'UPI' && !/^\d{12}$/.test(sh.ref.replace(/\s/g, ''))) err.ref = 'A UPI reference has 12 digits.';
    }
    if (sh.res === 'fail') {
      if (!sh.why) err.why = 'Say what happened.';
      if (sh.why === 'Asked for another day' && !sh.slot) err.slot = 'Pick the day and time they asked for.';
      if ((sh.why === 'Not renewing with us' || sh.why === 'Address not found') && !sh.note.trim()) err.note = 'Add a line for ' + p.owner + '.';
    }
    const nErr = Object.keys(err).length;
    const e = (k: string) => (sh.tried && err[k] ? err[k] : '');
    const owner = p.owner;
    const save = () => {
      if (nErr) { put({ tried: true }); ctx.note(nErr === 1 ? (err.photo || err.res || 'One detail needs a look.') : nErr + ' details need a look.'); return; }
      const hadd = { ...(self.state.hadd || {}) };
      const log = (t: string) => { if (p.k != null) hadd[p.k] = [{ when: 'Today ' + NOW_TEXT, by: me.name, t, msg: true }].concat(hadd[p.k] || []); };
      if (sh.res === 'got') {
        const got: PkGot = {
          mode: sh.mode, amt, at: NOW_TEXT, docs: sh.docs.slice(),
          ...(isChq ? { chqNo: sh.chqNo, bank: sh.bank.trim(), chqDate: sh.chqDate, payee: sh.payee.trim(), drawer: sh.drawer.trim(), signed: sh.signed, photo: sh.file, thumb: sh.thumb, issues } : { ref: sh.ref.trim(), photo: sh.file, thumb: sh.thumb }),
        };
        log('Payment pickup: ' + (isChq ? 'cheque ' + sh.chqNo + ' (' + sh.bank.trim() + ') for ' + inr(amt) + ' collected, photo attached' : sh.mode.toLowerCase().replace('upi', 'UPI') + ' ' + inr(amt) + ' collected, ' + (sh.mode === 'Cash' ? 'receipt ' : 'reference ') + sh.ref.trim())
          + (sh.docs.length ? ' · got ' + sh.docs.join(', ').toLowerCase() : '') + (issues.length ? ' · to check: ' + issues.join('; ') : ''));
        savePickup(ctx, { ...p, status: 'collected', got }, { hadd, pkSheet: { ...sh, step: 'done' }, mToast: '' });
      } else {
        const again = sh.why === 'Asked for another day';
        log('Payment pickup: not collected · ' + sh.why.toLowerCase() + (again ? ' · moved to ' + dayText(sh.day).toLowerCase().replace(/^(\w{3}) /, (m) => m.charAt(0).toUpperCase() + m.slice(1)) + ', ' + sh.slot : '') + (sh.note.trim() ? ' · ' + sh.note.trim() : ''));
        const last = { why: sh.why, at: NOW_TEXT, note: sh.note.trim(), from: whenText(p) };
        savePickup(ctx, again ? { ...p, day: sh.day, slot: sh.slot, last } : { ...p, status: 'failed', last }, { hadd, pkSheet: { ...sh, step: 'done' }, mToast: '' });
      }
    };
    const cur = all.filter((x) => x.id === sh.id)[0] || p;
    const days = [0, 1, 2, 3].map(dayIso).filter((x) => SLOTS.some((y) => !slotGone(x, y.id)));
    const dayOn = sh.day || '';
    form = {
      on: isOpen, id: p.id, name: p.name, car: p.car, amt: inr(p.amt), mode: p.mode, ins: p.ins, payee: p.payee, isChqAsk: p.mode === 'Cheque',
      docs: p.docs.length ? p.docs.join(', ') : '', hasDocs: p.docs.length > 0, note: p.note, hasNote: !!p.note, owner,
      isForm: sh.step === 'form', reading: sh.step === 'reading', isDone: sh.step === 'done',
      results: [['got', 'Collected'], ['fail', 'Couldn’t collect']].map((x) => ({ label: x[1], press: press(sh.res === x[0]), pick: () => put({ res: x[0] as any }) })),
      got: sh.res === 'got', fail: sh.res === 'fail',
      modes: MODES.map((x) => ({ label: x, press: press(x === sh.mode), pick: () => put({ mode: x, read: false, file: '', thumb: '', amt: x === 'Cheque' ? '' : String(p.amt), ref: '' }) })),
      isChq, isCash: sh.mode === 'Cash', isUpi: sh.mode === 'UPI', changedMode: sh.mode !== p.mode,
      changedText: 'They were to pay by ' + p.mode.toLowerCase().replace('upi', 'UPI') + '. ' + owner + ' sees the change.',
      hasPhoto: !!sh.file, thumb: sh.thumb, hasThumb: !!sh.thumb, file: sh.file, onPhoto, read: sh.read,
      amtV: sh.amt, onAmt: (ev: any) => put({ amt: val(ev).replace(/\D/g, '').slice(0, 7) }),
      chqNo: sh.chqNo, onChqNo: (ev: any) => put({ chqNo: val(ev).replace(/\D/g, '').slice(0, 6) }),
      bank: sh.bank, onBank: (ev: any) => put({ bank: val(ev) }), chqDate: sh.chqDate, onChqDate: (ev: any) => put({ chqDate: val(ev) }),
      payeeV: sh.payee, onPayee: (ev: any) => put({ payee: val(ev) }), drawer: sh.drawer, onDrawer: (ev: any) => put({ drawer: val(ev) }),
      signed: sh.signed, signedPress: press(sh.signed), flipSigned: () => put({ signed: !sh.signed }),
      ref: sh.ref, onRef: (ev: any) => put({ ref: val(ev).toUpperCase().slice(0, 20) }), refLabel: sh.mode === 'Cash' ? 'Receipt no you gave' : 'UPI reference (12 digits)',
      refHint: sh.mode === 'Cash' ? 'From the dealer’s receipt book. Photo of the receipt copy is optional.' : 'From the customer’s UPI app after paying the insurer’s QR. A screenshot is optional.',
      checks, hasChecks: checks.length > 0, issues, hasIssues: issues.length > 0,
      issueText: issues.length ? 'You can still save. ' + owner + ' sees what to check, or ask the customer for a new cheque now.' : '',
      docOpts: p.docs.map((x) => ({ label: x, press: press(sh.docs.indexOf(x) >= 0), pick: () => put({ docs: sh.docs.indexOf(x) >= 0 ? sh.docs.filter((y) => y !== x) : sh.docs.concat([x]) }) })),
      whys: WHY.map((x) => ({ label: x, press: press(sh.why === x), pick: () => put({ why: x }) })),
      again: sh.why === 'Asked for another day',
      days: days.map((x) => ({ label: dayText(x).replace(/ \d+ \w+$/, ''), sub: new Date(x + 'T00:00:00Z').getUTCDate() + ' Nov', press: press(x === dayOn), pick: () => put({ day: x, slot: '' }) })),
      slots: dayOn ? SLOTS.filter((x) => !slotGone(dayOn, x.id)).map((x) => ({ label: x.id, press: press(x.id === sh.slot), pick: () => put({ slot: x.id }) })) : [],
      hasSlots: !!dayOn,
      noteV: sh.note, onNote: (ev: any) => put({ note: val(ev) }),
      noteLabel: 'Note for ' + owner + ((sh.why === 'Not renewing with us' || sh.why === 'Address not found') ? '' : ' (optional)'),
      err: { res: e('res'), photo: e('photo'), chqNo: e('chqNo'), bank: e('bank'), signed: e('signed'), amt: e('amt'), ref: e('ref'), why: e('why'), slot: e('slot'), note: e('note') },
      saveLabel: !sh.res ? 'Save' : sh.res === 'got' ? 'Collected · ' + (amt ? inr(amt) : inr(p.amt)) : 'Save and tell ' + owner,
      save,
      doneTitle: cur.status === 'collected' ? (cur.got!.mode === 'Cheque' ? 'Cheque collected' : 'Payment collected') : cur.status === 'failed' ? 'Saved: not collected' : 'Moved to ' + whenText(cur),
      doneLines: (cur.status === 'collected'
        ? [inr(cur.got!.amt) + ' from ' + cur.name + '.', owner + ' is told and records the renewal once the insurer issues the policy.', 'Hand it to accounts when you are back.']
        : cur.status === 'failed' ? [owner + ' is told and calls ' + cur.name + '.'] : [owner + ' is told. It stays in your pickups.']).map((t) => ({ t })),
      doneCls: cur.status === 'collected' ? '-good' : '',
    };
  }
  const close = () => {
    if (!isOpen) return;
    if (sh.step === 'done' || !sh.touched) { ctx.set({ pkSheet: null }); return; }
    ctx.confirm({ title: 'Discard this update?', body: 'Nothing is saved. The pickup stays open.', yes: 'Discard', danger: true, run: () => ctx.set({ pkSheet: null }) });
  };

  return {
    can, tabPk: tab === 'pk', tabShop: tab !== 'pk', chips,
    kpis, due: due.map(card), later: later.map(card), done: done.map(card),
    hasDue: due.length > 0, hasLater: later.length > 0, hasDone: done.length > 0, noneDue: due.length === 0,
    held: held.length > 0, heldText: heldWhat + ' · ' + inr(sum(held)), handOver,
    form, open: isOpen, close,
    layers: [{ id: 'pk-collect', open: isOpen && deskApp, close }],
  };
}
