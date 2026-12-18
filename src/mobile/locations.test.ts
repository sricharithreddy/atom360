import { describe, it, expect } from 'vitest';
import { personPrivs, detailProblem, personInfo, personMods, personProblem, newPersonProblem, locsOf, deskOf, fromOf, personLocs, peopleAt, personLocsProblem, typeProblem, addProblem, newLocId, locName } from './locations';

const NAMES = ['Anitha', 'Harsha', 'Meghana', 'Ravi', 'Vikram', 'Naresh', 'Prakash', 'Gopi'];
const ROLES: Record<string, string> = { Anitha: 'Telecaller', Harsha: 'Telecaller', Meghana: 'Telecaller', Ravi: 'Manager', Vikram: 'Manager', Naresh: 'Service advisor', Prakash: 'Field executive', Gopi: 'Field executive' };

describe('where leads go', () => {
  it('sends a workshop or showroom to its insurance location, and Miyapur nowhere until it is mapped', () => {
    const L = locsOf({});
    expect(deskOf(L, 'kkp-ws')).toBe('kkp-ins');
    expect(deskOf(L, 'kkp-ins')).toBe('kkp-ins');
    expect(deskOf(L, 'myp-ws')).toBe('');
    expect(deskOf(locsOf({ locTo: { 'myp-ws': 'kkp-ins' } }), 'myp-ws')).toBe('kkp-ins');
  });
  it('ignores a mapping to a location that is not an insurance location', () => {
    expect(deskOf(locsOf({ locTo: { 'myp-ws': 'kkp-sr' } }), 'myp-ws')).toBe('');
    expect(deskOf(locsOf({ locTo: { 'myp-ws': 'kkp-ins' }, locType: { 'kkp-ins': 'Showroom' } }), 'myp-ws')).toBe('');
  });
  it('finds where a lead came from by its type', () => {
    const L = locsOf({});
    expect(fromOf(L, 'Kukatpally', 'Renewal from service')).toBe('kkp-ws');
    expect(fromOf(L, 'Kukatpally', 'Renewal from sales')).toBe('kkp-sr');
    expect(fromOf(L, 'Kukatpally', 'Winback')).toBe('kkp-ins');
    expect(fromOf(L, 'Miyapur', 'Own renewal')).toBe('myp-ws');
  });
});

describe('people and locations', () => {
  it('maps people to one or more locations', () => {
    expect(personLocs({}, 'Vikram').length).toBe(10);
    expect(personLocs({}, 'Gopi')).toEqual(['kkp-ins', 'myp-ws']);
    expect(peopleAt({}, 'kkp-ins', NAMES)).toEqual(['Anitha', 'Harsha', 'Meghana', 'Ravi', 'Vikram', 'Prakash', 'Gopi']);
    expect(peopleAt({ pLoc: { Harsha: ['gcb-ins'] } }, 'kkp-ins', ['Anitha', 'Harsha'])).toEqual(['Anitha']);
  });
  it('checks the locations suit the role', () => {
    const L = locsOf({});
    expect(personLocsProblem(L, 'Telecaller', [])).toMatch(/at least one/);
    expect(personLocsProblem(L, 'Telecaller', ['kkp-ws'])).toMatch(/insurance location/);
    expect(personLocsProblem(L, 'Service advisor', ['kkp-ins'])).toMatch(/workshop/);
    expect(personLocsProblem(L, 'Telecaller', ['kkp-ins', 'myp-ws'])).toBe('');
  });
});

describe('changing locations', () => {
  it('will not turn an insurance location into another type while leads or telecallers depend on it', () => {
    expect(typeProblem({}, 'kkp-ins', 'Showroom', NAMES, ROLES)).toMatch(/send leads here/);
    expect(typeProblem({}, 'gcb-ins', 'Showroom', NAMES, ROLES)).toMatch(/send leads here/);
    expect(typeProblem({ locTo: { 'gcb-sr': 'kkp-ins', 'gcb-ws': 'kkp-ins' } }, 'gcb-ins', 'Showroom', NAMES, ROLES)).toBe('');
    expect(typeProblem({ locTo: { 'kkp-sr': 'gcb-ins', 'kkp-ws': 'gcb-ins' } }, 'kkp-ins', 'Workshop', NAMES, ROLES)).toMatch(/Anitha, Harsha, Meghana get leads only here/);
    expect(typeProblem({}, 'kkp-ws', 'Showroom', NAMES, ROLES)).toMatch(/Naresh/);
  });
  it('checks a new location and gives it an unused id', () => {
    const L = locsOf({});
    expect(addProblem(L, '', 'Miyapur')).toMatch(/name/);
    expect(addProblem(L, 'Miyapur Workshop', 'Miyapur')).toMatch(/already/);
    expect(addProblem(L, 'Miyapur showroom', 'Miyapur')).toBe('');
    expect(newLocId(L, 'Miyapur', 'Workshop')).toBe('miy-ws');
    expect(newLocId(L.concat([{ id: 'miy-ws', name: 'x', type: 'Workshop', area: 'Miyapur', to: '' }]), 'Miyapur', 'Workshop')).toBe('miy-ws2');
    const s = { locAdd: [{ id: 'miy-sr', name: 'Miyapur showroom', type: 'Showroom', area: 'Miyapur', to: 'kkp-ins' }] };
    expect(locName(locsOf(s), 'miy-sr')).toBe('Miyapur showroom');
    expect(deskOf(locsOf(s), 'miy-sr')).toBe('kkp-ins');
  });
});

describe('modules', () => {
  it('gives each person modules, and checks each module has a location of its kind', () => {
    const L = locsOf({});
    expect(personMods({}, 'Vikram')).toEqual(['Sales', 'Insurance', 'Service']);
    expect(personMods({ pMod: { Ravi: ['Insurance', 'Sales'] } }, 'Ravi')).toEqual(['Insurance', 'Sales']);
    expect(personProblem(L, 'Manager', [], ['kkp-ins'])).toMatch(/module/);
    expect(personProblem(L, 'Telecaller', ['Sales'], ['kkp-sr'])).toMatch(/Insurance module/);
    expect(personProblem(L, 'Service advisor', ['Insurance'], ['kkp-ws'])).toMatch(/Service module/);
    expect(personProblem(L, 'Manager', ['Insurance', 'Sales'], ['kkp-ins'])).toBe('Sales needs a showroom.');
    expect(personProblem(L, 'Manager', ['Insurance', 'Sales'], ['kkp-ins', 'kkp-sr'])).toBe('');
  });
  it('checks a new person', () => {
    expect(newPersonProblem(['Anitha'], [], 'anitha', '9876543210')).toMatch(/already/);
    expect(newPersonProblem(['Anitha'], [], 'Kiran R', '12345')).toMatch(/10-digit/);
    expect(newPersonProblem(['Anitha'], ['9876543210'], 'Kiran R', '98765 43210')).toMatch(/already used/);
    expect(newPersonProblem(['Anitha'], [], 'Kiran R', '98765 43210')).toBe('');
  });
});

describe('contact details', () => {
  it('keeps the sales CRM fields and checks them', () => {
    const L = locsOf({ locDet: { 'myp-ws': { maps: 'https://maps.google.com/?q=Miyapur' } } });
    expect(L.filter((l) => l.id === 'kkp-ins')[0].c1).toBe('040 4455 8120');
    expect(L.filter((l) => l.id === 'myp-ws')[0].maps).toMatch(/Miyapur/);
    expect(detailProblem({ address: '' })).toMatch(/address/);
    expect(detailProblem({ address: 'x', c1: '12345' })).toMatch(/Contact no. 1/);
    expect(detailProblem({ address: 'x', c1: '040 4455 8120', w1: '+91 90300 41120' })).toBe('');
    expect(detailProblem({ address: 'x', email: 'a@b' })).toMatch(/email/);
    expect(detailProblem({ address: 'x', maps: 'maps.google.com' })).toMatch(/https/);
    expect(personInfo({}, 'Anitha').mob).toBe('9848012301');
    expect(personInfo({ pInfo: { Anitha: { email: 'a@x.in' } } }, 'Anitha')).toEqual({ mob: '9848012301', email: 'a@x.in' });
  });
});

describe('privileges', () => {
  it('gives Uploader and Reports per person', () => {
    expect(personPrivs({}, 'Ravi')).toEqual(['upload', 'reports']);
    expect(personPrivs({}, 'Anitha')).toEqual([]);
    expect(personPrivs({ pPriv: { Anitha: ['reports'] } }, 'Anitha')).toEqual(['reports']);
  });
});
