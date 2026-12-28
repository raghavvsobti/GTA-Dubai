/** KHALAS, "finished": the word that everybody in Dubai says, and here the stamp on a form when a life of the game ends. Why it ended, and what the form says about it. No blood, no wound, no mockery of a death: the clerk is only tired. */
import type { Lang } from '../api';
export type Three = readonly [string, string, string];
export type Cause = 'burned' | 'blast' | 'fight' | 'shot' | 'drowned' | 'runover' | 'crash' | 'fall' | 'heat';
export type Group = 'fire' | 'fight' | 'water' | 'road' | 'heat';
export const CAUSES: readonly Cause[] = ['burned', 'blast', 'fight', 'shot', 'drowned', 'runover', 'crash', 'fall', 'heat'];
export const GROUP: Record<Cause, Group> = { burned: 'fire', blast: 'fire', fight: 'fight', shot: 'fight', drowned: 'water', runover: 'road', crash: 'road', fall: 'road', heat: 'heat' };
/** What hit you, for the form and for the book. */
export type By = 'car' | 'taxi' | 'bus' | 'truck' | 'police' | 'bike' | '';
/** the kind of a car of the street, as the form writes it */
export const byOf = (k: string): By => k === 'taxi' || k === 'bus' || k === 'police' ? k : k === 'truck' || k === 'trailer' || k === 'fire' ? 'truck' : k === 'motorcycle' || k === 'delivery' || k === 'cyclist' ? 'bike' : 'car';
const T: Record<Cause, readonly Three[]> = {
  burned: [
    ['Stayed for the smoke', 'بقي من أجل الدخان', 'धुएँ के लिए रुकना'], ['Thought it was the air conditioning', 'الظن أنه المكيف', 'इसे एसी समझ लेना'], ['Looked for the phone first', 'البحث عن الهاتف أولا', 'पहले फ़ोन ढूँढना'], ['Ignored a very orange light', 'تجاهل ضوء برتقالي جدا', 'बहुत नारंगी बत्ती की अनदेखी'], ['Car too hot, also inside', 'السيارة حارة، من الداخل أيضا', 'गाड़ी गरम, अंदर से भी'], ['Waited for the song to end', 'انتظار نهاية الأغنية', 'गाना ख़त्म होने का इंतज़ार']],
  blast: [
    ['Stood where the car was', 'الوقوف في مكان السيارة', 'ठीक वहीं खड़े रहना जहाँ गाड़ी थी'], ['Eight seconds are not ten', 'ثماني ثوان ليست عشرا', 'आठ सेकंड दस नहीं होते'], ['Went back for the sunglasses', 'العودة لأخذ النظارة الشمسية', 'धूप के चश्मे के लिए लौटना'], ['Too close to a loud moment', 'قرب شديد من لحظة صاخبة', 'शोर वाले पल के बहुत पास'], ['Wanted a better view', 'الرغبة في رؤية أوضح', 'बेहतर नज़ारे की चाह'], ['The beeping meant something', 'كان للصفير معنى', 'बीप का कुछ मतलब था']],
  fight: [
    ['Lost a discussion', 'خسارة نقاش', 'एक बहस में हार'], ['Had the last word, but briefly', 'الكلمة الأخيرة، لكن لوقت قصير', 'आख़िरी बात कही, पर थोड़ी देर'], ['Counted one person too few', 'خطأ في العد بشخص واحد', 'गिनती में एक आदमी कम'], ['Picked the quiet one', 'اختيار الشخص الهادئ', 'चुप रहने वाले से उलझना'], ['Led with the chin', 'البدء بالذقن', 'ठुड्डी को आगे रखना'], ['Forgot to stop talking', 'نسيان التوقف عن الكلام', 'बोलना बंद करना भूल जाना']],
  shot: [
    ['Slower than advertised', 'أبطأ من المعلن', 'विज्ञापन से धीमी चाल'], ['Stood behind a small sign', 'الاختباء خلف لوحة صغيرة', 'छोटे बोर्ड के पीछे छिपना'], ['Asked for a warning twice', 'طلب الإنذار مرتين', 'दो बार चेतावनी माँगना'], ['Outnumbered, out of plans', 'العدد أكبر والخطط نفدت', 'सामने ज़्यादा लोग, योजना एक भी नहीं'], ['Ran in a straight line', 'الركض في خط مستقيم', 'सीधी लकीर में दौड़ना'], ['Cover was a flower bed', 'الساتر كان حوض زهور', 'आड़ थी बस फूलों की क्यारी']],
  drowned: [
    ['Took the shortcut to the sea', 'سلوك الطريق المختصر إلى البحر', 'समुद्र का शॉर्टकट लेना'], ['The boat ticket was one dirham', 'تذكرة العبرة كانت بدرهم', 'नाव का टिकट एक दिरहम का था'], ['Overrated own swimming', 'مبالغة في تقدير السباحة', 'अपनी तैराकी पर ज़्यादा भरोसा'], ['Not a submarine after all', 'لم تكن غواصة في النهاية', 'आख़िर पनडुब्बी नहीं निकली'], ['Followed the reflection', 'اتباع الانعكاس', 'परछाईं के पीछे जाना'], ['Swam towards the horizon', 'السباحة نحو الأفق', 'क्षितिज की ओर तैरना']],
  runover: [
    ['Argued with {by}', 'جدال مع {by}', '{by} से बहस'], ['Looked left. It came from the right', 'النظر يسارا. جاءت من اليمين', 'बाएँ देखा। वह दाएँ से आई'], ['The bridge for walkers was 40 m away', 'جسر المشاة كان على بعد 40 مترا', 'पैदल पुल 40 मीटर दूर था'], ['Believed in eye contact', 'الثقة في تلاقي الأعين', 'आँखों के इशारे पर भरोसा'], ['Met {by}, {kmh} km/h', 'لقاء مع {by}، {kmh} كم/س', '{by} से मुलाक़ात, {kmh} किमी/घं'], ['Checked a message on lane two', 'قراءة رسالة في المسار الثاني', 'दूसरी लेन में मैसेज पढ़ना']],
  crash: [
    ['Wall did not give way', 'الجدار لم يفسح الطريق', 'दीवार ने रास्ता नहीं दिया'], ['Braked with the car in front', 'الفرملة بالسيارة الأمامية', 'आगे वाली गाड़ी से ब्रेक लगाना'], ['{kmh} km/h, then 0', '{kmh} كم/س، ثم صفر', '{kmh} किमी/घं, फिर 0'], ['The road turned. The car had plans', 'انعطف الطريق. للسيارة خطط أخرى', 'सड़क मुड़ी। गाड़ी का कुछ और इरादा था'], ['Tested the airbag. It works', 'اختبار الوسادة الهوائية. تعمل', 'एयरबैग की जाँच। काम करता है'], ['Saved four minutes until here', 'توفير أربع دقائق حتى هنا', 'यहाँ तक चार मिनट की बचत']],
  /* a fall is said plainly, there is no joke in it */ fall: [
    ['Fall from a height', 'سقوط من ارتفاع', 'ऊँचाई से गिरना'], ['Car left the road at a height', 'خروج السيارة عن الطريق على ارتفاع', 'ऊँचाई पर गाड़ी सड़क से उतरी'], ['Hard landing', 'هبوط قاس', 'सख़्त लैंडिंग'], ['Drop below the road', 'سقوط أسفل الطريق', 'सड़क से नीचे गिरना'], ['Landing speed too high', 'سرعة الهبوط عالية جدا', 'उतरने की रफ़्तार बहुत ज़्यादा']],
  heat: [
    ['Walked at noon. In Dubai', 'المشي ظهرا. في دبي', 'दोपहर में पैदल। दुबई में'], ['The water was in the car', 'الماء كان في السيارة', 'पानी गाड़ी में था'], ['Believed the next dune was the last', 'الظن أن الكثيب التالي هو الأخير', 'अगले टीले को आख़िरी समझना'], ['Went to look for shade', 'البحث عن الظل', 'छाँव की तलाश'], ['Sun one, walker nil', 'الشمس واحد، الماشي صفر', 'धूप एक, पैदल शून्य'], ['Hat considered unnecessary', 'اعتبار القبعة غير ضرورية', 'टोपी को ग़ैर-ज़रूरी समझना']],
};
const BY: Record<Exclude<By, ''>, Three> = { car: ['a car', 'سيارة', 'एक गाड़ी'], taxi: ['a taxi', 'سيارة أجرة', 'एक टैक्सी'], bus: ['a bus', 'حافلة', 'एक बस'], truck: ['a truck', 'شاحنة', 'एक ट्रक'], police: ['a patrol car', 'دورية شرطة', 'पुलिस की गाड़ी'], bike: ['a motorbike', 'دراجة نارية', 'एक मोटरसाइकिल'] };
const I: Record<Lang, 0 | 1 | 2> = { en: 0, ar: 1, hi: 2 };
export const LINES = T;
/** The line of a cause, by number, so that it can be written again in another language. */
export const causeLine = (c: Cause, n: number, l: Lang, p: { by?: By; kmh?: number } = {}) => T[c][n % T[c].length][I[l]].replace('{by}', BY[p.by || 'car'][I[l]]).replace('{kmh}', String(Math.max(1, Math.round(p.kmh ?? 50))));
export const FORM = {
  word: ['KHALAS', 'خلاص', 'ख़लास'], under: ['Finished', 'انتهى', 'हो गया'], cause: ['Cause', 'السبب', 'कारण'], place: ['Place', 'المكان', 'जगह'], date: ['Date', 'التاريخ', 'तारीख़'], no: ['Form no.', 'نموذج رقم', 'फ़ॉर्म नं.'], office: ['Office of Sudden Endings', 'مكتب النهايات المفاجئة', 'अचानक अंत विभाग'],
  skip_keys: ['Any key goes on', 'أي مفتاح للمتابعة', 'कोई भी बटन दबाएँ'], skip_touch: ['Tap to go on', 'المس للمتابعة', 'आगे बढ़ने के लिए छुएँ'], skip_pad: ['Any button goes on', 'أي زر للمتابعة', 'कोई भी बटन दबाएँ'], again: ['Back to the city', 'إلى المدينة', 'वापस शहर में'],
  hot1: ['It is noon and there is no shade. Turn round, or find water.', 'الوقت ظهيرة ولا ظل هنا. ارجع، أو ابحث عن ماء.', 'दोपहर है और छाँव नहीं। लौटें, या पानी ढूँढें।'], hot2: ['Too hot. Back to the car or to a road, now.', 'الحر شديد. ارجع إلى السيارة أو إلى طريق، الآن.', 'बहुत गरमी है। अभी गाड़ी या सड़क तक लौटें।'],
  book: ['Khalas book', 'دفتر خلاص', 'ख़लास बुक'], book_sub: ['Stamps for the days that ended early', 'أختام للأيام التي انتهت مبكرا', 'जल्दी ख़त्म हुए दिनों की मोहरें'], none: ['No stamps yet. That is the good way round.', 'لا أختام بعد. وهذا هو الأفضل.', 'अभी कोई मोहर नहीं। यही बेहतर है।'], visits: ['Visits', 'الزيارات', 'दौरे'], odd: ['Odd ends', 'نهايات غريبة', 'अजीब अंत'], hidden: ['Not found yet', 'لم يكتشف بعد', 'अभी नहीं मिला'], fresh: ['New in the Khalas book', 'جديد في دفتر خلاص', 'ख़लास बुक में नया'], close: ['Close', 'إغلاق', 'बंद करें'],
  struck: ['That one was close to the last one.', 'كانت هذه قريبة من الأخيرة.', 'यह लगभग आख़िरी थी।'], bump: ['Excuse me, said the car.', 'قالت السيارة: عفوا.', 'गाड़ी बोली, माफ़ कीजिए।'],
} satisfies Record<string, Three>;
export const kw = (k: keyof typeof FORM, l: Lang) => FORM[k][I[l]];
export const pick3 = (t: Three, l: Lang) => t[I[l]];
