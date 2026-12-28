/** Places on the helicopter, x ahead, y up, z to the right, in metres. The model and the picture use the same ones. */
type V3 = [number, number, number];
export const /** middle of the main rotor */ HUB: V3 = [.25, 3.32, 0], /** of the tail rotor */ FAN: V3 = [-7.35, 2.95, 0], /** where the search lamp hangs */ LAMP: V3 = [2.35, .44, 0], ROTOR = 5.3;
/** Position lamps: left red, right green, tail white; and the two lamps under the belly. */
export const TIP: V3 = [-5.65, 2.8, 1.16], END: V3 = [-8.35, 4.4, 0], BELLY: V3 = [-.3, .8, .2];
