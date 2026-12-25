/** What a question shows: a traffic sign, a junction from above, a piece of road from above. src/ui/signs draws them from this data. */
export type SignId =
  | 'stop' | 'giveway' | 'noentry' | 'closed' | 'noleft' | 'noright' | 'nouturn' | 'noovertake' | 'nostop' | 'nopark' | 'nohorn' | 'notrucks' | 'nopeople' | 'nobikes' | 'maxheight' | 'maxweight' | 'limit' | 'endlimit' | 'ahead' | 'turnright' | 'keepright' | 'circle' | 'cycles'
  | 'bendright' | 'bends' | 'cross' | 'tee' | 'sideroad' | 'circleahead' | 'signals' | 'peopleahead' | 'children' | 'camels' | 'hump' | 'slippery' | 'narrows' | 'works' | 'steep' | 'sand' | 'twoway' | 'merge' | 'wind' | 'stopahead' | 'danger'
  | 'parking' | 'crossing' | 'hospital' | 'fuel' | 'deadend' | 'route' | 'sight' | 'exit' | 'uturn' | 'bus' | 'disabled';
/** Arms of a junction: the south arm is the road you come from. */
export type Arm = 'S' | 'E' | 'N' | 'W';
export type Vehicle = 'car' | 'bus' | 'police' | 'ambulance' | 'bike';
export interface Mover { /** you = the player, otherwise a letter */ id: 'you' | 'a' | 'b' | 'c'; from: Arm; to: Arm; type?: Vehicle; /** already in the roundabout */ inside?: boolean; /** lane before the junction, 0 = the one beside the middle of the road */ lane?: number }
export interface JunctionPic { t: 'junction'; shape: 'cross' | 'tee' | 'circle'; /** arms with a STOP sign, a give way sign or lights */ signs?: Partial<Record<Arm, 'stop' | 'giveway' | 'red' | 'amber' | 'green' | 'off'>>; cars: Mover[]; /** arms with people on a zebra crossing */ people?: Arm[]; zebra?: Arm[]; box?: boolean; officer?: boolean; /** lanes in each direction, 1 without a value */ lanes?: number; arrows?: ('left' | 'ahead' | 'right')[] }
export type LineType = 'none' | 'broken' | 'solid' | 'solidbroken' | 'brokensolid' | 'double';
/** Traffic drives up the picture. lines[i] stands to the right of lane i. lanes counts from the left, against = lanes with oncoming traffic on the left. */
export interface RoadPic { t: 'road'; lanes: number; against?: number; lines: LineType[]; yellow?: boolean; shoulder?: boolean; mark?: 'stop' | 'giveway' | 'zebra' | 'arrows' | 'hatch' | 'bus' | 'hump' | 'exit'; arrows?: ('left' | 'ahead' | 'right' | 'aheadright')[]; cars?: { id: 'you' | 'a' | 'b' | 'c'; lane: number; at: number; type?: Vehicle; go?: 'left' | 'right'; lights?: 'brake' | 'hazard' }[]; kerb?: 'yellow' }
export type Pic = { t: 'sign'; id: SignId; n?: number | string } | JunctionPic | RoadPic;
