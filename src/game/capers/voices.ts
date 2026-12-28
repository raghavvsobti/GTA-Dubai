/** Who calls during a caper. All invented. */
import type { Voice } from './types';
const v = (hue: string, pitch: number, en: string, ar: string, hi: string): Voice => ({ name: [en, ar, hi], hue, pitch });
export const VOICES = {
  baker: v('#b4707c', 150, 'Chef Butros', 'الشيف بطرس', 'शेफ़ बुतरोस'),
  aunt: v('#7a3f7a', 290, 'Aunt Salma', 'الخالة سلمى', 'सलमा ख़ाला'),
  boss: v('#2c5f8a', 120, 'Mr. Fernando, head valet', 'السيد فرناندو، رئيس الموقف', 'श्री फ़र्नांडो, हेड वैले'),
  guest: v('#8a6d1f', 180, 'A guest', 'أحد الضيوف', 'एक मेहमान'),
  film: v('#a8322a', 210, 'Vikram, director', 'المخرج فيكرام', 'निर्देशक विक्रम'),
  money: v('#4a4f55', 110, 'The producer', 'المنتج', 'प्रोड्यूसर'),
  hamad: v('#a8651f', 130, 'Hamad, falconer', 'حمد الصقّار', 'हमद, बाज़ वाले'),
  karak: v('#7a4a36', 160, 'Usha of Usha Karak', 'أوشا صاحبة الكرك', 'ऊषा, ऊषा कड़क वाली'),
  mother: v('#5c4a94', 250, 'Mother of Usha', 'أم أوشا', 'ऊषा की माँ'),
  camp: v('#14806f', 140, 'Saif, desert rescue', 'سيف من إنقاذ الصحراء', 'सैफ़, रेगिस्तान बचाव'),
  lost: v('#8a6d1f', 230, 'Somebody in the sand', 'شخص عالق في الرمال', 'रेत में फँसा कोई'),
  bibi: v('#b4532a', 240, 'Bibi’s Kitchen', 'مطبخ بيبي', 'बीबी का किचन'),
  hungry: v('#4a7a3f', 190, 'A hungry customer', 'زبون جائع', 'एक भूखा ग्राहक'),
  omar: v('#2f6b47', 170, 'Omar, on the metro', 'عمر من المترو', 'उमर, मेट्रो से'),
  grin: v('#a8322a', 200, 'Rico, the grin', 'ريكو صاحب الابتسامة', 'रीको, मुस्कान वाला'),
  pit: v('#2c5f8a', 220, 'Mei in the pit', 'مي من الصيانة', 'पिट से मेई'),
  granny: v('#7a3f7a', 260, 'A voice with a riddle', 'صوت يحمل لغزا', 'पहेली वाली आवाज़'),
  tv: v('#2c5f8a', 210, 'Camel TV', 'قناة الهجن', 'ऊँट टीवी'),
  party: v('#b4707c', 270, 'Lina, party boss', 'لينا، رئيسة الحفلة', 'लीना, पार्टी बॉस'),
  dana: v('#c58a12', 230, 'Dana, no birthday plans', 'دانة، بلا خطط لعيد ميلادها', 'दाना, जन्मदिन का कोई प्लान नहीं'),
  duck: v('#c58a12', 115, 'Captain Pereira, duck boat', 'القبطان بيريرا، قارب البطة', 'कैप्टन परेरा, डक बोट'),
  shop: v('#4a4f55', 150, 'Showroom', 'صالة العرض', 'शोरूम'),
  buyer: v('#5c4a94', 200, 'The buyer', 'المشتري', 'ख़रीदार'),
} satisfies Record<string, Voice>;
export type Who = keyof typeof VOICES;
