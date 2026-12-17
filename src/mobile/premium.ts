// Premium maths for the Issue policy flow: start from the insurer's quote (so the first price matches
// it to the rupee), then re-price as the caller moves the IDV, adds or drops add-ons, or picks a
// voluntary deductible. Sample rates; a live version would ask the insurer's API.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface AddOn { id: string; name: string; what: string; rate?: number; flat?: number; match: RegExp; maxAge?: number; icon: string; short?: string; brief?: string; evOnly?: boolean; ev?: Partial<AddOn> }

/** Rates are a share of IDV (or a flat price), close to what Indian insurers charge for a mid-size car. */
export const ADDONS: AddOn[] = [
  { id: 'zd', short: 'Zero dep', brief: 'Full claim, no cut for wear and tear', name: 'Zero depreciation', what: 'Full claim on parts, no wear-and-tear cut', rate: 0.0028, match: /zero/i, maxAge: 7, icon: 'shield' },
  { id: 'rsa', short: 'Roadside help', brief: 'Towing, flat tyre, battery jump', name: 'Roadside assistance', what: 'Towing, flat tyre, battery jump, 24×7', flat: 199, match: /rsa|roadside/i, icon: 'tow',
    ev: { what: 'Flatbed towing, out-of-charge pickup to a charger, 24×7', brief: 'Towing, and help if the battery runs out', flat: 249 } },
  { id: 'eng', short: 'Engine protect', brief: 'Engine damage from water or oil leaks', name: 'Engine protect', what: 'Water damage, oil leak, hydrostatic lock', rate: 0.0012, match: /engine/i, icon: 'engine',
    ev: { short: 'Battery protect', brief: 'Battery and motor damage, water getting in', name: 'Battery & motor protect', what: 'Battery pack, motor and controller damage, water getting in', rate: 0.0025, match: /battery|motor|engine/i, icon: 'battery' } },
  { id: 'rti', short: 'Invoice cover', brief: 'Full invoice price if stolen or totalled', name: 'Return to invoice', what: 'Full invoice price if stolen or written off', rate: 0.0018, match: /invoice|rti/i, maxAge: 3, icon: 'receipt' },
  { id: 'con', short: 'Consumables', brief: 'Oil, nuts and bolts paid in a claim', name: 'Consumables', what: 'Oil, nuts, bolts, coolant in a claim', rate: 0.0005, match: /consum/i, icon: 'drop',
    ev: { what: 'Coolant, brake fluid, nuts and bolts in a claim', brief: 'Coolant, nuts and bolts paid in a claim', rate: 0.0004 } },
  { id: 'ncbp', short: 'NCB protect', brief: 'Keeps the no-claim bonus after one claim', name: 'NCB protect', what: 'Keep your no-claim bonus after one claim', rate: 0.0008, match: /ncb prot/i, icon: 'star' },
  { id: 'key', short: 'Key cover', brief: 'Lost or stolen keys replaced', name: 'Key replacement', what: 'Lost or stolen keys, locks replaced', flat: 350, match: /key/i, icon: 'key' },
  { id: 'tyre', short: 'Tyre cover', brief: 'Tyre and rim damage', name: 'Tyre protect', what: 'Tyre and rim damage, not just accidents', rate: 0.0006, match: /tyre/i, icon: 'tyre' },
  { id: 'chg', short: 'Charger cover', brief: 'Home charger and cable, theft or damage', name: 'Charger & cable cover', what: 'Home wall charger and portable cable: theft or damage', flat: 399, match: /charger|cable/i, icon: 'plug', evOnly: true },
];
/** Electric cars: no engine, oil or exhaust, so the list changes (battery and charger cover instead). */
export const isEv = (model: any) => /electric|\bev\b|ioniq|kona|e-tron|\bbe ?6\b|xev|atto|comet|windsor|e-vitara/i.test(String(model || ''));
export const addonsFor = (ev: boolean): AddOn[] => ADDONS.filter((a) => ev || !a.evOnly).map((a) => (ev && a.ev ? { ...a, ...a.ev } : a));
export const TP_PREMIUM = 3416; // private car 1,000–1,500 cc, per IRDAI
/** Third-party premium for a year, by engine size or, for an electric car, motor power (IRDAI tariff).
 *  The models sold here: Tucson (2.0 diesel) is over 1,500 cc; the electric Hyundais (Creta Electric, Kona, Ioniq 5)
 *  are over 65 kW; the rest are 1,000–1,500 cc. */
export const tpFor = (model: any, ev = false): number => (ev || isEv(model) ? 6712 : /tucson|santa fe/i.test(String(model || '')) ? 7897 : TP_PREMIUM);
export const PA_PREMIUM = 750;  // owner-driver personal accident, ₹15 lakh cover (IRDAI 2018)

export const rupees = (t: any) => { const n = parseInt(String(t == null ? '' : t).replace(/[^0-9]/g, ''), 10); return n > 0 ? n : 0; };
export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const lakh = (n: number) => '₹' + (n / 100000).toFixed(2) + ' L';
export const idvOf = (t: any) => { const m = /([\d.]+)\s*L/.exec(String(t || '')); return m ? Math.round(parseFloat(m[1]) * 100000) : 0; };
export const pctOf = (t: any) => { const m = /(\d+)\s*%/.exec(String(t || '')); return m ? +m[1] : 0; };
export const addonIds = (names: string[], ev = false) => addonsFor(ev).filter((x) => names.some((n) => x.match.test(n))).map((x) => x.id);

const raw = (a: AddOn, idv: number) => (a.flat != null ? a.flat : (a.rate || 0) * idv);

export interface Quote { name: string; total: number; idv: string; ncb: string; addons: string[]; lines: { k: string; v: string }[] }
export interface Cal { idv0: number; od0: number; ncb: number; factor: number; fix: number; odOnly: boolean; ev: boolean; tp?: number }

/** Read the insurer's quote once: own damage at its IDV, its NCB, and how its add-on prices compare to ours. */
export function calibrate(q: Quote, odOnly: boolean, fallbackIdv: number, ev = false, tp = TP_PREMIUM): Cal {
  const idv0 = idvOf(q.idv) || fallbackIdv || 500000;
  const line = (re: RegExp) => rupees((q.lines.filter((l) => re.test(l.k))[0] || {}).v);
  const od0 = line(/^(Basic own damage|Own damage)/i) || Math.round(idv0 * 0.024);
  const ncb = pctOf(q.ncb);
  const ids = addonIds(q.addons, ev);
  const list = addonsFor(ev);
  const ours = ids.reduce((s, id) => s + raw(list.filter((x) => x.id === id)[0], idv0), 0);
  const theirs = line(/^Add-on/i);
  const factor = ours > 0 && theirs > 0 ? theirs / ours : 1;
  const base: Cal = { idv0, od0, ncb, factor, fix: 0, odOnly, ev, tp };
  const mine = price(base, { idv: idv0, ids, vd: 0, pa: true }).total;
  return { ...base, fix: q.total ? q.total - mine : 0 }; // rounding, so the first price is the quote's price
}

export interface Pick { idv: number; ids: string[]; vd: number; pa: boolean }
export interface Price { od: number; ncbOff: number; vdOff: number; addOns: number; each: Record<string, number>; tp: number; pa: number; net: number; gst: number; total: number }

export function addonPrice(c: Cal, id: string, idv: number): number {
  const a = addonsFor(c.ev).filter((x) => x.id === id)[0];
  return a ? Math.round(raw(a, idv) * (a.flat != null ? 1 : c.factor)) : 0;
}

export function price(c: Cal, p: Pick): Price {
  const od = Math.round(c.od0 * p.idv / c.idv0);
  const ncbOff = Math.round(od * c.ncb / 100);
  // voluntary deductible, IRDAI slabs for private cars
  const vdOff = p.vd === 2500 ? Math.min(750, Math.round(od * 0.2)) : p.vd === 5000 ? Math.min(1500, Math.round(od * 0.25)) : p.vd === 7500 ? Math.min(2000, Math.round(od * 0.3)) : 0;
  const each: Record<string, number> = {};
  p.ids.forEach((id) => { each[id] = addonPrice(c, id, p.idv); });
  const addOns = Object.keys(each).reduce((s, k) => s + each[k], 0);
  const tp = c.odOnly ? 0 : c.tp != null ? c.tp : TP_PREMIUM;
  const pa = c.odOnly || !p.pa ? 0 : PA_PREMIUM;
  const net = od - ncbOff - vdOff + addOns + tp + pa;
  const gst = Math.round(net * 0.18);
  return { od, ncbOff, vdOff, addOns, each, tp, pa, net, gst: gst + c.fix, total: net + gst + c.fix };
}
