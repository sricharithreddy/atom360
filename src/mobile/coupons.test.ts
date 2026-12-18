import { describe, it, expect } from 'vitest';
import { codeFor, otpFor, checkOtp, walletOf, unusedOf, removalReq, issuePatch, heldNames, daysLeft, SAMPLE, OTP_TRIES } from './coupons';
import { canDecide, statusFor, removalApprover, LIMITS0, RULES0, type Req } from './approvals';

const base = (extra: any = {}) => ({ me: 'anitha', aprQ: [], pay: {}, ...extra });

describe('coupon codes and OTPs', () => {
  it('gives each lead and coupon its own stable code', () => {
    expect(codeFor('Priya Sharma', 'Free car wash')).toBe(codeFor('Priya Sharma', 'Free car wash'));
    expect(codeFor('Priya Sharma', 'Free car wash')).not.toBe(codeFor('Sunita Rao', 'Free car wash'));
    expect(codeFor('Priya Sharma', 'Free car wash')).toMatch(/^KKP-[0-9A-Z]{5}$/);
  });
  it('accepts only the latest OTP, and locks after three wrong tries', () => {
    const code = codeFor('Ramesh Kumar', '₹500 renewal coupon');
    expect(checkOtp(code, 0, 0, '123456').ok).toBe(false);
    expect(checkOtp(code, 2, 0, otpFor(code, 1)).ok).toBe(otpFor(code, 1) === otpFor(code, 2));
    expect(checkOtp(code, 2, 0, otpFor(code, 2)).ok).toBe(true);
    const wrong = otpFor(code, 1) === '111111' ? '222222' : '111111';
    expect(checkOtp(code, 1, 0, wrong)).toMatchObject({ ok: false, left: OTP_TRIES - 1 });
    expect(checkOtp(code, 1, OTP_TRIES - 1, wrong).why).toMatch(/new OTP/);
    // locked: even the right OTP is refused until a new one is sent
    expect(checkOtp(code, 1, OTP_TRIES, otpFor(code, 1)).ok).toBe(false);
    expect(checkOtp(code, 1, 0, '12 34').why).toMatch(/6-digit/);
  });
});

describe('the wallet', () => {
  it('keeps quote coupons as a promise until the policy is issued', () => {
    const st = base({ cps: { k: 5, list: ['₹1,000 service coupon'] } });
    const w = walletOf(st, 5, 'Arjun Reddy');
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ st: 'promised', till: '' });
    expect(unusedOf(w)).toBe(0);
    const issued = walletOf({ ...st, pay: { 5: 3 } }, 5, 'Arjun Reddy');
    expect(issued[0].st).toBe('unused');
    expect(issued[0].till).not.toBe('');
  });
  it('freezes the issued coupons per lead, so another lead’s pick does not change them', () => {
    const st = base({ cps: { k: 5, list: ['Accessories ₹750'] } });
    const p = issuePatch(st, 5, 'Arjun Reddy', 3);
    expect(p.line).toMatch(/Accessories ₹750/);
    const later = { ...st, pay: { 5: 3 }, cpIss: p.cpIss, cps: { k: 2, list: ['Free interior cleaning'] } };
    expect(walletOf(later, 5, 'Arjun Reddy').map((c) => c.name)).toEqual(['Accessories ₹750']);
    // issued once only
    expect(issuePatch(later, 5, 'Arjun Reddy', 4).cpIss).toBeUndefined();
  });
  it('does not issue a second copy of a coupon the customer already holds', () => {
    expect(heldNames('Ramesh Kumar')).toContain('₹500 renewal coupon');
    const st = base({ cps: { k: 3, list: ['₹500 renewal coupon', '₹1,000 service coupon'] }, pay: { 3: 3 } });
    const names = walletOf(st, 3, 'Ramesh Kumar').map((c) => c.name);
    expect(names.filter((n) => n === '₹500 renewal coupon')).toHaveLength(1);
    expect(names).toContain('₹1,000 service coupon');
  });
  it('shows a removal as pending until a manager decides, and blocks use meanwhile', () => {
    const st0 = base();
    const c = walletOf(st0, 3, 'Ramesh Kumar').filter((x) => x.name === '₹500 renewal coupon')[0];
    const req = removalReq(st0, 'Ramesh Kumar', c, 'Issued by mistake', 'Today 1:10 pm');
    expect(req).toMatchObject({ kind: 'remove', code: c.code, to: 'Manager', by: 'Anitha' });
    const waiting = walletOf(base({ aprQ: [req] }), 3, 'Ramesh Kumar').filter((x) => x.code === c.code)[0];
    expect(waiting.st).toBe('removing');
    const kept = walletOf(base({ aprQ: [{ ...req, st: 'no', dBy: 'Ravi', note: 'Cancel the policy first' }] }), 3, 'Ramesh Kumar').filter((x) => x.code === c.code)[0];
    expect(kept.st).toBe('unused');
    expect(kept.rm && kept.rm.note).toBe('Cancel the policy first');
    const gone = walletOf(base({ aprQ: [{ ...req, st: 'ok' }], cpw: { 'Ramesh Kumar': { [c.code]: { st: 'removed' } } } }), 3, 'Ramesh Kumar').filter((x) => x.code === c.code)[0];
    expect(gone.st).toBe('removed');
  });
});

describe('the renewal coupon on this renewal', () => {
  it('is held until the customer pays, then used', () => {
    const c = walletOf(base(), 3, 'Ramesh Kumar').filter((x) => x.name === '₹500 renewal coupon')[0];
    const held = base({ cpw: { 'Ramesh Kumar': { [c.code]: { st: 'held', used: { when: 'Today 1:10 pm', by: 'Anitha', ref: 'This renewal' } } } } });
    expect(walletOf(held, 3, 'Ramesh Kumar').filter((x) => x.code === c.code)[0].st).toBe('held');
    expect(unusedOf(walletOf(held, 3, 'Ramesh Kumar'))).toBe(1); // only the service coupon is ready to use
    expect(walletOf({ ...held, pay: { 3: 2 } }, 3, 'Ramesh Kumar').filter((x) => x.code === c.code)[0].st).toBe('redeemed');
  });
});

describe('coupons from earlier policies', () => {
  it('are in the wallet, usable until they end, and expire after', () => {
    const w = walletOf(base(), 3, 'Ramesh Kumar');
    const svc = w.filter((c) => c.name === '₹1,000 service coupon')[0];
    expect(svc.st).toBe('unused');
    expect(daysLeft(svc.till)).toBe(7);
    const old = walletOf(base(), 4, 'Suresh Babu').filter((c) => c.name === 'Free interior cleaning')[0];
    expect(old.st).toBe('expired');
  });
  it('give every coupon its own code, even two of the same kind', () => {
    const codes = Object.keys(SAMPLE).reduce((a: string[], n) => a.concat(SAMPLE[n].map((c) => c.code)), []);
    expect(new Set(codes).size).toBe(codes.length);
    // a new service coupon on Ramesh's renewal is issued alongside last year's
    const st = base({ cps: { k: 3, list: ['₹1,000 service coupon'] }, pay: { 3: 3 } });
    const svc = walletOf(st, 3, 'Ramesh Kumar').filter((c) => c.name === '₹1,000 service coupon');
    expect(svc).toHaveLength(2);
    expect(svc[0].code).not.toBe(svc[1].code);
  });
});

describe('removal approvals', () => {
  const req = { id: 'x', kind: 'remove', code: 'KKP-00001', lead: 'Ramesh Kumar', car: '', reg: '', ins: '', prem: 0, days: 0, by: 'Ravi', br: 'Kukatpally', at: 'Today 1:10 pm', disc: 0, cps: ['₹500 renewal coupon'], why: 'Duplicate coupon', to: 'Manager', st: 'wait' } as Req;
  it('lets any manager but the one who asked decide', () => {
    expect(canDecide('Manager', req, LIMITS0, 'Ravi')).toBe(false);
    expect(canDecide('Manager', req, LIMITS0, 'Vikram')).toBe(true);
    expect(canDecide('Admin', req, LIMITS0, 'Vikram')).toBe(true);
    expect(canDecide('Telecaller', { ...req, by: 'Anitha' }, LIMITS0, 'Harsha')).toBe(false);
    expect(removalApprover({}, 'Ravi')).toBe('Vikram');
    expect(removalApprover({}, 'Vikram')).toBe('Ravi');
  });
  it('is not read as a discount or coupon request on the lead', () => {
    const s = statusFor('Telecaller', 'Anitha', 'Ramesh Kumar', 0, [], LIMITS0, RULES0, [req]);
    expect(s.req).toBeUndefined();
  });
});
