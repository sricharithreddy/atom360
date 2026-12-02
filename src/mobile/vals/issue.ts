import type { MobileCtx } from '../logic';
import { allOptions, nextPeriod, type Opt } from './quote-card';
import { vehicleOf } from './lead-summary';
import { profileOf, plain, dobText } from '../profile';
import { INSURERS } from '../added';

/** Issue a policy (m.iss.*). One screen, a checklist of six cards. Everything the CRM already knows is
 *  filled in and folded away with a tick; only what is missing is open, and most of that is one tap.
 *  The fields are what an insurer needs to issue a private car policy (as on Digit and ACKO). */
/* eslint-disable @typescript-eslint/no-explicit-any */

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const RELS = ['Spouse', 'Parent', 'Child', 'Sibling'];
const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
const tile = (v: any, k: string) => (((v.pp && v.pp.tiles) || []).filter((t: any) => t.k === k)[0] || null);

interface Ans {
  loan?: 'yes' | 'no'; loanBank?: string;
  pan?: string; dob?: string; kyc?: 'busy' | 'ok' | 'fail';
  nomEdit?: boolean; nomName?: string; nomRel?: string; nomAge?: string; nomOk?: boolean;
  prevFetched?: 'busy' | 'ok'; tpNo?: string; prevIns?: string; prevNo?: string; prevEnd?: string;
}

export default function (v: any, ctx: MobileCtx): any {
  const self: any = ctx.self;
  const s = self.state;
  const st = s.mIss || null;
  const open = !!st && !!v.detailOpen && st.k === s.sel;
  const base = { open, start: () => start(), layers: [{ id: 'issue', open, close: () => ctx.set({ mIss: null }) }] };

  const start = () => {
    if (!(v.qTabs || []).some((t: any) => /\d/.test(String(t.amt || '')) && !/Unsaved/.test(String(t.amt)))) { ctx.note('Add a quote with a premium first.'); return; }
    ctx.set({ mIss: { k: s.sel, step: 'form', sec: '' }, mSheet: null });
  };
  if (!open) return { ...base, step: '', secs: [] };

  const k = s.sel;
  const all: Record<string, Ans> = s.mIssA || {};
  const a: Ans = all[k] || {};
  const put = (patch: Partial<Ans>) => { const now: Record<string, Ans> = self.state.mIssA || {}; ctx.set({ mIssA: { ...now, [k]: { ...(now[k] || {}), ...patch } } }); };
  const nextUp = () => { const cur0 = self.state.mIss; if (cur0 && cur0.k === k) ctx.set({ mIss: { ...cur0, sec: '' } }); }; // after an answer, open the next gap
  const later = (ms: number, fn: () => void) => setTimeout(() => { const cur = self.state.mIss; if (cur && cur.k === k) fn(); }, ms);
  const val = (e: any) => (e && e.target ? String(e.target.value) : '');

  const sel = v.sel || {}, pp = v.pp || {};
  const name = plain(sel.name);
  const prof = profileOf(ctx, sel.name);
  const typeLine = String(pp.typeLine || '');
  const odOnly = /OD only/i.test(typeLine);
  const ptype = odOnly ? 'Own damage only' : /TP only/i.test(typeLine) ? 'Third party only' : 'Comprehensive (OD + TP)';

  // ---- 1. Plan: the quote the caller picked (or the cheapest)
  const opts: Opt[] = allOptions(ctx, v);
  const plan = opts[0] || null;
  const period = nextPeriod(sel.end);
  const planRows = plan ? [
    { k: 'Insurer', v: plan.name }, { k: 'Cover', v: ptype }, { k: 'Policy period', v: period || 'From the day after expiry' },
    { k: 'IDV', v: plan.idv || '—' }, { k: 'NCB', v: plan.ncb || '0%' },
    { k: 'Add-ons', v: plan.addons.length ? plan.addons.join(', ') : 'None' },
    { k: 'Premium incl. GST', v: inr(plan.total), strong: true },
  ] : [];

  // ---- 2. Vehicle: from the RC (Vahan)
  const car = (vehicleOf(ctx, sel.name) || {}).car || [];
  const cv = (re: RegExp) => ((car.filter((x: any) => re.test(x.k))[0] || {}).v || '');
  const vehRows = [
    { k: 'Model', v: cv(/^Model/) || String(sel.vehicle || '').split(' · ')[0] },
    { k: 'Reg no', v: cv(/^Reg/), mono: true }, { k: 'Chassis no', v: cv(/^Chassis/), mono: true },
    { k: car.some((x: any) => /^Motor/.test(x.k)) ? 'Motor no' : 'Engine no', v: cv(/^(Engine|Motor)/), mono: true },
  ].map((r) => ({ ...r, v: r.v || 'Not known', miss: !r.v }));
  const vehReady = vehRows.every((r) => !r.miss);

  // ---- 3. Previous policy, the claim question, and (for own damage only) the active third party policy
  const knownPrev = !!pp.ins && pp.ins !== 'Not known' && pp.ins !== 'Unknown';
  const prevIns = knownPrev ? String(pp.ins) : a.prevIns || '';
  const prevNo = knownPrev ? String(pp.polNo || '') : a.prevNo || '';
  const odTile = tile(v, 'Own damage cover') || tile(v, 'Policy cover');
  const prevEnd = knownPrev ? String((odTile && odTile.sub) || ('Ends ' + (sel.end || ''))).replace(/^Ends /, '') : a.prevEnd || '';
  const tpTile = tile(v, 'Third party cover');
  const tpPeriod = tpTile ? String(tpTile.v) : '';
  const claimOpts: any[] = v.claimOpts || [];
  const claimOn = claimOpts.filter((o) => o.press === 'true')[0] || null;
  const claimAns = claimOn ? (/No/.test(claimOn.label) ? 'no' : 'yes') : '';
  const prevBusy = a.prevFetched === 'busy';
  const fetchPrev = () => {
    put({ prevFetched: 'busy' });
    later(1100, () => { nextUp(); put({ prevFetched: 'ok', tpNo: odOnly ? '3001/' + (52000000 + k * 7919) + '/2024' : '', prevIns: prevIns || 'Tata AIG', prevNo: prevNo || '0' + (6200000000 + k * 104729), prevEnd: prevEnd || (sel.end ? sel.end + ' 2026' : '9 Dec 2026') }); });
  };
  const needTp = odOnly && !(a.tpNo || '').trim();
  const prevGaps: string[] = [];
  if (!prevIns || !prevNo) prevGaps.push('policy no');
  if (needTp) prevGaps.push('TP policy no');
  if (!claimAns) prevGaps.push('claim answer');
  const prevReady = prevGaps.length === 0;

  // ---- 4. Owner and KYC
  const docs: any[] = v.docRows || [];
  // KYC is done when the ID documents on file are accepted (the board marks the lead's KYC complete then)
  const idDocs = docs.filter((d) => /^(PAN|Aadhaar)/.test(d.name));
  const kycOnFile = idDocs.length > 0 && idDocs.every((d) => d.status === 'Accepted');
  const kycOk = kycOnFile || a.kyc === 'ok';
  const pan = (a.pan || '').toUpperCase();
  const panErr = pan && pan.length === 10 && !PAN_RE.test(pan) ? 'A PAN looks like ABCDE1234F.' : '';
  const dobIso = a.dob || prof.dob || '';
  const canVerify = PAN_RE.test(pan) && !!dobIso && a.kyc !== 'busy';
  const verify = () => {
    if (!PAN_RE.test(pan)) { ctx.note('Enter the PAN, for example ABCDE1234F.'); return; }
    if (!dobIso) { ctx.note('Enter the date of birth.'); return; }
    put({ kyc: 'busy' });
    later(1300, () => { put({ kyc: 'ok' }); nextUp(); });
  };
  const adText = String((v.ad && v.ad.text) || '');
  const hasAddr = !!adText && adText !== 'Not added';
  const addr = hasAddr ? adText : (a.kyc === 'ok' ? 'H.No 8-2-293, Road No. 12, Banjara Hills, Hyderabad, 500034' : '');
  const ownerRows = [
    { k: 'Name (as on RC)', v: name }, { k: 'Mobile', v: String(v.mobileText || '') || 'Not known' },
    { k: 'Email', v: String(v.emailText || '') || 'Not known' },
    { k: 'Date of birth', v: dobIso ? dobText(dobIso) : 'Not known' },
    { k: 'Address', v: addr || 'Comes from KYC' },
  ];
  const ownerReady = kycOk;

  // ---- 5. Nominee (only with the owner-driver personal accident cover, which rides on the TP part)
  const needNom = !odOnly;
  const nomTile = tile(v, 'Nominee');
  const nomLast = nomTile && !/not|—/i.test(String(nomTile.v)) ? String(nomTile.v) : '';
  const nomLastName = nomLast.split(' · ')[0], nomLastRel = (nomLast.split(' · ')[1] || '').replace(/^./, (c) => c.toUpperCase());
  const nomName = a.nomEdit ? (a.nomName || '') : (a.nomName || nomLastName);
  const nomRel = a.nomEdit ? (a.nomRel || '') : (a.nomRel || nomLastRel);
  const nomAge = a.nomAge || '';
  const nomReady = !needNom || (!!nomName.trim() && !!nomRel && (a.nomOk || (!a.nomEdit && !!nomLastName)) && (a.nomEdit ? /^\d{1,2}$/.test(nomAge) : true));

  // ---- 6. Car loan (hypothecation, from the RC)
  const finTile = tile(v, 'Financed by');
  const fin = finTile && !/^(none|no|—|not)/i.test(String(finTile.v)) ? String(finTile.v) : '';
  const loanAns = a.loan || (fin ? '' : 'no');
  const loanReady = !!loanAns && (loanAns === 'no' || !!(fin || (a.loanBank || '').trim()));

  const sec = (id: string, title: string, ready: boolean, sum: string, need: string) => ({ id, title, ready, sum, need, cls: ready ? '-ready' : '-need' });
  const secs = [
    sec('plan', 'Plan', !!plan, plan ? plan.name + ' · ' + inr(plan.total) : 'No quote yet', 'Add a quote first'),
    sec('veh', 'Car', vehReady, vehRows[0].v + ' · ' + vehRows[1].v, 'Chassis or engine no missing'),
    sec('prev', 'Previous policy', prevReady, prevIns ? prevIns + (claimAns ? ' · ' + (claimAns === 'no' ? 'no claim' : 'claim made') : '') : 'Not known', (prevGaps.length === 1 && !claimAns ? 'Any claim last year?' : 'Add ' + prevGaps.join(' · '))),
    sec('owner', 'Owner and KYC', ownerReady, ownerReady ? name + ' · KYC verified' : name, 'Verify KYC with PAN'),
    ...(needNom ? [sec('nom', 'Nominee', nomReady, nomName ? nomName + (nomRel ? ' · ' + nomRel.toLowerCase() : '') : 'For the accident cover', nomLastName ? 'Confirm last year’s nominee' : 'Add a nominee')] : []),
    sec('loan', 'Car loan', loanReady, loanAns === 'no' ? 'No loan' : loanAns === 'yes' ? (fin || a.loanBank || 'Bank') + ' · loan running' : fin + ' on the RC', 'Check the loan status'),
  ];
  const left = secs.filter((x) => !x.ready);
  const cur = st.sec === '' ? (left[0] ? left[0].id : '') : st.sec; // first gap opens by itself
  const secsOut = secs.map((x, i) => ({
    ...x, n: String(i + 1), on: cur === x.id, exp: cur === x.id ? 'true' : 'false',
    line: x.ready ? x.sum : x.need,
    toggle: () => ctx.set({ mIss: { ...st, sec: cur === x.id ? 'none' : x.id } }),
  }));
  const nextGap = () => { if (left[0]) ctx.set({ mIss: { ...st, sec: left[0].id } }); };

  const total = plan ? inr(plan.total) : '';
  const issue = () => ctx.set({ mIss: { ...st, step: 'sent' } });
  const paid = () => ctx.set({ mIss: { ...st, step: 'done', polNo: (plan ? plan.name.slice(0, 3).toUpperCase() : 'POL') + '/' + (3300000 + k * 4127) + '/26' } });
  const handOff = () => { ctx.set({ mIss: null }); ctx.note('Sent ' + name.split(' ')[0] + ' a WhatsApp link to answer ' + (left.length === 1 ? '1 question' : left.length + ' questions') + ' and pay. You’ll see it here when done.'); };

  const progress = secs.map((x) => ({ cls: x.ready ? '-ready' : '' }));
  return {
    ...base,
    step: st.step, form: st.step === 'form', sent: st.step === 'sent', done: st.step === 'done',
    title: 'Issue policy', who: name + ' · ' + (vehRows[1].miss ? vehRows[0].v : vehRows[1].v),
    secs: secsOut, progress, readyN: String(secs.length - left.length), allN: String(secs.length),
    allReady: left.length === 0, leftN: left.length, leftText: left.length === 1 ? '1 thing left' : left.length + ' things left',
    leftList: left.map((x) => x.title).join(', '), nextGap, handOff, canHand: left.length > 0,
    payLabel: 'Send payment link · ' + total, issue, paid, total,
    close: () => ctx.set({ mIss: null }),
    // 1
    plan: { rows: planRows, has: !!plan, change: () => ctx.set({ mIss: null, mTab: 'quotes' }) },
    // 2
    veh: { rows: vehRows },
    // 3
    prev: {
      known: knownPrev || a.prevFetched === 'ok', unknown: !knownPrev && a.prevFetched !== 'ok',
      rows: [{ k: 'Insurer', v: prevIns || '—' }, { k: 'Policy no', v: prevNo || '—', mono: true }, { k: 'Ends', v: prevEnd || '—' }],
      claimOpts: claimOpts.map((o) => ({ label: o.label, press: o.press, pick: () => { o.pick(); nextUp(); } })),
      claimYes: claimAns === 'yes', claimNo: claimAns === 'no', ncbLine: claimAns === 'no' ? 'NCB carries over: ' + String(sel.ncbNew || sel.ncb || '').replace('→', ' → ') : '',
      odOnly, tpPeriod, tpNo: a.tpNo || '', needTp, onTpNo: (e: any) => put({ tpNo: val(e).toUpperCase() }),
      fetch: fetchPrev, busy: prevBusy, fetched: a.prevFetched === 'ok', fetchLabel: prevBusy ? 'Fetching…' : 'Fetch by reg no',
      insOpts: [{ val: '', label: 'Choose', on: !a.prevIns }].concat(INSURERS.map((x) => ({ val: x, label: x, on: x === a.prevIns }))),
      onIns: (e: any) => put({ prevIns: val(e) }), onNo: (e: any) => put({ prevNo: val(e).toUpperCase() }), onEnd: (e: any) => put({ prevEnd: val(e) }),
      endIso: a.prevEnd && /^\d{4}-/.test(a.prevEnd) ? a.prevEnd : '',
    },
    // 4
    own: {
      rows: ownerRows, kycOnFile, kycOk, kycNeed: !kycOk, busy: a.kyc === 'busy',
      kycLine: kycOnFile ? 'KYC verified · PAN and Aadhaar on file' : 'KYC verified with CKYC · name matches the RC',
      pan, panErr, onPan: (e: any) => put({ pan: val(e).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) }),
      dob: dobIso, needDob: !prof.dob, onDob: (e: any) => put({ dob: val(e) }),
      verify, verifyOff: canVerify ? '' : '-off', verifyLabel: a.kyc === 'busy' ? 'Checking…' : 'Verify KYC',
    },
    // 5
    nom: {
      last: !!nomLastName && !a.nomEdit, lastLine: nomLastName + ' · ' + nomLastRel.toLowerCase(),
      ok: !!a.nomOk, keep: () => put({ nomOk: true }), edit: () => put({ nomEdit: true, nomOk: false, nomName: '', nomRel: '', nomAge: '' }),
      editing: !!a.nomEdit || !nomLastName, name: nomName, age: nomAge,
      rels: RELS.map((r) => ({ label: r, press: nomRel === r ? 'true' : 'false', pick: () => put({ nomRel: r }) })),
      onName: (e: any) => put({ nomName: val(e) }), onAge: (e: any) => put({ nomAge: val(e).replace(/\D/g, '').slice(0, 2) }),
      done: () => { if (!nomName.trim() || !nomRel || !/^\d{1,2}$/.test(nomAge)) { ctx.note('Add the nominee’s name, relation and age.'); return; } put({ nomOk: true }); nextUp(); },
      minor: /^\d{1,2}$/.test(nomAge) && +nomAge < 18,
    },
    // 6
    loan: {
      onRc: !!fin, bank: fin, q: fin ? 'Is the ' + fin + ' loan still running?' : 'Is the car on a loan?',
      opts: [{ id: 'yes', label: fin ? 'Yes, running' : 'Yes' }, { id: 'no', label: fin ? 'No, closed' : 'No' }].map((o) => ({ label: o.label, press: loanAns === o.id && (a.loan || !fin) ? 'true' : 'false', pick: () => { put({ loan: o.id as any }); if (o.id === 'no' || fin) nextUp(); } })),
      closed: !!fin && a.loan === 'no', yesNoBank: a.loan === 'yes' && !fin, bankText: a.loanBank || '', onBank: (e: any) => put({ loanBank: val(e) }),
    },
    // done
    polNo: st.polNo || '', insurer: plan ? plan.name : '', period,
  };
}
