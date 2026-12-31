/** Interpret existing random driver traits without consuming another random number. */
export function temperament(a: { kind:string; f:number; T:number; am:number; sloppy:boolean }) {
  if (!['sedan','suv','hatch','pickup'].includes(a.kind)) return;
  if (a.f < .93) {
    a.T = Math.max(a.T, 1.5);
    a.am = Math.min(a.am, 1.8);
    a.sloppy = false;
  } else if (a.f > 1.04) {
    a.am = Math.max(a.am, 2.1);
  }
}
/** Fraction of daily role draws reserved for delivery workers during meals. */
export function mealRush(hour: number) {
  return hour >= 12 && hour < 14.5 || hour >= 19 && hour < 22;
}
