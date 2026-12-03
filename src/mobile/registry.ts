// Lookups against the two national registries, simulated for the demo with the fields the real services return.
// - Vahan (MoRTH / NIC): the RC record for a reg no: maker and model, fuel, chassis and engine (or motor) no,
//   cubic capacity, registration date, owner on the RC, hypothecation (loan), RC status, and the insurance it shows.
// - IIB (Insurance Information Bureau of India, set up by IRDAI): the motor policy and claim history for the vehicle,
//   which insurers use to check the NCB a customer declares.
// Real access goes through an insurer or a licensed API provider; swap these two functions for those calls.
import type { MobileCtx } from './logic';
import { plain } from './profile';

export interface VahanRec {
  model: string; fuel: string; chassis: string; engine: string; motor: boolean; cc: string; regDate: string; year: number;
  owner: string; financer: string; rcStatus: string; colour: string; insurer: string; insUpto: string;
}
export interface IibPolicy { period: string; insurer: string; polNo: string; ncb: number; claims: string }
export interface IibRec { policies: IibPolicy[]; ncbLast: number; claimLast: boolean; renewals: number; insurer: string; polNo: string; ends: string; xfer: boolean }
export interface Lookup<T> { status: 'busy' | 'ok'; at: string; rec?: T }

const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const digits = (h: number, n: number) => String(h % Math.pow(10, n)).padStart(n, '0');
const YEAR_CODE: Record<number, string> = { 2018: 'J', 2019: 'K', 2020: 'L', 2021: 'M', 2022: 'N', 2023: 'P', 2024: 'R', 2025: 'S', 2026: 'T' };
const NOW_AT = '1:24 pm';

/** What Vahan returns for this reg no. */
export function vahanFor(reg: string, owner: string, model: string, ev: boolean, endText: string, insurer: string, yearHint = 0): VahanRec {
  const h = hash(reg.replace(/\s/g, '').toUpperCase());
  const year = yearHint || 2021 + (h % 4); // known from the renewals done, else 2021–2024
  const m = model.trim();
  const VARIANT: Record<string, string> = { aura: 'Aura SX 1.2 MT', venue: 'Venue S 1.2 MT', exter: 'Exter SX 1.2 MT' }; // Vahan has the maker's full model name
  const variant = VARIANT[m.toLowerCase()] || m;
  // registered the day after the policy year turns (policies run from the purchase date)
  const em = /^(\d{1,2})\s+([A-Z][a-z]{2})/.exec(endText.trim());
  const day = em ? Math.min(28, +em[1] + 1) : 1 + (h % 27), mon = em ? em[2] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][(h >> 3) % 12];
  return {
    model: variant, fuel: ev ? 'Electric' : /diesel/i.test(m) ? 'Diesel' : 'Petrol', motor: ev,
    chassis: 'MALA851CL' + YEAR_CODE[year] + 'M' + digits(h, 6), engine: ev ? 'MT' + digits(h >> 2, 6) + 'E' : 'G4LA' + YEAR_CODE[year] + 'M' + digits(h >> 2, 6),
    cc: ev ? '—' : /diesel/i.test(m) ? '1,493 cc' : '1,197 cc', regDate: day + ' ' + mon + ' ' + year, year,
    owner, financer: h % 3 === 0 ? 'HDFC Bank' : 'None', rcStatus: 'Active', colour: ['Polar White', 'Titan Grey', 'Fiery Red', 'Typhoon Silver'][h % 4],
    insurer: insurer || 'Tata AIG', insUpto: endText ? endText + ' 2026' : '—',
  };
}

const SLABS = [0, 20, 25, 35, 45, 50];
/**
 * What IIB returns: one row per policy year, newest first. `lastNcb` is the NCB on the latest policy when known;
 * the history is worked back from it with the standard slabs (a drop to 0% means a claim the year before; a first
 * policy that already had NCB means it came from an earlier car). Unknown: no claims, NCB built up year by year.
 */
export function iibFor(reg: string, firstYear: number, insurer: string, endText: string, lastNcb: number | null): IibRec {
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
  const policies: IibPolicy[] = ncb.map((x, i) => ({
    period: (firstYear + i) + '–' + String(firstYear + i + 1).slice(2), insurer, polNo: '0' + digits(h + i * 7919, 10), ncb: x,
    claims: claim[i] ? '1 claim · ₹' + (14000 + (h % 9) * 1100).toLocaleString('en-IN') + ' · accident repair' : 'No claim',
  })).reverse();
  return { policies, ncbLast: policies[0].ncb, claimLast: false, renewals: n - 1, insurer, polNo: policies[0].polNo, ends: endText ? endText + ' 2026' : '', xfer: ncb[0] > 0 };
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
