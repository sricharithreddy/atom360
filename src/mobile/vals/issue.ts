import type { MobileCtx } from '../logic';
import { allOptions, nextPeriod, type Opt } from './quote-card';
import { vehicleOf, fetchVahan, editVehicle } from './lead-summary';
import { iibFor, iibOf, runIib, vahanOf } from '../registry';
import { profileOf, plain, dobText } from '../profile';
import { issuePatch } from '../coupons';
import { INSURERS, DEMO_TODAY } from '../added';
import { addonsFor, isEv, PA_PREMIUM, tpFor, calibrate, price, addonPrice, addonIds, inr, lakh, rupees, idvOf, pctOf, type Cal, type Pick } from '../premium';

/** Issue a policy (m.iss.*), in three steps:
 *  1 Plan: insurer, IDV, add-ons, deductible; the premium re-prices live and every insurer is re-priced
 *    for the same choices, so the comparison stays fair.
 *  2 Details: everything the CRM knows is filled in and folded; only gaps open, one at a time.
 *  3 Pay: WhatsApp link, QR or counter; live status; the policy card at the end. */
/* eslint-disable @typescript-eslint/no-explicit-any */

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const RELS = ['Spouse', 'Parent', 'Child', 'Sibling'];
const tile = (v: any, k: string) => (((v.pp && v.pp.tiles) || []).filter((t: any) => t.k === k)[0] || null);
const INS_COL = ['#3B4CE8', '#0F7A40', '#A3134F', '#9A3412', '#6A26D0', '#0E7490'];
const colOf = (n: string) => INS_COL[[...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % INS_COL.length];
const initials = (n: string) => { const w = n.split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : n.slice(0, 2)).toUpperCase(); };

/** 24px stroke icons */
const ICON: Record<string, string> = {
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4',
  tow: 'M3 16V9h9l3 4h4v3 M7 19a2 2 0 1 0 0-.01 M17 19a2 2 0 1 0 0-.01 M12 9V5l6 4',
  engine: 'M4 10h3l2-3h6v3h3v3h2v-2 M4 10v7h4l2 2h6v-4h2 M2 13h2',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  drop: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  key: 'M14 8a4 4 0 1 1-1.2 2.9L4 19.6V22h3v-2h2v-2h2l1.8-1.8 M15.5 7.5h.01',
  tyre: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 3v5 M12 16v5 M3 12h5 M16 12h5',
  car: 'M5 16l1.5-5.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 16 M4 16h16v3H4z M7 19v1 M17 19v1',
  doc: 'M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6',
  id: 'M3 6h18v12H3z M8 11a2 2 0 1 0 0-.01 M5.5 16c.5-1.5 4.5-1.5 5 0 M14 10h4 M14 13h4',
  people: 'M9 11a3 3 0 1 0 0-.01 M3 20c0-3 3-5 6-5s6 2 6 5 M17 11a2.5 2.5 0 1 0 0-.01 M17 15c2 0 4 1.5 4 4',
  bank: 'M3 10l9-6 9 6 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 20h18',
  wa: 'M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z',
  qr: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h-3z M20 14v7 M14 20h3',
  cash: 'M3 7h18v10H3z M3 11h18 M7 15h3',
  battery: 'M3 8h15v8H3z M18 10.5h2.5v3H18 M10.5 9.5L8.5 12.5h3l-2 3',
  plug: 'M9 3v5 M15 3v5 M6 8h12v3a6 6 0 0 1-12 0z M12 17v4',
  bolt: 'M13 2L5 13.5h6L10 22l8-11.5h-6z',
};

interface Ans {
  ins?: string; idvR?: number; ids?: string[]; vd?: number; pa?: boolean; brk?: boolean;
  loan?: 'yes' | 'no'; loanBank?: string;
  pan?: string; dob?: string; kyc?: 'busy' | 'ok';
  nomEdit?: boolean; nomName?: string; nomRel?: string; nomAge?: string; nomOk?: boolean;
  prevFetched?: 'busy' | 'ok'; prevIdv?: number; tpNo?: string; prevIns?: string; prevNo?: string; prevEnd?: string; prevStart?: string;
  custEmail?: string; custAddr?: string; // changed by the customer on the payment page
  carOk?: boolean; ncbPrev?: number; confDone?: boolean; ncbXfer?: boolean; // confirmed before pricing: the car, and the NCB on the last policy
}

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const st = s.mIss || null;
  // On the phone the plan (IDV, add-ons, deductible) is edited inside the quote card, so the sheet starts
  // at Details. The desktop keeps the Plan step in the sheet.
  const phone = !!self.__alt;
  const open = !!st && !!v.detailOpen && st.k === s.sel;
  const close = () => ctx.set({ mIss: null });
  // A policy is issued only from a live quote (priced by the insurer's own system). A manual quote is sent
  // as it is, and a renewal done on the insurer's portal is recorded with "Renewed with us".
  const liveTab = (t: any) => !!t.live && rupees(t.amt) > 0 && !/Unsaved/.test(String(t.amt));
  const hasLive = (v.qTabs || []).some(liveTab);
  const hereLive = (v.qTabs || []).some((t: any) => liveTab(t) && (t.sel === 'true' || t.sel === true));
  // which: 'here' = the quote open now, 'best' = the cheapest live quote. edit: open on the cover, to change it.
  const begin = (which: 'here' | 'best', edit: boolean) => {
    if (!hasLive) { ctx.note('Issue policy needs a live quote from the insurer. A manual quote is sent as it is.'); return; }
    const all = allOptions(ctx, v).filter((o) => o.live);
    const here = all.filter((o) => o.pick)[0] || null;
    const t = (which === 'here' || phone) && here ? here : all.slice().sort((x, y) => x.total - y.total)[0];
    if (!t) { ctx.note('Add a quote with a premium first.'); return; }
    const now = self.state.mIssA || {};
    // link already sent, or policy already issued, on this lead: go back to that screen, not to the start
    const kept = (self.state.mIssKept || {})[s.sel];
    if (kept && !edit) { ctx.set({ mIss: { k: s.sel, sec: '', edit: false, ...kept }, mSheet: null }); return; }
    ctx.set({ mIssA: { ...now, [s.sel]: { ...(now[s.sel] || {}), ins: t.name } }, mIss: { k: s.sel, step: phone ? 'details' : 'plan', sec: '', edit }, mSheet: null });
  };
  const start = () => begin('best', false);
  const base = { open, start, close, hasLive, startHere: () => begin('here', false), editHere: () => begin('here', true), layers: [{ id: 'issue', open, close }] };
  const inQuotes = !!v.detailOpen && (phone ? s.mTab === 'quotes' : hereLive);
  if (!open && !inQuotes) return { ...base, step: '', card: { on: false }, conf: { on: false }, dq: { edited: false } };

  const k = s.sel;
  const a: Ans = (s.mIssA || {})[k] || {};
  const put = (patch: Partial<Ans>) => { const now: Record<string, Ans> = self.state.mIssA || {}; ctx.set({ mIssA: { ...now, [k]: { ...(now[k] || {}), ...patch } } }); };
  const go = (patch: any) => { const cur = self.state.mIss; if (cur && cur.k === k) ctx.set({ mIss: { ...cur, ...patch } }); };
  const nextUp = () => go({ sec: '' }); // after an answer, the next gap opens
  const later = (ms: number, fn: () => void) => setTimeout(() => { const cur = self.state.mIss; if (cur && cur.k === k) fn(); }, ms);
  const val = (e: any) => (e && e.target ? String(e.target.value) : '');

  const sel = v.sel || {}, pp = v.pp || {};
  const name = plain(sel.name);
  const prof = profileOf(ctx, sel.name);
  const typeLine = String(pp.typeLine || '');
  const odOnly = /OD only/i.test(typeLine);
  const renRec = +((/(\d+)(?:st|nd|rd|th) renewal/.exec(typeLine) || /(\d+)(?:st|nd|rd|th)/.exec(String(sel.source || '')) || [])[1] || 0);
  // IIB: the policy and claim history of this vehicle across insurers
  const iib = iibOf(ctx, sel.name), iibRec = iib && iib.status === 'ok' ? iib.rec || null : null;
  // "5th renewal" is the one due now, so 4 are done; IIB counts the ones done
  const renKnown = renRec > 0 || !!iibRec;
  const renN = renRec ? renRec - 1 : (iibRec ? iibRec.renewals : 0); // renewals done so far

  // ---------------- the car (hero card on every step)
  const veh0 = vehicleOf(ctx, sel.name) || {};
  const car = veh0.car || [];
  const card0Edited: string = veh0.editedAt || '';
  const cv = (re: RegExp) => ((car.filter((x: any) => re.test(x.k))[0] || {}).v || '');
  const model = (cv(/^Model/) || String(sel.vehicle || '').split(' · ')[0]).replace(/\s*\+\d+$/, ''); // '+1' in the data marks a second car on the lead
  const reg = cv(/^Reg/);
  const ev = isEv(model) || car.some((x: any) => /^Motor/.test(x.k));
  const engNo = cv(/^(Engine|Motor)/), chassis = cv(/^Chassis/);
  const isMotor = car.some((x: any) => /^Motor/.test(x.k)) || ev;
  // fuel: said in the model name, else read from a Hyundai engine code (G… petrol, D… diesel)
  const fuel = cv(/^Fuel/) || (ev ? 'Electric' : /diesel/i.test(model) ? 'Diesel' : /\bcng\b/i.test(model) ? 'CNG' : /petrol/i.test(model) ? 'Petrol'
    : /^MAL/.test(chassis) && /^G/.test(engNo) ? 'Petrol' : /^MAL/.test(chassis) && /^D/.test(engNo) ? 'Diesel' : '');
  // model year: the 10th character of a 17-character chassis number (VIN)
  const VIN_YEAR: Record<string, number> = { F: 2015, G: 2016, H: 2017, J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025, T: 2026 };
  const year = chassis.length === 17 ? VIN_YEAR[chassis.charAt(9).toUpperCase()] || 0 : 0;
  const nowYear = +DEMO_TODAY.slice(0, 4); // the demo's year, not the device clock
  const carAge = year ? Math.max(1, nowYear - year) : renKnown ? renN + 1 : 4;
  // a car can't have had more renewals than years on the road
  const yearClash = !!year && renN > 0 && renN > nowYear - year;
  const STATES: Record<string, string> = { TG: 'Telangana', TS: 'Telangana', AP: 'Andhra Pradesh', KA: 'Karnataka', TN: 'Tamil Nadu', MH: 'Maharashtra', DL: 'Delhi', KL: 'Kerala', GJ: 'Gujarat', UP: 'Uttar Pradesh', WB: 'West Bengal', RJ: 'Rajasthan', HR: 'Haryana' };
  const rto = (/^([A-Z]{2})\s?(\d{1,2})/.exec(reg.toUpperCase()) || []) as string[];
  const otherCars = /\+/.test(String(sel.vehicle || '')) ? String(sel.vehicle).split('+').slice(1).map((x) => x.trim()).filter(Boolean).join(', ') : '';
  const carRows = [
    { k: 'Model and variant', v: model, mono: false },
    { k: 'Fuel', v: fuel, mono: false },
    { k: 'Reg no', v: reg, mono: true },
    { k: 'Chassis no', v: chassis, mono: true },
    { k: isMotor ? 'Motor no' : 'Engine no', v: engNo, mono: true },
    { k: 'Model year', v: year ? String(year) : '', mono: false },
    { k: 'RTO', v: rto[1] ? rto[1] + rto[2] + (STATES[rto[1]] ? ' · ' + STATES[rto[1]] : '') : '', mono: false },
    // from Vahan, once fetched
    ...['Maker', 'Engine capacity', 'Registered on', 'Owner (RC)', 'Colour'].filter((x) => cv(new RegExp('^' + x.replace(/[()]/g, '\\$&')))).map((x) => ({ k: x.replace(' (RC)', ' on RC'), v: cv(new RegExp('^' + x.replace(/[()]/g, '\\$&'))), mono: false })),
  ].map((r) => ({ k: r.k, v: r.v || 'Not on file', cls: (r.mono && r.v ? 'm-ix-mono' : '') + (r.v ? '' : ' -miss') }));
  const vahan = vahanOf(ctx, sel.name);
  const vahanOk = !!vahan && vahan.status === 'ok';
  const rcOwner = cv(/^Owner \(RC\)/);
  // NCB belongs to the owner: if the RC is in someone else's name, the car changed hands and the NCB does not come with it
  const ownerClash = !!rcOwner && plain(rcOwner).toLowerCase() !== name.toLowerCase();
  const carMissing = carRows.filter((r) => /-miss/.test(r.cls) && /Reg|Chassis|Engine|Motor/.test(r.k)).map((r) => r.k.toLowerCase());
  const hero = {
    model, reg, hasReg: !!reg, ev, fuel, cls: ev ? '-ev' : '', kind: ev ? ' · Electric' : '', cover: odOnly ? 'Own damage only' : 'Comprehensive',
    ends: sel.end ? 'Ends ' + sel.end + (sel.days ? ' · ' + sel.days : '') : '',
    age: carAge === 1 ? '1 year old' : carAge + ' years old',
  };

  // ---------------- step 1: plan
  const opts: Opt[] = allOptions(ctx, v).filter((o) => o.live); // live quotes only: these are the ones that can be issued
  const picked = opts.filter((o) => o.pick)[0] || null; // the quote open in the Quotes tab
  const opt = (phone || !open ? picked : null) || opts.filter((o) => o.name === a.ins)[0] || opts[0] || null;
  const lastAdd = String((tile(v, 'Add-ons taken') || {}).v || '');
  const lastIds = addonIds(lastAdd.split(/\s*,\s*/), ev);

  // ---------------- confirm first, as Digit and ACKO do: the car, any claim on the last policy, then the NCB it earns.
  // The NCB sets the price, so it is settled before IDV and add-ons.
  const claimOpts: any[] = v.claimOpts || [];
  const claimOn = claimOpts.filter((o) => o.press === 'true')[0] || null;
  const claimAns = claimOn ? (/No/.test(claimOn.label) ? 'no' : 'yes') : '';
  const SLABS = [0, 20, 25, 35, 45, 50]; // IRDAI: 20, 25, 35, 45, 50 after 1–5 claim-free years
  const ncbRecRaw = String((tile(v, 'NCB on that policy') || {}).v || sel.ncb || '');
  const ncbRec = pctOf(ncbRecRaw);
  const ncbKnown = /\d/.test(ncbRecRaw);
  const prevInsRec = pp.ins && !/^(Not known|Unknown)$/.test(String(pp.ins)) ? String(pp.ins) : '';
  const fetchIib = () => {
    if (!reg && !(chassis && engNo)) { ctx.note('IIB needs the reg no, or the chassis and engine no.'); return; }
    const pick0 = claimOpts.slice();
    const first = renRec ? nowYear - renRec : year || 2023; // the Nth renewal is due N years after purchase
    const idvNow = idvOf(sel.idv) || (opt ? idvOf(opt.idv) : 0);
    runIib(ctx, sel.name, () => iibFor(reg || chassis, first, prevInsRec || cv(/^Insurer/) || 'Tata AIG', String(sel.end || ''), ncbKnown ? ncbRec : null, idvNow, odOnly), (rec) => {
      const now: Record<string, Ans> = self.state.mIssA || {};
      const was = now[k] || {};
      ctx.set({ mIssA: { ...now, [k]: { ...was, ncbPrev: rec.ncbLast, ncbXfer: rec.xfer || was.ncbXfer, prevIns: rec.insurer, prevNo: rec.polNo, prevEnd: rec.ends, prevStart: rec.starts, prevIdv: rec.idvLast, tpNo: was.tpNo || (odOnly ? rec.tpNo : ''), prevFetched: 'ok' } } });
      const o = pick0.filter((x: any) => (rec.claimLast ? /Made/ : /No claim/).test(x.label))[0];
      if (o && typeof o.pick === 'function') o.pick();
    });
  };
  const ncbPrev = a.ncbPrev != null ? a.ncbPrev : ncbRec;
  // Standard rules (IRDAI motor tariff):
  // - NCB rises one slab per claim-free year: 0 → 20 → 25 → 35 → 45 → 50, and stays at 50.
  // - So the last policy can carry at most the slab for the renewals done so far (the "3rd renewal" is due, 2 are done → 25%),
  //   unless the owner moved NCB over from an earlier car (NCB belongs to the owner, not the car).
  // - A claim on the last policy resets it to 0%, unless that policy had NCB protect (then it stays, without rising).
  // - A policy lapsed more than 90 days loses the NCB.
  const lastMax = renKnown && !a.ncbXfer ? SLABS[Math.min(renN, 5)] : 50;
  const afterRen = renN ? 'after ' + renN + (renN === 1 ? ' renewal' : ' renewals') : 'on its first policy';
  const limitTxt = renN ? 'After ' + renN + (renN === 1 ? ' renewal' : ' renewals') + ', the last policy can carry at most ' + lastMax + '%.' : 'The last policy was the car’s first, so it carries no NCB.';
  const lapsedDays = +((/Expired\s*(\d+)\s*d/i.exec(String(sel.days || '')) || [])[1] || 0);
  const lapsed = lapsedDays > 90;
  const ncbBad = ncbPrev > lastMax;
  const nextSlab = SLABS.filter((n) => n > ncbPrev)[0] != null ? SLABS.filter((n) => n > ncbPrev)[0] : 50;
  const hadNcbp = lastIds.indexOf('ncbp') >= 0;
  const ncbNew = lapsed ? 0 : claimAns === 'yes' ? (hadNcbp ? ncbPrev : 0) : nextSlab;
  const ncbSet = !!claimAns || a.ncbPrev != null || lapsed; // until then each insurer's own NCB stands
  const viewOnly = ctx.shown((v.ow || {}).roShow); // someone else's lead: nothing to confirm
  const confirmed = (!!a.carOk && !!claimAns && !ncbBad) || viewOnly;
  const cals: Record<string, Cal> = {};
  const tpAmt = tpFor(model, ev);
  opts.forEach((o) => { const c0 = calibrate(o, odOnly, idvOf(sel.idv), ev, tpAmt); cals[o.name] = ncbSet ? { ...c0, ncb: ncbNew } : c0; });
  const cal = opt ? cals[opt.name] : null;
  const pick: Pick = {
    idv: cal ? Math.round(cal.idv0 * (a.idvR || 1) / 1000) * 1000 : 500000, // the caller's IDV choice, as a share of each insurer's IDV
    ids: a.ids || (opt ? addonIds(opt.addons, ev) : []),
    vd: a.vd || 0, pa: a.pa !== false,
  };
  const pr = cal ? price(cal, pick) : null;
  const total = pr ? pr.total : 0;
  const lastPaid = rupees((tile(v, 'Premium paid') || {}).v);
  const diff = lastPaid && total ? lastPaid - total : 0;

  const insurers = opts.map((o) => {
    const c = cals[o.name];
    const t = price(c, { ...pick, idv: Math.round(c.idv0 * (a.idvR || 1) / 1000) * 1000 }).total;
    const on = !!opt && o.name === opt.name;
    return { name: o.name, ini: initials(o.name), col: colOf(o.name), t, total: inr(t), on, press: on ? 'true' : 'false', cls: on ? '-on' : '', idv: lakh(Math.round(c.idv0 * (a.idvR || 1) / 1000) * 1000), pick: () => put({ ins: o.name }) };
  });
  const cheapest = insurers.length ? Math.min(...insurers.map((x) => x.t)) : 0;
  const insOut = insurers.map((x) => ({ ...x, best: insurers.length > 1 && x.t === cheapest, more: x.t > cheapest ? '+' + inr(x.t - cheapest) : '' }));

  const idvMin = cal ? Math.round(cal.idv0 * 0.9 / 1000) * 1000 : 0, idvMax = cal ? Math.round(cal.idv0 * 1.1 / 1000) * 1000 : 0;
  const addOnsRaw = addonsFor(ev).map((ad) => {
    const tooOld = ad.maxAge != null && carAge > ad.maxAge;
    const on = pick.ids.indexOf(ad.id) >= 0 && !tooOld;
    const cost = cal ? addonPrice(cal, ad.id, pick.idv) : 0;
    const had = lastIds.indexOf(ad.id) >= 0;
    const rec = !had && !tooOld && ((ad.id === 'zd' && carAge <= 5) || (ad.id === 'eng' && (ev || carAge <= 5)) || (ad.id === 'rti' && carAge <= 3));
    return {
      grp: had ? 0 : rec ? 1 : 2, head: '', short: ad.short || ad.name, brief: ad.brief || ad.what, tooOld, chipPrice: tooOld ? '' : inr(Math.round(cost * 1.18)),
      id: ad.id, name: ad.name, what: tooOld ? 'Only for cars up to ' + ad.maxAge + ' years old' : ad.what, path: ICON[ad.icon] || '',
      price: tooOld ? '—' : '+' + inr(Math.round(cost * 1.18)), on, check: on ? 'true' : 'false', cls: (on ? '-on' : '') + (tooOld ? ' -off' : ''),
      toggle: () => { if (tooOld) { ctx.note(ad.name + ' is only for cars up to ' + ad.maxAge + ' years old.'); return; } put({ ids: on ? pick.ids.filter((x) => x !== ad.id) : pick.ids.concat([ad.id]) }); },
    };
  });
  // grouped by what the customer had and what suits the car, not by the switch, so a row never jumps when tapped
  const addOns = [0, 1, 2].flatMap((g) => addOnsRaw.filter((x) => x.grp === g));
  const GROUP = ['Had last year', 'Suggested for this car', 'More add-ons'];
  const nGroups = [0, 1, 2].filter((g) => addOnsRaw.some((x) => x.grp === g)).length;
  [0, 1, 2].forEach((g) => { const f = addOns.filter((x) => x.grp === g)[0]; if (f && (g < 2 || nGroups > 1)) f.head = GROUP[g]; });
  const nAdd = addOns.filter((x) => x.on).length;
  const vdOpts = [0, 2500, 5000].map((d) => {
    const save = cal && d ? price(cal, { ...pick, vd: 0 }).total - price(cal, { ...pick, vd: d }).total : 0;
    return { label: d ? inr(d) : 'None', save: save ? 'save ' + inr(save) : '—', press: pick.vd === d ? 'true' : 'false', pick: () => put({ vd: d }) };
  });
  const brk = pr ? [
    { k: 'Own damage · IDV ' + lakh(pick.idv), v: inr(pr.od) },
    ...(pr.ncbOff ? [{ k: 'No-claim bonus ' + cal!.ncb + '%', v: '− ' + inr(pr.ncbOff), good: true }] : []),
    ...(pr.vdOff ? [{ k: 'Voluntary deductible ' + inr(pick.vd), v: '− ' + inr(pr.vdOff), good: true }] : []),
    ...(pr.addOns ? [{ k: 'Add-ons (' + nAdd + ')', v: '+ ' + inr(pr.addOns) }] : []),
    ...(pr.tp ? [{ k: 'Third party (by law)', v: inr(pr.tp) }] : []),
    ...(pr.pa ? [{ k: 'Owner-driver accident cover', v: inr(pr.pa) }] : []),
    { k: 'GST 18%', v: inr(pr.gst) },
  ].map((r: any) => ({ k: r.k, v: r.v, cls: r.good ? '-good' : '' })) : [];

  // a lapsed policy is a break-in: the new one starts when the insurer accepts it after the inspection and payment,
  // not the day after expiry, and the days in between are not covered
  const period = lapsedDays > 0 ? 'From payment after the inspection is approved (8 Nov 2026 at the earliest) · 1 year. Not covered since ' + sel.end : nextPeriod(sel.end);
  const plan = {
    has: !!pr, insurers: insOut, manyIns: insOut.length > 1,
    idv: pick.idv, idvText: lakh(pick.idv), idvMin, idvMax, idvMinT: lakh(idvMin), idvMaxT: lakh(idvMax),
    onIdv: (e: any) => { if (cal) put({ idvR: Number(val(e)) / cal.idv0 }); },
    idvNote: cal && pick.idv < cal.idv0 ? 'Lower IDV: cheaper, but a smaller payout if the car is stolen or written off.' : ev ? 'Includes the battery. Paid out if stolen or written off.' : 'Paid out if the car is stolen or written off.',
    evNote: ev ? 'Electric: no engine or oil, so the add-ons differ. The battery is the costliest part.' : '',
    addOns, nAdd: nAdd === 1 ? '1 selected' : nAdd + ' selected',
    vdOpts, odOnly, paOn: !odOnly, paCheck: pick.pa ? 'true' : 'false', paPrice: '+' + inr(PA_PREMIUM * 1.18), togglePa: () => put({ pa: !pick.pa }),
    brk, brkOpen: !!a.brk, brkExp: a.brk ? 'true' : 'false', toggleBrk: () => put({ brk: !a.brk }),
    total: inr(total), cmp: diff > 0 ? inr(diff) + ' less than last year' : diff < 0 ? inr(-diff) + ' more than last year' : '', cmpCls: diff >= 0 ? '-good' : '-warn',
    ins: opt ? opt.name : '', period: period || 'From the day after expiry',
  };

  // ---------------- the plan inside the quote card (phone)
  const changed = !!opt && !!pr && total !== opt.total;
  const reset = () => put({ ids: undefined, idvR: undefined, vd: undefined, pa: undefined });
  // recommended (had last year, or suits the car's age and fuel) first, then the rest; the order never follows the switch
  const usable = addOnsRaw.filter((x) => !x.tooOld);
  const recRows = usable.filter((x) => x.grp < 2), otherRows = usable.filter((x) => x.grp === 2);
  const addSum = usable.filter((x) => x.on).length;
  const chip = (x: typeof addOnsRaw[number], i: number, rec: boolean) => ({
    head: !recRows.length ? '' : i === 0 ? (rec ? 'Recommended' : 'Other add-ons') : '', headCls: rec ? '-rec' : '',
    name: x.short, what: x.brief, path: x.path, price: (x.on ? '' : '+') + x.chipPrice, on: x.on, check: x.check, cls: (x.on ? '-on' : '') + (rec ? ' -rec' : ''), toggle: x.toggle,
  });
  // the cover editor in the quote card is for a live quote only; a manual quote keeps its own Edit
  const liveCard = phone && !!pr && !!opt && opt.pick;
  const card = {
    on: liveCard, changed, was: opt ? inr(opt.total) : '', reset, gate: liveCard && !confirmed, ready: liveCard && confirmed,
    ncb: ncbNew + '%', ncbEdit: () => put({ confDone: false }),
    chips: [...recRows.map((x, i) => chip(x, i, true)), ...otherRows.map((x, i) => chip(x, i, false))],
    nAdd: addSum ? addSum + ' added' : 'None added',
    addTotal: pr && pr.addOns ? '+' + inr(Math.round(pr.addOns * 1.18)) : '',
    linkNote: changed ? 'Cover changed. A new link is made when you issue.' : '',
  };
  if (phone) {
    // the insurer chips above the card show each insurer's price for the cover being built
    const amt: Record<string, string> = {};
    insurers.forEach((x, i) => { const ti = opts[i].ti; if (ti != null) amt[String(ti)] = x.total; });
    const edited = !!(a.ids || a.idvR || a.vd || a.pa === false || (ncbSet && cal && opt && pctOf(opt.ncb) !== ncbNew)); // until the caller changes something, the chips show the insurers' own quotes
    self.__issTab = { k, amt: edited ? amt : {} };
    self.__issPlan = opt && pr ? { k, ti: opt.ti, total, idv: lakh(pick.idv), addons: addOnsRaw.filter((x) => x.on).map((x) => x.name), lines: brk.map((r) => ({ k: r.k, v: r.v })), changed, save: diff } : null;
  }
  const confOpen = !confirmed || !a.confDone;
  const conf = {
    on: card.on && !viewOnly, open: confOpen, shut: !confOpen, done: confirmed,
    n: String((a.carOk ? 1 : 0) + (claimAns ? 1 : 0)),
    carOk: !!a.carOk, carNeed: !a.carOk, carLine: model, carSub: [fuel || 'Fuel not on file', year ? year + ' model' : ''].filter(Boolean).join(' · '), reg,
    carRows: carRows.filter((r) => !/^(Model and variant|Fuel|Model year|Maker|Colour)$/.test(r.k)), carShort: [reg, chassis ? 'Chassis …' + chassis.slice(-6) : '', engNo ? (isMotor ? 'Motor …' : 'Engine …') + engNo.slice(-6) : ''].filter(Boolean).join(' · '),
    yearClash: yearClash ? 'The chassis no says a ' + year + ' model, but this car has had ' + renN + ' renewals. Check the RC and the last policy.' : '',
    carMiss: carMissing.length ? 'Not on file: ' + carMissing.join(', ') + '.' + (vahanOk ? ' Vahan did not have it either: add it from the RC copy.' : '') : '',
    needVahan: carMissing.length > 0 && !vahanOk && !!(reg || chassis || engNo), vahanLabel: reg ? 'Fetch details from Vahan' : 'Find reg no from ' + (chassis ? 'chassis no' : isMotor ? 'motor no' : 'engine no'), vahanBusy: !!vahan && vahan.status === 'busy', fetchVahan: () => fetchVahan(ctx, v),
    rcSrc: card0Edited ? 'Edited · ' + card0Edited : vahanOk ? 'Vahan · ' + vahan!.at : 'From the RC',
    ownerWarn: ownerClash ? 'The RC is in ' + rcOwner + '’s name, not ' + name + '’s. If the car changed hands, its NCB does not come with it.' : '',
    iibHas: !!iibRec, iibNeed: !iibRec, iibBusy: !!iib && iib.status === 'busy', fetchIib, iibLabel: !!iib && iib.status === 'busy' ? 'Checking IIB…' : 'Check with IIB', iibAt: iib ? iib.at : '',
    iibRows: iibRec ? iibRec.policies.slice(0, 3).map((p) => ({ period: p.period, ins: p.odInsurer, ncb: 'NCB ' + p.ncb + '%', claims: (p.claims ? p.claims + (p.claims === 1 ? ' claim' : ' claims') : 'No claims') + ' · IDV ' + lakh(p.idv), cls: p.claims ? '-claim' : '' })) : [],
    iibMore: !iibRec ? '' : [
      iibRec.policies.length > 3 ? '+ ' + (iibRec.policies.length - 3) + ' earlier ' + (iibRec.policies.length - 3 === 1 ? 'year' : 'years') + ', ' + (iibRec.policies.slice(3).some((p) => p.claims) ? 'with claims' : 'no claims') : '',
      odOnly ? 'TP policy ' + iibRec.tpNo + ' · ' + iibRec.tpInsurer : '',
      iibRec.capped ? (iibRec.policies.length === 1 ? 'IIB has only the last policy for a car under 2 years old.' : 'IIB keeps the last 5 years.') : '',
      'NCB worked out from claim-free years (IIB sends claims, not the NCB).',
    ].filter(Boolean).join('\n'),
    iibNote: !iibRec ? '' : iibRec.xfer ? 'The first policy already had NCB: it came from an earlier car.' : ncbKnown && iibRec.ncbLast !== ncbRec ? 'Our records said ' + ncbRec + '%; IIB’s claims give ' + iibRec.ncbLast + '%. Insurers go by IIB.' : '', others: otherCars ? 'Also on this lead: ' + otherCars + ' (quoted separately)' : '',
    uncar: () => put({ carOk: false }),
    okCar: () => put({ carOk: true }), okLabel: carMissing.length ? 'Correct so far' : 'Yes, all correct', fixCar: () => editVehicle(ctx, sel.name), editCar: () => editVehicle(ctx, sel.name), editedAt: card0Edited,
    claimOk: !!claimAns, claimOpts: claimOpts.map((o) => ({ label: o.label, press: o.press, pick: o.pick })),
    slabs: SLABS.map((n) => {
      const off = n > lastMax;
      return { label: n + '%', press: ncbPrev === n ? 'true' : 'false', dis: off ? 'true' : 'false', cls: off ? (ncbPrev === n ? '-bad' : '-off') : '',
        pick: () => { if (off) { ctx.note('Not possible. ' + limitTxt + ' If the NCB came from an earlier car, tap "NCB from an earlier car".'); return; } put({ ncbPrev: n }); } };
    }),
    limit: renKnown && !a.ncbXfer && lastMax < 50 ? limitTxt : '',
    xferLabel: a.ncbXfer ? 'NCB came from an earlier car · Undo' : 'NCB from an earlier car?', xfer: () => put({ ncbXfer: !a.ncbXfer }), xferOn: renKnown && (lastMax < 50 || !!a.ncbXfer),
    bad: ncbBad ? (a.ncbPrev == null ? 'Records say ' + ncbPrev + '%' : ncbPrev + '%') + ' is more than this car can have earned ' + afterRen + '. Check the policy copy or NCB certificate.' : '',
    lapse: lapsedDays ? (lapsed ? 'Policy lapsed ' + lapsedDays + ' days ago: past 90 days the NCB is lost.' : 'Policy expired ' + lapsedDays + (lapsedDays === 1 ? ' day' : ' days') + ' ago: the NCB is kept up to 90 days, but the car needs an inspection first.') : '',
    lapseCls: lapsed ? '-bad' : '-warn',
    ncbNew: ncbNew + '%', ncbUp: ncbNew > ncbPrev, ncbCls: lapsed || (claimAns === 'yes' && !hadNcbp) ? '-drop' : ncbNew > ncbPrev ? '-up' : '',
    ncbWhy: lapsed ? 'Lost: lapsed more than 90 days' : ncbPrev === 50 && claimAns !== 'yes' ? 'Already at the top slab (50%)' : claimAns === 'yes' ? (hadNcbp ? 'NCB protect on the last policy keeps it' : 'A claim resets it to 0%') : claimAns === 'no' ? 'One more claim-free year' : 'If there was no claim',
    summary: [model, claimAns === 'yes' ? 'Claim made' : 'No claim', 'NCB ' + ncbNew + '%'].join(' · '),
    edit: () => put({ confDone: false }), shutIt: () => put({ confDone: true }), canShut: confirmed,
    hint: !a.carOk ? 'Check the car first' : 'Ask about claims on the last policy', nText: ncbBad ? 'Check the NCB' : String((a.carOk ? 1 : 0) + (claimAns ? 1 : 0)) + ' of 2 checked',
    carCls: a.carOk ? '-ok' : '-cur', claimCls: claimAns ? '-ok' : a.carOk ? '-cur' : '', slabCls: ncbBad ? '-bad' : claimAns ? '-ok' : '',
  };
  // desktop: the live quote open in the panel, with the cover the caller built (Edit), if changed
  const coverEdited = !!(a.ids || a.idvR || a.vd || a.pa === false);
  const dq = {
    edited: !phone && !!opt && !!pr && coverEdited && total !== opt.total,
    line: opt && pr ? 'Your cover · ' + inr(total) + ' · IDV ' + lakh(pick.idv) + ' · ' + (addOnsRaw.filter((x) => x.on).map((x) => x.short).join(', ') || 'no add-ons') : '',
    was: opt ? 'Insurer quote ' + inr(opt.total) : '',
  };
  if (!open) return { ...base, step: '', plan, card, conf, dq };

  // ---------------- step 2: details
  const vehRows = carRows;
  const vehReady = !!chassis && !!engNo;

  const knownPrev = !!pp.ins && !/^(Not known|Unknown)$/.test(String(pp.ins));
  const prevIns = knownPrev ? String(pp.ins) : a.prevIns || '';
  const prevNo = knownPrev ? String(pp.polNo || '') : a.prevNo || '';
  const odTile = tile(v, 'Own damage cover') || tile(v, 'Policy cover');
  const prevEnd = knownPrev ? String((odTile && odTile.sub) || ('Ends ' + (sel.end || ''))).replace(/^Ends /, '') : a.prevEnd || '';
  const tpTile = tile(v, 'Third party cover');
  const prevBusy = !!iib && iib.status === 'busy';
  const fetchPrev = () => fetchIib();
  const needTp = odOnly && !(a.tpNo || '').trim();
  const prevGaps: string[] = [];
  if (!prevIns || !prevNo) prevGaps.push('policy no');
  if (needTp) prevGaps.push('TP policy no');
  if (!claimAns) prevGaps.push('claim answer');

  const idDocs = (v.docRows || []).filter((d: any) => /^(PAN|Aadhaar)/.test(d.name));
  const kycOnFile = idDocs.length > 0 && idDocs.every((d: any) => d.status === 'Accepted');
  const kycOk = kycOnFile || a.kyc === 'ok';
  const pan = (a.pan || '').toUpperCase();
  const dobIso = a.dob || prof.dob || '';
  const verify = () => {
    if (!PAN_RE.test(pan)) { ctx.note('Enter the PAN, for example ABCDE1234F.'); return; }
    if (!dobIso) { ctx.note('Enter the date of birth.'); return; }
    put({ kyc: 'busy' });
    later(1300, () => { put({ kyc: 'ok' }); nextUp(); });
  };
  const adText = String((v.ad && v.ad.text) || '');
  const addr = a.custAddr != null ? a.custAddr : adText && adText !== 'Not added' ? adText : (a.kyc === 'ok' ? 'H.No 8-2-293, Road No. 12, Banjara Hills, Hyderabad, 500034' : '');
  const email = a.custEmail != null ? a.custEmail : String(v.emailText || '');

  const needNom = !odOnly && pick.pa;
  const nomTile = tile(v, 'Nominee');
  const nomLast = nomTile && !/not|—/i.test(String(nomTile.v)) ? String(nomTile.v) : '';
  const nomLastName = nomLast.split(' · ')[0], nomLastRel = (nomLast.split(' · ')[1] || '').replace(/^./, (c) => c.toUpperCase());
  const nomName = a.nomEdit ? (a.nomName || '') : (a.nomName || nomLastName);
  const nomRel = a.nomEdit ? (a.nomRel || '') : (a.nomRel || nomLastRel);
  const nomAge = a.nomAge || '';
  const nomReady = !needNom || (!!nomName.trim() && !!nomRel && (a.nomEdit ? !!a.nomOk : !!nomLastName));

  const finTile = tile(v, 'Financed by');
  const finRc = cv(/^Financed by \(RC\)/);
  const fin = finTile && !/^(none|no|—|not)/i.test(String(finTile.v)) ? String(finTile.v) : finRc && !/^none$/i.test(finRc) ? finRc : '';
  const loanAns = a.loan || (fin ? '' : 'no');
  const loanReady = !!loanAns && (loanAns === 'no' || !!(fin || (a.loanBank || '').trim()));

  const sec = (id: string, title: string, icon: string, ready: boolean, sum: string, need: string) => ({ id, title, ready, sum, need, path: ICON[icon] });
  const secs = [
    sec('veh', 'Car', 'car', vehReady, model + (reg ? ' · ' + reg : ''), 'Chassis or engine no missing'),
    sec('prev', 'Previous policy', 'doc', prevGaps.length === 0, prevIns ? prevIns + (claimAns ? ' · ' + (claimAns === 'no' ? 'no claim' : 'claim made') : '') : 'Not known',
      prevGaps.length === 1 && !claimAns ? 'Any claim last year?' : 'Add ' + prevGaps.join(' · ')),
    sec('owner', 'Owner and KYC', 'id', kycOk, name + ' · KYC verified', 'Verify KYC with PAN'),
    ...(needNom ? [sec('nom', 'Nominee', 'people', nomReady, nomName ? nomName + (nomRel ? ' · ' + nomRel.toLowerCase() : '') : '', nomLastName ? 'Confirm the nominee' : 'Add a nominee')] : []),
    sec('loan', 'Car loan', 'bank', loanReady, loanAns === 'no' ? 'No loan' : (fin || a.loanBank || 'Bank') + ' · loan running', 'Is the loan still running?'),
  ];
  const left = secs.filter((x) => !x.ready);
  const cur = st.sec === '' ? (left[0] ? left[0].id : '') : st.sec;
  const secsOut = secs.map((x) => ({
    ...x, on: cur === x.id, exp: cur === x.id ? 'true' : 'false', cls: x.ready ? '-ready' : '-need',
    line: x.ready ? x.sum : x.need, toggle: () => go({ sec: cur === x.id ? 'none' : x.id }),
  }));
  const filled = 18 - left.length * 2; // about how many fields the caller did not have to type

  // ---------------- steps
  const step: string = st.step;
  const STEPS = phone ? ['details', 'pay'] : ['plan', 'details', 'pay'];
  const stepIx = Math.max(0, STEPS.indexOf(step === 'wait' || step === 'done' ? 'pay' : step));
  const stepper = STEPS.map((id, i) => ({
    label: id === 'plan' ? 'Plan' : id === 'details' ? 'Details' : 'Pay', n: String(i + 1), cls: i < stepIx || step === 'done' ? '-done' : i === stepIx ? '-cur' : '', cur: i === stepIx ? 'step' : 'false',
    pick: () => { if (i < stepIx && step !== 'done' && step !== 'wait') go({ step: id }); },
  }));
  const back = () => { if (step === 'details' && !phone) go({ step: 'plan' }); else if (step === 'pay') go({ step: 'details' }); else close(); };
  const toDetails = () => { if (!pr) { ctx.note('Add a quote first.'); return; } go({ step: 'details', sec: '' }); };
  const toPay = () => { if (left.length) { go({ sec: left[0].id }); return; } go({ step: 'pay' }); };
  const payBy: string = st.payBy || 'link';
  const PAY = [
    { id: 'link', t: 'Payment link', d: 'Sent on WhatsApp and SMS. UPI, card or net banking.', path: ICON.wa },
    { id: 'qr', t: 'Show a QR code', d: 'Customer is with you: scan with any UPI app', path: ICON.qr },
    { id: 'counter', t: 'Pay at the counter', d: 'Cash or card at the showroom', path: ICON.cash },
  ].map((p) => ({ ...p, press: payBy === p.id ? 'true' : 'false', pick: () => go({ payBy: p.id }) }));
  // the payment link can let the customer change the cover and a few details before paying; what they change is shown to the caller
  const custEdit = !st.custLock;
  // What happens here shows on the lead itself: the payment strip, History and the lead's stage. The sheet
  // also remembers where it got to, so closing it does not lose "waiting for payment" or the issued policy.
  const meName = (/Signed in as ([^,]+)/.exec(String((v.me && v.me.label) || '')) || [])[1] || 'You';
  const onLead = (stage: number, text: string, when: string, keep: any) => {
    const cur = self.state.mIss; if (!cur || cur.k !== k) return;
    const now = self.state, pay = now.pay || {}, was = pay[k] != null ? pay[k] : (k === 1 ? 1 : 0), hadd = now.hadd || {};
    const next = { ...cur, ...keep };
    // the quote's coupons are issued with the policy, each with its own code, sent to the customer by SMS
    const cp = issuePatch(now, k, name, Math.max(was, stage));
    const entries = [{ when: 'Today ' + when, by: meName, t: text, msg: true }];
    if (cp.line) entries.unshift({ when: 'Today ' + when, by: meName, t: 'SMS sent · Coupon issued · ' + cp.line, msg: true });
    ctx.set({ mIss: next, mIssKept: { ...(now.mIssKept || {}), [k]: { step: next.step, payBy: next.payBy, sentAt: next.sentAt, sent: next.sent, polNo: next.polNo, cust: next.cust } },
      ...(cp.cpIss ? { cpIss: cp.cpIss } : {}),
      pay: { ...pay, [k]: Math.max(was, stage) }, hadd: { ...hadd, [k]: entries.concat(hadd[k] || []) } });
  };
  const insName = opt ? opt.name : '';
  // the same holds as Send: an approval still open, a discount not yet on the quote, or a lapsed policy before its inspection
  const holdWhy = (): string => (v.send && v.send.cant ? String(v.send.line || '') : '');
  const payGo = () => { const why = payBy !== 'counter' ? holdWhy() : ''; if (why) { ctx.note(why + '.'); return; } doPay(); };
  const doPay = () => onLead(1, (payBy === 'qr' ? 'Payment QR shown' : 'Payment link sent · WhatsApp and SMS') + ' · ' + insName + ' ' + inr(total), '1:10 pm',
    { step: 'wait', sentAt: '1:10 pm', sent: { ids: pick.ids.slice(), vd: pick.vd, total, email, addr, nom: nomName } });
  const paid = () => { const polNo = '3362/' + (24158630 + k * 7919) + '/000/00';
    onLead(3, 'Paid ' + inr(total) + (payBy === 'counter' ? ' at the counter' : '') + ' · ' + insName + ' policy ' + polNo + ' issued', '1:10 pm', { step: 'done', cust: false, polNo }); };
  const sent = st.sent;
  const changes: string[] = [];
  if (sent) {
    const nameOf = (id: string) => { const x = addonsFor(ev).filter((y) => y.id === id)[0]; return x ? x.short || x.name : id; };
    pick.ids.filter((id) => sent.ids.indexOf(id) < 0).forEach((id) => changes.push('Added ' + nameOf(id)));
    sent.ids.filter((id: string) => pick.ids.indexOf(id) < 0).forEach((id: string) => changes.push('Removed ' + nameOf(id)));
    if (pick.vd !== sent.vd) changes.push(pick.vd ? 'Deductible ' + inr(pick.vd) : 'No deductible');
    if (email !== sent.email) changes.push('New email');
    if (addr !== sent.addr) changes.push('New address');
    if (nomName !== sent.nom) changes.push('Nominee ' + nomName);
  }
  const custTotal = sent && sent.total !== total ? 'New total ' + inr(total) + ' (was ' + inr(sent.total) + ')' : '';
  const cust = {
    open: !!st.cust && !!sent, edit: custEdit, ro: !custEdit,
    editCheck: custEdit ? 'true' : 'false', toggleEdit: () => go({ custLock: custEdit }),
    openPage: () => go({ cust: true }), closePage: () => go({ cust: false }),
    first: name.split(' ')[0], name, url: 'autoprism.in/pay/' + (k * 7919 + 1679616).toString(36).toUpperCase(),
    included: addOnsRaw.filter((x) => x.on).map((x) => ({ name: x.short, what: x.brief })),
    email, onEmail: (e: any) => put({ custEmail: val(e) }), addr, onAddr: (e: any) => put({ custAddr: val(e) }),
    nomOn: needNom, nom: nomName, onNom: (e: any) => put({ nomName: val(e) }),
    changed: changes.length > 0, changes: changes.join(' · '), custTotal, changedAt: '1:10 pm',
    pay: paid, payLabel: 'Pay ' + inr(total),
  };
  const handOff = () => {
    const why = holdWhy(); if (why) { ctx.note(why + '.'); return; }
    const hadd = self.state.hadd || {}, t = 'WhatsApp sent · link to check the plan, answer ' + (left.length === 1 ? '1 question' : left.length + ' questions') + ' and pay · ' + insName + ' ' + inr(total);
    close();
    ctx.set({ hadd: { ...hadd, [k]: [{ when: 'Today 1:10 pm', by: meName, t, msg: true }].concat(hadd[k] || []) } });
    ctx.note('Sent ' + name.split(' ')[0] + ' a WhatsApp link to check the plan, answer ' + (left.length === 1 ? '1 question' : left.length + ' questions') + ' and pay.');
  };
  // a QR-like pattern for the demo (not a payment code)
  const qr = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21, y = Math.floor(i / 21);
    const ring = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7 && (x === cx || x === cx + 6 || y === cy || y === cy + 6 || (x >= cx + 2 && x <= cx + 4 && y >= cy + 2 && y <= cy + 4));
    const corner = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    return { c: (corner ? ring(0, 0) || ring(14, 0) || ring(0, 14) : (((Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(k + 3, 83492791)) >>> 0) % 997) % 100 < 47) ? '-on' : '' };
  });

  return {
    ...base, step, back, backLabel: step === 'plan' || step === 'wait' || step === 'done' || (phone && step === 'details') ? 'Close' : 'Back', stepper, hero,
    isPlan: step === 'plan', isDetails: step === 'details', isPay: step === 'pay', isWait: step === 'wait', isDone: step === 'done', showSteps: step !== 'done',
    plan, card, conf, dq,
    toDetails,
    // opened with Edit on a live quote (desktop): save the cover without going on to issue
    editMode: !!st.edit && step === 'plan',
    saveCover: () => {
      // the quote, its split, the message and the card all read the saved quote, so they show the same price
      const names = addOnsRaw.filter((x: any) => x.on).map((x: any) => x.short).join(', ');
      if (opt && v.send && typeof v.send.setCover === 'function') v.send.setCover(opt.ti, { amt: total, idv: pick.idv, addons: names || 'None' });
      ctx.set({ mIss: null, mToast: 'Cover saved: the ' + (opt ? opt.name : '') + ' quote is now ' + inr(total) + '. Send it again so the customer has the new price.' });
    },
    secs: secsOut, readyN: String(secs.length - left.length), allN: String(secs.length), filled: String(Math.max(9, filled)),
    allReady: left.length === 0, leftText: left.length === 1 ? '1 thing left' : left.length + ' things left', leftList: left.map((x) => x.title).join(', '),
    toPay, handOff, canHand: left.length > 0,
    veh: { rows: vehRows },
    prev: {
      known: knownPrev || a.prevFetched === 'ok', unknown: !knownPrev && a.prevFetched !== 'ok',
      rows: [{ k: 'Insurer', v: prevIns || '—' }, { k: 'Policy no', v: prevNo || '—' }, { k: 'Ends', v: prevEnd || '—' }].concat(!knownPrev && a.prevStart ? [{ k: 'Started', v: a.prevStart }] : []).concat(a.prevIdv ? [{ k: 'IDV last year', v: lakh(a.prevIdv) }] : []),
      claimOpts: claimOpts.map((o) => ({ label: o.label, press: o.press, pick: () => { o.pick(); nextUp(); } })),
      claimYes: claimAns === 'yes', claimNo: claimAns === 'no', ncbLine: claimAns === 'yes' && !hadNcbp ? 'NCB drops to 0% after a claim' : 'NCB moves up: ' + ncbPrev + '% → ' + ncbNew + '%',
      odOnly, tpPeriod: tpTile ? String(tpTile.v) : '', tpNo: a.tpNo || '', needTp, onTpNo: (e: any) => put({ tpNo: val(e).toUpperCase() }),
      fetch: fetchPrev, busy: prevBusy, fetchLabel: prevBusy ? 'Checking IIB…' : 'Fetch from IIB',
      insOpts: [{ val: '', label: 'Choose', on: !a.prevIns }].concat(INSURERS.map((x) => ({ val: x, label: x, on: x === a.prevIns }))),
      onIns: (e: any) => put({ prevIns: val(e) }), onNo: (e: any) => put({ prevNo: val(e).toUpperCase() }),
    },
    own: {
      rows: [
        { k: 'Name (as on RC)', v: name }, { k: 'Mobile', v: String(v.mobileText || '') || 'Not known' }, { k: 'Email', v: email || 'Not known' },
        { k: 'Date of birth', v: dobIso ? dobText(dobIso) : 'Not known' }, { k: 'Address', v: addr || 'Fills in from KYC' },
      ],
      kycOk, kycNeed: !kycOk, kycLine: kycOnFile ? 'KYC verified · PAN and Aadhaar on file' : 'KYC verified with CKYC · name matches the RC',
      pan, panErr: pan.length === 10 && !PAN_RE.test(pan) ? 'A PAN looks like ABCDE1234F.' : '',
      onPan: (e: any) => put({ pan: val(e).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) }),
      dob: dobIso, needDob: !prof.dob, onDob: (e: any) => put({ dob: val(e) }),
      verify, verifyOff: PAN_RE.test(pan) && dobIso && a.kyc !== 'busy' ? '' : '-off', verifyLabel: a.kyc === 'busy' ? 'Checking with CKYC…' : 'Verify KYC',
    },
    nom: {
      last: !!nomLastName && !a.nomEdit, editing: !!a.nomEdit || !nomLastName,
      edit: () => put({ nomEdit: true, nomOk: false, nomName: '', nomRel: '', nomAge: '' }),
      name: nomName, age: nomAge,
      rels: RELS.map((r) => ({ label: r, press: nomRel === r ? 'true' : 'false', pick: () => put({ nomRel: r }) })),
      onName: (e: any) => put({ nomName: val(e) }), onAge: (e: any) => put({ nomAge: val(e).replace(/\D/g, '').slice(0, 2) }),
      done: () => { if (!nomName.trim() || !nomRel || !/^\d{1,2}$/.test(nomAge)) { ctx.note('Add the nominee’s name, relation and age.'); return; } put({ nomOk: true }); nextUp(); },
      minor: /^\d{1,2}$/.test(nomAge) && +nomAge < 18,
    },
    loan: {
      q: fin ? 'Is the ' + fin + ' loan still running?' : 'Is the car on a loan?',
      opts: [{ id: 'yes', label: fin ? 'Yes, running' : 'Yes' }, { id: 'no', label: fin ? 'No, closed' : 'No' }].map((o) => ({ label: o.label, press: loanAns === o.id && (a.loan || !fin) ? 'true' : 'false', pick: () => { put({ loan: o.id as any }); if (o.id === 'no' || fin) nextUp(); } })),
      closed: !!fin && a.loan === 'no', yesNoBank: a.loan === 'yes' && !fin, bankText: a.loanBank || '', onBank: (e: any) => put({ loanBank: val(e) }),
    },
    pay: { opts: PAY, isQr: payBy === 'qr', isLink: payBy === 'link', isCounter: payBy === 'counter', qr, go: payBy === 'counter' ? paid : payGo, goLabel: payBy === 'link' ? 'Send link · ' + inr(total) : payBy === 'qr' ? 'Show QR · ' + inr(total) : 'Mark as paid · ' + inr(total) },
    wait: { sentAt: st.sentAt || '', isQr: payBy === 'qr', isLink: payBy !== 'qr', note: custEdit ? 'They can change add-ons and details before paying' : 'Plan locked: they can only pay' }, paid, cust,
    polNo: st.polNo || '', insurer: opt ? opt.name : '', insIni: opt ? initials(opt.name) : '', insCol: opt ? colOf(opt.name) : '#3B4CE8', period, total: inr(total),
    addList: addOns.filter((x) => x.on).map((x) => ({ name: x.name })), hasAdd: nAdd > 0,
    share: () => { onLead(4, 'WhatsApp sent · Policy copy (also by email, and an SMS with the policy number)', '1:32 pm', {}); close(); ctx.note('Policy PDF sent to ' + name.split(' ')[0] + ' on WhatsApp and email, and an SMS with the policy number.'); },
  };
}
