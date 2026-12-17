// Payment pickups: a telecaller books one from the call outcome ("Agreed to renew" → "Collect from customer"),
// a field executive collects it at the customer's home or office in the service desk app (cheque photo, cash
// receipt or UPI reference), and the caller and the manager see each step. Who can be sent is an Admin setting
// (Team → Payment pickups). Sample version: pickups live in state until a backend exists.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';
import { DEMO_TODAY, fmtDate } from './added';
import { plain } from './profile';

export type PkMode = 'Cheque' | 'Cash' | 'UPI';
export type PkStatus = 'new' | 'collected' | 'failed' | 'cancelled';
export interface PkGot {
  mode: PkMode; amt: number; at: string; docs: string[];
  chqNo?: string; bank?: string; chqDate?: string; payee?: string; drawer?: string; signed?: boolean; // cheque
  ref?: string; // cash receipt no or UPI reference
  photo?: string; thumb?: string; issues?: string[];
}
export interface Pickup {
  id: string; k: number | null; name: string; car: string; owner: string; exec: string;
  day: string; slot: string; place: 'Home' | 'Office'; addr: string; meet: string;
  amt: number; ins: string; payee: string; mode: PkMode; docs: string[]; note: string; at: string;
  status: PkStatus;
  got?: PkGot;
  /** couldn't collect: why, and when the executive goes again (the pickup stays open) or not (status failed) */
  last?: { why: string; at: string; note?: string; from?: string };
  /** the executive says it was given to accounts (a time) */
  handed?: string;
  /** accounts has it: confirmed by a manager, never by the executive who carried it */
  recd?: { by: string; at: string };
  cancelled?: { by: string; at: string };
}

export const NOW_TEXT = '1:10 pm';
export const NOW_MIN = 13 * 60 + 10;
/** Time slots a field executive works in. `end` in minutes after midnight. */
export const SLOTS = [{ id: '10 am – 1 pm', end: 13 * 60 }, { id: '1 pm – 4 pm', end: 16 * 60 }, { id: '4 pm – 7 pm', end: 19 * 60 }];
export const DOCS = ['Signed proposal form', 'RC copy', 'PAN copy', 'Old policy copy'];
export const MODES: PkMode[] = ['Cheque', 'Cash', 'UPI'];

/** The name a premium cheque is written to: the insurance company, as banks need it in full. */
const PAYEE: Record<string, string> = {
  'Acko': 'Acko General Insurance Ltd', 'Bajaj General': 'Bajaj General Insurance Ltd', 'Cholamandalam': 'Cholamandalam MS General Insurance Co Ltd',
  'Digit': 'Go Digit General Insurance Ltd', 'HDFC ERGO': 'HDFC ERGO General Insurance Co Ltd', 'ICICI Lombard': 'ICICI Lombard General Insurance Co Ltd',
  'IFFCO Tokio': 'IFFCO Tokio General Insurance Co Ltd', 'IndusInd General': 'IndusInd General Insurance Co Ltd', 'National Insurance': 'National Insurance Co Ltd',
  'New India': 'The New India Assurance Co Ltd', 'New India Assurance': 'The New India Assurance Co Ltd', 'Generali Central': 'Generali Central Insurance Co Ltd', 'Oriental Insurance': 'The Oriental Insurance Co Ltd', 'Royal Sundaram': 'Royal Sundaram General Insurance Co Ltd',
  'SBI General': 'SBI General Insurance Co Ltd', 'Tata AIG': 'Tata AIG General Insurance Co Ltd', 'United India': 'United India Insurance Co Ltd',
};
export const payeeOf = (ins: string) => PAYEE[ins] || (ins ? ins + ' (full name as on the quote)' : '');

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
export const dayIso = (n: number) => addDays(DEMO_TODAY, n);
/** "Today", "Tomorrow" or "Tue 10 Nov". */
export function dayText(iso: string): string {
  if (iso === DEMO_TODAY) return 'Today';
  if (iso === dayIso(1)) return 'Tomorrow';
  if (iso === dayIso(-1)) return 'Yesterday';
  const d = new Date(iso + 'T00:00:00Z');
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ' ' + fmtDate(iso).replace(/ 2026$/, '');
}
export const whenText = (p: { day: string; slot: string }) => dayText(p.day) + ', ' + p.slot;
/** The slot has passed (today) or the day has. */
export const slotGone = (day: string, slot: string) => day < DEMO_TODAY || (day === DEMO_TODAY && (SLOTS.filter((x) => x.id === slot)[0] || { end: 0 }).end <= NOW_MIN);
export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

// Today in the sample: Prakash has three pickups (one done this morning, one tried), Gopi one tomorrow.
const SEED: Pickup[] = [
  { id: 'PU-3102', k: null, name: 'Abdul Rahman', car: 'Venue SX · TS09 EP 7781', owner: 'Meghana', exec: 'Prakash', day: dayIso(0), slot: '10 am – 1 pm', place: 'Office', addr: 'Abdul Rahman & Co, 2nd floor, Paigah Plaza, Basheer Bagh, Hyderabad 500063', meet: 'Abdul Rahman',
    amt: 17960, ins: 'Tata AIG', payee: payeeOf('Tata AIG'), mode: 'Cheque', docs: ['Signed proposal form'], note: '', at: 'Yesterday 5:40 pm', status: 'collected',
    got: { mode: 'Cheque', amt: 17960, at: '11:20 am', docs: ['Signed proposal form'], chqNo: '004518', bank: 'HDFC Bank, Basheer Bagh', chqDate: dayIso(0), payee: payeeOf('Tata AIG'), drawer: 'Abdul Rahman', signed: true, photo: 'cheque-004518.jpg' } },
  { id: 'PU-3104', k: null, name: 'Deepika Reddy', car: 'Grand i10 Nios · TS10 EJ 2145', owner: 'Harsha', exec: 'Prakash', day: dayIso(2), slot: '10 am – 1 pm', place: 'Home', addr: 'H.No 4-7-112, Street 3, Habsiguda, Hyderabad 500007', meet: 'Deepika Reddy',
    amt: 9870, ins: 'Digit', payee: payeeOf('Digit'), mode: 'Cash', docs: ['PAN copy'], note: 'Call 10 minutes before. Gate is on the lane behind the temple.', at: 'Yesterday 12:15 pm', status: 'new',
    last: { why: 'Not at home', at: '12:05 pm', note: 'House locked. Her husband said she is out of town till Monday.', from: 'Today, 10 am – 1 pm' } },
  { id: 'PU-3106', k: null, name: 'Srinivas Rao', car: 'Creta SX(O) · TS08 FK 6612', owner: 'Meghana', exec: 'Prakash', day: dayIso(0), slot: '1 pm – 4 pm', place: 'Office', addr: 'Cyber Towers, 4th floor, Hitec City, Hyderabad 500081', meet: 'Srinivas Rao (ask at reception)',
    amt: 28640, ins: 'HDFC ERGO', payee: payeeOf('HDFC ERGO'), mode: 'Cheque', docs: ['Signed proposal form', 'Old policy copy'], note: 'Free after his 2:30 pm meeting.', at: 'Today 10:05 am', status: 'new' },
  { id: 'PU-3107', k: null, name: 'Lakshmi Prasanna', car: 'i20 Asta · TS07 GM 3390', owner: 'Harsha', exec: 'Prakash', day: dayIso(0), slot: '4 pm – 7 pm', place: 'Home', addr: 'Flat 302, Sai Residency, KPHB Phase 3, Kukatpally, Hyderabad 500072', meet: 'Lakshmi Prasanna',
    amt: 14220, ins: 'ICICI Lombard', payee: payeeOf('ICICI Lombard'), mode: 'Cash', docs: ['PAN copy'], note: '', at: 'Today 11:30 am', status: 'new' },
  { id: 'PU-3108', k: null, name: 'Prasad Varma', car: 'Alcazar Platinum · TS09 FQ 8810', owner: 'Meghana', exec: 'Gopi', day: dayIso(1), slot: '10 am – 1 pm', place: 'Office', addr: 'Varma Pharma, Plot 41, IDA Uppal, Hyderabad 500039', meet: 'Accounts, ground floor',
    amt: 36450, ins: 'Bajaj General', payee: payeeOf('Bajaj General'), mode: 'Cheque', docs: ['Signed proposal form', 'RC copy'], note: '', at: 'Today 12:40 pm', status: 'new' },
];

/** Every pickup: the sample ones as changed, plus the ones booked in this session (newest first). */
export function pickupsOf(ctx: MobileCtx): Pickup[] {
  const made: Pickup[] = ctx.self.state.pkList || [];
  const ids: Record<string, boolean> = {};
  made.forEach((p) => { ids[p.id] = true; });
  return made.concat(SEED.filter((p) => !ids[p.id]));
}
export function savePickup(ctx: MobileCtx, p: Pickup, more?: any) {
  const made: Pickup[] = (ctx.self.state.pkList || []).filter((x: Pickup) => x.id !== p.id);
  ctx.set({ pkList: [p].concat(made), ...(more || {}) });
}
/** The open or latest pickup for a board lead (by index, or by customer name for leads made elsewhere). */
export function pickupFor(ctx: MobileCtx, k: number | null, name?: string): Pickup | null {
  const all = pickupsOf(ctx).filter((p) => p.status !== 'cancelled' && ((k != null && p.k === k) || (k == null && name && plain(p.name) === plain(name))));
  return all[0] || null;
}
/** Who can be sent: active people with Admin → Team → Payment pickups on. */
export const execsOf = (v: any): string[] => ((v.svc && v.svc.staff) || []).slice();

/** One line about a pickup for a caller's card or history. */
export function pkLine(p: Pickup): string {
  if (p.status === 'collected' && p.got) return (p.got.mode === 'Cheque' ? 'Cheque collected' : p.got.mode === 'Cash' ? 'Cash collected' : 'UPI payment collected') + ' · ' + inr(p.got.amt) + ' · ' + p.exec + ' ' + p.got.at;
  if (p.status === 'failed') return 'Pickup failed · ' + (p.last ? p.last.why : '') + ' · ' + p.exec;
  if (p.last) return 'Pickup moved to ' + whenText(p).replace('Today, ', 'today ') + ' · ' + p.last.why;
  return 'Pickup ' + whenText(p).replace('Today, ', 'today ').replace('Tomorrow, ', 'tomorrow ') + ' · ' + p.exec;
}
/** Tag text for cards. */
export function pkTag(p: Pickup): { label: string; cls: string } {
  if (p.status === 'collected' && p.got) return { label: p.got.mode === 'Cheque' ? 'Cheque collected' : 'Payment collected', cls: '-green' };
  if (p.status === 'failed') return { label: 'Pickup failed', cls: '-magenta' };
  return { label: p.day === DEMO_TODAY ? 'Pickup today' : 'Pickup ' + dayText(p.day).toLowerCase(), cls: '-purple' };
}

/** A sample cheque read: the figures the AI would read from the photo (MICR line, date, amount, payee). */
export function readCheque(p: Pickup, n: number): Required<Pick<PkGot, 'chqNo' | 'bank' | 'chqDate' | 'payee' | 'drawer'>> & { amt: number } {
  const banks = ['State Bank of India, KPHB Colony', 'HDFC Bank, Kukatpally', 'ICICI Bank, Hitec City', 'Axis Bank, Ameerpet'];
  return { chqNo: String(204100 + ((p.amt + n * 37) % 899)).padStart(6, '0'), bank: banks[(p.amt + n) % banks.length], chqDate: DEMO_TODAY, payee: p.payee, drawer: plain(p.name), amt: p.amt };
}
