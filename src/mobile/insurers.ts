/** The insurers the dealer can quote through its broker (same list as the board's INSURERS, without "Other"). */
export const INSURERS = ['IndusInd General', 'ICICI Lombard', 'HDFC ERGO', 'Tata AIG', 'Bajaj Allianz', 'Cholamandalam', 'SBI General', 'New India Assurance', 'Digit', 'Acko', 'Future Generali'];

/** One key per company, so "New India" on an old policy matches "New India Assurance" in the list. */
export const insKey = (name: string) => String(name || '').trim().split(/\s+/)[0].toLowerCase();
export const sameIns = (a: string, b: string) => !!a && !!b && insKey(a) === insKey(b);

/** Every insurer the dealer sells, plus any other name found on a lead (kept as it is written). */
export function insurerList(extra: string[] = []): string[] {
  const out = INSURERS.slice();
  extra.forEach((n) => { if (n && !out.some((o) => sameIns(o, n))) out.push(n); });
  return out.sort((a, b) => a.localeCompare(b));
}
