// Sample dealership. Dates are set relative to "now" so the queue always has work in it.
import type { Call, CallOutcome, Customer, Lead, LeadSource, LeadStatus, Policy, Quote, Vehicle } from '../domain/types';
import { allocateLead } from '../rules/allocation';
import { addDays, dateIn } from '../rules/time';
import type { Db, MockUser } from './store';

const MIN = 60_000;
const DAYMS = 86_400_000;

interface SeedLead {
  name: string; mobile: string; lang: string; model: string; reg: string; ev?: boolean;
  source: LeadSource; status: LeadStatus; expIn: number;
  ren?: number; // the renewal now due (1 = first renewal), so the car was bought `ren` years before this policy ends
  insurer: string; type: Policy['policyType']; premium: number | null; idv: number | null; ncb: number | null;
  by?: string; byYear?: number; first?: boolean; // who renewed or issued it before
  why: string; nextMin: number | null; promised?: boolean; aiQ?: number; // aiQ = minutes ago the AI qualified it
  dnc?: boolean;
  quotes?: [string, number | null, 'live' | 'manual', number?][]; // insurer, premium, kind, link valid for minutes
  calls?: [number, 'me' | 'ai', boolean, CallOutcome, string][]; // minutes ago, by, connected, outcome, note
}

// Mobiles match the board's sample leads. Plates registered in Telangana from 15 Mar 2024 read TG, older ones TS.
const LEADS: SeedLead[] = [
  { name: 'Priya Sharma', mobile: '9848012345', lang: 'Hindi', model: 'Venue S(O)', reg: 'TG08 GH 1123', source: 'renewal_from_service', status: 'callback', expIn: 12, ren: 2, insurer: 'Bajaj Allianz', type: 'OD only', premium: 11600, idv: 800000, ncb: 20, by: 'Anitha', byYear: 1, why: 'Callback promised · asked if zero dep is worth it', nextMin: -10, promised: true, quotes: [['Cholamandalam', 10150, 'live', 30], ['IndusInd General', 10640, 'manual']], calls: [[30, 'me', true, 'call_later', 'Picked up, asked for a call in 20 minutes'], [1460, 'me', false, 'no_answer', '']] },
  { name: 'Mohammed Irfan', mobile: '9885523901', lang: 'Hindi', model: 'Verna SX', reg: 'TG08 JQ 9012', source: 'renewal_from_sales', status: 'hot', expIn: 17, ren: 1, insurer: 'SBI General', type: 'OD only', premium: 41200, idv: 1240000, ncb: 0, first: true, why: 'Agreed to renew · payment link opened, not paid', nextMin: -35, quotes: [['Cholamandalam', 24600, 'live', 45], ['SBI General', 25100, 'manual']], calls: [[75, 'me', true, 'agreed', 'Agreed to renew · payment link sent'], [1500, 'me', true, 'deciding', 'Heard quote · will confirm']] },
  { name: 'Sunita Rao', mobile: '9440117788', lang: 'English', model: 'Venue SX', reg: 'TS10 GA 7781', source: 'own_renewal', status: 'not_connected', expIn: -4, ren: 5, insurer: 'Tata AIG', type: 'OD+TP', premium: 15600, idv: 655000, ncb: 45, by: 'Anitha', byYear: 1, why: 'Expired 4 days ago · no cover now · inspection needed', nextMin: -120, quotes: [['Cholamandalam', 14800, 'live']], calls: [[100, 'me', false, 'no_answer', ''], [1300, 'me', false, 'no_answer', '']] },
  { name: 'Ramesh Kumar', mobile: '9949452177', lang: 'Telugu', model: 'Creta SX Diesel', reg: 'TS09 EX 4521', source: 'own_renewal', status: 'not_connected', expIn: 6, ren: 5, insurer: 'ICICI Lombard', type: 'OD+TP', premium: 20550, idv: 910000, ncb: 35, by: 'Anitha', byYear: 1, why: 'Ends in 6 days · answers after 3 pm', nextMin: 120, quotes: [['Cholamandalam', 18450, 'live', 40], ['ICICI Lombard', 18920, 'manual']], calls: [[90, 'ai', false, 'no_answer', ''], [1500, 'ai', false, 'no_answer', ''], [4300, 'ai', false, 'no_answer', '']] },
  { name: 'Suresh Babu', mobile: '9701034521', lang: 'Telugu', model: 'Tucson', reg: 'TS09 SB 1010', source: 'own_renewal', status: 'hot', expIn: 7, ren: 7, insurer: 'HDFC ERGO', type: 'OD+TP', premium: 33600, idv: 1290000, ncb: 50, by: 'Anitha', byYear: 1, why: 'Agreed · said he will pay today', nextMin: 150, quotes: [['Cholamandalam', 31200, 'live', 60], ['HDFC ERGO', 31900, 'manual']], calls: [[50, 'me', true, 'agreed', 'Agreed · will pay today'], [1400, 'me', true, 'deciding', 'Heard quote · asked for 5% off']] },
  { name: 'Arjun Reddy', mobile: '9390211067', lang: 'Telugu', model: 'i20 Asta', reg: 'TS07 HK 2210', source: 'winback', status: 'callback', expIn: 21, ren: 5, insurer: 'Acko', type: 'OD+TP', premium: 16900, idv: 560000, ncb: 45, why: 'Renewed online last year · price is his main concern', nextMin: -3 * 1440, promised: true, calls: [[200, 'ai', false, 'no_answer', ''], [4 * 1440, 'me', true, 'call_later', 'Picked up · asked for a call the next day']] },
  { name: 'Kavya Nair', mobile: '8008845613', lang: 'Malayalam', model: 'Exter SX', reg: 'TG09 FB 3301', source: 'own_renewal', status: 'not_connected', expIn: 28, ren: 1, insurer: 'Cholamandalam', type: 'OD only', premium: 24600, idv: 770000, ncb: 0, by: 'Anitha', byYear: 1, first: true, why: 'AI reached her · wants to renew · own damage only', nextMin: 190, aiQ: 8, quotes: [['Cholamandalam', 9850, 'live', 40], ['IndusInd General', 10340, 'manual'], ['HDFC ERGO', null, 'manual']], calls: [[8, 'ai', true, 'agreed', 'Interested · wants to renew'], [60, 'me', false, 'no_answer', ''], [1470, 'me', false, 'no_answer', '']] },
  { name: 'Venkat Swamy', mobile: '9866377420', lang: 'Telugu', model: 'Creta EX', reg: 'TG11 MK 4410', source: 'renewal_from_sales', status: 'follow_up', expIn: 23, ren: 2, insurer: 'ICICI Lombard', type: 'OD only', premium: 21400, idv: 990000, ncb: 20, by: 'Harsha', byYear: 1, why: 'Heard the quote · comparing with another dealer', nextMin: -5 * 1440, quotes: [['Cholamandalam', 19900, 'live']], calls: [[240, 'ai', false, 'no_answer', ''], [5 * 1440 + 200, 'me', true, 'deciding', 'Heard quote · comparing with another dealer']] },
  { name: 'Fatima Begum', mobile: '9121558833', lang: 'Hindi', model: 'Venue', reg: 'TG13 FB 5521', source: 'renewal_from_service', status: 'callback', expIn: 19, ren: 2, insurer: 'New India', type: 'OD only', premium: 17100, idv: 860000, ncb: 20, why: 'Was driving · asked for a call later today', nextMin: 230, promised: true, calls: [[20, 'me', true, 'call_later', 'Picked up · asked for a call later']] },
  { name: 'Rahul Verma', mobile: '9849120045', lang: 'Hindi', model: 'Creta Electric', reg: 'TG09 RV 7720', ev: true, source: 'own_renewal', status: 'follow_up', expIn: 14, ren: 1, insurer: 'Bajaj Allianz', type: 'OD only', premium: 62000, idv: 2100000, ncb: 0, by: 'Meghana', byYear: 1, first: true, why: 'Heard the quote · discussing with family', nextMin: 1200, quotes: [['Cholamandalam', 31400, 'live']], calls: [[1260, 'me', true, 'deciding', 'Heard quote · discussing with family'], [8600, 'me', false, 'no_answer', '']] },
  { name: 'Lakshmi Devi', mobile: '9703365218', lang: 'Telugu', model: 'Grand i10 Nios', reg: 'TS12 LD 0921', source: 'own_lost', status: 'not_contacted', expIn: 25, ren: 4, insurer: 'Digit', type: 'OD+TP', premium: 9400, idv: 510000, ncb: 35, by: 'Kiran', byYear: 2, why: 'Lost to Digit online last year · send the welcome-back offer', nextMin: 1300, dnc: true },
  { name: 'Anjali Gupta', mobile: '9000718264', lang: 'Hindi', model: 'Aura', reg: 'TS05 AG 3381', source: 'other_data', status: 'not_contacted', expIn: 31, ren: 3, insurer: 'Not known', type: 'OD+TP', premium: null, idv: null, ncb: null, why: 'No earlier policy found · ask the insurer and end date', nextMin: 1380 },
];

const SLABS = [0, 20, 25, 35, 45, 50];
/** The 10th character of a Hyundai chassis no (VIN) is the model year. */
const VIN_YEAR: Record<number, string> = { 2015: 'F', 2016: 'G', 2017: 'H', 2018: 'J', 2019: 'K', 2020: 'L', 2021: 'M', 2022: 'N', 2023: 'P', 2024: 'R', 2025: 'S', 2026: 'T', 2027: 'V', 2028: 'W', 2029: 'X', 2030: 'Y' };
/** Hyundai engine family: 1.2 Kappa petrol G4LA, 1.5 MPi petrol G4FL, 1.5 CRDi diesel D4FE, 2.0 CRDi diesel D4HA. */
const engineCode = (model: string) => (/tucson/i.test(model) ? 'D4HA' : /diesel/i.test(model) ? 'D4FE' : /creta|verna/i.test(model) ? 'G4FL' : 'G4LA');
/** Same day n years on ('2024-02-29' + 1 → '2025-02-28'). */
const addYears = (date: string, n: number) => { const d = String(Number(date.slice(0, 4)) + n) + date.slice(4); return isNaN(Date.parse(d + 'T00:00:00Z')) ? d.slice(0, 8) + '28' : d; };
/** Filler cars: rough ex-showroom price by model, for an IDV that fits the car. */
const PRICE: Record<string, number> = { 'i20 Sportz': 820000, 'Venue S': 960000, 'Creta E': 1150000, 'Aura SX': 780000, 'Verna S': 1250000, 'Exter S': 720000, 'Grand i10 Nios': 700000 };
const DEPRECIATION = [0.95, 0.8, 0.7, 0.6, 0.5, 0.5]; // IDV share of the price by the car's age in years (IRDAI schedule)

const FIRST = ['Aditya', 'Bhavana', 'Chaitanya', 'Deepika', 'Farhan', 'Gayatri', 'Harish', 'Indira', 'Jagadish', 'Keerthi', 'Lokesh', 'Manasa', 'Naveen', 'Pallavi', 'Rajesh', 'Swathi', 'Tarun', 'Uma', 'Vamsi', 'Yamini'];
const LAST = ['Reddy', 'Rao', 'Naidu', 'Sharma', 'Khan', 'Iyer', 'Goud', 'Varma', 'Patel', 'Das'];
const MODELS = ['i20 Sportz', 'Venue S', 'Creta E', 'Aura SX', 'Verna S', 'Exter S', 'Grand i10 Nios'];
const INSURERS = ['Cholamandalam', 'ICICI Lombard', 'HDFC ERGO', 'Tata AIG', 'Bajaj Allianz'];

export function buildSeed(now: Date): Omit<Db, 'version'> {
  const tz = 'Asia/Kolkata';
  const today = dateIn(tz, now);
  const year = Number(today.slice(0, 4));
  const dealer = { id: 'dealer-1', name: 'Kukatpally Hyundai', timezone: tz, callStartHour: 8, callEndHour: 18, aiPickupDays: 2, ruleRenewerFirst: true };
  const mkUser = (id: string, name: string, mobile: string, pin: string, role: MockUser['role'], status: MockUser['status'], reportsTo: string | null): MockUser => ({ id, dealerId: dealer.id, branch: 'Kukatpally', name, mobile, pin, role, status, reportsTo });
  const users: MockUser[] = [
    mkUser('u-anitha', 'Anitha', '9000000001', '1111', 'telecaller', 'active', 'u-ravi'),
    mkUser('u-harsha', 'Harsha', '9000000002', '2222', 'telecaller', 'active', 'u-ravi'),
    mkUser('u-meghana', 'Meghana', '9000000003', '3333', 'telecaller', 'active', 'u-ravi'),
    mkUser('u-kiran', 'Kiran', '9000000009', '9999', 'telecaller', 'left', 'u-ravi'),
    mkUser('u-ravi', 'Ravi', '9000000004', '4444', 'manager', 'active', 'u-vikram'),
    { ...mkUser('u-vikram', 'Vikram', '9000000005', '5555', 'manager', 'active', null), adminAccess: true },
  ];
  const uid = (name: string) => users.find((u) => u.name === name)!.id;
  const db: Omit<Db, 'version'> = { dealer, users, customers: [], vehicles: [], policies: [], leads: [], quotes: [], calls: [], messages: [], reveals: [], targets: {}, rrCursor: 0, settings: { ignoreCallingHours: false } };
  users.filter((u) => u.role === 'telecaller').forEach((u) => (db.targets[u.id] = { policiesPerMonth: 112, callsPerDay: 120 }));
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const iso = (minsFromNow: number) => new Date(now.getTime() + minsFromNow * MIN).toISOString();

  const addLead = (s: SeedLead, forceOwner?: string, closedDaysAgo?: number) => {
    const customer: Customer = { id: id('cust'), name: s.name, mobile: s.mobile, altMobile: null, email: s.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', language: s.lang, address: null, doNotCall: !!s.dnc, doNotMessage: false, wrongNumber: false };
    const exp = addDays(today, s.expIn);
    const ren = s.ren ?? 3;
    const bought = addYears(addDays(exp, 1), -ren); // policies run from the purchase date
    const vehicle: Vehicle = { id: id('veh'), customerId: customer.id, model: s.model, regNo: s.reg, chassisNo: 'MALC381CR' + (VIN_YEAR[Number(bought.slice(0, 4))] || 'P') + 'M' + String(100000 + n * 7919).slice(-6), engineNo: (s.ev ? 'MT' : engineCode(s.model)) + String(700000 + n * 3571).slice(-6) + (s.ev ? 'E' : ''), isElectric: !!s.ev };
    // own damage is yearly; third party comes with the new car for 3 years, so an OD-only policy keeps that TP
    const tpStart = s.type === 'OD only' ? bought : addDays(exp, -364), tpEnd = s.type === 'OD only' ? addDays(addYears(bought, 3), -1) : exp;
    const prev: Policy = { id: id('pol'), vehicleId: vehicle.id, insurer: s.insurer, policyNo: s.insurer === 'Not known' ? null : String(10110000000000 + n * 104729), policyType: s.type, odStart: addDays(exp, -364), odEnd: exp, tpStart, tpEnd, premium: s.premium, idv: s.idv, ncbPercent: s.ncb, issuedBy: s.by ? uid(s.by) : null, issuedOn: s.by ? `${year - (s.byYear ?? 1)}-${today.slice(5)}` : null, isRenewal: !s.first };
    const al = forceOwner ? { ownerId: forceOwner, why: 'round_robin' as const, nextCursor: db.rrCursor } : allocateLead(prev, users, dealer, db.rrCursor);
    db.rrCursor = al.nextCursor;
    const closed = closedDaysAgo != null;
    const lead: Lead = { id: id('lead'), dealerId: dealer.id, customerId: customer.id, vehicleId: vehicle.id, prevPolicyId: prev.id, source: s.source, status: s.status, expiryDate: exp, ownerId: al.ownerId, allottedOn: addDays(today, -Math.max(1, 45 - s.expIn)), allottedWhy: al.why, whyNow: s.why, nextCallAt: s.nextMin == null ? null : iso(s.nextMin), callbackPromised: !!s.promised, lostReason: null, aiQualifiedAt: s.aiQ != null ? iso(-s.aiQ) : null, closedAt: closed ? new Date(now.getTime() - closedDaysAgo! * DAYMS).toISOString() : null };
    db.customers.push(customer); db.vehicles.push(vehicle); db.policies.push(prev); db.leads.push(lead);
    // quotes carry the NCB one slab up (a claim-free year)
    (s.quotes ?? []).forEach(([insurer, premium, kind, valid]) => {
      const q: Quote = { id: id('quote'), leadId: lead.id, insurer, kind, premium, idv: s.idv, ncbPercent: s.ncb == null ? null : SLABS[Math.min(5, Math.max(0, SLABS.indexOf(s.ncb)) + 1)], addons: premium ? 'Zero dep, RSA' : null, paymentLink: valid ? 'https://pay.example.com/' + lead.id : null, linkExpiresAt: valid ? iso(valid) : null, createdBy: al.ownerId, createdAt: iso(-90) };
      db.quotes.push(q);
    });
    (s.calls ?? []).forEach(([ago, by, connected, outcome, note]) => {
      const c: Call = { id: id('call'), leadId: lead.id, madeBy: by === 'ai' ? 'ai' : 'caller', userId: by === 'ai' ? null : al.ownerId, startedAt: iso(-ago), endedAt: iso(-ago + 3), connected, durationSec: connected ? 95 + ((n * 37) % 190) : 0, outcome, reason: null, note: note || null, manual: false };
      db.calls.push(c);
    });
    return lead;
  };

  LEADS.forEach((s) => addLead(s));

  // Policies already renewed this month, so targets and search have something real behind them.
  const dayOfMonth = Number(today.slice(8));
  const done: [string, number][] = [['Anitha', 38], ['Harsha', 29], ['Meghana', 33]];
  done.forEach(([name, count]) => {
    for (let i = 0; i < count; i++) {
      const k = n + i;
      // comprehensive (OD + TP) renewals, so the car is past its first 3 years; the NCB fits the claim-free years
      const ncb = SLABS[k % 6], ren = Math.max(3, (k % 6) + 1), model = MODELS[k % MODELS.length];
      const idv = Math.round(PRICE[model] * DEPRECIATION[Math.min(5, ren - 1)] / 1000) * 1000;
      const premium = Math.round(((idv * 0.02 * (1 - ncb / 100)) + idv * 0.003 + 3416 + 375) * 1.18 / 10) * 10 + ((k * 977) % 900);
      addLead({ name: `${FIRST[k % FIRST.length]} ${LAST[(k * 3) % LAST.length]}`, mobile: String(9100000000 + k * 7717), lang: 'Telugu', model, reg: `TS${String(7 + (k % 6)).padStart(2, '0')} ${'ABCDEFGH'[k % 8]}${'KLMNPQRS'[(k * 5) % 8]} ${String(1000 + ((k * 613) % 9000))}`, source: 'own_renewal', status: 'renewed', expIn: (k % 20) - 5, ren, insurer: INSURERS[k % INSURERS.length], type: 'OD+TP', premium, idv, ncb, by: name, byYear: 1, why: 'Renewed', nextMin: null }, uid(name), i % Math.max(1, dayOfMonth));
    }
  });
  return db;
}
