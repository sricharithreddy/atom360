import { describe, it, expect } from 'vitest';
import { judge, LIMITS0, RULES0, covers, canDecide, sameAsk, askLine, discAmount, SEED, type Req } from './approvals';

const L = LIMITS0, R = RULES0; // 5 / 10 / 15 %, one free coupon worth ₹1,000, at most three
const C1 = '₹500 renewal coupon', C2 = '₹1,000 service coupon', C3 = 'Accessories ₹750', C4 = 'Free interior cleaning';

describe('discount', () => {
  it('is free up to the telecaller limit', () => { expect(judge('Telecaller', 5, [], L, R).level).toBe('free'); expect(judge('Telecaller', 0, [], L, R).level).toBe('free'); });
  it('goes to the team lead above it, up to the team lead limit', () => { const v = judge('Telecaller', 8, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Team lead'); expect(judge('Telecaller', 10, [], L, R).to).toBe('Team lead'); });
  it('goes to the admin above the team lead limit', () => { const v = judge('Telecaller', 12, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); });
  it('is not allowed above the admin limit', () => { expect(judge('Telecaller', 16, [], L, R).level).toBe('no'); expect(judge('Admin', 16, [], L, R).level).toBe('no'); });
  it('is not allowed above the telecaller limit when approvals are off', () => { const v = judge('Telecaller', 8, [], L, { ...R, dOn: false }); expect(v.level).toBe('no'); expect(v.lines[0]).toMatch(/Approvals are off/); });
  it('holds a team lead to the team lead limit and sends more to the admin', () => { expect(judge('Team lead', 10, [], L, R).level).toBe('free'); const v = judge('Team lead', 12, [], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); });
  it('lets the admin give up to the admin limit', () => { expect(judge('Admin', 15, [], L, R).level).toBe('free'); });
  it('treats a negative or empty discount as none', () => { expect(judge('Telecaller', -3, [], L, R).level).toBe('free'); expect(judge('Telecaller', NaN, [], L, R).level).toBe('free'); });
  it('follows limits the admin changed', () => { expect(judge('Telecaller', 18, [], { tc: 20, tl: 25, ad: 25 }, R).level).toBe('free'); expect(judge('Telecaller', 21, [], { tc: 20, tl: 25, ad: 25 }, R).to).toBe('Team lead'); });
});

describe('coupons', () => {
  it('lets a telecaller give one coupon worth up to the free amount', () => { expect(judge('Telecaller', 0, [C2], L, R).level).toBe('free'); expect(judge('Telecaller', 0, [C1], L, R).level).toBe('free'); });
  it('asks the team lead for a second coupon', () => { const v = judge('Telecaller', 0, [C1, C2], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Team lead'); });
  it('asks when one coupon is worth more than the free amount', () => { expect(judge('Telecaller', 0, [C2], L, { ...R, cFreeV: 750 }).level).toBe('ask'); });
  it('is not allowed above the most per renewal', () => { expect(judge('Telecaller', 0, [C1, C2, C3, C4], L, R).level).toBe('no'); expect(judge('Team lead', 0, [C1, C2, C3, C4], L, R).level).toBe('no'); });
  it('lets a team lead give up to the most without asking', () => { expect(judge('Team lead', 0, [C1, C2, C3], L, R).level).toBe('free'); });
  it('lets a telecaller give up to the most when approvals are off', () => { expect(judge('Telecaller', 0, [C1, C2, C3], L, { ...R, cOn: false }).level).toBe('free'); expect(judge('Telecaller', 0, [C1, C2, C3, C4], L, { ...R, cOn: false }).level).toBe('no'); });
});

describe('both together', () => {
  it('asks the admin when the discount needs the admin and the coupons the team lead', () => { const v = judge('Telecaller', 14, [C1, C2], L, R); expect(v.level).toBe('ask'); expect(v.to).toBe('Admin'); expect(v.lines.length).toBe(2); });
  it('refuses when either part is refused', () => { expect(judge('Telecaller', 20, [C1, C2], L, R).level).toBe('no'); });
  it('says nothing when everything is free', () => { const v = judge('Telecaller', 3, [C2], L, R); expect(v.level).toBe('free'); expect(v.lines).toEqual([]); expect(v.to).toBe(''); });
});

describe('requests', () => {
  const base = SEED.filter((r) => r.id === 'a1')[0];
  it('a team lead decides what was sent to the team lead, the admin decides all', () => {
    expect(canDecide('Team lead', base, L)).toBe(true);
    expect(canDecide('Team lead', SEED.filter((r) => r.id === 'a3')[0], L)).toBe(false);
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
  it('knows an ask already waiting', () => { expect(sameAsk(base, 9, [])).toBe(true); expect(sameAsk(base, 11, [])).toBe(false); expect(sameAsk({ ...base, st: 'ok' }, 9, [])).toBe(false); });
  it('words the ask', () => { expect(askLine(12, [])).toBe('12% off'); expect(askLine(0, [C1, C2])).toBe('2 coupons (₹1,500)'); expect(askLine(5, [C2])).toBe('5% off · 1 coupon (₹1,000)'); expect(askLine(0, [])).toBe('Nothing'); });
  it('estimates the rupees a discount takes off', () => { expect(discAmount(33600, 9)).toBe(1922); expect(discAmount(33600, 0)).toBe(0); });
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
  it('says wait for the same ask', () => { expect(st('Telecaller', 'Anitha', 'Suresh Babu', 9, []).kind).toBe('wait'); });
  it('a changed ask needs a new request', () => { expect(st('Telecaller', 'Anitha', 'Suresh Babu', 8, []).kind).toBe('need'); });
  it('covers what was approved, and no more', () => {
    expect(st('Telecaller', 'Anitha', 'Rahul Verma', 8, []).kind).toBe('ok');
    expect(st('Telecaller', 'Anitha', 'Rahul Verma', 9, []).kind).toBe('need');
  });
  it('lowering after approval is fine', () => { expect(st('Telecaller', 'Anitha', 'Rahul Verma', 6, []).kind).toBe('ok'); });
  it('a refused ask stays refused until it changes', () => { expect(st('Telecaller', 'Anitha', 'Kavya Nair', 7, []).kind).toBe('declined'); });
  it('only the caller who asked is covered', () => { expect(st('Telecaller', 'Harsha', 'Rahul Verma', 8, []).kind).toBe('need'); });
  it('is no above the admin limit', () => { expect(st('Telecaller', 'Anitha', 'Priya Sharma', 20, []).kind).toBe('no'); });
});

import { gateReason, settingsOf, roleOf } from './approvals';
describe('gateReason and settings', () => {
  const st = (me: string, lead: string, pct: number, cps: string[] = [], extra: any = {}) => ({ me, sel: 3, aprW: { [lead]: pct }, cps: { k: 3, list: cps }, ...extra });
  it('lets a free ask go', () => { expect(gateReason(st('anitha', 'Priya Sharma', 3), 'Priya Sharma')).toBe(''); });
  it('blocks and names the approver', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 8), 'Ramesh Kumar')).toBe('Ask Ravi to approve the discount first'); });
  it('names the admin above the team lead limit', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 12), 'Ramesh Kumar')).toBe('Ask Vikram to approve the discount first'); });
  it('waits for a pending ask', () => { expect(gateReason(st('anitha', 'Suresh Babu', 9), 'Suresh Babu')).toBe('Waiting for Ravi to approve'); });
  it('lets an approved ask go', () => { expect(gateReason(st('anitha', 'Rahul Verma', 8), 'Rahul Verma')).toBe(''); });
  it('is off when the switch is off', () => { expect(gateReason(st('anitha', 'Ramesh Kumar', 8, [], { payo: { over: 'no' } }), 'Ramesh Kumar')).toMatch(/^Not allowed/); });
  it('reads the limits from the insurer settings', () => {
    expect(settingsOf({ payo: { disc: { tc: 7 }, over: 'tl' }, aprS: { cMax: 2 } })).toEqual({ lim: { tc: 7, tl: 10, ad: 15 }, rules: { dOn: true, cOn: true, cFreeN: 1, cFreeV: 1000, cMax: 2, reason: true } });
    expect(roleOf({ me: 'ravi' })).toBe('Team lead');
  });
});

import { inrShort } from './approvals';
describe('inrShort', () => { it('writes lakhs and thousands', () => { expect(inrShort(188030)).toBe('₹1.88 L'); expect(inrShort(52600)).toBe('₹52.6k'); expect(inrShort(900)).toBe('₹900'); expect(inrShort(240630)).toBe('₹2.41 L'); }); });

import { adminAccess, approverOf } from './approvals';
describe('admin access is an entitlement on a manager login', () => {
  it('Vikram has it by default; Ravi does not', () => { expect(roleOf({ me: 'vikram' })).toBe('Admin'); expect(roleOf({ me: 'ravi' })).toBe('Team lead'); });
  it('can be given to Ravi and taken from Vikram', () => {
    const st = { admAcc: { ravi: true, vikram: false } };
    expect(roleOf({ me: 'ravi', ...st })).toBe('Admin'); expect(roleOf({ me: 'vikram', ...st })).toBe('Team lead');
    expect(approverOf(st, 'Admin')).toBe('Ravi'); expect(adminAccess(st).vikram).toBe(false);
  });
  it('a caller never has it', () => { expect(roleOf({ me: 'anitha', admAcc: { anitha: true } })).toBe('Telecaller'); });
});
