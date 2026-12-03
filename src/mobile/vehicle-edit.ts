// Edit vehicle details: model and variant, fuel, reg no, chassis no, engine (or motor) no.
// Saved edits are kept per customer and win over the lead data and a Vahan lookup, so every screen
// that reads the vehicle (Overview, Quotes "Before the price", Issue policy) shows the corrected car.
import type { MobileCtx } from './logic';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface VehEdit { model: string; fuel: string; reg: string; chassis: string; engine: string; at: string }
interface Draft extends VehEdit { name: string; motor: boolean; tried: boolean }

const plain = (n: any) => String(n || '').replace(/ \(\+1 car\)$/, '').replace(/ \+1 vehicle$/, '');
export const FUELS = ['Petrol', 'Diesel', 'EV', 'CNG'];
const AT = '1:24 pm';

export const vehEditOf = (ctx: MobileCtx, name: any): VehEdit | null => ((ctx.self.state.mVehE || {})[plain(name)] || null);

/** "ts09ex4521" → "TS09 EX 4521"; Bharat series "22bh1234ab" → "22 BH 1234 AB". Empty when it is not a reg no. */
export function regFormat(t: string): string {
  const x = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const bh = /^(\d{2})BH(\d{4})([A-Z]{1,2})$/.exec(x);
  if (bh) return bh[1] + ' BH ' + bh[2] + ' ' + bh[3];
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{4})$/.exec(x); // state, RTO, series, number: TS 09 EX 4521
  return m ? m[1] + m[2] + ' ' + m[3] + ' ' + m[4] : '';
}

export function openVehEdit(ctx: MobileCtx, name: any, cur: { model: string; fuel: string; reg: string; chassis: string; engine: string; motor: boolean }) {
  const fuel = /electric|^ev$/i.test(cur.fuel) || cur.motor ? 'EV' : FUELS.indexOf(cur.fuel) >= 0 ? cur.fuel : '';
  ctx.set({ mVehEd: { name: plain(name), model: cur.model || '', fuel, reg: cur.reg || '', chassis: cur.chassis || '', engine: cur.engine || '', motor: fuel === 'EV', tried: false, at: '' } });
}

/** m.ved.*: the edit sheet. */
export default function (_v: any, ctx: MobileCtx): any {
  const d: Draft | null = ctx.self.state.mVehEd || null;
  const close = () => ctx.set({ mVehEd: null });
  if (!d) return { open: false, layers: [{ id: 'veh-edit', open: false, close }] };
  const put = (p: Partial<Draft>) => ctx.set({ mVehEd: { ...d, ...p } });
  const val = (e: any) => String((e && e.target && e.target.value) || '');
  const ev = d.fuel === 'EV';
  const regOk = !d.reg.trim() || !!regFormat(d.reg);
  const chassis = d.chassis.trim().toUpperCase().replace(/\s/g, '');
  const chassisNote = !chassis ? '' : /[IOQ]/.test(chassis) ? 'A chassis no (VIN) never has I, O or Q: check for 1 and 0.' : chassis.length !== 17 ? 'Usually 17 characters; this has ' + chassis.length + '. Fine for an older car, else check the RC.' : '';
  const errReg = d.tried && !regOk ? 'Not a reg no. Write it as on the RC, e.g. TS09 EX 4521 or 22 BH 1234 AB.' : '';
  const errNone = d.tried && !d.reg.trim() && !chassis ? 'Add the reg no or the chassis no.' : '';
  const save = () => {
    if (!regOk || (!d.reg.trim() && !chassis)) { put({ tried: true }); return; }
    const rec: VehEdit = {
      model: d.model.trim(), fuel: d.fuel, reg: regFormat(d.reg) || '', chassis, engine: d.engine.trim().toUpperCase().replace(/\s/g, ''), at: AT,
    };
    ctx.set({ mVehE: { ...(ctx.self.state.mVehE || {}), [d.name]: rec }, mVehEd: null, mToast: 'Vehicle details saved' });
  };
  return {
    open: true, close, save,
    model: d.model, reg: d.reg, chassis: d.chassis, engine: d.engine,
    engineK: ev ? 'Motor no' : 'Engine no',
    onModel: (e: any) => put({ model: val(e) }),
    onReg: (e: any) => put({ reg: val(e).toUpperCase() }),
    onRegDone: (e: any) => { const f = regFormat(val(e)); if (f) put({ reg: f }); },
    onChassis: (e: any) => put({ chassis: val(e).toUpperCase() }),
    onEngine: (e: any) => put({ engine: val(e).toUpperCase() }),
    fuels: FUELS.map((f) => ({ label: f, press: d.fuel === f ? 'true' : 'false', pick: () => put({ fuel: f, motor: f === 'EV' }) })),
    errReg, hasErrReg: !!errReg, errNone, hasErrNone: !!errNone, regCls: errReg ? '-bad' : '',
    chassisNote, hasChassisNote: !!chassisNote,
    layers: [{ id: 'veh-edit', open: true, close }],
  };
}
