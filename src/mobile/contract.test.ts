// Contract between the phone template and the board's logic.
// The phone layout only works while every value it asks for exists in what the board (plus the
// phone layer) returns. A new board version that renames or drops a value fails here, by name.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { DCLogic, parse } from '../proto/runtime';
import { assemble } from './assemble';
import { withMobile } from './logic';
import { injectDesk } from '../desk/inject';

import bootSrc from '../proto/boot.ts?raw';

const boards = import.meta.glob('../../prototype/*.dc.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const partFiles = import.meta.glob('./tpl/*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** The board that boot.ts ships. */
function boardSource(): string {
  const m = /prototype\/([\w.-]+\.dc\.html)\?raw/.exec(bootSrc);
  if (!m) throw new Error('boot.ts no longer imports a board from prototype/');
  const key = Object.keys(boards).find((k) => k.endsWith('/' + m[1]));
  if (!key) throw new Error('board not found: ' + m[1]);
  return boards[key];
}

function template(): string {
  const parts: Record<string, string> = {};
  for (const f of Object.keys(partFiles)) parts[f.replace(/^.*\//, '').replace(/\.html$/, '')] = partFiles[f];
  return assemble(parts.shell, parts);
}

let Component: any = null;
function makeApp(): any {
  if (!Component) {
    const code = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(boardSource())![1];
    Component = withMobile(new Function('DCLogic', `${code}\nreturn Component;`)(DCLogic));
  }
  const app = new Component({});
  app.__alt = true;
  return app;
}

/** Does `path` exist in the scope chain? (A value may be null or empty; it only has to be there.) */
function exists(scope: any[], path: string): boolean {
  if (path === 'true' || path === 'false') return true;
  const ps = path.split('.');
  for (let s = scope.length - 1; s >= 0; s--) {
    if (scope[s] != null && Object.prototype.hasOwnProperty.call(scope[s], ps[0])) {
      let v = scope[s];
      for (const p of ps) { if (v == null || typeof v !== 'object' || !(p in v)) return false; v = v[p]; }
      return true;
    }
  }
  return false;
}
function value(scope: any[], path: string): any {
  const ps = path.split('.');
  for (let s = scope.length - 1; s >= 0; s--) {
    if (scope[s] != null && Object.prototype.hasOwnProperty.call(scope[s], ps[0])) { let v = scope[s]; for (const p of ps) { if (v == null) return undefined; v = v[p]; } return v; }
  }
  return undefined;
}

interface Hole { path: string; seen: boolean; ok: boolean }

/** Walks the whole template (ignoring <sc-if>, so hidden branches are checked too) against one set of values. */
function walk(node: any, scope: any[], holes: Map<string, Hole>, loopVars: string[]): void {
  const note = (parts: any[] | null | undefined) => {
    if (!parts) return;
    for (const p of parts) {
      if (typeof p === 'string') continue;
      const first = p.h.split('.')[0];
      const key = (loopVars.includes(first) ? loopVars.join('>') + '|' : '') + p.h;
      const h = holes.get(key) || { path: p.h, seen: false, ok: false };
      h.seen = true;
      if (exists(scope, p.h)) h.ok = true;
      holes.set(key, h);
    }
  };
  if (node.text) { note(node.text); return; }
  for (const a of node.attrs || []) if (a.n !== 'as' && !a.n.startsWith('hint-')) note(a.v);
  if (node.tag === 'sc-for') {
    const listAttr = node.attrs.find((a: any) => a.n === 'list'), asAttr = node.attrs.find((a: any) => a.n === 'as');
    const as = asAttr.v[0] as string;
    const listPath = listAttr.v[0].h as string;
    const list = value(scope, listPath);
    const items: any[] = Array.isArray(list) ? list : [];
    // With no items the holes inside cannot be checked in this state; another state must cover them.
    for (const it of items) for (const k of node.kids) walk(k, scope.concat([{ [as]: it }]), holes, loopVars.concat([as]));
    if (!items.length) for (const k of node.kids) markUnseen(k, holes, loopVars.concat([as]));
    return;
  }
  for (const k of node.kids || []) walk(k, scope, holes, loopVars);
}
function markUnseen(node: any, holes: Map<string, Hole>, loopVars: string[]): void {
  const note = (parts: any[] | null | undefined) => {
    if (!parts) return;
    for (const p of parts) {
      if (typeof p === 'string') continue;
      const first = p.h.split('.')[0];
      const key = (loopVars.includes(first) ? loopVars.join('>') + '|' : '') + p.h;
      if (!holes.has(key)) holes.set(key, { path: p.h, seen: false, ok: false });
    }
  };
  if (node.text) { note(node.text); return; }
  for (const a of node.attrs || []) if (a.n !== 'as' && !a.n.startsWith('hint-')) note(a.v);
  const more = node.tag === 'sc-for' ? loopVars.concat([node.attrs.find((a: any) => a.n === 'as').v[0]]) : loopVars;
  for (const k of node.kids || []) markUnseen(k, holes, more);
}

/** App states to check: every role, every main view, every lead open on every tab, plus the sheets. */
function* states(): Generator<{ name: string; vals: any }> {
  // the service desk: workshop list, search, every step of the scan, and the telecaller side of its leads
  {
    const app = makeApp();
    const f = { id: '', name: 'Naveen Goud', mobile: '99851 33702', reg: 'TG07 KM 4415', model: 'Creta SX(O)', chassis: '', engine: '', insurer: 'Other', insurerOther: 'X', polNo: '', ptype: 'OD only', odEnd: '2026-11-26', tpEnd: '2027-11-26', ncb: '25', idv: '', leadType: 'From service', scanned: true, file: 'p.jpg' };
    const rec = { id: 's1', at: '1:10 pm', by: 'Naresh', f, job: 'JC-24131', ready: '5:30 pm', where: 'wait', consent: 'yes', kind: 'lead', owner: 'Anitha', holdOn: '' };
    app.state = { ...app.state, me: 'naresh', view: 'today', svcMade: [rec], svcHere: { 'Ramesh Kumar': { at: '1:10 pm', by: 'Naresh', till: '4:30 pm', where: 'wait' } } };
    yield { name: 'naresh/desk', vals: app.renderVals() };
    for (const saChip of ['todo', 'all']) { app.state = { ...app.state, saChip }; yield { name: 'naresh/desk/' + saChip, vals: app.renderVals() }; }
    for (const saQ of ['ramesh', 'TS99 ZZ 9999', 'zz']) { app.state = { ...app.state, saQ }; yield { name: 'naresh/search/' + saQ, vals: app.renderVals() }; }
    app.state = { ...app.state, saQ: '', saMenu: true };
    yield { name: 'naresh/menu', vals: app.renderVals() };
    for (const step of ['choose', 'reading', 'form', 'done']) {
      app.state = { ...app.state, saMenu: false, saScan: { step, reg: f.reg, f, job: 'JC-24131', ready: '5:30 pm', where: 'wait', consent: 'yes', tried: true, file: 'p.jpg', thumb: 'blob:x', rec } };
      yield { name: 'naresh/scan/' + step, vals: app.renderVals() };
    }
    for (const me of ['anitha', 'ravi']) {
      const a2 = makeApp();
      a2.state = { ...a2.state, me, view: 'today', svcMade: [rec], svcHere: { 'Ramesh Kumar': { at: '1:10 pm', by: 'Naresh', till: '4:30 pm', where: 'wait' } }, mSheet: 'alerts' };
      yield { name: me + '/from-desk', vals: a2.renderVals() };
    }
  }
  // payment pickups: the field app (tabs, every step of collecting), the caller's form and the lead's status
  {
    const sheet = (x: any) => ({ id: 'PU-3106', res: 'got', mode: 'Cheque', step: 'form', amt: '28640', chqNo: '204511', bank: 'B', chqDate: '2026-11-20', payee: 'X', drawer: 'D', signed: false, ref: '', file: 'c.jpg', thumb: 'blob:x', read: true, docs: [], why: '', day: '', slot: '', note: '', tried: true, touched: true, ...x });
    for (const st of [{}, { pkTab: 'shop' }, { pkSheet: sheet({}) }, { pkSheet: sheet({ mode: 'Cash', file: '' }) }, { pkSheet: sheet({ mode: 'UPI' }) }, { pkSheet: sheet({ res: 'fail', why: 'Asked for another day', day: '2026-11-09' }) }, { pkSheet: sheet({ res: '' }) }, { pkSheet: sheet({ step: 'reading' }) }, { pkSheet: sheet({ step: 'done' }) }]) {
      const app = makeApp();
      app.state = { ...app.state, me: 'prakash', view: 'today', ...st };
      yield { name: 'prakash/' + JSON.stringify(st).slice(0, 40), vals: app.renderVals() };
    }
    const got = { mode: 'Cheque', amt: 31900, at: '1:10 pm', docs: [], chqNo: '204511', bank: 'B', chqDate: '2026-11-08', payee: 'X', drawer: 'D', signed: true, photo: 'c.jpg', thumb: 'blob:x', issues: ['Amount: less'] };
    const pk = (x: any) => ({ id: 'PU-3110', k: 4, name: 'Suresh Babu', car: 'Tucson · TS09 SB 1010', owner: 'Anitha', exec: 'Prakash', day: '2026-11-08', slot: '4 pm – 7 pm', place: 'Home', addr: 'Some long address here', meet: 'Suresh', amt: 31900, ins: 'HDFC ERGO', payee: 'X', mode: 'Cheque', docs: [], note: '', at: '', status: 'new', ...x });
    for (const [nm, list] of [['new', [pk({})]], ['got', [pk({ status: 'collected', got })]], ['failed', [pk({ status: 'failed', last: { why: 'Not renewing with us', at: '1 pm', note: 'n' } })]]] as [string, any[]][]) {
      for (const me of ['anitha', 'ravi']) {
        const app = makeApp();
        app.state = { ...app.state, me, view: me === 'ravi' ? 'stats' : 'today', sel: 4, open: true, pkList: list, mSheet: 'alerts' };
        yield { name: me + '/pickup/' + nm, vals: app.renderVals() };
      }
    }
    const app = makeApp();
    app.state = { ...app.state, me: 'anitha', view: 'today', sel: 4, open: true, mSheet: 'outcome', oc: { k: 4, s1: 'conn', out: 'agree', rsn: 'Collect from customer' }, pkDraft: { k: 4, tried: true } };
    yield { name: 'anitha/outcome/pickup', vals: app.renderVals() };
    app.state = { ...app.state, pkOn: { Prakash: false, Gopi: false } };
    yield { name: 'anitha/outcome/pickup-none', vals: app.renderVals() };
  }
  const roles = ['anitha', 'harsha', 'ravi', 'vikram'];
  for (const me of roles) {
    for (const view of ['today', 'stats', 'learn', 'admin']) {
      const app = makeApp();
      app.state = { ...app.state, me, view };
      yield { name: `${me}/${view}`, vals: app.renderVals() };
      if (view === 'today') for (const mSheet of ['alerts', 'menu', 'search']) { app.state = { ...app.state, mSheet, q: 'ka' }; yield { name: `${me}/today/${mSheet}`, vals: app.renderVals() }; }
      if (view === 'stats') for (const stTab of ['leads', 'calls', 'board', 'cp']) { app.state = { ...app.state, stTab, stPer: 'custom' }; yield { name: `${me}/stats/${stTab}`, vals: app.renderVals() }; }
      if (view === 'learn') for (const lnTab of ['play', 'less', 'news']) { app.state = { ...app.state, lnTab }; yield { name: `${me}/learn/${lnTab}`, vals: app.renderVals() }; }
      if (view === 'admin') {
        // Dec 2026: Locations tab, and the person and location forms that open as pages
        app.state = { ...app.state, adTab: 'loc' }; yield { name: `${me}/admin/loc`, vals: app.renderVals() };
        const lc = app.renderVals().adm.lc; if (lc && lc.addOpen) lc.addOpen();
        yield { name: `${me}/admin/loc/add`, vals: app.renderVals() };
        const lrow = (app.renderVals().adm.lc.rows || [])[9]; app.state = { ...app.state, lcEd: null }; if (lrow && lrow.edit) lrow.edit();
        yield { name: `${me}/admin/loc/edit`, vals: app.renderVals() };
        app.state = { ...app.state, lcEd: null, adTab: 'team' };
        const ad = app.renderVals().adm; if (ad.pAdd) ad.pAdd();
        yield { name: `${me}/admin/person/add`, vals: app.renderVals() };
        app.state = { ...app.state, pEd: null };
        const per = (app.renderVals().adm.people || [])[5]; if (per && per.edit) per.edit();
        yield { name: `${me}/admin/person/edit`, vals: app.renderVals() };
        app.state = { ...app.state, pEd: null };
      }
      if (view === 'admin') for (const adTab of ['rules', 'msg', 'log']) for (const msTab of ['journey', 'tpl', 'sent', 'rules']) { app.state = { ...app.state, adTab, msTab }; yield { name: `${me}/admin/${adTab}/${msTab}`, vals: app.renderVals() }; }
    }
    // Dec 2026: All leads, Recent calls, My account, and the sign-in screen (both steps)
    for (const [nm, st] of [
      ['leads', { view: 'leads' }], ['leads/hot', { view: 'leads', alF: { st: 'Hot', q: 'zz' } }], ['calls', { view: 'calls' }], ['calls/ai', { view: 'calls', rcF: { who: 'AI', q: 'zz' } }],
      ['account', { view: 'today', mAcct: true, myPw: null }], ['account/msgs', { view: 'today', mAcct: true, myEm: { who: 'x', v: 'a', msg: 'Bad', ok: false } }],
      ['signin', { view: 'today', signOut: { step: 1, mob: '', pw: '', otp: '', err: 'Enter your 10-digit mobile number' } }],
      ['signin/otp', { view: 'today', signOut: { step: 2, mob: '9848012300', pw: 'x', otp: '', err: '' } }],
    ] as [string, any][]) {
      const app = makeApp();
      app.state = { ...app.state, me, ...st };
      yield { name: `${me}/${nm}`, vals: app.renderVals() };
    }
    for (let sel = 0; sel < 12; sel++) {
      const app = makeApp();
      app.state = { ...app.state, me, view: 'today', sel, open: true };
      for (const mTab of ['sum', 'quotes', 'hist', 'cust']) { app.state = { ...app.state, mTab }; yield { name: `${me}/lead${sel}/${mTab}`, vals: app.renderVals() }; }
      // a call, then the outcome sheet and the composer
      app.renderVals().startCall();
      app.state = { ...app.state, mSheet: 'outcome' };
      app.renderVals().pickConn();
      yield { name: `${me}/lead${sel}/call`, vals: app.renderVals() };
      app.renderVals().panelWa();
      yield { name: `${me}/lead${sel}/message`, vals: app.renderVals() };
      app.state = { ...app.state, msg: null, mSheet: null, fOpen: true, qview: { k: sel, v: 'prev' }, rec: 'docs', mTab: 'hist', mHistSeg: 'svc' };
      yield { name: `${me}/lead${sel}/prev`, vals: app.renderVals() };
      for (const step of ['plan', 'details', 'pay', 'wait', 'done']) {
        app.state = { ...app.state, qview: null, fOpen: false, mIss: { k: sel, step, sec: '', payBy: step === 'wait' && sel % 2 ? 'qr' : 'link' }, mIssA: { [sel]: { nomEdit: true, nomAge: '9', loan: 'yes', pan: 'ABCDE1234F', brk: true } } };
        yield { name: `${me}/lead${sel}/issue/${step}`, vals: app.renderVals() };
      }
      // the customer's payment page, after the link was sent, with a change the customer made
      app.state = { ...app.state, mIss: { k: sel, step: 'wait', sec: '', payBy: 'link', cust: true, sent: { ids: [], vd: 0, total: 1, email: '', addr: '', nom: '' } }, mIssA: { [sel]: { custEmail: 'a@b.in' } } };
      yield { name: `${me}/lead${sel}/issue/customer-page`, vals: app.renderVals() };
      // the edit-vehicle sheet, with a bad reg no and a short chassis no
      app.state = { ...app.state, mVehEd: { name: 'X', model: 'Venue', fuel: 'EV', reg: 'BAD', chassis: 'MAL123', engine: '', motor: true, tried: true, at: '' } };
      yield { name: `${me}/lead${sel}/veh-edit`, vals: app.renderVals() };
      app.state = { ...app.state, mVehEd: null, mQs: { k: sel, name: 'X', line: 'Quote sent · Digit ₹9,000 · WhatsApp', note: 'Saved as an image.' } };
      yield { name: `${me}/lead${sel}/quote-sent`, vals: app.renderVals() };
      app.state = { ...app.state, mQs: null, mRen: { k: sel, call: false, f: { ins: 'Digit', amt: '9,000', method: 'UPI', utr: 'U1', paidOn: '2026-11-08', file: 'p.pdf' }, reading: true, read: { name: 'X', reg: 'R', chassis: 'C', ins: 'Acko', polNo: 'P', start: '1 Dec 2026', end: '30 Nov 2027', prem: 9100 }, tried: true }, renSet: { [sel]: { status: 'check', own: 'Anitha', prem: 9100, ins: 'Acko', polNo: 'P', method: 'UPI', utr: 'U1', paidOn: '8 Nov 2026', next: '30 Nov 2027', back: '1 Oct 2027', issues: ['Premium: differs'], at: '', name: 'X' } } };
      yield { name: `${me}/lead${sel}/renew`, vals: app.renderVals() };
      app.state = { ...app.state, mRen: null, renSet: { [sel]: { ...app.state.renSet[sel], status: 'converted', issues: [] } } };
      yield { name: `${me}/lead${sel}/renewed`, vals: app.renderVals() };
      app.state = { ...app.state, renSet: null };
    }
  }
}

describe('phone template and board logic', () => {
  it('every value the phone template uses exists in the board (or the phone layer)', () => {
    const ast = parse(template());
    const holes = new Map<string, Hole>();
    let n = 0;
    for (const st of states()) { n++; for (const k of ast.kids) walk(k, [st.vals], holes, []); }
    expect(n).toBeGreaterThan(100);
    const missing = [...holes.values()].filter((h) => h.seen && !h.ok).map((h) => h.path).sort();
    expect(missing, 'values the phone template uses that no longer exist:\n' + missing.join('\n')).toEqual([]);
  }, 60000);

  it('no loop variable hides a board value', () => {
    const app = makeApp();
    const top = new Set(Object.keys(app.renderVals()));
    const bad: string[] = [];
    const scan = (node: any) => {
      if (node.tag === 'sc-for') { const as = node.attrs.find((a: any) => a.n === 'as').v[0]; if (top.has(as)) bad.push(as); }
      for (const k of node.kids || []) scan(k);
    };
    scan(parse(template()));
    expect(bad, 'loop variables that shadow a top-level value: ' + bad.join(', ')).toEqual([]);
  });

  it('desktop: every phone feature finds its place in the board, and every value it uses exists', () => {
    const board = boardSource();
    const body = board.slice(board.indexOf('<x-dc>') + 6, board.indexOf('<script type="text/x-dc"')).replace(/<helmet>[\s\S]*?<\/helmet>/, '');
    const desk = injectDesk(body);
    expect(desk.missing, 'desktop parts whose anchor is gone: ' + desk.missing.join(', ')).toEqual([]);
    const ast = parse(desk.template);
    const holes = new Map<string, Hole>();
    {
      const app = makeApp(); app.__alt = false;
      const f = { id: '', name: 'T', mobile: '98765 43210', reg: 'TS09 AB 1234', model: 'Creta', chassis: '', engine: '', insurer: 'Digit', insurerOther: '', polNo: '', ptype: 'OD+TP', odEnd: '2026-12-01', tpEnd: '', ncb: '0', idv: '', leadType: 'From service', scanned: false, file: '' };
      const rec = { id: 's1', at: '1:10 pm', by: 'Naresh', f, job: '', ready: '', where: 'wait', consent: 'yes', kind: 'lead', owner: 'Anitha', holdOn: '' };
      for (const st of [{ me: 'naresh' }, { me: 'naresh', saQ: 'ramesh' }, { me: 'naresh', saQ: 'qq', saMenu: true }, { me: 'naresh', saScan: { step: 'form', reg: '', f, where: 'wait', consent: 'no', tried: true } }, { me: 'naresh', saScan: { step: 'done', f, rec } }, { me: 'anitha' }, { me: 'prakash' }, { me: 'prakash', pkSheet: { id: 'PU-3106', res: 'got', mode: 'Cheque', step: 'form', amt: '1', chqNo: '', bank: '', chqDate: '', payee: '', drawer: '', signed: false, ref: '', file: 'c.jpg', thumb: 'b', read: true, docs: [], why: '', day: '', slot: '', note: '', tried: true } }, { me: 'prakash', pkSheet: { id: 'PU-3106', res: 'fail', mode: 'Cash', step: 'form', amt: '1', chqNo: '', bank: '', chqDate: '', payee: '', drawer: '', signed: false, ref: '', file: '', thumb: '', read: false, docs: [], why: 'Asked for another day', day: '2026-11-09', slot: '', note: '', tried: true } }, { me: 'anitha', sel: 4, open: true, oc: { k: 4, s1: 'conn', out: 'agree', rsn: 'Collect from customer' }, pkDraft: { k: 4, tried: true }, pkList: [{ id: 'PU-3110', k: 4, name: 'Suresh Babu', car: 'T', owner: 'Anitha', exec: 'Prakash', day: '2026-11-08', slot: '4 pm – 7 pm', place: 'Home', addr: 'A', meet: 'S', amt: 31900, ins: 'HDFC ERGO', payee: 'X', mode: 'Cheque', docs: [], note: '', at: '', status: 'collected', got: { mode: 'Cheque', amt: 31900, at: '1:10 pm', docs: [], chqNo: '1', bank: 'B', chqDate: '2026-11-08', payee: 'X', issues: ['x'], photo: 'c.jpg' } }] }]) {
        app.state = { ...app.state, view: 'today', svcMade: [rec], svcHere: { 'Ramesh Kumar': { at: '1:10 pm', by: 'Naresh', till: '4:30 pm', where: 'wait' } }, ...st };
        for (const k of ast.kids) walk(k, [app.renderVals()], holes, []);
      }
    }
    for (const me of ['anitha', 'ravi', 'vikram']) {
      for (const view of ['today', 'stats', 'admin']) {
        const app = makeApp(); app.__alt = false;
        app.state = { ...app.state, me, view, mAdded: [{ id: 'p1', name: 'Test', mobile: '98765 43210', reg: 'TS09 AB 1234', model: 'Creta', chassis: '', engine: '', insurer: 'Digit', insurerOther: '', polNo: '', ptype: 'OD+TP', odEnd: '2026-12-01', tpEnd: '', ncb: '0', idv: '', leadType: 'Walk-in enquiry', scanned: false, file: '' }] };
        for (const k of ast.kids) walk(k, [app.renderVals()], holes, []);
      }
      for (const sel of [0, 6]) {
        const app = makeApp(); app.__alt = false;
        app.state = { ...app.state, me, view: 'today', sel, open: true, rec: 'rel', ad: { on: true, names: ['Priya Sharma', 'Kavya Nair'], i: 0, phase: 'preview', until: 0, paused: true, k: null, mark: '', called: 0, skipped: 0 }, mAdd: { step: 'form', mode: 'new' }, mQcard: { key: '' }, mSheet: 'datacheck', mIss: { k: sel, step: 'plan', sec: '' }, mVehEd: { name: 'X', model: '', fuel: '', reg: 'BAD', chassis: 'MAL', engine: '', motor: false, tried: true, at: '' }, mQs: { k: sel, name: 'X', line: 'Quote sent', note: 'n' }, mRen: { k: sel, call: false, f: { ins: 'Digit', amt: '9,000', method: 'UPI', utr: 'U1', paidOn: '2026-11-08', file: 'p.pdf' }, reading: true, read: { name: 'X', reg: 'R', chassis: 'C', ins: 'Acko', polNo: 'P', start: '1 Dec 2026', end: '30 Nov 2027', prem: 9100 }, tried: true }, renSet: { [sel]: { status: 'check', own: 'Anitha', prem: 9100, ins: 'Acko', polNo: 'P', method: 'UPI', utr: 'U1', paidOn: '8 Nov 2026', next: '30 Nov 2027', back: '1 Oct 2027', issues: ['Premium: differs'], at: '', name: 'X' } } };
        for (const k of ast.kids) walk(k, [app.renderVals()], holes, []);
      }
    }
    const missing = [...holes.values()].filter((h) => h.seen && !h.ok).map((h) => h.path).sort();
    expect(missing, 'desktop values that no longer exist:\n' + missing.join('\n')).toEqual([]);
  }, 60000);
});
