import { RULES } from '../../core/rules';

/** Where the facts come from that the rules file does not hold. We read every one as a search excerpt on 25 December 2026, the pages did not open. So no level is higher than secondary. */
export const CHECKED = '2026-12-25';
export const SOURCES = {
  signs: { by: 'Wikipedia, Road signs in the UAE', url: 'https://en.wikipedia.org/wiki/Road_signs_in_the_United_Arab_Emirates' },
  shapes: { by: 'Property Finder, UAE traffic signs', url: 'https://www.propertyfinder.ae/blog/traffic-signs-in-uae-with-meanings/' },
  colours: { by: 'Gulf News, RTA road signs', url: 'https://gulfnews.com/uae/transport/dubai-rta-installs-210000-road-signs-to-boost-safety-and-cut-accidents-1.500359277' },
  lines: { by: 'Dubizzle, Road markings in the UAE', url: 'https://www.dubizzle.com/blog/cars/road-markings-uae/' },
  fog: { by: 'Gulf News, Dubai Police on fog', url: 'https://gulfnews.com/uae/weather/dubai-police-warn-motorists-as-dense-fog-raises-accident-risks-1.500452642' },
  fogstop: { by: 'Gulf News, Abu Dhabi Police on fog', url: 'https://gulfnews.com/uae/dont-use-hazard-lights-and-double-safety-distance-during-fog-abu-dhabi-police-advises-1.82879145' },
  wet: { by: 'NZ Transport Agency, Following distance', url: 'https://nzta.govt.nz/roadcode/general-road-code/about-driving/key-driving-skills/following-distance' },
  tyres: { by: 'Gulf News, RTA on tyre age', url: 'https://gulfnews.com/uae/transport/tyres-more-than-five-years-should-not-be-used-on-dubai-roads-motorists-reminded-1.74377421' },
  care: { by: 'Gulf News, RTA on summer checks', url: 'https://gulfnews.com/amp/story/uae%2Ftransport%2Ffrom-tyres-to-coolant-rtas-top-tips-for-summer-vehicle-safety-1.500569788' },
  checks: { by: 'RTA, Routine vehicle checks', url: 'https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/calls-on-motorists-to-perform-routine-vehicle-checks-and-servicing' },
  tread: { by: 'Dubizzle, Tyre safety in the UAE', url: 'https://www.dubizzle.com/blog/cars/car-tyre-safety/' },
  code: { by: 'UK Highway Code', url: 'https://www.gov.uk/guidance/the-highway-code' },
  help: { by: 'u.ae, Handling emergencies', url: 'https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies' },
  aid: { by: 'UK Highway Code, First aid on the road', url: 'https://www.gov.uk/guidance/the-highway-code/annex-7-first-aid-on-the-road' },
  aidhk: { by: 'Hong Kong Transport Department, First aid on the road', url: 'https://www.td.gov.hk/en/road_safety/road_users_code/index/chapter_10_emergencies/first_aid_on_the_road_/' },
  crash: { by: 'Gulf News, Minor accidents in the UAE', url: 'https://gulfnews.com/living-in-uae/transport/what-to-do-in-case-of-a-traffic-accident-in-the-uae-1.1602603885153' },
  age: { by: 'Gulf News, Traffic law of 2025', url: 'https://gulfnews.com/uae/transport/new-uae-traffic-law-enhances-road-safety-and-regulations-1.500148693' },
  rta: { by: 'RTA, Driving licence service', url: 'https://www.rta.ae/wps/portal/rta/ae/home/rta-services/service-details?serviceId=510' },
  circle: { by: 'The National, RTA on roundabouts', url: 'https://www.thenationalnews.com/uae/transport/motorists-urged-to-exercise-caution-at-roundabouts-1.85268' },
} as const;
export type Source = keyof typeof SOURCES;

const rules = new Map(RULES.map(r => [r.id, r]));
/** Publisher and address behind a question. rule is set when the rules file holds the fact. */
export function sourceOf(ref: string): { by: string; url: string; rule?: string } | null {
  if (ref in SOURCES) return SOURCES[ref as Source]; const r = rules.get(ref); return r ? { by: r.source.publisher, url: r.source.url, rule: r.id } : null;
}
export const ruleLevel = (ref: string) => rules.get(ref)?.verification;
