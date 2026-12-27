/** What the stamps of the sticker book unlock. One stamp = your own photo of one of the 99 places. Nothing is sold, nothing is taken away. */
export interface Reward { at: number; paint?: string; /** a number plate. All plates of the game begin with a zero, so none matches a real car. */ plate?: string; name: [en: string, ar: string, hi: string] }
export const REWARDS: Reward[] = [
  { at: 1, plate: '00001', name: ['Plate 00001', 'لوحة 00001', 'नंबर प्लेट 00001'] },
  { at: 3, paint: '#b4707c', name: ['Rose gold', 'ذهبي وردي', 'रोज़ गोल्ड'] },
  { at: 6, plate: '00100', name: ['Plate 00100', 'لوحة 00100', 'नंबर प्लेट 00100'] },
  { at: 10, paint: '#2f6b47', name: ['Palm green', 'أخضر النخيل', 'पाम हरा'] },
  { at: 18, plate: '00777', name: ['Plate 00777', 'لوحة 00777', 'नंबर प्लेट 00777'] },
  { at: 28, paint: '#5c4a94', name: ['Evening violet', 'بنفسجي المساء', 'शाम का बैंगनी'] },
  { at: 42, plate: '00055', name: ['Plate 00055', 'لوحة 00055', 'नंबर प्लेट 00055'] },
  { at: 60, paint: '#c99a2e', name: ['Desert gold', 'ذهب الصحراء', 'रेगिस्तानी सुनहरा'] },
  { at: 99, plate: '00099', name: ['Plate 00099, all 99 places', 'لوحة 00099، كل الأماكن', 'नंबर प्लेट 00099, सभी 99 जगहें'] },
];
export const unlocked = (stamps: number) => REWARDS.filter(r => stamps >= r.at);
export const nextReward = (stamps: number) => REWARDS.find(r => stamps < r.at) ?? null;
/** The areas of the book, by the group of a place in sights.json, in the order of the pages. */
export const AREAS: Record<string, [en: string, ar: string, hi: string]> = {
  downtown: ['Downtown and Business Bay', 'وسط المدينة والخليج التجاري', 'डाउनटाउन और बिज़नेस बे'],
  oldtown: ['Old Dubai', 'دبي القديمة', 'पुरानी दुबई'],
  creekside: ['Along the Creek', 'على ضفاف الخور', 'क्रीक के किनारे'],
  coast: ['The coast', 'الساحل', 'समुद्र तट'],
  palm: ['Palm and Marina', 'النخلة والمرسى', 'पाम और मरीना'],
  icons: ['City icons', 'معالم المدينة', 'शहर की पहचान'],
  parks: ['Parks', 'الحدائق', 'पार्क'],
  nature: ['Desert and nature', 'الصحراء والطبيعة', 'रेगिस्तान और प्रकृति'],
};
