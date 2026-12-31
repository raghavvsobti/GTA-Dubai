import vehicles from '../../data/vehicles.json';
import { SHORT_RATES } from './shifts';
import { nameOf } from '../core/models';
import { dailyMission, dubaiDay } from './play/daily';
import type { CarSpec, Density, Mission, Mode, PlacePoint, PropertySpec, SkillKey, Weather } from './api';

/** One line about each car. Everything else about it is in data/vehicles.json. */
const ABOUT: Record<string, string> = {
  sunny: 'Low price, low running cost. A good first car.',
  mini: 'Short and light. It fits the small bays in Deira.',
  corolla: 'Calm and light to steer. Clear view to all sides.',
  civic: 'Low seat, quick steering. Hold your distance.',
  camry: 'The mid-size sedan that most taxis here use.',
  tucson: 'A family SUV with a high seat and short overhangs.',
  sportage: 'A family SUV. Check the wide rear pillar before you change lane.',
  pajero: 'A used off-roader with the spare wheel on the door.',
  hilux: 'Long and heavy. It teaches you to plan your braking.',
  jetour: 'A square, wide SUV. Leave space at the sides.',
  fortuner: 'Seven seats on a truck frame. High seat, more body roll.',
  modely: 'Instant torque and strong lift-off braking.',
  f150: 'Almost six metres long. Choose your parking space with care.',
  mustang: 'Rear drive and a long bonnet. Press the pedal gently in the rain.',
  yukon: 'Over five metres and two metres wide. Watch the lane edges.',
  patrol: 'Strong and heavy. It needs more road to stop than you expect.',
  lc300: 'Built for sand, at home on Sheikh Zayed Road.',
  x5: 'Quick for its size. The speed limit stays the same.',
  p911: 'Fast and low. The limit is the same for you.',
  lx600: 'Soft ride, tall body. Turn in slowly.',
  sclass: 'Quiet at 120. Watch the speed, you will not feel it.',
  rangerover: 'A quiet cabin with a high seat. Watch the speed.',
  gclass: 'Flat glass, square corners, a lot of power. Brake early.',
};
/** The showroom, cheapest first. Prices in dirhams, near the UAE list price of the real car. */
export const CARS: CarSpec[] = vehicles.models.map(m => ({ id: m.id, name: nameOf(m), category: m.category as CarSpec['category'], price: m.price, power: m.hp, mass: m.mass, topSpeed: m.topSpeed, zeroTo100: m.zeroTo100, drive: m.drive as CarSpec['drive'], blurb: ABOUT[m.id] })).sort((a, b) => a.price - b.price);

const pl = (name: string, ar: string, x: number, y: number, kind: string, district: string): PlacePoint => ({ name, ar, x, y, kind, district });
/** Positions match data/destinations.json and data/landmarks.json. The router snaps each one to a public road. */
export const P = {
  karama: pl('Al Karama', 'الكرامة', 460, 330, 'district', 'Al Karama'), burj: pl('Burj Khalifa', 'برج خليفة', -2605, -5294, 'landmark', 'Downtown Dubai'), burjuman: pl('BurJuman', 'برجمان', 260, 900, 'shopping_mall', 'Al Mankhool'), mall: pl('Dubai Mall', 'دبي مول', -2060, -5330, 'shopping_mall', 'Downtown Dubai'),
  coast: pl('Jumeira Street', 'شارع جميرا', -5701, -4343, 'road', 'Jumeira'), mankhool: pl('Al Mankhool', 'المنخول', -456, 500, 'district', 'Al Mankhool'), dxb1: pl('Dubai International Airport Terminal 1', 'مطار دبي الدولي، المبنى 1', 5320, 410, 'airport', 'Al Garhoud'), dcc: pl('Deira City Centre', 'سيتي سنتر ديرة', 3060, 760, 'shopping_mall', 'Port Saeed'), marina: pl('Dubai Marina Mall', 'دبي مارينا مول', -16115, -18647, 'shopping_mall', 'Dubai Marina'),
  bay: pl('Business Bay Metro Station', 'محطة الخليج التجاري', -3980, -5900, 'metro_station', 'Business Bay'), jbr: pl('The Walk JBR', 'ذا ووك جي بي آر', -16647, -17964, 'beach', 'Jumeirah Beach Residence'), moe: pl('Mall of the Emirates', 'مول الإمارات', -10060, -14060, 'shopping_mall', 'Al Barsha'), palm: pl('Atlantis The Palm', 'أتلانتس النخلة', -18286, -12420, 'landmark', 'Palm Jumeirah'),
  intl: pl('International City', 'المدينة العالمية', 10880, -8840, 'district', 'International City'), downtown: pl('Dubai Mall', 'دبي مول', -2060, -5330, 'shopping_mall', 'Downtown Dubai'), dic: pl('Dubai Internet City Metro Station', 'محطة مدينة دبي للإنترنت', -12731, -15824, 'metro_station', 'Dubai Internet City'), gv: pl('Global Village', 'القرية العالمية', 700, -19300, 'attraction', 'Global Village'),
  hatta: pl('Hatta Heritage Village', 'قرية حتا التراثية', 82720, -49440, 'museum', 'Hatta'), frame: pl('Dubai Frame', 'برواز دبي', 37, -1057, 'landmark', 'Zabeel'), museum: pl('Museum of the Future', 'متحف المستقبل', -1831, -2868, 'landmark', 'Trade Centre'), sail: pl('Burj Al Arab', 'برج العرب', -11400, -11600, 'landmark', 'Umm Suqeim'), jmosque: pl('Jumeirah Mosque', 'مسجد جميرا', -3473, -1222, 'mosque', 'Jumeirah'),
  festival: pl('Dubai Festival City Mall', 'دبي فستيفال سيتي مول', 5264, -2554, 'shopping_mall', 'Dubai Festival City'), mirdif: pl('Mirdif City Centre', 'سيتي سنتر مردف', 10835, -3182, 'shopping_mall', 'Mirdif'), kite: pl('Kite Beach', 'كايت بيتش', -9224, -8866, 'beach', 'Umm Suqeim'), mercato: pl('Mercato Shopping Mall', 'ميركاتو مول', -4737, -3176, 'shopping_mall', 'Jumeirah'), wtc: pl('Dubai World Trade Centre', 'مركز دبي التجاري العالمي', -1208, -2274, 'commercial', 'Trade Centre'),
  outlet: pl('Dubai Outlet Mall', 'دبي أوتلت مول', 10125, -19248, 'shopping_mall', 'Dubai Outlet City'), expo: pl('Expo City Dubai', 'مدينة إكسبو دبي', -15037, -31548, 'attraction', 'Expo City'), safa: pl('Safa Park', 'حديقة الصفا', -5450, -6650, 'park', 'Al Wasl'), ibn: pl('Ibn Battuta Mall', 'ابن بطوطة مول', -18153, -22157, 'shopping_mall', 'Jebel Ali'), oasis: pl('Dubai Silicon Oasis', 'واحة دبي للسيليكون', 8623, -13655, 'district', 'Dubai Silicon Oasis'), quoz: pl('Oasis Mall', 'أواسيس مول', -5866, -8364, 'shopping_mall', 'Al Quoz'),
};
export const HOME_DEFAULT = P.karama;

type Opt = { via?: PlacePoint[]; weather?: Weather; time?: number; density?: Density; mode?: Mode };
const M = (id: string, kind: Mission['kind'], title: string, from: PlacePoint, to: PlacePoint, level: number, reward: number, brief: string, objectives: string[], hazards: string[], o: Opt = {}): Mission => ({ id, kind, title, from, to, level, reward, brief, objectives, hazards, mode: o.mode ?? ({ journey: 'mission', lesson: 'school', assessment: 'assessment', hazard: 'hazard', parking: 'parking', daily: 'mission', weekly: 'mission' } as const)[kind], via: o.via, weather: o.weather, time: o.time, density: o.density });

export const JOURNEYS: Mission[] = [
  M('karama-burj', 'journey', 'Al Karama to Burj Khalifa', P.karama, P.burj, 1, 900, 'Leave the grid of Karama, join Sheikh Zayed Road and take the Downtown exit.', ['Pick your lane before each junction', 'Merge at the speed of the traffic', 'Move right early for the exit'], ['Lane drops near Trade Centre', 'Late lane changes before the exit', 'Pedestrians in Karama']),
  M('burjuman-mall', 'journey', 'BurJuman to Dubai Mall', P.burjuman, P.mall, 1, 900, 'Cross Bur Dubai and reach the mall through Downtown.', ['Read the overhead signs', 'Hold one lane through the junctions'], ['Buses at stops', 'Queues at the mall ramps']),
  M('mankhool-dxb', 'journey', 'Al Mankhool to Airport Terminal 1', P.mankhool, P.dxb1, 2, 1100, 'Cross the creek and find the airport approach.', ['Choose the bridge lane early', 'Follow the terminal signs'], ['Fast merging at the bridge', 'Taxis that stop suddenly']),
  M('dcc-marina', 'journey', 'Deira City Centre to Dubai Marina', P.dcc, P.marina, 3, 2000, 'Drive the length of Sheikh Zayed Road and leave it at the Marina.', ['Keep a two second gap', 'Hold a steady speed', 'Plan the exit two kilometres ahead'], ['Long merges', 'Vehicles closing from behind']),
  M('bay-jbr', 'journey', 'Business Bay to JBR', P.bay, P.jbr, 3, 1700, 'Get onto the highway from Business Bay and finish at the beach.', ['Use the full slip road', 'Slow down before the ramp ends'], ['Weaving traffic near interchanges', 'People near The Walk']),
  M('moe-palm', 'journey', 'Mall of the Emirates to Palm Jumeirah', P.moe, P.palm, 2, 1300, 'Leave Al Barsha, cross the highway and drive up the trunk of the Palm.', ['Stay in lane through the interchange', 'Watch the limit on the trunk'], ['Short ramps', 'Resort traffic']),
  M('intl-downtown', 'journey', 'International City to Downtown Dubai', P.intl, P.downtown, 3, 1600, 'A common morning commute past Ras Al Khor.', ['Lane choice at each split', 'Smooth braking in queues'], ['Trucks', 'Queues at exits'], { density: 'peak', time: 7.75 }),
  M('karama-dic', 'journey', 'Al Karama to Dubai Internet City', P.karama, P.dic, 3, 1700, 'The office run. Try it until you need no guidance.', ['Join and leave the highway cleanly', 'Keep right except to pass'], ['Lane drops', 'Fast traffic on the left']),
  M('marina-gv', 'journey', 'Dubai Marina to Global Village', P.marina, P.gv, 4, 1900, 'An evening drive inland across the big highways.', ['Follow road numbers', 'Use low beam after sunset'], ['Dark ramps', 'Event traffic'], { time: 18.5 }),
  M('dubai-hatta', 'journey', 'Dubai to Hatta', P.festival, P.hatta, 6, 5200, 'More than 100 km across the desert to the mountains. The road leaves the emirate for a while, as it does in real life.', ['Hold your focus on long straights', 'Slow for each roundabout and town', 'Follow the changing limits'], ['Trucks', 'Camels and sand near the road in real life', 'Long bends in the hills'], { density: 'light' }),
  M('mosque-sail', 'journey', 'Jumeirah coast road', P.jmosque, P.sail, 1, 800, 'A slower drive along the coast to Burj Al Arab.', ['Stop smoothly at signals', 'Watch for people crossing'], ['Crossings', 'Cars that turn across you'], { via: [P.coast] }),
  M('mirdif-expo', 'journey', 'Mirdif to Expo City', P.mirdif, P.expo, 5, 2400, 'Cross the whole city on the outer highways.', ['Hold the limit for 40 minutes', 'Pick exits by number'], ['Trucks', 'Wind and sand'], { weather: 'dust' }),
  M('museum-sunset', 'journey', 'The Museum at sunset', P.karama, P.burj, 2, 1400, 'Leave Karama at dusk, pass the Museum of the Future and finish at Burj Khalifa.', ['Visit every stop', 'Read signs early', 'Move right early for the exit'], ['Pedestrians in Karama', 'Glare'], { via: [P.museum], time: 17.75, density: 'normal', weather: 'clear' }),
  M('dxb-rain', 'journey', 'Rainy airport pickup', P.dxb1, P.mankhool, 3, 1500, 'Bring a passenger home to Al Mankhool through evening rain.', ['Lights on', 'Smooth braking in queues', 'Read the overhead signs'], ['Taxis that stop suddenly', 'Queues at exits'], { time: 20, density: 'peak', weather: 'rain' }),
];

export const LESSONS: Mission[] = [
  M('l-start', 'lesson', 'Move off and stop', P.karama, P.burjuman, 1, 150, 'Belt, lights, mirrors, then move. Stop smoothly at each signal.', ['Fasten the belt', 'Gentle pedals', 'Stop behind the line'], ['Pedestrians'], { density: 'light', time: 10 }),
  M('l-lanes', 'lesson', 'Hold your lane', P.frame, P.jmosque, 1, 180, 'Stay in the centre of one lane.', ['Look far ahead', 'Small steering moves'], ['Parked cars'], { density: 'light', time: 10 }),
  M('l-change', 'lesson', 'Mirror, signal, move', P.jmosque, P.safa, 1, 220, 'Change lanes in the right order: mirror, signal, look, move.', ['Check the mirror', 'Signal for three seconds', 'Move when the gap is clear'], ['Cars in your blind spot'], { density: 'light', time: 10 }),
  M('l-signals', 'lesson', 'Signals and turn lanes', P.burjuman, P.dcc, 1, 220, 'Read the arrows on the road and pick the lane that goes your way.', ['Enter the correct turn lane', 'Stop on amber when it is safe'], ['Late signal changes'], { density: 'light', time: 11 }),
  M('l-round', 'lesson', 'Roundabouts', P.oasis, P.outlet, 2, 260, 'Give way, pick the lane for your exit and signal right when you leave.', ['Slow down early', 'Give way to the left', 'Signal your exit'], ['Fast cars inside the ring'], { density: 'light', time: 10 }),
  M('l-merge', 'lesson', 'Join a highway', P.wtc, P.quoz, 2, 280, 'Use the slip road to match the speed, then merge.', ['Build speed on the ramp', 'Find a gap early'], ['Trucks in the right lane'], { time: 10 }),
  M('l-exit', 'lesson', 'Leave a highway', P.quoz, P.moe, 2, 280, 'Move right in time and slow down on the ramp, not before it.', ['Read the exit number', 'Change one lane at a time'], ['Exit-only lanes'], { time: 10 }),
  M('l-gap', 'lesson', 'Keep a safe gap', P.safa, P.moe, 2, 260, 'Hold two seconds or more behind the car ahead.', ['Count two seconds', 'Lift off early'], ['Sudden braking'], { density: 'peak', time: 8 }),
  M('l-uturn', 'lesson', 'U-turns', P.kite, P.mercato, 2, 240, 'Turn round only where the road allows it.', ['Use the left lane', 'Give way to oncoming cars'], ['Fast oncoming traffic'], { time: 11 }),
  M('l-night', 'lesson', 'Drive at night', P.frame, P.festival, 3, 320, 'Use low beam and leave a longer gap.', ['Low beam on', 'Slow down on dark roads'], ['Glare', 'People in dark clothes'], { time: 21 }),
  M('l-rain', 'lesson', 'Drive in rain', P.mall, P.festival, 3, 360, 'Grip falls and stopping takes longer.', ['Lower your speed', 'Double the gap'], ['Standing water'], { weather: 'rain', time: 9 }),
];

export const ASSESSMENTS: Mission[] = [
  M('a-city', 'assessment', 'City practice test', P.karama, P.dcc, 2, 700, 'A scored city drive modelled on published UAE rules. It is not an official RTA test.', ['No major mistake', 'Correct lane at every junction'], ['Pedestrians', 'Late signals']),
  M('a-highway', 'assessment', 'Highway practice test', P.wtc, P.moe, 3, 900, 'Join, pass, hold a gap and exit. Not an official RTA test.', ['Clean merge', 'Two second gap', 'Correct exit'], ['Fast traffic behind']),
  M('a-night', 'assessment', 'Night practice test', P.mercato, P.bay, 4, 1000, 'Lights, distance and lane discipline after dark. Not an official RTA test.', ['Lights on', 'Read signs early'], ['Glare'], { time: 20.5 }),
  M('a-full', 'assessment', 'Full practice test', P.dxb1, P.burj, 5, 1500, 'City, bridge, highway and Downtown in one drive. Not an official RTA test.', ['Pass every skill'], ['Everything'], { density: 'peak' }),
];

export const HAZARDS: Mission[] = [
  M('h-cutin', 'hazard', 'Cut-ins', P.wtc, P.quoz, 2, 600, 'Drivers change lanes in front of you. See it early and lift off.', ['Watch the front wheels of cars beside you', 'Cover the brake'], ['Cars that move without signals'], { density: 'peak' }),
  M('h-brake', 'hazard', 'Sudden braking', P.safa, P.moe, 2, 600, 'Cars ahead stop hard. Your gap decides the result.', ['Keep the gap', 'Brake in a straight line'], ['Queues after bends'], { density: 'peak' }),
  M('h-people', 'hazard', 'People on foot', P.burjuman, P.dcc, 2, 600, 'Old Dubai at a busy hour. Read the pavement as well as the road.', ['Slow near crossings', 'Look for feet between cars'], ['People who step out'], { density: 'normal', time: 18 }),
  M('h-sand', 'hazard', 'Sandstorm', P.gv, P.oasis, 4, 800, 'You see less than you need at normal speed. Drive to what you see.', ['Low beam on', 'Longer gap', 'No sudden moves'], ['Cars with no lights'], { weather: 'sandstorm', density: 'light', time: 15 }),
];

export type BayKind = 'parallel' | 'angle' | 'straight' | 'reverse' | 'tight' | 'mall';
export const PARKING: (Mission & { bay: BayKind })[] = [
  ['p-straight', 'straight', 'Drive into a bay', P.karama, 1, 200], ['p-angle', 'angle', 'Angle bay', P.mankhool, 1, 220], ['p-reverse', 'reverse', 'Reverse into a bay', P.jmosque, 1, 260], ['p-parallel', 'parallel', 'Parallel parking', P.burjuman, 2, 320], ['p-tight', 'tight', 'Garage space', P.safa, 2, 340], ['p-mall', 'mall', 'Mall car park', P.moe, 2, 300],
].map(([id, bay, title, at, level, reward]) => ({ ...M(id as string, 'parking', title as string, at as PlacePoint, at as PlacePoint, level as number, reward as number, 'A practice bay next to a real street. The bay is ours, not a real marking.', bay === 'reverse' ? ['Stop past the bay', 'Reverse slowly', 'Finish inside the lines'] : ['Line up early', 'Stop inside the lines', 'Hold still for two seconds'], ['Cars beside the bay'], { density: 'empty', time: 10 }), bay: bay as BayKind }));

/** Every device shows the same daily drive and the same tour of the week. The day ends at midnight in Dubai. */
export const dayKey = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function timed(d = new Date()): Mission[] {
  const n = dubaiDay(d.getTime()), w = Math.floor((n + 3) / 7), tours = [[P.frame, P.museum, P.sail, P.palm], [P.jmosque, P.kite, P.sail, P.jbr], [P.dxb1, P.festival, P.mirdif, P.oasis], [P.burj, P.museum, P.frame, P.dcc]], t = tours[Math.abs(w) % tours.length];
  return [dailyMission(n), M(`w-${w}`, 'weekly', `Tour: ${t.map(p => p.name).join(', ')}`, t[0], t[3], 2, 3600, 'One tour each week with stops on the way.', ['Visit every stop', 'No critical mistake'], ['A long drive'], { via: t.slice(1, 3) })];
}

const H = (id: string, name: string, district: string, kind: PropertySpec['kind'], price: number, rent: number, garage: number, x: number, y: number, blurb: string): PropertySpec => ({ id, name, district, kind, price, rent, garage, x, y, blurb });
/** Fictional homes on real streets. Names and prices are invented for the game. */
export const PROPERTIES: PropertySpec[] = [
  H('karama', 'Karama room and kitchen', 'Al Karama', 'studio', 0, 0, 1, 460, 330, 'Where you start. Close to everything, parking is a puzzle.'),
  H('deira', 'Creek view studio', 'Deira', 'studio', 24000, 60, 1, 1500, 2300, 'Old Dubai, water and noise.'),
  H('intl', 'International City flat', 'International City', 'apartment', 42000, 110, 1, 10880, -8840, 'Low price, long commute.'),
  H('oasis', 'Silicon Oasis flat', 'Dubai Silicon Oasis', 'apartment', 68000, 170, 2, 8400, -13500, 'Wide roads and roundabouts at the door.'),
  H('barsha', 'Barsha apartment', 'Al Barsha', 'apartment', 95000, 235, 2, -9700, -14700, 'Two minutes from the highway.'),
  H('mirdif', 'Mirdif townhouse', 'Mirdif', 'townhouse', 160000, 390, 3, 12500, -2600, 'Quiet street, covered parking.'),
  H('bay', 'Business Bay high floor', 'Business Bay', 'apartment', 210000, 520, 2, -3188, -6700, 'You see every lane of the city from here.'),
  H('marina', 'Marina apartment', 'Dubai Marina', 'apartment', 260000, 640, 2, -15900, -18200, 'Water below, traffic around.'),
  H('jumeirah', 'Jumeirah garden villa', 'Jumeirah', 'villa', 520000, 1250, 5, -4900, -3700, 'A short walk to the beach.'),
  H('palm', 'Palm frond villa', 'Palm Jumeirah', 'villa', 900000, 2100, 6, -16631, -14133, 'One road in, one road out.'),
  H('downtown', 'Downtown penthouse', 'Downtown Dubai', 'penthouse', 1200000, 2800, 4, -2700, -5000, 'The fountain is your neighbour.'),
];

/** Delivery shifts: parcels to a few doors inside a wide time window. The via points and the end are the doors. The pay comes from src/game/shift.ts, the reward here is its best case. */
export const SHIFTS: Mission[] = [
  { ...M('shift-bay', 'journey', 'Parcel shift: Business Bay', pl('Noor Freight, Business Bay', 'نور للشحن، الخليج التجاري', -3188, -6700, 'commercial', 'Business Bay'), pl('Ramada Downtown Dubai', 'رمادا داون تاون دبي', -2776, -5776, 'hotel', 'Downtown Dubai'), 1, 180, 'Three parcels from Noor Freight to three doors. Stop at each door. The window is wide: a calm drive pays best.', ['Stop at each door', 'Drive every leg without a mistake', 'Hand over each parcel inside the window'], ['Narrow streets between the towers', 'People at the hotel doors'],
    { via: [pl('DAMAC Maison Canal Views', 'داماك ميزون كانال فيوز', -4002, -6695, 'hotel', 'Business Bay'), pl('ME Dubai Hotel', 'فندق مي دبي', -3831, -6996, 'hotel', 'Business Bay')], time: 17.2, density: 'light' }), shift: true },
  // Short shifts of about three to four minutes, for the car fund of src/game/shifts.ts.
  { ...M('short-parcel', 'journey', 'Short shift: parcels', pl('Noor Freight, Business Bay', 'نور للشحن، الخليج التجاري', -3188, -6700, 'commercial', 'Business Bay'), pl('Marasi Drive, north end', 'مراسي درايف، الطرف الشمالي', -3107, -6289, 'commercial', 'Business Bay'), 1, 400, 'One parcel to a door, then the signed papers to a second door. Care pays: brake softly, signal, stop at the door.', ['Stop at the door', 'Drive every leg without a mistake'], ['Narrow streets between the towers'],
    { via: [pl('Offices at Dubai Waterfront', 'مكاتب في واجهة دبي المائية', -3217, -6483, 'commercial', 'Business Bay')], time: 10.5, density: 'light' }), shift: true, rates: SHORT_RATES },
  { ...M('short-ride', 'journey', 'Short shift: a passenger', pl('Marasi Drive, Business Bay', 'مراسي درايف، الخليج التجاري', -3533, -6523, 'commercial', 'Business Bay'), pl('Offices in north Business Bay', 'مكاتب شمال الخليج التجاري', -3260, -5841, 'commercial', 'Business Bay'), 1, 400, 'Pick up a passenger and drive them to the office. Smooth braking, indicators and a calm stop pay best.', ['Stop for the passenger', 'Drive every leg without a mistake'], ['People at the hotel doors'],
    { via: [pl('Apartments in north Business Bay', 'شقق شمال الخليج التجاري', -3436, -5859, 'apartments', 'Business Bay')], time: 16.5, density: 'light' }), shift: true, rates: SHORT_RATES, rider: true },
];

export const MISSIONS = () => [...JOURNEYS, ...SHIFTS, ...ASSESSMENTS, ...HAZARDS, ...PARKING, ...timed()];

/** Which lesson trains which skill. Used for the advice after a drive. */
/** Where "Drive now" on the first screen leads. */
export const FIRST_LESSON = 'l-start';
export const TRAINS: Record<SkillKey, string> = { lane: 'l-lanes', speed: 'l-start', indicator: 'l-change', route: 'l-exit', following: 'l-gap', mirrors: 'l-change', signals: 'l-signals', braking: 'l-start', steering: 'l-lanes', hazard: 'h-cutin', parking: 'p-straight' };
export const GOOD: Record<SkillKey, string> = { lane: 'You kept your lane well.', speed: 'You held the limit.', indicator: 'You signalled before your moves.', route: 'You followed the route.', following: 'You kept a safe gap.', mirrors: 'You checked your mirrors before moving.', signals: 'You handled every signal correctly.', braking: 'Your braking was smooth.', steering: 'Your steering was calm.', hazard: 'You reacted in time to hazards.', parking: 'You parked inside the lines.' };

export const levelFor = (xp: number) => Math.floor(Math.sqrt(xp / 120)) + 1;
export const xpFor = (level: number) => (level - 1) ** 2 * 120;
/** 25 km/h of urban traffic is worth more practice than an empty highway, so XP follows skill and distance, never speed. */
export function rewardFor(m: Mission | null, score: number, critical: boolean, km: number, done: boolean) {
  const xp = Math.round((done ? 60 : 15) + Math.min(km, 60) * 6 * score / 100 + (critical ? 0 : score * .9)); if (!done || critical) return { xp: critical ? Math.round(xp * .4) : xp, money: 0 };
  return { xp, money: Math.round((m ? m.reward : 80 + km * 45) * (score >= 92 ? 1.25 : score >= 82 ? 1 : score >= 70 ? .75 : .4)) };
}

export const ACHIEVEMENTS: { id: string; name: string; test: (a: { score: number; clean: boolean; km: number; total: number; mission: string | null; night: boolean; mode: Mode; streak: number; districts: number; money: number; props: number; reroutes: number; completed: boolean }) => boolean }[] = [
  { id: 'first', name: 'First journey', test: a => a.completed }, { id: 'clean', name: 'A drive without a mistake', test: a => a.completed && a.clean && a.km > 2 }, { id: 'gradeA', name: 'Grade A', test: a => a.completed && a.score >= 92 && a.km > 2 }, { id: 'burj', name: 'Karama to Burj Khalifa', test: a => a.mission === 'karama-burj' && a.completed },
  { id: 'hatta', name: 'The road to Hatta', test: a => a.mission === 'dubai-hatta' && a.completed }, { id: 'memory', name: 'No guidance needed', test: a => a.mode === 'memory' && a.completed && a.reroutes === 0 }, { id: 'night', name: 'Night driver', test: a => a.night && a.completed && a.score >= 82 && a.km > 3 }, { id: 'km100', name: '100 km driven', test: a => a.total >= 100000 },
  { id: 'km500', name: '500 km driven', test: a => a.total >= 500000 }, { id: 'streak7', name: 'Seven days in a row', test: a => a.streak >= 7 }, { id: 'district20', name: '20 districts', test: a => a.districts >= 20 }, { id: 'district100', name: '100 districts', test: a => a.districts >= 100 }, { id: 'owner', name: 'First home bought', test: a => a.props > 1 }, { id: 'test', name: 'Practice test passed', test: a => a.mode === 'assessment' && a.completed && a.score >= 82 },
];
