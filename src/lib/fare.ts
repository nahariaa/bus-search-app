// Gazette 66-2020/Ext., pp. 693 & 695. All money here is integer paise.
export const classes = {
  ordinary: 'Ordinary',
  hvac: 'AC / HVAC',
  luxury: 'Luxury · old Volvo',
  super: 'Super luxury · Volvo',
};
export function estimateFare(input: string, service: string) {
  const value = input.trim();
  if (!/^\d+$/.test(value)) return;
  const km = Number(value);
  if (km < 1 || km > 2000) return;
  const rate = service === 'ordinary' ? km > 100 ? 105 : 100
    : service === 'hvac' ? 150 : service === 'luxury' ? 175 : service === 'super' ? 250 : undefined;
  if (rate === undefined) return;
  const gross = km * rate;
  const charge = Math.max(500, gross);
  // Gazette says nearest (tie unspecified). Web table says round up.
  return { km, rate, gross, low: Math.floor((charge + 49) / 100), high: Math.ceil(charge / 100) };
}
