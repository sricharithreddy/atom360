// Lookups against the two national registries, simulated for the demo with the fields the real services return.
// Fields match what our API provider returns (Dec 2026 spec). Input: the reg no; or, when it is missing, the chassis
// no or engine no (Vahan returns the reg no, and IIB searches by chassis + engine no, as for a new car).
// - Vahan (MoRTH / NIC): engine no, chassis no (VIN), registration date, OEM, make, model, variant, cc, colour,
//   owner on the RC, RTO code. Not sent: fuel, loan (hypothecation), RC status, so fuel is worked out from the
//   variant and engine code, and the loan is asked.
// - IIB (Insurance Information Bureau, set up by IRDAI): up to 5 past years (only the last one for a car under
//   2 years old): OD and TP policy no, OD and TP insurer, previous insurer, IDV, number of claims. It does not
//   send the NCB %, so the NCB is worked out from claim-free years.
// Assumed until the provider confirms: lookup by chassis / engine no works both ways, IIB sends policy dates and
// claims per year, and no customer OTP is needed (see docs/MOBILE.md). Swap vahanFor / iibFor for the provider's calls.
import type { MobileCtx } from './logic';
import { plain } from './profile';

export interface VahanRec {
  reg: string; oem: string; make: string; model: string; chassis: string; engine: string; motor: boolean; cc: string; regDate: string; year: number;
  owner: string; colour: string; rto: string;
}
/** One policy year. `ncb` is worked out here (IIB sends claims, not the NCB %). */
export interface IibPolicy { period: string; odInsurer: string; tpInsurer: string; odNo: string; tpNo: string; idv: number; claims: number; ncb: number }
export interface IibRec {
  policies: IibPolicy[]; ncbLast: number; claimLast: boolean; renewals: number; insurer: string; polNo: string;
  tpNo: string; tpInsurer: string; idvLast: number; starts: string; ends: string; xfer: boolean; capped: boolean;
}
export interface Lookup<T> { status: 'busy' | 'ok'; at: string; rec?: T }

const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const digits = (h: number, n: number) => String(h % Math.pow(10, n)).padStart(n, '0');
const YEAR_CODE: Record<number, string> = { 2018: 'J', 2019: 'K', 2020: 'L', 2021: 'M', 2022: 'N', 2023: 'P', 2024: 'R', 2025: 'S', 2026: 'T' };
const NOW_AT = '1:24 pm';

/** Hyundai engine family by model: 1.2 Kappa petrol (G4LA), 1.5 MPi petrol (G4FL), 1.5 CRDi diesel (D4FE), 2.0 CRDi diesel (D4HA). */
function engineOf(model: string): { code: string; cc: string } {
  const m = model.toLowerCase();
  if (/tucson/.test(m)) return { code: 'D4HA', cc: '1,995 cc' };
  if (/diesel|crdi/.test(m)) return { code: 'D4FE', cc: '1,493 cc' };
  if (/creta|verna/.test(m)) return { code: 'G4FL', cc: '1,497 cc' };
  return { code: 'G4LA', cc: '1,197 cc' };
}

/** What Vahan returns for this reg no. */
export function vahanFor(reg: string, owner: string, model: string, ev: boolean, endText: string, insurer: string, yearHint = 0): VahanRec {
  const h = hash(reg.replace(/\s/g, '').toUpperCase());
  const year = yearHint || 2021 + (h % 4); // known from the renewals done, else 2021–2024
  const m = model.trim();
  const VARIANT: Record<string, string> = { aura: 'Aura SX 1.2 MT', venue: 'Venue S 1.2 MT', exter: 'Exter SX 1.2 MT', 'grand i10 nios': 'Grand i10 Nios Magna 1.2 CNG MT' }; // Vahan has the maker's full model name
  const variant = VARIANT[m.toLowerCase()] || m;
  // registered the day after the policy year turns (policies run from the purchase date)
  const em = /^(\d{1,2})\s+([A-Z][a-z]{2})/.exec(endText.trim());
  const day = em ? Math.min(28, +em[1] + 1) : 1 + (h % 27), mon = em ? em[2] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][(h >>> 3) % 12];
  void insurer;
  const eng = engineOf(m);
  const rto = (/^([A-Z]{2})\s?(\d{1,2})/.exec(reg.toUpperCase()) || []) as string[];
  return {
    reg, oem: 'Hyundai Motor India Ltd', make: 'Hyundai', model: variant, motor: ev,
    chassis: 'MALA851CL' + YEAR_CODE[year] + 'M' + digits(h, 6), engine: ev ? 'MT' + digits(h >>> 2, 6) + 'E' : eng.code + YEAR_CODE[year] + 'M' + digits(h >>> 2, 6),
    cc: ev ? '—' : eng.cc, regDate: day + ' ' + mon + ' ' + year, year,
    owner, colour: ['Polar White', 'Titan Grey', 'Fiery Red', 'Typhoon Silver'][h % 4], rto: rto[1] ? rto[1] + rto[2] : '',
  };
}

/** Reverse lookup: Vahan finds the RC by chassis no (or engine no) and returns the reg no with the rest. */
export function vahanByNumber(chassis: string, engine: string, owner: string, model: string, ev: boolean, endText: string, yearHint = 0): VahanRec {
  const key = (chassis || engine).replace(/\s/g, '').toUpperCase();
  const h = hash(key);
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const vinYear = chassis.length >= 10 ? +(Object.keys(YEAR_CODE).filter((y) => YEAR_CODE[+y] === chassis.charAt(9).toUpperCase())[0] || 0) : 0;
  // Telangana plates read TG for cars registered from 15 Mar 2024 (TS before); the year is close enough here
  const regYear = vinYear || yearHint || 2021 + (h % 4);
  const reg = (regYear >= 2024 ? 'TG' : 'TS') + String(1 + (h % 15)).padStart(2, '0') + ' ' + L[(h >>> 4) % L.length] + L[(h >>> 9) % L.length] + ' ' + digits(h >>> 3, 4);
  const r = vahanFor(reg, owner, model, ev, endText, '', regYear);
  return { ...r, chassis: chassis || r.chassis, engine: engine || r.engine };
}

/** A policy year starts the day after the previous one ends ("27 Nov" → "28 Nov 2025"). */
const startOf = (endText: string, year: number) => {
  const m = /^(\d{1,2})\s+([A-Z][a-z]{2})/.exec(endText.trim());
  if (!m) return '';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date(year, MON.indexOf(m[2]), +m[1] + 1);
  return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
};

const SLABS = [0, 20, 25, 35, 45, 50];
/**
 * What IIB returns, newest first: up to 5 policy years, or only the last one for a car under 2 years old.
 * `lastNcb` is the NCB we have on file for the latest policy, when known; the claim years are worked back from it
 * with the standard slabs (a drop to 0% means a claim the year before; a first policy that already had NCB means
 * it came from an earlier car). Unknown: no claims. `idvNow` is this year's IDV; earlier years were worth more.
 */
export function iibFor(reg: string, firstYear: number, insurer: string, endText: string, lastNcb: number | null, idvNow = 0, odOnly = false): IibRec {
  const h = hash('iib' + reg);
  const n = Math.max(1, 2026 - firstYear); // policy years so far, the latest ending this year
  const ncb: number[] = new Array(n).fill(0), claim: boolean[] = new Array(n).fill(false);
  if (lastNcb == null) { for (let i = 1; i < n; i++) ncb[i] = SLABS[Math.min(SLABS.indexOf(ncb[i - 1]) + 1, 5)]; }
  else {
    ncb[n - 1] = lastNcb;
    for (let i = n - 2; i >= 0; i--) {
      if (ncb[i + 1] > 0) ncb[i] = SLABS[Math.max(0, SLABS.indexOf(ncb[i + 1]) - 1)];
      else { claim[i] = true; ncb[i] = i === 0 ? 0 : 20; }
    }
  }
  const keep = n < 2 ? 1 : Math.min(5, n); // what IIB holds
  // TP: bought for 3 years with a new car (own-damage-only renewals keep it), else part of the same policy
  const tpNo = odOnly ? '3' + digits(h * 13 + 7, 11) : '';
  const all: IibPolicy[] = ncb.map((x, i) => {
    const odNo = '0' + digits(h + i * 7919, 10);
    const back = n - 1 - i; // years before the latest
    return {
      period: (firstYear + i) + '–' + String(firstYear + i + 1).slice(2), odInsurer: insurer, tpInsurer: insurer,
      odNo, tpNo: tpNo || odNo, idv: Math.round((idvNow || 500000) * (1 + 0.1 * (back + 1)) / 1000) * 1000,
      claims: claim[i] ? 1 : 0, ncb: x,
    };
  }).reverse();
  const policies = all.slice(0, keep);
  const p0 = policies[0];
  return {
    policies, ncbLast: p0.ncb, claimLast: p0.claims > 0, renewals: n - 1, insurer, polNo: p0.odNo, tpNo: p0.tpNo, tpInsurer: p0.tpInsurer,
    idvLast: p0.idv, starts: startOf(endText, 2025), ends: endText ? endText + ' 2026' : '', xfer: keep === n && ncb[0] > 0, capped: keep < n,
  };
}

/** Lookups made on this device, by customer name, so every screen shows the same fetched data. */
export const vahanOf = (ctx: MobileCtx, name: any): Lookup<VahanRec> | null => ((ctx.self.state.mVahan || {})[plain(name)] || null);
export const iibOf = (ctx: MobileCtx, name: any): Lookup<IibRec> | null => ((ctx.self.state.mIib || {})[plain(name)] || null);

export function runVahan(ctx: MobileCtx, name: any, make: () => VahanRec, done?: () => void) {
  const key = plain(name);
  const put = (x: Lookup<VahanRec>) => ctx.set({ mVahan: { ...(ctx.self.state.mVahan || {}), [key]: x } });
  put({ status: 'busy', at: '' });
  setTimeout(() => { put({ status: 'ok', at: NOW_AT, rec: make() }); if (done) done(); }, 1200);
}
export function runIib(ctx: MobileCtx, name: any, make: () => IibRec, done?: (r: IibRec) => void) {
  const key = plain(name);
  const put = (x: Lookup<IibRec>) => ctx.set({ mIib: { ...(ctx.self.state.mIib || {}), [key]: x } });
  put({ status: 'busy', at: '' });
  setTimeout(() => { const rec = make(); put({ status: 'ok', at: NOW_AT, rec }); if (done) done(rec); }, 1300);
}
