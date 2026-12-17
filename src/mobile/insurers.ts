/** The insurers the dealer can quote through its broker (same list as the board's INSURERS, without "Other"). */
export const INSURERS = ['IndusInd General', 'ICICI Lombard', 'HDFC ERGO', 'Tata AIG', 'Bajaj General', 'Cholamandalam', 'SBI General', 'New India Assurance', 'Digit', 'Acko', 'Generali Central'];

/** One key per company, so "New India" on an old policy matches "New India Assurance" in the list. */
// old names still on older policies: Future Generali is Generali Central (2025), Bajaj Allianz is Bajaj General (Oct 2025)
const OLD: Record<string, string> = { future: 'generali', reliance: 'indusind' };
export const insKey = (name: string) => { const k = String(name || '').trim().split(/\s+/)[0].toLowerCase(); return OLD[k] || k; };
export const sameIns = (a: string, b: string) => !!a && !!b && insKey(a) === insKey(b);

/** Every insurer the dealer sells, plus any other name found on a lead (kept as it is written). */
export function insurerList(extra: string[] = []): string[] {
  const out = INSURERS.slice();
  extra.forEach((n) => { if (n && !out.some((o) => sameIns(o, n))) out.push(n); });
  return out.sort((a, b) => a.localeCompare(b));
}
