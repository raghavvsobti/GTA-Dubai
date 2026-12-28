/** Which shapes a caper shows from its first to its last second. They are built behind its start card. The tests play every caper and compare. */
export const NEEDS: Record<string, readonly string[]> = {
  cake: ['floor0', 'floor1', 'floor2', 'floor3', 'floor4', 'plate', 'topper'],
  stunt: ['camera', 'chair', 'cone', 'crane', 'fence', 'filmlamp', 'fog', 'melon', 'star', 'trailer', 'truss'],
  falcon: ['falcon', 'fire', 'flame', 'perch', 'perched', 'ribbon', 'tent', 'tent2', 'tracker', 'wing'],
  valet: ['canopy', 'lamp'],
  tail: ['machine'],
  night: ['cat', 'chair', 'teapot', 'umbrella'],
  key: ['gull', 'gullwing', 'hump', 'splat'],
  camel: ['camel', 'cone', 'flowers', 'leg', 'robot', 'truss'],
  rescue: ['fire', 'flame', 'rod', 'tent', 'tent2'],
  treasure: ['chest', 'mango'],
  metro: ['pretzel'],
  party: ['arch', 'balloon'],
  duck: ['duck', 'duckling', 'pool'],
};
