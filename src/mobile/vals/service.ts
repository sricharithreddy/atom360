import type { MobileCtx } from '../logic';
import { INSURERS, NCBS, sampleScan, regOk, fmtDate, daysTo, insurerOf, type Policy } from '../added';
import { plain } from '../profile';
import {
  SHOP, NOW_TEXT, recsOf, hereOf, isoIn, dShort, daysText, whoAmI, nextCaller, whereLine, scanFor, blankFor, normReg, digits,
  type ShopCar, type SvcRec, type Where,
} from '../service';

/** Service desk (m.sa.*): the app a service advisor or receptionist signs in to. Cars in the workshop today,
 *  vehicle search, and a policy scan that becomes a renewal lead for a telecaller. */
/* eslint-disable @typescript-eslint/no-explicit-any */

const MONTH_LEADS = 27, MONTH_RENEWED = 6; // this month before today, for the signed-in advisor (sample)
const WHERE: [Where, string][] = [['wait', 'Waiting here'], ['pickup', 'Back at pickup'], ['gone', 'Not here']];

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const me = whoAmI(v);
  const on = me.role === 'Service advisor';
  const svc = v.svc || { leads: [], callers: [], allotD: 45 };
  const allotD: number = Number(svc.allotD) || 45;
  const leads: any[] = svc.leads || [];
  const recs = recsOf(ctx);
  const here = hereOf(ctx);
  const key = (r: string) => normReg(r).replace(/\s/g, '');
  const leadByReg = (r: string) => (r ? leads.filter((l) => l.reg && key(l.reg) === key(r))[0] || null : null);
  const recByReg = (r: string) => (r ? recs.filter((x) => key(x.f.reg) === key(r))[0] || null : null);
  const shopByReg = (r: string) => (r ? SHOP.filter((c) => key(c.reg) === key(r))[0] || null : null);

  // ---- tell a lead's caller that the customer is here
  const tell = (lead: any, car: ShopCar | null) => {
    const where: Where = car ? (car.wait ? 'wait' : 'pickup') : 'wait';
    const till = car && !car.delivered ? car.ready : '';
    const t = 'Service desk: ' + (where === 'wait' ? 'customer is at the workshop now' + (till ? ', car ready ' + till : '') : 'car is in for service, customer collects it' + (till ? ' at ' + till : '')) + '. Told by ' + me.name + '.';
    const hadd = self.state.hadd || {};
    ctx.set({
      svcHere: { ...(self.state.svcHere || {}), [plain(lead.name)]: { at: NOW_TEXT, by: me.name, till, where } },
      hadd: { ...hadd, [lead.k]: [{ when: 'Today ' + NOW_TEXT, by: me.name, t, msg: true }].concat(hadd[lead.k] || []) },
      mToast: lead.owner + ' is told: ' + lead.name + (where === 'wait' ? ' is at the workshop now.' : ' collects the car' + (till ? ' at ' + till : '') + '.'),
    });
  };

  // ---- one card for a vehicle, wherever it is listed
  const cardOf = (base: { name: string; model: string; reg: string }, car: ShopCar | null) => {
    const lead = leadByReg(base.reg), rec = recByReg(base.reg);
    const told = lead ? here[plain(lead.name)] : null;
    let status = '', cls = '', sub = '', act = '', actCls = '', todo = false, rank = 9, run: (() => void) | null = null;
    if (lead && lead.renewed) { status = 'Renewed with us'; cls = '-green'; sub = 'Insurance done this year'; }
    else if (lead) {
      const d = Number(lead.dn);
      status = 'Renewal lead · ' + lead.owner; cls = '-blue';
      sub = (lead.ins && lead.ins !== 'Not known' ? lead.ins + ' · ' : '') + (d < 0 ? 'expired ' + fmtDate(isoIn(d)).replace(/ 2026$/, '') : 'ends ' + lead.end + ' (' + daysText(d) + ')') + ' · ' + statusWord(lead.status);
      if (told) { sub += ' · ' + lead.owner + ' told at ' + told.at; }
      else { act = 'Tell ' + lead.owner + ' the customer is here'; actCls = '-primary'; todo = true; rank = car && car.wait ? 0 : 3; run = () => tell(lead, car); }
    } else if (rec) {
      const r = rec;
      if (r.kind === 'lead') { status = 'Lead made · ' + r.owner; cls = '-green'; sub = 'Scanned at ' + r.at + ' · ' + insurerOf(r.f) + ' ends ' + dShort(r.f.odEnd); }
      else if (r.kind === 'held') { status = 'Saved · goes to a caller ' + r.holdOn; cls = '-blue'; sub = insurerOf(r.f) + ' ends ' + dShort(r.f.odEnd); }
      else if (r.kind === 'nocall') { status = 'Saved · no calls'; cls = '-ink'; sub = 'Customer said no to calls'; }
    } else if (car && car.ours) { status = 'Insured through us'; cls = '-green'; sub = car.ours; }
    else if (car && car.iib) {
      const d = daysTo(car.iib.end) as number;
      if (d > allotD) { status = 'Due later'; cls = '-ink'; sub = car.iib.ins + ' ends ' + dShort(car.iib.end) + ' · scan to get the mobile and consent'; rank = 5; }
      else { status = 'Not a lead yet'; cls = '-orange'; sub = car.iib.ins + ' ends ' + dShort(car.iib.end) + ' (' + daysText(d) + ')'; rank = 2; }
      act = 'Scan policy'; actCls = d > allotD ? '' : '-primary'; todo = true; run = () => startScan(car, base);
    } else {
      status = 'No policy on file'; cls = '-magenta'; sub = 'Ask the customer for the policy copy'; rank = 1;
      act = 'Scan policy'; actCls = '-primary'; todo = true; run = () => startScan(car, base);
    }
    return {
      reg: base.reg, name: base.name, car: base.model + (base.reg ? ' · ' + base.reg : ''),
      inShop: !!car, work: car ? car.work : '', job: car ? car.job : '',
      times: car ? 'In ' + car.inAt + ' · ' + (car.delivered ? 'delivered' : 'ready ' + car.ready) + ' · ' + car.adv : '',
      wait: !!(car && car.wait && !car.delivered), status, cls, sub, act, actCls, hasAct: !!act, todo, rank,
      run: run || (() => {}),
    };
  };

  // ---- workshop today
  const chip: string = s.saChip || 'todo';
  const shop = SHOP.map((c) => cardOf(c, c));
  const todoN = shop.filter((c) => c.todo).length;
  const shown = (chip === 'todo' ? shop.filter((c) => c.todo) : shop).slice().sort((a, b) => (chip === 'todo' ? a.rank - b.rank : 0));
  const chips = [['todo', 'To do', todoN], ['all', 'All cars', SHOP.length]].map((x) => ({ label: x[1], count: String(x[2]), on: chip === x[0] ? 'true' : 'false', pick: () => ctx.set({ saChip: x[0] }) }));

  // ---- search: workshop, leads, what the desk saved
  const q: string = s.saQ || '';
  const qT = q.trim().toLowerCase(), qR = qT.replace(/[^a-z0-9]/g, ''), qN = q.replace(/\D/g, '');
  const searching = qT.length >= 2;
  const pool: { name: string; model: string; reg: string; mob: string; car: ShopCar | null }[] = [];
  const seen: Record<string, boolean> = {};
  const add = (x: { name: string; model: string; reg: string; mob: string; car: ShopCar | null }) => { const k = x.reg ? key(x.reg) : 'n:' + x.name; if (seen[k]) return; seen[k] = true; pool.push(x); };
  SHOP.forEach((c) => { const l = leadByReg(c.reg); add({ name: c.name, model: c.model, reg: c.reg, mob: digits((c.scan && c.scan.mobile) || (l && l.mob) || ''), car: c }); });
  leads.forEach((l) => add({ name: l.name, model: l.model, reg: l.reg, mob: String(l.mob || ''), car: null }));
  recs.forEach((r) => add({ name: r.f.name, model: r.f.model, reg: r.f.reg, mob: digits(r.f.mobile), car: null }));
  const hits = !searching ? [] : pool.filter((x) => x.name.toLowerCase().indexOf(qT) >= 0 || (qR.length >= 3 && x.reg && x.reg.toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(qR) >= 0)
    || x.model.toLowerCase().indexOf(qT) >= 0 || (qN.length >= 4 && x.mob.indexOf(qN) >= 0)).slice(0, 8).map((x) => cardOf(x, x.car));
  const qIsReg = regOk(q);

  // ---- the scan sheet
  const a = s.saScan || null;
  const step: string = a ? a.step : 'none';
  const f: Policy = (a && a.f) || blankFor(null);
  const set = (patch: any) => ctx.set({ saScan: { ...a, ...patch } });
  const startScan = (car: ShopCar | null, base?: { name: string; model: string; reg: string }) => {
    const b = base || car;
    ctx.set({ saScan: { step: 'choose', reg: b ? b.reg : '', f: blankFor(b ? { name: b.name, model: b.model, reg: b.reg } : null), job: car ? car.job : '', ready: car && !car.delivered ? car.ready : '', where: car ? (car.wait ? 'wait' : 'pickup') : '', consent: '', tried: false }, saMenu: false });
  };
  const startFree = () => {
    const reg = qIsReg ? normReg(q) : '';
    ctx.set({ saScan: { step: 'choose', reg, f: { ...blankFor(null), reg }, job: '', ready: '', where: '', consent: '', tried: false }, saMenu: false });
  };
  const onScan = (e: any) => {
    const file = e && e.target && e.target.files ? e.target.files[0] : null;
    if (!file) return;
    const thumb = /^image\//.test(file.type || '') && typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
    const n = (self.__saScans = (self.__saScans || 0) + 1);
    const cur = a;
    ctx.set({ saScan: { ...cur, step: 'reading', file: file.name, thumb } });
    setTimeout(() => {
      const now = self.state.saScan;
      if (!now || now.step !== 'reading') return; // closed while reading
      const car = shopByReg(now.reg), lead = leadByReg(now.reg);
      const read = car || lead ? scanFor(car, lead) : sampleScan(file.name, n - 1);
      const f2: Policy = { ...now.f, ...read, leadType: 'From service', scanned: true, file: file.name };
      if (car || lead) { f2.name = now.f.name || f2.name; f2.reg = now.f.reg || f2.reg; f2.model = now.f.model || f2.model; }
      ctx.set({ saScan: { ...now, step: 'form', f: f2 } });
    }, 1400);
  };
  const field = (k: keyof Policy, clean?: (t: string) => string) => (e: any) => {
    const val = e && e.target ? String(e.target.value) : '';
    set({ f: { ...f, [k]: clean ? clean(val) : val } });
  };

  // checks
  const err: Record<string, string> = {};
  if (!f.name.trim()) err.name = 'Enter the customer’s name.';
  if (digits(f.mobile).length !== 10) err.mobile = 'Enter a 10-digit mobile number.';
  if (!f.reg.trim()) err.reg = 'Enter the registration number.';
  else if (!regOk(f.reg)) err.reg = 'Check the format, for example TS09 AB 1234.';
  if (f.chassis && f.chassis.replace(/\s/g, '').length !== 17) err.chassis = 'A chassis number has 17 characters.';
  if (!f.insurer) err.insurer = 'Choose the insurer.';
  if (f.insurer === 'Other' && !f.insurerOther.trim()) err.insurerOther = 'Enter the insurer’s name.';
  if (!f.odEnd) err.odEnd = 'Enter when the policy ends.';
  if (f.ptype === 'OD only' && !f.tpEnd) err.tpEnd = 'Enter when third party cover ends.';
  if (a && !a.where) err.where = 'Say where the customer is.';
  if (a && !a.consent) err.consent = 'Ask the customer and choose Yes or No.';
  const tried = !!(a && a.tried);
  const errShown = (k: string) => (tried && err[k] ? err[k] : '');
  const nErr = Object.keys(err).length;

  // what saving will do
  const lead = leadByReg(f.reg), old = recByReg(f.reg);
  const days = daysTo(f.odEnd);
  const owner = lead ? lead.owner : (old && old.kind === 'lead' ? old.owner : nextCaller(ctx, svc));
  const holdIso = f.odEnd ? isoIn((days || 0) - allotD) : '';
  const kind: SvcRec['kind'] = lead ? 'attach' : a && a.consent === 'no' ? 'nocall' : days != null && days > allotD ? 'held' : 'lead';
  const ready: string = (a && a.ready) || '';
  const where: Where = (a && a.where) || 'gone';
  const route = !a || !f.odEnd ? '' : kind === 'attach' ? 'Already a renewal lead with ' + lead.owner + '. The policy copy is added to it' + (where !== 'gone' ? ' and ' + lead.owner + ' is told the customer is here.' : '.')
    : kind === 'nocall' ? 'Saved for the service record only. No calls or messages.'
      : kind === 'held' ? 'Policy ends ' + fmtDate(f.odEnd) + '. The lead goes to a caller on ' + fmtDate(holdIso) + ', ' + allotD + ' days before (Lead rules).'
        : !owner ? 'No telecaller is active. The lead waits for the team lead to assign it.'
          : 'New lead for ' + owner + (where === 'wait' ? ', who is asked to call now while the customer is here.' : where === 'pickup' ? ', who calls before the customer collects the car' + (ready ? ' at ' + ready : '') + '.' : '.');
  const saveLabel = kind === 'attach' ? 'Add to ' + lead.owner + '’s lead' : kind === 'nocall' ? 'Save without calls' : kind === 'held' ? 'Save for later' : old ? 'Update the lead' : owner ? 'Create lead for ' + owner : 'Create lead';
  const dirty = step === 'form';
  const close = () => {
    if (!dirty) { ctx.set({ saScan: null }); return; }
    ctx.confirm({ title: 'Discard this scan?', body: 'Nothing is saved and no lead is made.', yes: 'Discard', danger: true, run: () => ctx.set({ saScan: null }) });
  };
  const save = () => {
    if (!a) return;
    if (nErr) { set({ tried: true }); ctx.note(nErr === 1 ? 'One detail needs a look.' : nErr + ' details need a look.'); return; }
    const clean: Policy = { ...f, reg: normReg(f.reg), chassis: f.chassis.replace(/\s/g, '').toUpperCase(), engine: f.engine.trim().toUpperCase(), mobile: digits(f.mobile).replace(/^(\d{5})(\d{5})$/, '$1 $2'), leadType: 'From service' };
    const rec: SvcRec = { id: old ? old.id : 's' + Date.now(), at: NOW_TEXT, by: me.name, f: clean, job: a.job || '', ready, where, consent: a.consent, kind, owner: kind === 'nocall' ? '' : owner, holdOn: kind === 'held' ? dShort(holdIso) : '' };
    const list = recsOf(ctx).filter((x) => x.id !== rec.id);
    const patch: any = { svcMade: [rec].concat(list), saScan: { ...a, step: 'done', rec }, mToast: '' };
    if (kind === 'attach') {
      const hadd = self.state.hadd || {};
      patch.hadd = { ...hadd, [lead.k]: [{ when: 'Today ' + NOW_TEXT, by: me.name, t: 'Service desk: policy copy scanned (' + insurerOf(clean) + ', ends ' + fmtDate(clean.odEnd) + ')' + (where !== 'gone' ? '. ' + whereLine(where, ready) : '') + '.', msg: true }].concat(hadd[lead.k] || []) };
      if (where !== 'gone') patch.svcHere = { ...(self.state.svcHere || {}), [plain(lead.name)]: { at: NOW_TEXT, by: me.name, till: ready, where } };
    }
    ctx.set(patch);
  };
  const doneRec: SvcRec | null = a && a.step === 'done' ? a.rec : null;
  const done = !doneRec ? { title: '', lines: [] as { t: string }[], cls: '' } : (() => {
    const r = doneRec, car = r.f.model + ' · ' + r.f.reg, ends = insurerOf(r.f) + ' policy ends ' + fmtDate(r.f.odEnd);
    if (r.kind === 'attach') return { title: 'Added to ' + r.owner + '’s lead', cls: '-good', lines: [{ t: r.f.name + ' · ' + car }, { t: ends + '.' }, { t: r.where !== 'gone' ? r.owner + ' is told the customer is here.' : 'The policy copy is on the lead.' }] };
    if (r.kind === 'nocall') return { title: 'Saved without calls', cls: '', lines: [{ t: r.f.name + ' · ' + car }, { t: 'The customer said no to calls, so no lead is made. The policy is kept for the service record.' }] };
    if (r.kind === 'held') return { title: 'Saved. Goes to a caller on ' + r.holdOn, cls: '-good', lines: [{ t: r.f.name + ' · ' + car }, { t: ends + '.' }, { t: 'Leads go out ' + allotD + ' days before the policy ends, so the caller has time to quote.' }] };
    const d = daysTo(r.f.odEnd);
    return { title: r.owner ? 'Lead made for ' + r.owner : 'Lead made', cls: '-good', lines: [{ t: r.f.name + ' · ' + car }, { t: ends + (d != null ? ' (' + daysText(d) + ')' : '') + '.' }, { t: r.where === 'wait' ? r.owner + ' is asked to call now, while the customer is here.' : r.where === 'pickup' ? r.owner + ' calls before the customer collects the car' + (r.ready ? ' at ' + r.ready : '') + '.' : r.owner + ' calls today.' }] };
  })();

  // ---- your scans today, newest first
  const mine = recs.filter((r) => r.by === me.name).map((r) => ({
    name: r.f.name, car: r.f.model + ' · ' + r.f.reg, at: r.at,
    status: r.kind === 'lead' ? 'Lead made · ' + r.owner : r.kind === 'attach' ? 'Added to ' + r.owner + '’s lead' : r.kind === 'held' ? 'Goes to a caller ' + r.holdOn : 'Saved · no calls',
    cls: r.kind === 'nocall' ? '-ink' : r.kind === 'held' ? '-blue' : '-green',
  }));
  const leadsToday = recs.filter((r) => r.by === me.name && r.kind === 'lead').length;
  const kpis = [
    { k: 'Scanned today', v: String(mine.length), s: mine.length ? leadsToday + (leadsToday === 1 ? ' new lead' : ' new leads') : 'Start with the To do list' },
    { k: 'Leads this month', v: String(MONTH_LEADS + leadsToday), s: 'From your scans' },
    { k: 'Renewed this month', v: String(MONTH_RENEWED), s: Math.round((MONTH_RENEWED / MONTH_LEADS) * 100) + '% of your leads' },
  ];

  const opt = (list: string[], cur: string) => list.map((x) => ({ val: x, label: x, on: x === cur }));
  const isOpen = !!a;
  const menuOpen = !!s.saMenu;
  return {
    on, name: me.name, initial: (me.name || '?').charAt(0),
    kpis, chips, cars: shown, carsNone: shown.length === 0, todoN,
    q, onQ: (e: any) => ctx.set({ saQ: e && e.target ? String(e.target.value) : '' }), clearQ: () => ctx.set({ saQ: '' }),
    searching, results: hits, noHit: searching && hits.length === 0,
    noHitText: qIsReg ? normReg(q) + ' is not in our records. Scan the policy to add it.' : 'Nothing found. Try the registration number or the mobile number.',
    mine, hasMine: mine.length > 0,
    startFree, menuOpen, openMenu: () => ctx.set({ saMenu: true }), closeMenu: () => ctx.set({ saMenu: false }),
    // scan sheet
    open: isOpen, choose: step === 'choose', reading: step === 'reading', form: step === 'form', isDone: step === 'done',
    title: step === 'form' ? (f.scanned ? 'Check the scanned details' : 'Policy details') : step === 'done' ? 'Saved' : 'Scan the policy',
    forCar: !!(a && a.reg && f.name), forLine: a && f.name ? f.name + (f.model ? ' · ' + f.model : '') + (f.reg ? ' · ' + f.reg : '') : '',
    file: (a && a.file) || '', thumb: (a && a.thumb) || '', hasThumb: !!(a && a.thumb), scanned: !!f.scanned,
    onScan, manual: () => set({ step: 'form' }), back: () => set({ step: 'choose' }), close, save, saveLabel,
    f, job: (a && a.job) || '', onJob: (e: any) => set({ job: e && e.target ? String(e.target.value).toUpperCase().slice(0, 12) : '' }),
    ptypes: (['OD+TP', 'OD only', 'TP only'] as const).map((t) => ({ label: t === 'OD+TP' ? 'OD + TP' : t, on: f.ptype === t ? 'true' : 'false', pick: () => set({ f: { ...f, ptype: t } }) })),
    odOnly: f.ptype === 'OD only', otherIns: f.insurer === 'Other',
    insOpts: [{ val: '', label: 'Choose the insurer', on: !f.insurer }].concat(opt(INSURERS, f.insurer)),
    ncbOpts: opt(NCBS, f.ncb).map((o) => ({ ...o, label: o.val + '%' })),
    where: WHERE.map((w) => ({ label: w[1], on: a && a.where === w[0] ? 'true' : 'false', pick: () => set({ where: w[0] }) })),
    whereHint: a && a.where === 'wait' ? 'The caller is asked to call now.' : a && a.where === 'pickup' ? 'The caller calls before pickup' + (ready ? ' at ' + ready : '') + '.' : '',
    consent: [['yes', 'Yes'], ['no', 'No']].map((c) => ({ label: c[1], on: a && a.consent === c[0] ? 'true' : 'false', pick: () => set({ consent: c[0] }) })),
    route, hasRoute: !!route, routeCls: kind === 'nocall' || (!owner && kind === 'lead') ? '-warn' : '-info',
    on2: {
      name: field('name'), mobile: field('mobile', (t) => t.replace(/[^\d ]/g, '').slice(0, 11)), reg: field('reg', (t) => t.toUpperCase()),
      model: field('model'), chassis: field('chassis', (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17)), engine: field('engine', (t) => t.toUpperCase()),
      insurer: field('insurer'), insurerOther: field('insurerOther'), polNo: field('polNo'), odEnd: field('odEnd'), tpEnd: field('tpEnd'),
      ncb: field('ncb'), idv: field('idv', (t) => t.replace(/\D/g, '').slice(0, 8)),
      regBlur: () => { if (f.reg && regOk(f.reg)) set({ f: { ...f, reg: normReg(f.reg) } }); },
    },
    err: { name: errShown('name'), mobile: errShown('mobile'), reg: errShown('reg'), chassis: errShown('chassis'), insurer: errShown('insurer'), insurerOther: errShown('insurerOther'), odEnd: errShown('odEnd'), tpEnd: errShown('tpEnd'), where: errShown('where'), consent: errShown('consent') },
    chassisN: f.chassis.length + ' of 17',
    done, again: () => startFree(), finish: () => ctx.set({ saScan: null }),
    layers: [{ id: 'sa-scan', open: isOpen && on, close }, { id: 'sa-menu', open: menuOpen && on, close: () => ctx.set({ saMenu: false }) }],
  };
}

/** The lead's state in words a service advisor needs (no quotes or premiums). */
function statusWord(st: string): string {
  if (st === 'Not contacted') return 'not called yet';
  if (st === 'Not connected') return 'not reached yet';
  if (st === 'Hot') return 'agreed to renew';
  return 'talking to the customer';
}
