/** Three small goals a day. None asks to hurt anybody. */
import type { Lang } from '../api';
import { part } from './rand';

export type Fact = { t: 'took'; id: string; kind: string } | { t: 'lost'; level: number } | { t: 'cash'; n: number } | { t: 'drove'; m: number; kind: string; heat: number } | { t: 'paint' } | { t: 'slept' } | { t: 'caught' } | { t: 'jump'; m: number } | { t: 'haul' } | { t: 'dare' };
export type GoalId = 'taxi' | 'quick' | 'three' | 'heavy' | 'bus' | 'far' | 'paint' | 'bed' | 'three_stars' | 'jumps' | 'long' | 'haul' | 'dare' | 'bike';
interface Goal { pay: number; /** counts up to this */ of: number; text: Record<Lang, string> }
export const GOALS: Readonly<Record<GoalId, Goal>> = {
  taxi: { pay: 500, of: 2, text: { en: 'Take a taxi, then lose the police from level 2', ar: 'خذ سيارة أجرة ثم اهرب من الشرطة من المستوى 2', hi: 'टैक्सी लो, फिर स्तर 2 की पुलिस से बच निकलो' } },
  quick: { pay: 400, of: 1000, text: { en: 'Earn AED 1,000 in 5 minutes', ar: 'اكسب 1,000 درهم في 5 دقائق', hi: '5 मिनट में AED 1,000 कमाओ' } },
  three: { pay: 300, of: 3, text: { en: 'Drive three different models', ar: 'قد ثلاثة طرازات مختلفة', hi: 'तीन अलग मॉडल चलाओ' } },
  heavy: { pay: 400, of: 1500, text: { en: 'Drive a lorry for 1.5 km', ar: 'قد شاحنة مسافة 1.5 كم', hi: 'लॉरी 1.5 किमी चलाओ' } },
  bus: { pay: 400, of: 1000, text: { en: 'Drive a bus for 1 km', ar: 'قد حافلة مسافة 1 كم', hi: 'बस 1 किमी चलाओ' } },
  far: { pay: 350, of: 3000, text: { en: 'Drive 3 km without police after you', ar: 'قد 3 كم دون أن تطاردك الشرطة', hi: 'पुलिस पीछे लगे बिना 3 किमी चलाओ' } },
  paint: { pay: 250, of: 1, text: { en: 'Get new paint at a fuel station', ar: 'غيّر لون السيارة في محطة وقود', hi: 'पेट्रोल पंप पर नया रंग कराओ' } },
  bed: { pay: 200, of: 1, text: { en: 'Sleep in a safe house', ar: 'نم في بيت آمن', hi: 'सुरक्षित घर में सोओ' } },
  three_stars: { pay: 700, of: 1, text: { en: 'Get away from level 3', ar: 'اهرب من المستوى 3', hi: 'स्तर 3 से बच निकलो' } },
  jumps: { pay: 500, of: 2, text: { en: 'Land two stunt jumps', ar: 'نفّذ قفزتين استعراضيتين', hi: 'दो स्टंट छलाँगें पूरी करो' } },
  long: { pay: 600, of: 20, text: { en: 'Fly 20 metres off a ramp', ar: 'طِر 20 مترًا من منحدر', hi: 'रैंप से 20 मीटर उड़ो' } },
  haul: { pay: 800, of: 1, text: { en: 'Stop the cash van', ar: 'أوقف شاحنة النقود', hi: 'कैश वैन रोको' } },
  dare: { pay: 600, of: 1, text: { en: 'Win a challenge on waste ground', ar: 'اربح تحديًا في الأرض الخالية', hi: 'ख़ाली ज़मीन पर एक चुनौती जीतो' } },
  bike: { pay: 350, of: 2000, text: { en: 'Ride 2 km on two wheels', ar: 'قد 2 كم على عجلتين', hi: 'दो पहियों पर 2 किमी चलो' } },
};
const TWO = new Set(['motorcycle', 'delivery', 'cyclist']); const IDS = Object.keys(GOALS) as GoalId[]; /** seconds for the quick thousand */ export const QUICK = 300;
/** Three different ones, the same for everybody on the same day. */
export const goalsOf = (day: number): GoalId[] => { const l = [...IDS]; return [0, 1, 2].map(i => l.splice(Math.floor(part(day, 11 + i) * l.length), 1)[0]); };

/** Counts for one day. What is done stays done. */
export class Goals {
  readonly ids: GoalId[]; readonly at: Partial<Record<GoalId, number>> = {}; private models = new Set<string>(); private in: { t: number; n: number }[] = [];
  constructor(readonly day: number, readonly done: Set<GoalId> = new Set()) { this.ids = goalsOf(day); }
  /** t = seconds of play. Returns the goals that are reached with this. */
  feed(f: Fact, t: number): GoalId[] {
    const out: GoalId[] = [], set = (g: GoalId, v: number) => { if (!this.ids.includes(g) || this.done.has(g)) return; this.at[g] = v; if (v >= GOALS[g].of) { this.done.add(g); out.push(g); } }, add = (g: GoalId, v: number) => set(g, (this.at[g] ?? 0) + v);
    if (f.t === 'took') { this.models.add(f.id); set('three', this.models.size); if (f.kind === 'taxi') set('taxi', 1); }
    else if (f.t === 'lost') { if (f.level >= 2 && this.at.taxi === 1) set('taxi', 2); if (f.level >= 3) set('three_stars', 1); }
    else if (f.t === 'caught') { if (this.at.taxi) set('taxi', 0); }
    else if (f.t === 'cash') { this.in.push({ t, n: f.n }); while (this.in[0].t < t - QUICK) this.in.shift(); set('quick', this.in.reduce((a, b) => a + b.n, 0)); }
    else if (f.t === 'drove') { if (f.kind === 'truck') add('heavy', f.m); if (f.kind === 'bus') add('bus', f.m); if (TWO.has(f.kind)) add('bike', f.m); if (f.heat) set('far', 0); else add('far', f.m); }
    else if (f.t === 'jump') { add('jumps', 1); set('long', Math.max(this.at.long ?? 0, Math.floor(f.m))); } else if (f.t === 'haul') set('haul', 1); else if (f.t === 'dare') set('dare', 1);
    else if (f.t === 'paint') set('paint', 1); else set('bed', 1);
    return out;
  }
}
