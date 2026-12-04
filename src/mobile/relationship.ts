// Relationship history: everything the customer has done with the dealership, across sales, service and
// insurance, newest first. One timeline, filterable by kind, with a summary on top.
// SAMPLE DATA until the dealer system (sales DMS, workshop, insurance desk) provides it. Indexed like the board's leads.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MobileCtx } from './logic';

export type RelKind = 'sales' | 'service' | 'ins';
interface Ev { d: string; kind: RelKind; t: string; sub: string; amt?: number; by?: string; tag?: 'us' | 'ext' | 'claim' | 'new' }

const SHOW = 'Kukatpally showroom', WS = 'Kukatpally workshop';
const s = (d: string, t: string, sub: string, amt: number, by: string): Ev => ({ d, kind: 'service', t, sub, amt, by });

const DATA: Ev[][] = [
  [ // 0 Priya Sharma: Venue (Nov 2024) and i20 (Dec 2024), both bought elsewhere; services and renews the Venue with us
    s('28 Oct 2026', 'Periodic service · Venue', '30,140 km · brake pads replaced', 7820, 'Naveen'),
    s('14 Jun 2026', 'Periodic service · i20', '21,600 km', 6150, 'Naveen'),
    { d: '11 May 2026', kind: 'sales', t: 'Accessories · Venue', sub: 'Dash cam, seat covers · ' + SHOW, amt: 14200, by: 'Praveen' },
    s('9 Feb 2026', 'Accident repair · Venue', '19,600 km · rear bumper repaint, paid by customer to keep NCB', 9800, 'Naveen'),
    { d: '2 Dec 2025', kind: 'ins', t: 'i20 renewed elsewhere', sub: 'HDFC ERGO · bought online', tag: 'ext' },
    { d: '20 Nov 2025', kind: 'ins', t: 'Renewed with us · Bajaj Allianz', sub: 'Venue · OD only', amt: 23400, by: 'Anitha', tag: 'us' },
    { d: '21 Nov 2024', kind: 'ins', t: 'New car policy · Bajaj Allianz', sub: 'Venue · from the selling dealer · 1 year OD + 3 years TP', tag: 'ext' },
  ],
  [ // 1 Mohammed Irfan: bought the Verna here last year
    s('2 Sep 2026', 'Free service (2nd)', '9,400 km', 0, 'Imran'),
    { d: '26 Nov 2025', kind: 'ins', t: 'New car policy · SBI General', sub: 'Sold with the car · 1 year OD + 3 years TP', amt: 41200, by: 'Ravi', tag: 'new' },
    { d: '26 Nov 2025', kind: 'sales', t: 'Extended warranty', sub: '2 more years · Verna SX', amt: 18500, by: 'Praveen' },
    { d: '26 Nov 2025', kind: 'sales', t: 'Bought Verna SX', sub: SHOW + ' · exchanged an old i10', amt: 1305000, by: 'Praveen' },
  ],
  [ // 2 Sunita Rao
    s('18 Mar 2026', 'Periodic service', '38,400 km · battery replaced', 8960, 'Naveen'),
    { d: '31 Oct 2025', kind: 'ins', t: 'Renewed with us · Tata AIG', sub: 'Comprehensive', amt: 15600, by: 'Anitha', tag: 'us' },
    s('21 Sep 2025', 'Periodic service', '34,200 km', 6480, 'Naveen'),
    { d: '2 Nov 2024', kind: 'ins', t: 'Renewed with us · Tata AIG', sub: 'Comprehensive', amt: 16500, by: 'Kiran', tag: 'us' },
    { d: '1 Nov 2023', kind: 'ins', t: 'Renewed elsewhere · ICICI Lombard', sub: 'Went with a cheaper quote that year', tag: 'ext' },
    { d: '2 Nov 2022', kind: 'ins', t: 'Renewed with us · Tata AIG', sub: 'Comprehensive', amt: 18900, by: 'Kiran', tag: 'us' },
    { d: '5 Nov 2021', kind: 'sales', t: 'Bought Venue SX', sub: SHOW, amt: 1090000, by: 'Sneha' },
  ],
  [ // 3 Ramesh Kumar
    s('12 Oct 2026', 'Periodic service', '52,300 km · clutch plate, 4 tyres advised', 11240, 'Naveen'),
    s('3 Apr 2026', 'Running repair', '46,900 km · AC gas top-up', 3150, 'Imran'),
    { d: '6 Nov 2025', kind: 'ins', t: 'Renewed with us · ICICI Lombard', sub: 'Comprehensive', amt: 20550, by: 'Anitha', tag: 'us' },
    s('16 Oct 2025', 'Periodic service', '41,200 km', 9870, 'Naveen'),
    { d: '3 Nov 2024', kind: 'ins', t: 'Renewed with us · ICICI Lombard', sub: 'Comprehensive', amt: 21900, by: 'Kiran', tag: 'us' },
    { d: '18 Jun 2022', kind: 'ins', t: 'Claim · ICICI Lombard', sub: 'Front bumper, headlamp · ₹32,400 approved', tag: 'claim' },
    s('18 Jun 2022', 'Accident repair', '9,800 km · front bumper, headlamp, claim repair', 4600, 'Naveen'),
    { d: '8 Jan 2022', kind: 'sales', t: 'Accessories', sub: 'Sunroof visor, body cover', amt: 6800, by: 'Praveen' },
    { d: '15 Nov 2021', kind: 'sales', t: 'Bought Creta SX Diesel', sub: SHOW, amt: 1640000, by: 'Sneha' },
  ],
  [ // 4 Suresh Babu: two cars bought here
    s('30 Aug 2026', 'Periodic service · Tucson', '76,600 km', 12400, 'Imran'),
    { d: '1 Nov 2025', kind: 'ins', t: 'Renewed with us · HDFC ERGO', sub: 'Tucson · Comprehensive', amt: 33600, by: 'Anitha', tag: 'us' },
    { d: '30 Oct 2024', kind: 'ins', t: 'Renewed with us · HDFC ERGO', sub: 'Tucson · Comprehensive', amt: 35900, by: 'Anitha', tag: 'us' },
    { d: '19 Mar 2024', kind: 'ins', t: 'Claim · HDFC ERGO', sub: 'Tucson · cashless · front fender · ₹61,000 approved · NCB protect kept the NCB', tag: 'claim' },
    { d: '15 Jun 2023', kind: 'sales', t: 'Bought Creta SX for his son', sub: SHOW + ' · second car', amt: 1510000, by: 'Sneha' },
    { d: '16 Nov 2019', kind: 'sales', t: 'Bought Tucson', sub: SHOW, amt: 2697000, by: 'Praveen' },
  ],
  [ // 5 Arjun Reddy: win-back, bought and services elsewhere
    { d: '9 Nov 2025', kind: 'ins', t: 'Renewed elsewhere · Acko', sub: 'Bought online, about ₹900 cheaper', tag: 'ext' },
    { d: '7 Nov 2024', kind: 'ins', t: 'Renewed with us · New India', sub: 'Comprehensive', amt: 17800, by: 'Kiran', tag: 'us' },
    { d: '5 Nov 2023', kind: 'ins', t: 'Renewed with us · New India', sub: 'Comprehensive', amt: 18300, by: 'Kiran', tag: 'us' },
  ],
  [ // 6 Kavya Nair
    s('7 Nov 2026', 'Periodic service', '10,050 km · asked about renewal at the desk', 4980, 'Naveen'),
    { d: '11 May 2026', kind: 'sales', t: 'Accessories', sub: 'Seat covers, mats', amt: 8500, by: 'Praveen' },
    { d: '14 Mar 2026', kind: 'ins', t: 'Claim · Cholamandalam', sub: 'Windshield glass · NCB unaffected · ₹6,200', tag: 'claim' },
    s('14 Mar 2026', 'Glass replacement', '3,900 km · windshield, claim repair', 1000, 'Imran'),
    { d: '7 Dec 2025', kind: 'ins', t: 'New car policy · Cholamandalam', sub: 'Sold with the car · 1 year OD + 3 years TP', amt: 24600, by: 'Anitha', tag: 'new' },
    { d: '7 Dec 2025', kind: 'sales', t: 'Bought Exter SX', sub: SHOW, amt: 810000, by: 'Sneha' },
  ],
  [ // 7 Venkat Swamy
    s('19 Jul 2026', 'Periodic service', '22,800 km', 7260, 'Imran'),
    { d: '20 Nov 2025', kind: 'ins', t: 'Renewed with us · ICICI Lombard', sub: 'OD only', amt: 21400, by: 'Harsha', tag: 'us' },
    { d: '2 Dec 2024', kind: 'ins', t: 'New car policy · ICICI Lombard', sub: 'Sold with the car · 1 year OD + 3 years TP', amt: 31800, by: 'Ravi', tag: 'new' },
    { d: '2 Dec 2024', kind: 'sales', t: 'Bought Creta EX', sub: SHOW, amt: 1290000, by: 'Praveen' },
  ],
  [ // 8 Fatima Begum: bought elsewhere, came through service
    s('4 Nov 2026', 'Periodic service', '33,700 km · renewal lead raised from this visit', 8110, 'Naveen'),
    { d: '6 Jan 2026', kind: 'ins', t: 'Claim · New India', sub: 'Windshield glass · NCB unaffected · ₹14,200 approved', tag: 'claim' },
    s('6 Jan 2026', 'Accident repair', '18,300 km · windshield, claim repair', 18900, 'Naveen'),
    { d: '15 Nov 2025', kind: 'ins', t: 'Renewed elsewhere · New India', sub: 'OD only', tag: 'ext' },
    { d: '28 Nov 2024', kind: 'ins', t: 'New car policy · Digit', sub: 'From the selling dealer · 1 year OD + 3 years TP', tag: 'ext' },
  ],
  [ // 9 Rahul Verma: bought the Creta Electric here last year
    s('25 Sep 2026', 'Periodic service', '14,200 km · EV check, software update', 2900, 'Imran'),
    { d: '23 Nov 2025', kind: 'ins', t: 'New car policy · Bajaj Allianz', sub: 'Sold with the car · 1 year OD + 3 years TP', amt: 62000, by: 'Meghana', tag: 'new' },
    { d: '23 Nov 2025', kind: 'sales', t: 'Bought Creta Electric', sub: SHOW, amt: 2210000, by: 'Sneha' },
  ],
  [ // 10 Lakshmi Devi: lost last year
    { d: '16 Nov 2025', kind: 'ins', t: 'Renewed elsewhere · Digit', sub: 'Lost to a cheaper online quote', tag: 'ext' },
    { d: '10 Dec 2024', ...{ kind: 'service' as const, t: 'Periodic service', sub: '27,000 km · last visit to us', amt: 5700, by: 'Naveen' } },
    { d: '14 Nov 2024', kind: 'ins', t: 'Renewed with us · Digit', sub: 'Comprehensive', amt: 11200, by: 'Kiran', tag: 'us' },
    { d: '12 Nov 2023', kind: 'ins', t: 'Renewed with us · New India', sub: 'Comprehensive', amt: 11900, by: 'Kiran', tag: 'us' },
    { d: '4 Dec 2022', kind: 'sales', t: 'Bought Grand i10 Nios Magna CNG', sub: SHOW, amt: 730000, by: 'Sneha' },
  ],
  [], // 11 Anjali Gupta: from other data, no record with us
];
void WS;

const MON: Record<string, number> = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const key = (d: string) => { const [dd, mm, yy] = d.split(' '); return +yy * 10000 + (MON[mm] || 0) * 100 + +dd; };
export const rupees = (n: number) => n >= 100000 ? '₹' + (n / 100000).toFixed(n >= 1000000 ? 1 : 2).replace(/\.?0+$/, '') + ' L' : '₹' + n.toLocaleString('en-IN');

/** How many entries the timeline has for one lead. */
export const relCount = (k: number) => (DATA[k] || []).length;

const LABEL: Record<RelKind, string> = { sales: 'Sales', service: 'Service', ins: 'Insurance' };
const TAG: Record<string, [string, string]> = { us: ['With us', '-us'], ext: ['Elsewhere', '-ext'], claim: ['Claim', '-claim'], new: ['With the car', '-us'] };

/** m.rel.*: the summary strip and the timeline. */
export default function (v: any, ctx: MobileCtx): any {
  const st = ctx.self.state, k: number = st.sel;
  const all = (DATA[k] || []).slice().sort((a, b) => key(b.d) - key(a.d));
  const f: 'all' | RelKind = st.mRelF && st.mRelF.k === k ? st.mRelF.f : 'all';
  const n = (x: RelKind) => all.filter((e) => e.kind === x).length;
  const spent = all.reduce((t, e) => t + (e.amt || 0), 0);
  const first = all.length ? all[all.length - 1].d.split(' ')[2] : '';
  const cars = all.filter((e) => e.kind === 'sales' && /^Bought /.test(e.t)).length;
  const insUs = all.filter((e) => e.kind === 'ins' && (e.tag === 'us' || e.tag === 'new')).length;
  const insExt = all.filter((e) => e.kind === 'ins' && e.tag === 'ext').length;
  const claims = all.filter((e) => e.tag === 'claim').length;
  const go = (x: 'all' | RelKind) => () => ctx.set({ mRelF: { k, f: x }, ...(ctx.self.__alt ? { mTab: 'hist', mHistSeg: 'rel' } : { rec: 'rel' }) });

  const shown = all.filter((e) => f === 'all' || e.kind === f);
  let lastY = '';
  const items = shown.map((e, i) => {
    const y = e.d.split(' ')[2], head = y !== lastY; lastY = y;
    const tg = e.tag ? TAG[e.tag] : null;
    return {
      key: k + ':' + i, year: y, newYear: head, kind: e.kind, cls: '-' + e.kind, kindLabel: LABEL[e.kind],
      date: e.d.split(' ').slice(0, 2).join(' '), t: e.t, sub: e.sub, line: [e.sub, e.by ? (e.kind === 'ins' ? 'by ' : '') + e.by : ''].filter(Boolean).join(' · '),
      amt: e.amt ? rupees(e.amt) : (e.amt === 0 ? 'Free' : ''), hasAmt: e.amt != null,
      by: e.by ? (e.kind === 'ins' ? 'by ' : '') + e.by : '', hasBy: !!e.by,
      tag: tg ? tg[0] : '', tagCls: tg ? tg[1] : '', hasTag: !!tg,
    };
  });
  const pill = (id: 'all' | RelKind, label: string, cnt: number) => ({ id, label, n: String(cnt), on: f === id ? 'true' : 'false', pick: go(id) });
  const facts: string[] = [];
  if (cars) facts.push(cars + (cars === 1 ? ' car' : ' cars') + ' bought here');
  if (n('service')) facts.push(n('service') + (n('service') === 1 ? ' service visit' : ' service visits'));
  if (insUs) facts.push(insUs + (insUs === 1 ? ' policy' : ' policies') + ' with us' + (insExt ? ', ' + insExt + ' elsewhere' : ''));
  else if (insExt) facts.push(insExt + ' renewed elsewhere');
  if (claims) facts.push(claims + (claims === 1 ? ' claim' : ' claims'));
  void v;
  return {
    has: all.length > 0, none: all.length === 0,
    since: first ? 'With us since ' + first : 'New to us',
    spent: spent ? rupees(spent) + ' spent' : '',
    hasSpent: spent > 0,
    facts: facts.join(' · ') || 'No sales, service or insurance with us yet.',
    // the strip: one tile per kind, tapping opens the timeline filtered to it
    tiles: [
      { id: 'sales', label: 'Sales', v: cars ? cars + (cars === 1 ? ' car' : ' cars') : (n('sales') ? n('sales') + ' bought' : 'None'), cls: '-sales', pick: go('sales') },
      { id: 'service', label: 'Service', v: n('service') ? n('service') + (n('service') === 1 ? ' visit' : ' visits') : 'None', cls: '-service', pick: go('service') },
      { id: 'ins', label: 'Insurance', v: insUs ? insUs + ' with us' : (insExt ? 'Elsewhere' : 'None'), cls: '-ins', pick: go('ins') },
    ],
    pills: [pill('all', 'All', all.length), pill('sales', 'Sales', n('sales')), pill('service', 'Service', n('service')), pill('ins', 'Insurance', n('ins'))],
    items, hasItems: items.length > 0, emptyKind: all.length > 0 && items.length === 0,
    openAll: go('all'),
    src: 'Sample data from the showroom, workshop and insurance desk.',
  };
}
