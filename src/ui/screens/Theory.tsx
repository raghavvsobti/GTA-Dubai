import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Lang } from '../../game/api';
import type { Text } from '../../game/story/types';
import { CLIPS, type Clip } from '../../game/theory/clips';
import { describe } from '../../game/theory/describe';
import { Clock, drawClips, drawPaper, drawPractice, drawShort, grade, isRight, random, scoreHazard, shuffle, RULES, SHARE, SHORT, TEST, TOPICS, type Item, type Paper, type Question, type Topic } from '../../game/theory/engine';
import { QUESTIONS } from '../../game/theory/questions';
import { CHECKED, levelOf, sourceOf } from '../../game/theory/sources';
import { useFrame, useUi } from '../ctx';
import { dict } from '../i18n';
import { Icon, type IconName } from '../icons';
import { Bar, Btn, Seg } from '../parts';
import { ClipPlayer, ClipStill } from '../signs/Clip';
import { Picture } from '../signs/Picture';
import '../css/theory.css';

type W = readonly [en: string, ar: string, hi: string];
const U = {
  test: ['Theory test', 'اختبار المعرفة النظري', 'थ्योरी टेस्ट'], practice: ['Theory practice', 'تدريب نظري', 'थ्योरी अभ्यास'],
  official: ['This is a practice test of this game. It is not an official RTA test.', 'هذا اختبار تدريبي في هذه اللعبة وليس اختبارًا رسميًا من هيئة الطرق والمواصلات.', 'यह इस गेम का अभ्यास टेस्ट है। यह RTA का आधिकारिक टेस्ट नहीं है।'],
 
  which: ['Which test do you want?', 'أي اختبار تريد؟', 'आप कौन सा टेस्ट देना चाहते हैं?'], short: ['Short test', 'اختبار قصير', 'छोटा टेस्ट'], shortd: ['{n} questions. {m} right answers pass.', '{n} أسئلة. تنجح بـ {m} إجابات صحيحة.', '{n} प्रश्न। {m} सही जवाब पर पास।'],
  long: ['Like the real test', 'مثل الاختبار الحقيقي', 'असली टेस्ट जैसा'], longd: ['{n} questions and {c} hazard clips. {k} of {m} marks pass. {t} minutes for the questions.', '{n} سؤالًا و{c} مقاطع عن المخاطر. تنجح بـ {k} من {m} علامة. {t} دقيقة للأسئلة.', '{n} प्रश्न और ख़तरे की {c} क्लिप। {m} में से {k} अंक पर पास। प्रश्नों के लिए {t} मिनट।'],
  skip: ['Skip, go to the test', 'تخطَّ إلى الاختبار', 'सीधे टेस्ट पर जाएँ'], retry: ['Try again', 'حاول مرة أخرى', 'फिर कोशिश करें'], later: ['Main menu', 'القائمة الرئيسية', 'मुख्य मेन्यू'], timeup: ['The time is over.', 'انتهى الوقت.', 'समय ख़त्म हुआ।'],
  clipnote: ['You missed a hazard clip. It costs one mark here. In the real test you have to get every clip right, say driving schools.', 'فاتك مقطع عن المخاطر. يكلفك هنا علامة واحدة. في الاختبار الحقيقي يجب أن تنجح في كل مقطع، كما تقول مدارس القيادة.', 'आपसे ख़तरे की एक क्लिप छूट गई। यहाँ इससे एक अंक कटता है। ड्राइविंग स्कूलों के अनुसार असली टेस्ट में हर क्लिप सही होनी चाहिए।'],
  p2: ['Part 2: {n} hazard clips', 'الجزء 2: {n} مقاطع عن المخاطر', 'भाग 2: ख़तरे की {n} क्लिप'], p2d: ['You look through the windscreen. Press once when a hazard starts to develop.', 'تنظر من الزجاج الأمامي. اضغط مرة واحدة عندما يبدأ خطر بالظهور.', 'आप विंडस्क्रीन से देखते हैं। ख़तरा शुरू होते ही एक बार दबाएँ।'],
 
  mixed: ['{n} mixed questions', '{n} أسئلة متنوعة', '{n} मिले-जुले प्रश्न'], mixedd: ['Every answer comes with a short reason.', 'مع كل إجابة سبب قصير.', 'हर जवाब के साथ छोटा कारण मिलता है।'], clips: ['{n} hazard clips', '{n} مقاطع عن المخاطر', 'ख़तरे की {n} क्लिप'], clipsd: ['Learn when to press.', 'تعلم متى تضغط.', 'सीखें कि कब दबाना है।'], bytopic: ['One topic', 'موضوع واحد', 'एक विषय'],
  count: ['{n} questions', '{n} أسئلة', '{n} प्रश्न'], q: ['Question {n} of {m}', 'السؤال {n} من {m}', 'प्रश्न {n}, कुल {m}'], clip: ['Clip {n} of {m}', 'المقطع {n} من {m}', 'क्लिप {n}, कुल {m}'], left: ['Time left', 'الوقت المتبقي', 'बचा समय'], five: ['Five minutes left.', 'بقيت خمس دقائق.', 'पाँच मिनट बचे हैं।'], one: ['One minute left.', 'بقيت دقيقة واحدة.', 'एक मिनट बचा है।'],
  prev: ['Previous', 'السابق', 'पिछला'], next: ['Next', 'التالي', 'अगला'], over: ['Check your answers', 'راجع إجاباتك', 'अपने जवाब देखें'], open: ['Questions without an answer: {n}', 'أسئلة بلا إجابة: {n}', 'बिना जवाब के प्रश्न: {n}'], full: ['Every question has an answer.', 'لكل سؤال إجابة.', 'हर प्रश्न का जवाब है।'], hand: ['Hand in part 1', 'سلّم الجزء 1', 'भाग 1 जमा करें'], answered: ['answered', 'تمت الإجابة', 'जवाब दिया'], unanswered: ['no answer', 'بلا إجابة', 'जवाब नहीं'], see: ['Result', 'النتيجة', 'नतीजा'],
  right: ['Right', 'إجابة صحيحة', 'सही'], wrong: ['Not right', 'إجابة غير صحيحة', 'सही नहीं'], isright: ['Right answer', 'الإجابة الصحيحة', 'सही जवाब'], yours: ['Your answer', 'إجابتك', 'आपका जवाब'], none: ['You gave no answer.', 'لم تعطِ إجابة.', 'आपने जवाब नहीं दिया।'],
  src1: ['Source: {s}. Checked on {d}.', 'المصدر: {s}. تاريخ التحقق: {d}.', 'स्रोत: {s}। जाँच की तारीख़: {d}।'], src2: ['Secondary source: {s}. Checked on {d}.', 'مصدر ثانوي: {s}. تاريخ التحقق: {d}.', 'द्वितीयक स्रोत: {s}। जाँच की तारीख़: {d}।'],
  how: ['How do you want to take this part?', 'كيف تريد أداء هذا الجزء؟', 'यह भाग कैसे करना चाहते हैं?'], video: ['Moving clips', 'مقاطع متحركة', 'चलती क्लिप'], words: ['Described in words', 'وصف بالكلمات', 'शब्दों में'], videod_keys: ['Press the button, click the picture or use the space bar. One wrong press is forgiven. More presses give no marks.', 'اضغط الزر أو انقر الصورة أو استعمل مفتاح المسافة. ضغطة خاطئة واحدة لا تؤثر. الضغطات الكثيرة لا تعطي علامات.', 'बटन दबाएँ, चित्र पर क्लिक करें या स्पेस बार दबाएँ। एक ग़लत दबाव माफ़ है। ज़्यादा दबाने पर अंक नहीं मिलते।'], videod: ['Press the button or the picture. One wrong press is forgiven. More presses give no marks.', 'اضغط الزر أو الصورة. ضغطة خاطئة واحدة لا تؤثر. الضغطات الكثيرة لا تعطي علامات.', 'बटन या चित्र दबाएँ। एक ग़लत दबाव माफ़ है। ज़्यादा दबाने पर अंक नहीं मिलते।'], stepsd: ['You chose less motion, so the picture changes once per second.', 'اخترت حركة أقل، لذلك تتغير الصورة مرة كل ثانية.', 'आपने कम हलचल चुनी है, इसलिए चित्र हर सेकंड एक बार बदलता है।'], wordsd: ['You read each situation and pick the right action. Suitable for screen readers.', 'تقرأ كل موقف وتختار التصرف الصحيح. مناسب لقارئات الشاشة.', 'आप हर स्थिति पढ़कर सही काम चुनते हैं। स्क्रीन रीडर के लिए सही है।'],
  play: ['Play clip', 'شغّل المقطع', 'क्लिप चलाएँ'], ready: ['Watch the road ahead. Press when you see a hazard develop.', 'راقب الطريق أمامك. اضغط عندما ترى خطرًا يظهر.', 'आगे की सड़क देखें। ख़तरा बनता दिखे तो दबाएँ।'], press: ['Hazard!', 'خطر!', 'ख़तरा!'], pressed: ['Presses: {n}', 'الضغطات: {n}', 'दबाव: {n}'], view: ['View of the road through the windscreen', 'منظر الطريق من الزجاج الأمامي', 'विंडस्क्रीन से सड़क का दृश्य'], what: ['What do you do?', 'ماذا تفعل؟', 'आप क्या करते हैं?'],
  seen: ['You reacted in time. Marks: {n} of 5', 'كان رد فعلك في الوقت المناسب. العلامات: {n} من 5', 'आपने समय पर प्रतिक्रिया दी। अंक: 5 में से {n}'], early: ['You pressed before the hazard started.', 'ضغطت قبل بدء الخطر.', 'आपने ख़तरा शुरू होने से पहले दबाया।'], late: ['You reacted too late.', 'كان رد فعلك متأخرًا.', 'आपकी प्रतिक्रिया देर से आई।'], many: ['Too many presses. Press only for a real hazard.', 'ضغطات كثيرة. اضغط فقط عند خطر حقيقي.', 'बहुत ज़्यादा दबाव। केवल असली ख़तरे पर दबाएँ।'], nopress: ['You did not press.', 'لم تضغط.', 'आपने नहीं दबाया।'], hazard: ['The hazard', 'الخطر', 'ख़तरा'],
  passed: ['You passed', 'نجحت', 'आप पास हुए'], failed: ['Not passed yet', 'لم تنجح بعد', 'अभी पास नहीं हुए'], round: ['Round finished', 'انتهت الجولة', 'अभ्यास पूरा हुआ'], marks: ['{n} of {m} marks', '{n} من {m} علامة', '{m} में से {n} अंक'], needmarks: ['You need {n} marks to pass. Look at the wrong answers below, then try again.', 'تحتاج إلى {n} علامة للنجاح. راجع الإجابات الخاطئة أدناه ثم حاول مجددًا.', 'पास होने के लिए {n} अंक चाहिए। नीचे ग़लत जवाब देखें, फिर दोबारा कोशिश करें।'],
  questions: ['Questions', 'الأسئلة', 'प्रश्न'], hclips: ['Hazard clips', 'مقاطع المخاطر', 'ख़तरे की क्लिप'], topics: ['Your topics', 'مواضيعك', 'आपके विषय'], review: ['Look at these again', 'راجع هذه الأسئلة', 'इन्हें फिर से देखें'], perfect: ['No wrong answers.', 'لا توجد إجابات خاطئة.', 'कोई ग़लत जवाब नहीं।'], weak: ['Practise weak topics', 'تدرب على المواضيع الضعيفة', 'कमज़ोर विषयों का अभ्यास'], again: ['Another round', 'جولة أخرى', 'एक और अभ्यास'], done: ['Continue', 'متابعة', 'आगे बढ़ें'],
  leave: ['Leave the test?', 'هل تريد مغادرة الاختبار؟', 'टेस्ट छोड़ना है?'], leaved: ['Your answers are lost. This try does not count.', 'ستفقد إجاباتك ولن تُحتسب هذه المحاولة.', 'आपके जवाब मिट जाएँगे। यह कोशिश नहीं गिनी जाएगी।'], stay: ['Stay', 'ابقَ', 'यहीं रहें'], go: ['Leave', 'غادر', 'छोड़ें'], back: ['Back', 'رجوع', 'वापस'],
} satisfies Record<string, W>;
export const TOPIC: Record<Topic, W> = {
  signs: ['Traffic signs', 'اللوحات المرورية', 'ट्रैफ़िक साइन'], markings: ['Road markings', 'علامات الطريق', 'सड़क के निशान'], priority: ['Priority', 'الأولوية', 'पहले कौन जाए'], speed: ['Speed', 'السرعة', 'गति'], parking: ['Parking and stopping', 'الوقوف والتوقف', 'पार्किंग और रुकना'], distance: ['Safe distance', 'المسافة الآمنة', 'सुरक्षित दूरी'], weather: ['Lights and weather', 'الأضواء والطقس', 'लाइट और मौसम'], people: ['People on foot', 'المشاة', 'पैदल लोग'], papers: ['Documents and fines', 'الوثائق والغرامات', 'दस्तावेज़ और जुर्माने'], safety: ['Safety and first aid', 'السلامة والإسعافات الأولية', 'सुरक्षा और प्राथमिक उपचार'], checks: ['Vehicle checks', 'فحص المركبة', 'गाड़ी की जाँच'], roundabout: ['Roundabouts', 'الدوارات', 'गोल चक्कर'], highway: ['Highway', 'الطريق السريع', 'हाईवे'],
};
const TOPIC_ICON: Record<Topic, IconName> = { signs: 'hazard', markings: 'road', priority: 'swap', speed: 'clock', parking: 'parking', distance: 'low', weather: 'wipers', people: 'user', papers: 'school', safety: 'shield', checks: 'wheel', roundabout: 'restart', highway: 'flag' };
type Say = (k: keyof typeof U, p?: Record<string, string | number>) => string;
const pick = (w: W, l: Lang) => w[{ en: 0, ar: 1, hi: 2 }[l]], fill = (s: string, p: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ''));
/** Every string of this screen, for the test. */
export const STRINGS = { ...U, ...Object.fromEntries(Object.entries(TOPIC).map(([k, v]) => [`topic_${k}`, v])) } as Record<string, W>;
const BY = new Map(QUESTIONS.map(q => [q.id, q])), ROUND = 10, CLIP_ROUND = 3;
function useWords() { const { lang } = useUi(); return { lang, say: ((k, p) => fill(pick(U[k], lang), p)) as Say, tt: (t: Text) => t[lang], topic: (t: Topic) => pick(TOPIC[t], lang) }; }

type Phase = 'home' | 'quiz' | 'overview' | 'clips' | 'result';
interface Round { items: Item[]; clips: Clip[]; seed: number; paper: Paper }

export function Theory({ kind, onDone, onBack }: { kind: 'practice' | 'test'; onDone: (score: number, passed: boolean) => void; onBack: () => void }) {
  const { fmt, tr } = useUi(), { say, lang, topic } = useWords(), test = kind === 'test';
  const [phase, setPhase] = useState<Phase>('home'), [round, setRound] = useState<Round>({ items: [], clips: [], seed: 0, paper: 'long' }), [answers, setAnswers] = useState<number[]>([]), [at, setAt] = useState(0), [marks, setMarks] = useState<number[]>([]), [ask, setAsk] = useState(false), [note, setNote] = useState('');
  const clock = useRef(new Clock()), [left, setLeft] = useState(TEST.minutes * 60), body = useRef<HTMLDivElement>(null), running = test && (phase === 'quiz' || phase === 'overview');
  const begin = (items: Item[], clips: Clip[], seed: number, paper: Paper = 'long') => { clock.current = new Clock(); setRound({ items, clips, seed, paper }); setAnswers([]); setMarks([]); setAt(0); setNote(''); setLeft(RULES[paper].minutes * 60); setPhase(items.length ? 'quiz' : 'clips'); };
  const seed = () => Date.now() >>> 0, startTest = (p: Paper) => { const s = seed(); if (p === 'short') begin(drawShort(QUESTIONS, s), [], s, p); else begin(drawPaper(QUESTIONS, s), drawClips(CLIPS, s), s, p); }, practise = (topics?: readonly Topic[]) => { const s = seed(); begin(drawPractice(QUESTIONS, s, ROUND, topics), [], s); }, practiseClips = () => { const s = seed(); begin([], drawClips(CLIPS, s, CLIP_ROUND), s); };
  const result = useMemo(() => phase === 'result' ? grade(QUESTIONS, round.items, answers, marks, test ? round.paper : 'practice') : null, [phase]);
  const afterQuiz = () => setPhase(round.clips.length ? 'clips' : 'result');
  useFrame(now => { if (!running) { clock.current.tick(now, true); return; } const n = Math.max(0, Math.ceil(RULES[round.paper].minutes * 60 - clock.current.tick(now, document.hidden))); if (n === left) return; setLeft(n); if (n === 300) setNote(say('five')); if (n === 60) setNote(say('one')); if (!n) { setNote(say('timeup')); setAsk(false); afterQuiz(); } }, []);
  // A new step starts at its top, with the focus on its heading.
  useEffect(() => { body.current?.scrollTo({ top: 0 }); if (phase !== 'home') body.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }, [phase, at]);
  useEffect(() => { if (ask) body.current?.querySelector<HTMLElement>('.th-leave .btn')?.focus(); }, [ask]);
  const back = () => { if (phase === 'home') onBack(); else if (ask) setAsk(false); else if (phase === 'result') finish(); else if (test) setAsk(true); else setPhase('home'); };
  const finish = () => { if (test && result) { onDone(result.score, result.passed); if (result.passed) return; } setPhase('home'); };
  const answer = (place: number) => { if (!test && answers[at] !== undefined) return; setAnswers(a => { const b = [...a]; b[at] = place; return b; }); };
  const it = round.items[at], shown = !test && answers[at] !== undefined, last = at === round.items.length - 1, /** the long paper, or a gap in the short one */ check = test && (round.paper === 'long' || round.items.some((_, i) => answers[i] === undefined));
  useEffect(() => { if (phase !== 'quiz' || ask) return; const key = (e: KeyboardEvent) => { const n = Number(e.key) - 1; if (n >= 0 && n < it.order.length && !e.ctrlKey && !e.metaKey && !e.altKey) answer(n); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });

  const title: W = test ? U.test : U.practice, urgent = left <= 60;
  let main: ComponentChildren, foot: ComponentChildren = null;
  if (phase === 'home') {
    main = <Home test={test} onTest={startTest} onTopic={t => practise([t])} onMixed={() => practise()} onClips={practiseClips} />;
    foot = test ? null : <Btn onClick={() => onDone(0, true)}>{say('skip')}</Btn>;
  } else if (phase === 'quiz') {
    main = <Ask key={it.id} item={it} n={at} of={round.items.length} answer={answers[at]} reveal={shown} onPick={answer} />;
    foot = <><Progress n={at + 1} of={round.items.length} />{test && <Btn ic="back" class="th-flip" disabled={!at} onClick={() => setAt(at - 1)}>{say('prev')}</Btn>}{(test || shown) && <Btn look={test ? 'plain' : 'go'} onClick={() => last ? check ? setPhase('overview') : setPhase('result') : setAt(at + 1)}>{last ? say(check ? 'over' : 'see') : say('next')}</Btn>}</>;
  } else if (phase === 'overview') {
    const open = round.items.filter((_, i) => answers[i] === undefined).length;
    main = <div class="th-over"><h2 tabIndex={-1} data-first>{say('over')}</h2><p class="state"><Icon n={open ? 'hazard' : 'check'} />{open ? say('open', { n: fmt.num(open) }) : say('full')}</p>
      <ul class="th-grid">{round.items.map((x, i) => <li key={x.id}><button class={answers[i] === undefined ? '' : 'th-has'} aria-label={`${say('q', { n: i + 1, m: round.items.length })}, ${say(answers[i] === undefined ? 'unanswered' : 'answered')}`} onClick={() => { setAt(i); setPhase('quiz'); }}>{fmt.num(i + 1)}{answers[i] !== undefined && <Icon n="check" size={14} />}</button></li>)}</ul></div>;
    foot = <Btn look="go" onClick={afterQuiz}>{say(round.paper === 'long' ? 'hand' : 'see')}</Btn>;
  } else if (phase === 'clips') main = <Clips test={test} clips={round.clips} seed={round.seed} note={note} paused={ask} onDone={m => { setMarks(m); setPhase('result'); }} />;
  else if (result) {
    const weak = result.weak;
    main = <Outcome test={test} round={round} answers={answers} marks={marks} r={result} />;
    foot = test ? result.passed ? <Btn look="go" onClick={finish}>{say('done')}</Btn> : <><Btn onClick={() => { finish(); onBack(); }}>{say('later')}</Btn><Btn look="go" ic="restart" onClick={finish}>{say('retry')}</Btn></> : <>{weak.length > 0 && <Btn onClick={() => practise(weak)}>{say('weak')}</Btn>}<Btn ic="restart" onClick={() => setPhase('home')}>{say('again')}</Btn><Btn look="go" onClick={() => onDone(result.score, result.passed)}>{say('done')}</Btn></>;
  }
  return <main class={`sheet theory at-${phase}`}>
    <header class="sheet-sign"><button class="sign-back" aria-label={say('back')} onClick={back} data-back><Icon n="back" flip /></button><h1>{pick(title, lang)}</h1>
      {running && <div class={`sheet-note th-clock ${urgent ? 'th-urgent' : ''}`} role="timer" aria-label={`${say('left')} ${fmt.timer(left)}`}><Icon n="clock" size={18} /><b>{fmt.timer(left)}</b></div>}</header>
    <div class="sheet-body" ref={body}>{ask && <div class="th-leave" role="alertdialog" aria-label={say('leave')}><h2>{say('leave')}</h2><p>{say('leaved')}</p><div class="acts"><Btn look="go" onClick={() => setAsk(false)}>{say('stay')}</Btn><Btn look="danger" onClick={onBack}>{say('go')}</Btn></div></div>}
      <div class="th-main" hidden={ask}>{main}</div>
      {phase !== 'clips' && !ask && <p class="hint th-legal"><Icon n="info" size={16} /><span>{say('official')}</span></p>}</div>
    {foot && !ask && <footer class="sheet-foot">{foot}</footer>}
    <p class="th-live" role="status">{note}</p>
  </main>;
}

const Progress = ({ n, of }: { n: number; of: number }) => <span class="th-progress"><Bar value={n / of * 100} /></span>;

function Home({ test, onTest, onTopic, onMixed, onClips }: { test: boolean; onTest: (p: Paper) => void; onTopic: (t: Topic) => void; onMixed: () => void; onClips: () => void }) {
  const { fmt } = useUi(), { say, topic } = useWords(), n = fmt.num;
  if (test) return <><h2 tabIndex={-1} data-first>{say('which')}</h2><div class="th-modes th-two">
    <button class="btn btn-go" onClick={() => onTest('short')}><Icon n="play" /><span>{say('short')}<small>{say('shortd', { n: n(SHORT.questions), m: n(SHORT.need) })}</small></span></button>
    <button class="btn btn-plain" onClick={() => onTest('long')}><Icon n="school" /><span>{say('long')}<small>{say('longd', { n: n(TEST.questions), c: n(TEST.clips), k: n(TEST.need), m: n(TEST.questions + TEST.clips), t: n(TEST.minutes) })}</small></span></button></div></>;
  return <>
    <div class="th-modes"><button class="btn btn-go" onClick={onMixed}><Icon n="play" /><span>{say('mixed', { n: fmt.num(ROUND) })}<small>{say('mixedd')}</small></span></button><button class="btn btn-plain" onClick={onClips}><Icon n="hazard" /><span>{say('clips', { n: fmt.num(CLIP_ROUND) })}<small>{say('clipsd')}</small></span></button></div>
    <h2>{say('bytopic')}</h2>
    <ul class="rows th-topics">{TOPICS.map(t => <li key={t}><button class="row" onClick={() => onTopic(t)}><Icon n={TOPIC_ICON[t]} /><span class="row-main"><b>{topic(t)}</b></span><small>{say('count', { n: fmt.num(Math.min(ROUND, QUESTIONS.filter(q => q.topic === t).length)) })}</small><Icon n="chevron" size={20} flip /></button></li>)}</ul></>;
}

/** One question. reveal shows the right answer and the reason. */
function Ask({ item, n, of, answer, reveal, onPick }: { item: Item; n: number; of: number; answer: number | undefined; reveal: boolean; onPick: (place: number) => void }) {
  const { fmt } = useUi(), { say, tt, topic, lang } = useWords(), q = BY.get(item.id)!, why = useRef<HTMLDivElement>(null);
  useEffect(() => { if (reveal) why.current?.scrollIntoView({ block: 'nearest' }); }, [reveal]);
  return <section class={`th-ask ${q.pic ? 'th-pic' : ''}`}>
    <div class="th-q"><p class="th-n"><span>{say('q', { n: fmt.num(n + 1), m: fmt.num(of) })}</span><span>{topic(q.topic)}</span></p><h2 tabIndex={-1} data-first>{tt(q.ask)}</h2>{q.pic && <><div class={`th-art th-art-${q.pic.t}`}><Picture pic={q.pic} /></div><p class="th-alt">{describe(q.pic, lang)}</p></>}</div>
    <div class="th-a"><Options texts={item.order.map(i => tt(q.options[i]))} right={item.order.indexOf(0)} answer={answer} reveal={reveal} label={tt(q.ask)} onPick={onPick} />
      {reveal && <div class="th-why" ref={why} role="status"><b><Icon n={isRight(item, answer) ? 'check' : 'close'} size={20} />{say(isRight(item, answer) ? 'right' : 'wrong')}</b><p>{tt(q.why)}</p><Source refId={q.ref} /></div>}</div>
  </section>;
}
function Options({ texts, right, answer, reveal, label, onPick }: { texts: string[]; right: number; answer: number | undefined; reveal: boolean; label: string; onPick: (place: number) => void }) {
  const { fmt } = useUi(), { say } = useWords();
  return <div class="th-options" role="radiogroup" aria-label={label}>{texts.map((s, i) => { const good = reveal && i === right, bad = reveal && i === answer && i !== right; return <button key={i} role="radio" aria-checked={i === answer} aria-disabled={reveal} class={`choice th-option ${good ? 'th-good' : bad ? 'th-bad' : ''}`} onClick={() => onPick(i)}><kbd aria-hidden="true">{fmt.num(i + 1)}</kbd><span>{s}{(good || bad) && <small>{say(good ? 'isright' : 'yours')}</small>}</span>{good ? <Icon n="check" /> : bad ? <Icon n="close" /> : null}</button>; })}</div>;
}
function Source({ refId }: { refId: string }) {
  const { say, lang } = useWords(), s = sourceOf(refId); if (!s) return null; const [a, b] = say(levelOf(refId) === 'verified_primary' ? 'src1' : 'src2', { s: '\n', d: new Date(CHECKED).toLocaleDateString(dict(lang).locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }).split('\n');
  return <small class="th-src">{a}<bdi lang="en" dir="ltr">{s.by}</bdi>{b}</small>;
}

/** The hazard part: moving clips, or the same situations in words. */
function Clips({ test, clips, seed, note, paused, onDone }: { test: boolean; clips: Clip[]; seed: number; note: string; paused: boolean; onDone: (marks: number[]) => void }) {
  const { fmt, settings, hands } = useUi(), { say, tt, lang } = useWords(), still = settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [way, setWay] = useState<'video' | 'words'>('video'), [i, setI] = useState(-1), [step, setStep] = useState<'ready' | 'play' | 'after'>('ready'), [marks, setMarks] = useState<number[]>([]), [presses, setPresses] = useState<number[]>([]), [place, setPlace] = useState<number>(), box = useRef<HTMLElement>(null), c = clips[i];
  const orders = useMemo(() => { const r = random(seed ^ 0x2f); return clips.map(() => shuffle([0, 1, 2], r)); }, [clips]);
  useEffect(() => { if (step !== 'play') box.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }, [i, step]);
  const next = (all = marks) => { if (i === clips.length - 1) { onDone(all); return; } setI(i + 1); setStep('ready'); setPlace(undefined); setPresses([]); };
  const score = (m: number) => { const all = [...marks, m]; setMarks(all); if (test) next(all); else setStep('after'); };
  if (!c) return <section class="th-clipintro" ref={box}><h2 tabIndex={-1} data-first>{say(test ? 'p2' : 'clips', { n: fmt.num(clips.length) })}</h2>{note && <p class="state"><Icon n="clock" />{note}</p>}<p>{say('p2d')}</p>
    <h3>{say('how')}</h3><Seg label={say('how')} value={way} onPick={setWay} items={[{ id: 'video', label: say('video') }, { id: 'words', label: say('words') }]} /><p>{say(way === 'video' ? hands === 'keys' ? 'videod_keys' : 'videod' : 'wordsd')}</p>{way === 'video' && still && <p>{say('stepsd')}</p>}
    <Btn look="go" onClick={() => setI(0)}>{say('next')}</Btn></section>;
  const head = <p class="th-n"><span>{say('clip', { n: fmt.num(i + 1), m: fmt.num(clips.length) })}</span></p>, got = marks[i] ?? 0, to = c.to + (still ? 1 : 0);
  if (way === 'words') {
    const order = orders[i], done = step === 'after';
    return <section class="th-ask" ref={box} key={c.id}><div class="th-q">{head}<h2 tabIndex={-1} data-first>{tt(c.says)}</h2><p>{say('what')}</p></div><div class="th-a"><Options texts={order.map(k => c.ask[k][lang])} right={order.indexOf(0)} answer={place} reveal={done} label={say('what')} onPick={p => { if (done) return; setPlace(p); if (!test) score(order[p] === 0 ? 5 : 0); }} />
      {done && <div class="th-why" role="status"><b><Icon n={got ? 'check' : 'close'} size={20} />{say(got ? 'right' : 'wrong')}</b><p>{tt(c.why)}</p></div>}
      {(done || test) && <Btn look="go" disabled={place === undefined} onClick={() => test ? score(order[place!] === 0 ? 5 : 0) : next()}>{say(i === clips.length - 1 ? 'see' : 'next')}</Btn>}</div></section>;
  }
  const verdict = got ? say('seen', { n: fmt.num(got) }) : presses.length > 2 ? say('many') : !presses.length ? say('nopress') : say(presses[presses.length - 1] < c.from ? 'early' : 'late');
  return <section class="th-clips" ref={box} key={c.id}>{head}
    {step === 'ready' && <><ClipStill clip={c} at={0} label={say('view')} /><div class="clip-side"><h2 tabIndex={-1} data-first>{say('ready')}</h2><Btn look="go" ic="play" onClick={() => setStep('play')}>{say('play')}</Btn></div></>}
    {step === 'play' && <ClipPlayer clip={c} steps={still} paused={paused} label={say('view')} press={say('press')} count={n => say('pressed', { n: fmt.num(n) })} onEnd={p => { setPresses(p); score(scoreHazard(c.from, to, p)); }} />}
    {step === 'after' && <><ClipStill clip={c} at={(c.from + c.to) / 2} label={tt(c.hazard)} /><div class="clip-side"><h2 tabIndex={-1} data-first class="th-verdict"><Icon n={got ? 'check' : 'close'} />{verdict}</h2><p><b>{tt(c.hazard)}</b></p><p>{tt(c.why)}</p><Btn look="go" onClick={() => next()}>{say(i === clips.length - 1 ? 'see' : 'next')}</Btn></div></>}
  </section>;
}

function Outcome({ test, round, answers, marks, r }: { test: boolean; round: Round; answers: number[]; marks: number[]; r: ReturnType<typeof grade> }) {
  const { fmt } = useUi(), { say, tt, topic, lang } = useWords(), total = r.questions + r.clips, got = r.right + r.seen;
  return <div class="th-result">
    <div class={`sign th-plate ${test && !r.passed ? 'th-fail' : ''}`}><Icon n={!test ? 'flag' : r.passed ? 'check' : 'close'} size={44} /><div><h2 tabIndex={-1} data-first>{say(!test ? 'round' : r.passed ? 'passed' : 'failed')}</h2><p>{say('marks', { n: fmt.num(got), m: fmt.num(total) })}</p></div></div>
    {test && !r.passed && <p>{say('needmarks', { n: fmt.num(RULES[round.paper].need) })}</p>}{test && r.missed.length > 0 && <p class="hint">{say('clipnote')}</p>}
    <ul class="ranked">{r.questions > 0 && r.clips > 0 && ([['questions', r.right, r.questions], ['hclips', r.seen, r.clips]] as const).map(([k, a, b]) => <li key={k}><span>{say(k)}</span><Bar value={a / b * 100} tone={a / b < SHARE ? 'low' : undefined} /><b dir="ltr">{fmt.num(a)} / {fmt.num(b)}</b></li>)}</ul>
    {r.topics.length > 1 && round.paper === 'long' && <><h2>{say('topics')}</h2><ul class="ranked">{r.topics.map(t => <li key={t.topic}><span>{topic(t.topic)}</span><Bar value={t.right / t.of * 100} tone={t.right / t.of < SHARE ? 'low' : undefined} /><b dir="ltr">{fmt.num(t.right)} / {fmt.num(t.of)}</b></li>)}</ul></>}
    <h2>{say('review')}</h2>{r.wrong.length + r.missed.length === 0 && <p>{say('perfect')}</p>}
    <ol class="th-review">{r.wrong.map(i => { const it = round.items[i], q = BY.get(it.id)!, a = answers[i]; return <li key={it.id}><Fold title={tt(q.ask)}>{q.pic && <div class={`th-art th-art-${q.pic.t}`}><Picture pic={q.pic} label={describe(q.pic, lang) || undefined} /></div>}<dl><dt>{say('yours')}</dt><dd>{a === undefined ? say('none') : tt(q.options[it.order[a]])}</dd><dt>{say('isright')}</dt><dd>{tt(q.options[0])}</dd></dl><p>{tt(q.why)}</p><Source refId={q.ref} /></Fold></li>; })}
      {r.missed.map(i => { const c = round.clips[i]; return <li key={c.id}><Fold title={tt(c.hazard)}><ClipStill clip={c} at={(c.from + c.to) / 2} label={tt(c.hazard)} /><dl><dt>{say('isright')}</dt><dd>{tt(c.ask[0])}</dd></dl><p>{tt(c.why)}</p></Fold></li>; })}</ol>
  </div>;
}
function Fold({ title, children }: { title: string; children: ComponentChildren }) {
  const [open, set] = useState(false); return <><button class="row" aria-expanded={open} onClick={() => set(!open)}><Icon n="close" size={20} /><span class="row-main"><b>{title}</b></span><Icon n="down" size={20} /></button>{open && <div class="th-fold">{children}</div>}</>;
}
