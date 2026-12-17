import { describe, it, expect } from 'vitest';
import { judge, LIMITS0, RULES0, covers, canDecide, sameAsk, askLine, discAmount, SEED, type Req } from './approvals';

const L = LIMITS0, R = RULES0; // 5 / 10 / 15 %, one free coupon worth ₹1,000, at most three
const C1 = '₹500 renewal coupon', C2 = '₹1,000 service coupon', C3 = 'Accessories ₹750', C4 = 'Free interior cleaning';

describe('discount', () => {
  it('is free up to the telecaller limit', () => { expect(judge('Telecaller', 5, [], L, R).level).toBe('free'); expect(judge('Telecaller', 0, [], L, R).level).toBe('free'); });
  it('goes to the manager above it, up to the manager limit', () => { const v = judge('Telecaller', 8, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Manager'); expect(judge('Telecaller', 10, [], L, R).to).toBe('Manager'); });
  it('goes to the admin above the manager limit', () => { const v = judge('Telecaller', 12, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); });
  it('is not allowed above the admin limit', () => { expect(judge('Telecaller', 16, [], L, R).level).toBe('no'); expect(judge('Admin', 16, [], L, R).level).toBe('no'); });
  it('is not allowed above the telecaller limit when approvals are off', () => { const v = judge('Telecaller', 8, [], L, { ...R, dOn: false }); expect(v.level).toBe('no'); expect(v.lines[0]).toMatch(/Approvals are off/); });
  it('holds a manager to the manager limit and sends more to the admin', () => { expect(judge('Manager', 10, [], L, R).level).toBe('free'); const v = judge('Manager', 12, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); });
  it('lets the admin give up to the admin limit', () => { expect(judge('Admin', 15, [], L, R).level).toBe('free'); });
  it('treats a negative or empty discount as none', () => { expect(judge('Telecaller', -3, [], L, R).level).toBe('free'); expect(judge('Telecaller', NaN, [], L, R).level).toBe('free'); });
  it('follows limits the admin changed', () => { expect(judge('Telecaller', 18, [], { tc: 20, tl: 25, ad: 25 }, R).level).toBe('free'); expect(judge('Telecaller', 21, [], { tc: 20, tl: 25, ad: 25 }, R).to).toBe('Manager'); });
});

describe('coupons', () => {
  it('lets a telecaller give one coupon worth up to the free amount', () => { expect(judge('Telecaller', 0, [C2], L, R).level).toBe('free'); expect(judge('Telecaller', 0, [C1], L, R).level).toBe('free'); });
  it('asks the manager for a second coupon', () => { const v = judge('Telecaller', 0, [C2, C3], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Manager'); });
  it('does not count the coupon the customer already earned against the free allowance', () => {
    expect(judge('Telecaller', 0, [C1, C2], L, R).level).toBe('free');
    expect(judge('Telecaller', 0, [C1, C2, C3, C4], L, R).level).toBe('no');   // it still counts towards the most per renewal
  });
  it('asks when one coupon is worth more than the free amount', () => { expect(judge('Telecaller', 0, [C2], L, { ...R, cFreeV: 750 }).level).toBe('ask'); });
  it('is not allowed above the most per renewal', () => { expect(judge('Telecaller', 0, [C1, C2, C3, C4], L, R).level).toBe('no'); expect(judge('Manager', 0, [C1, C2, C3, C4], L, R).level).toBe('no'); });
  it('lets a manager give up to the most without asking', () => { expect(judge('Manager', 0, [C1, C2, C3], L, R).level).toBe('free'); });
  it('lets a telecaller give up to the most when approvals are off', () => { expect(judge('Telecaller', 0, [C1, C2, C3], L, { ...R, cOn: false }).level).toBe('free'); expect(judge('Telecaller', 0, [C1, C2, C3, C4], L, { ...R, cOn: false }).level).toBe('no'); });
});

describe('both together', () => {
  it('asks the admin when the discount needs the admin and the coupons the manager', () => { const v = judge('Telecaller', 14, [C2, C3], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); expect(v.lines.length).toBe(2); });
  it('refuses when either part is refused', () => { expect(judge('Telecaller', 20, [C1, C2], L, R).level).toBe('no'); });
  it('says nothing when everything is free', () => { const v = judge('Telecaller', 3, [C2], L, R); expect(v.level).toBe('free'); expect(v.lines).toEqual([]); expect(v.to).toBe(''); });
});

describe('requests', () => {
  const base = SEED.filter((r) => r.id === 'a1')[0];
  it('a manager decides what was sent to the manager, the admin decides all', () => {
    expect(canDecide('Manager', base, L)).toBe(true);
    expect(canDecide('Manager', SEED.filter((r) => r.id === 'a3')[0], L)).toBe(false);
    expect(canDecide('Admin', SEED.filter((r) => r.id === 'a3')[0], L)).toBe(true);
    expect(canDecide('Telecaller', base, L)).toBe(false);
  });
  it('cannot decide again what is decided', () => { expect(canDecide('Admin', SEED.filter((r) => r.id === 'd1')[0], L)).toBe(false); });
  it('an approval covers the same or less, not more', () => {
    const ok: Req = { ...base, st: 'ok', dDisc: 8, dCps: [C1] };
    expect(covers(ok, 8, [C1])).toBe(true); expect(covers(ok, 6, [])).toBe(true);
    expect(covers(ok, 9, [C1])).toBe(false); expect(covers(ok, 8, [C1, C2])).toBe(false);
    expect(covers({ ...ok, st: 'no' }, 0, [])).toBe(false); expect(covers({ ...ok, st: 'wait' }, 0, [])).toBe(false);
  });
  it('knows an ask already waiting', () => { expect(sameAsk(base, 8, [])).toBe(true); expect(sameAsk(base, 11, [])).toBe(false); expect(sameAsk({ ...base, st: 'ok' }, 8, [])).toBe(false); });
  it('words the ask', () => { expect(askLine(12, [])).toBe('12% off'); expect(askLine(0, [C1, C2])).toBe('2 coupons (₹1,500)'); expect(askLine(5, [C2])).toBe('5% off · 1 coupon (₹1,000)'); expect(askLine(0, [])).toBe('Nothing'); });
  it('estimates the rupees a discount takes off own damage', () => {
    // ₹33,600 is ₹28,475 before GST; less ₹3,416 third party, ₹750 owner-driver cover and ₹3,567 add-ons = ₹20,742 own damage
    expect(discAmount(33600, 9)).toBe(1867); expect(discAmount(33600, 0)).toBe(0);
    expect(discAmount(33600, 9, 'Creta EX', true)).toBe(2242);   // own damage only: no third party in it
    expect(discAmount(31900, 9, 'Tucson')).toBe(1334);           // over 1,500 cc pays ₹7,897 third party
  });
  it('the sample queue has waiting and decided requests, each addressed to someone', () => {
    expect(SEED.filter((r) => r.st === 'wait').length).toBeGreaterThanOrEqual(3);
    expect(SEED.filter((r) => r.st !== 'wait').length).toBeGreaterThanOrEqual(3);
    SEED.forEach((r) => { expect(judge('Telecaller', r.disc, r.cps, L, R).level).toBe('ask'); expect(judge('Telecaller', r.disc, r.cps, L, R).to).toBe(r.to); });
  });
});

import { statusFor, SEED as SEED2, LIMITS0 as L0, RULES0 as R0 } from './approvals';
describe('statusFor', () => {
  const st = (role: any, me: string, lead: string, pct: number, cps: string[], list = SEED2) => statusFor(role, me, lead, pct, cps, L0, R0, list);
  it('is free inside the limit', () => { expect(st('Telecaller', 'Anitha', 'Priya Sharma', 4, []).kind).toBe('free'); });
  it('says need when nothing was asked', () => { expect(st('Telecaller', 'Anitha', 'Ramesh Kumar', 8, []).kind).toBe('need'); });
  it('says wait for the same ask', () => { expect(st('Telecaller', 'Anitha', 'Arjun Reddy', 8, []).kind).toBe('wait'); });
  it('a changed ask needs a new request', () => { expect(st('Telecaller', 'Anitha', 'Arjun Reddy', 9, []).kind).toBe('need'); });
  it('covers what was approved, and no more', () => {
    expect(st('Telecaller', 'Meghana', 'Rahul Verma', 10, []).kind).toBe('ok');      // asked 12%, given 10%
    expect(st('Telecaller', 'Meghana', 'Rahul Verma', 12, []).kind).toBe('need');
    expect(st('Telecaller', 'Anitha', 'Suresh Babu', 5, [C2, C3]).kind).toBe('ok');
    expect(st('Telecaller', 'Anitha', 'Suresh Babu', 5, [C1, C2, C3]).kind).toBe('need');
  });
  it('lowering after approval is fine', () => { expect(st('Telecaller', 'Meghana', 'Rahul Verma', 8, []).kind).toBe('ok'); });
  it('a refused ask stays refused until it changes', () => { expect(st('Telecaller', 'Anitha', 'Lakshmi Devi', 10, []).kind).toBe('declined'); expect(st('Telecaller', 'Anitha', 'Lakshmi Devi', 8, []).kind).toBe('need'); });
  it('a request belongs to the lead: a moved lead or a manager opening it sees the same answer', () => { expect(st('Telecaller', 'Harsha', 'Rahul Verma', 8, []).kind).toBe('ok'); });
  it('is no above the admin limit', () => { expect(st('Telecaller', 'Anitha', 'Priya Sharma', 20, []).kind).toBe('no'); });
});

import { gateReason, settingsOf, roleOf } from './approvals';
describe('gateReason and settings', () => {
  const st = (me: string, lead: string, pct: number, cps: string[] = [], extra: any = {}) => ({ me, sel: 3, aprW: { [lead]: pct }, cps: { k: 3, list: cps }, ...extra });
  it('lets a free ask go', () => { expect(gateReason(st('anitha', 'Priya Sharma', 3), 'Priya Sharma')).toBe(''); });
  it('blocks and names the approver', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 8), 'Ramesh Kumar')).toBe('Ask Ravi to approve the discount first'); });
  it('names the admin above the manager limit', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 12), 'Ramesh Kumar')).toBe('Ask Vikram to approve the discount first'); });
  it('waits for a pending ask', () => { expect(gateReason(st('anitha', 'Arjun Reddy', 8), 'Arjun Reddy')).toBe('Waiting for Ravi to approve'); });
  it('lets an approved ask go', () => { expect(gateReason(st('anitha', 'Suresh Babu', 5, [C2, C3]), 'Suresh Babu')).toBe(''); });
  it('is off when the switch is off', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 8, [], { payo: { over: 'no' } }), 'Ramesh Kumar')).toMatch(/^Not allowed/); });
  it('reads the limits from the insurer settings', () => {
    expect(settingsOf({ payo: { disc: { tc: 7 }, over: 'tl' }, aprS: { cMax: 2 } })).toEqual({ lim: { tc: 7, tl: 10, ad: 15 }, rules: { dOn: true, cOn: true, cFreeN: 1, cFreeV: 1000, cMax: 2, reason: true } });
    expect(roleOf({ me: 'ravi' })).toBe('Manager');
  });
});

import { inrShort } from './approvals';
describe('inrShort', () => { it('writes lakhs and thousands', () => { expect(inrShort(188030)).toBe('₹1.88 L'); expect(inrShort(52600)).toBe('₹52.6k'); expect(inrShort(900)).toBe('₹900'); expect(inrShort(240630)).toBe('₹2.41 L'); }); });

import { adminAccess, approverOf } from './approvals';
describe('admin access is an entitlement on a manager login', () => {
  it('Vikram has it by default; Ravi does not', () => { expect(roleOf({ me: 'vikram' })).toBe('Admin'); expect(roleOf({ me: 'ravi' })).toBe('Manager'); });
  it('can be given to Ravi and taken from Vikram', () => {
    const st = { admAcc: { ravi: true, vikram: false } };
    expect(roleOf({ me: 'ravi', ...st })).toBe('Admin'); expect(roleOf({ me: 'vikram', ...st })).toBe('Manager');
    expect(approverOf(st, 'Admin')).toBe('Ravi'); expect(adminAccess(st).vikram).toBe(false);
  });
  it('a caller never has it', () => { expect(roleOf({ me: 'anitha', admAcc: { anitha: true } })).toBe('Telecaller'); });
});

import { tierOf, minutesOf } from './approvals';
describe('who decides and when it was asked', () => {
  const a1 = SEED.filter((r) => r.id === 'a1')[0];
  it('sends a request to admin access when the manager limit was lowered after it was sent', () => {
    expect(tierOf(a1, L)).toBe('Manager');
    expect(tierOf(a1, { ...L, tl: 7 })).toBe('Admin');
    expect(canDecide('Manager', a1, { ...L, tl: 7 })).toBe(false);
  });
  it('orders Today after Yesterday after a date', () => {
    expect(minutesOf('Today 12:35 pm')).toBeGreaterThan(minutesOf('Today 11:05 am'));
    expect(minutesOf('Today 9:00 am')).toBeGreaterThan(minutesOf('Yesterday 6:10 pm'));
    expect(minutesOf('Yesterday 9:00 am')).toBeGreaterThan(minutesOf('6 Nov 6:02 pm'));
    expect(minutesOf('Today 12:05 pm')).toBeGreaterThan(minutesOf('Today 11:59 am'));
  });
  it('names only the coupon limit that was crossed', () => {
    expect(judge('Telecaller', 0, [C2, C3], L, R).lines[0]).toBe('2 coupons worth ₹1,750 are above your 1 coupon and ₹1,000 limit.');
    expect(judge('Telecaller', 0, [C4, C3], L, { ...R, cFreeV: 2000 }).lines[0]).toBe('2 coupons are above your limit of 1.');
    expect(judge('Telecaller', 0, [C2], L, { ...R, cFreeV: 750 }).lines[0]).toBe('Coupons worth ₹1,000 are above your ₹750 limit.');
  });
  it('raises every sample request by the owner of its lead', () => {
    const owner: Record<string, string> = { 'Arjun Reddy': 'Anitha', 'Venkat Swamy': 'Harsha', 'Fatima Begum': 'Anitha', 'Sunita Rao': 'Anitha', 'Rahul Verma': 'Meghana', 'Suresh Babu': 'Anitha', 'Lakshmi Devi': 'Anitha' };
    SEED.forEach((r) => expect(r.by).toBe(owner[r.lead]));
  });
});

import { wantedOf, couponsOf } from './approvals';
describe('a lead shows what its caller asked for', () => {
  it('fills the discount and coupons from the latest request until the caller changes them', () => {
    expect(wantedOf({ me: 'anitha' }, 'Arjun Reddy')).toBe(8);
    expect(wantedOf({ me: 'anitha', aprW: { 'Arjun Reddy': 0 } }, 'Arjun Reddy')).toBe(0);
    expect(couponsOf({ me: 'anitha', sel: 2 }, 'Sunita Rao')).toEqual(['₹1,000 service coupon', 'Accessories ₹750']);
    expect(couponsOf({ me: 'ravi', sel: 2 }, 'Sunita Rao')).toEqual(['₹1,000 service coupon', 'Accessories ₹750']);
    expect(gateReason({ me: 'anitha' }, 'Arjun Reddy')).toBe('Waiting for Ravi to approve');
    expect(gateReason({ me: 'anitha' }, 'Suresh Babu')).toBe('');
  });
  it('says what was approved when the caller asks for more', () => {
    expect(gateReason({ me: 'anitha', aprW: { 'Suresh Babu': 8 } }, 'Suresh Babu')).toBe('Ravi approved 5% off · 2 coupons (₹1,750). Use that, or ask again');
  });
});

import { quoteReason, discountedPremium, msgGate } from './approvals';
describe('the discount goes on the quote', () => {
  const live = { ins: 'Cholamandalam', kind: 'live', amt: 10150, disc: 0 };
  const manual = { ins: 'HDFC ERGO', kind: 'manual', amt: 17640, disc: 0 };
  it('holds Send until the quote carries the discount', () => {
    expect(quoteReason(0, live)).toBe('');
    expect(quoteReason(4, live)).toBe('Put the 4% discount on the Cholamandalam quote first');
    expect(quoteReason(8, manual)).toBe('Get the HDFC ERGO quote re-priced at 8% off first');
    expect(quoteReason(4, { ...live, disc: 4 })).toBe('');
    expect(quoteReason(0, { ...live, disc: 4 })).toMatch(/still has 4% off/);
    expect(quoteReason(5, { ...manual, amt: null })).toBe('');
  });
  it('takes the discount off own damage before GST', () => {
    // Venue OD only ₹10,150: ₹8,602 before GST, less ₹2,725 add-ons = ₹5,877; 4% = ₹235, ₹277 with GST
    expect(discountedPremium(10150, 4, 'Venue S(O)', true)).toBe(9913);
    expect(discountedPremium(10150, 0, 'Venue S(O)', true)).toBe(10150);
  });
  it('holds the quote and payment messages too, not the others', () => {
    expect(msgGate({ me: 'anitha', aprW: { 'Priya Sharma': 4 } }, 'Priya Sharma', 'quote', live)).toMatch(/^Put the 4%/);
    expect(msgGate({ me: 'anitha', aprW: { 'Priya Sharma': 4 } }, 'Priya Sharma', 'docs', live)).toBe('');
  });
});

describe('who approves', () => {
  it('asks the caller’s own manager (Admin → Team → Reports to)', () => {
    expect(approverOf({ me: 'anitha' }, 'Manager')).toBe('Ravi');
    expect(approverOf({ me: 'anitha', adRep: { Anitha: 'Vikram' } }, 'Manager')).toBe('Vikram');
    expect(gateReason({ me: 'anitha', adRep: { Anitha: 'Vikram' } }, 'Arjun Reddy')).toBe('Waiting for Vikram to approve');
  });
});
