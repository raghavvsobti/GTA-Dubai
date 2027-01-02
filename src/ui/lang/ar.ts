import type { Dict, SayContext } from '../i18n';
import base from './content/ar';
import { STORY_WORDS } from '../../game/story/missions';
import { OUTING_WORDS } from '../../game/story/outings';
const content = { ...OUTING_WORDS.ar, ...STORY_WORDS.ar, ...base };

const ui: Dict['ui'] = {
  app: 'قُد في دبي', tagline: 'استكشف دبي وعِش فيها',
  back: 'رجوع', close: 'إغلاق', cancel: 'إلغاء', save: 'حفظ', delete: 'حذف', next: 'التالي', retry: 'حاول مجدداً', on: 'مفعّل', off: 'متوقف', start: 'ابدأ', level: 'المستوى {n}',
  u_km: '{n} كم', u_m: '{n} م', u_min: '{n} دقيقة', u_h: '{h} س {m} د', u_sec: '{n} ث', u_aed: '{n} درهم', u_kmh: '{n} كم/س', kmh: 'كم/س', u_mb: '{n} م.ب', u_xp: '{n} نقطة خبرة',
  attribution: '© OpenStreetMap contributors, Overture Maps Foundation',
  loading: 'جارٍ التحميل', load_wait: 'نجهّز الطرق', error_title: 'تعذّر إكمال اللعبة', error_help: 'حاول مجدداً. إذا تكرر الخطأ، افتح الإعدادات وصدّر ملف الحفظ أولاً.', open_menu: 'القائمة الرئيسية',
  load_map: 'نفتح الخريطة', load_roads: 'نقرأ الطرق', load_places: 'نقرأ الأماكن', load_graphics: 'نشغّل الرسومات', load_streets: 'نبني الشوارع', load_route: 'نحسب المسار', load_ready: 'جاهز',
  daily_title: 'من {from} إلى {to}', weekly_title: 'جولة: {stops}',
  acc_e_server: 'لم يستجب الخادم.', acc_e_signed_out: 'تم تسجيل خروجك. سجّل الدخول من جديد.', acc_e_failed: 'لم ينجح ذلك.',
  rotate: 'أدر هاتفك أفقياً لتقود',
  ob_name_ph: 'اسمك', 
  ob_notice_1: 'هذه أداة تدريب. لم تعتمدها هيئة الطرق والمواصلات ولا شرطة دبي، ولا تغني عن دروس القيادة.', ob_notice_2: 'الطرق تتغيّر. اتبع دائماً اللوحات والإشارات وتعليمات الشرطة على الطريق.', ob_notice_3: 'بعض المسارات وحدود السرعة تقديرية. تضع اللعبة علامة عليها كل مرة.', 
  m_drive: 'القيادة', m_life: 'حياتك في دبي', m_map: 'اختر وجهة', m_missions: 'المهام', m_commute: 'طريقي اليومي', m_school: 'مدرسة القيادة', m_garage: 'المرآب', m_showroom: 'معرض السيارات', m_goout: 'الخروج', m_homes: 'المنازل', m_progress: 'التقدّم', m_settings: 'الإعدادات',
  m_up_next: 'التالي', m_first: 'خذ درسك الأول', m_next_commute: 'تدرّب على {name}', m_next_mission: 'جرّب {name}', m_streak: 'أيام متتالية: {n}',
  map: 'الخريطة', search_ph: 'ابحث عن مكان أو طريق', saved: 'المحفوظة', recent: 'الأخيرة', no_results: 'لا يوجد مكان يطابق "{q}". جرّب اسم منطقة أو طريق.', no_saved: 'اختر أي مكان في الخريطة لحفظه هنا.',
  from: 'من', to: 'إلى', stop_n: 'توقّف {n}', my_position: 'موقعي', pick_dest: 'اختر مكاناً على الخريطة أو ابحث عن وجهة', set_from: 'ابدأ من هنا', set_to: 'اجعله الوجهة', add_stop: 'أضف توقّفاً', save_place: 'احفظ المكان', place_saved: 'حُفظ المكان', remove: 'إزالة', drive_from_here: 'ابدأ القيادة هنا',
  opt_tolls: 'تجنّب الرسوم', opt_highways: 'تجنّب الطرق السريعة', opt_prefer: 'فضّل الطرق السريعة', route_n: 'المسار {n}', route_best: 'الأسرع', no_tolls: 'بلا رسوم', tolls: 'سالك: {names}', no_route: 'لا يصل طريق عام إلى هذا المكان. انقل الدبوس قرب طريق.', via_one: 'المسار ذو التوقفات له خيار واحد.',
  preview: 'معاينة', start_drive: 'ابدأ القيادة', save_commute: 'احفظه طريقاً يومياً', commute_name: 'سمِّ هذا الطريق', commute_saved: 'حُفظ الطريق', how: 'كيف تريد أن تقوده؟', coverage: 'تغطية الخريطة', zoom_in: 'تكبير', zoom_out: 'تصغير', centre: 'اعرض موقعي', gulf: 'الخليج العربي',
  cov_intro: 'تبيّن الحلقة نسبة الطرق ذات المسارات المرسومة. الباقي تقديري.', cov_unverified: 'لم يُفحص على الطريق', cov_partial: 'فُحص جزئياً', cov_verified: 'فُحص على الطريق', cov_lanes: '{n}% من المسارات مرسومة', cov_speed: '{n}% من حدود السرعة مرسومة', cov_none: 'بيانات التغطية غير متاحة بعد.', cov_all: 'لم تُفحص أي منطقة على الطريق بعد.', cov_some: 'فُحصت {n} مناطق على الطريق.',
  mode_free: 'قيادة حرة', mode_navigate: 'مع التوجيه', mode_commute: 'تدريب الطريق اليومي', mode_school: 'درس', mode_assessment: 'تقييم', mode_mission: 'مهمة', mode_memory: 'من الذاكرة', mode_hazard: 'تدريب المخاطر', mode_parking: 'تدريب الوقوف', mode_explore: 'استكشاف',
  mode_navigate_d: 'صوت ولوحات عند كل منعطف', mode_memory_d: 'بلا توجيه. اختبر ما تعرفه', mode_assessment_d: 'مع التوجيه، وتقييم صارم',
  missions: 'المهام', commutes: 'الطرق اليومية', all: 'الكل', kind_journey: 'رحلات', kind_lesson: 'دروس', kind_assessment: 'تقييمات', kind_hazard: 'مخاطر', kind_parking: 'وقوف', kind_daily: 'يومية', kind_weekly: 'أسبوعية',
  ob_story: 'القصة', m_story: 'القصة', m_phone: 'الهاتف', needs_licence: 'تُفتح بعد حصولك على الرخصة', st_pass: 'ناجح', st_fail: 'لم تنجح بعد', st_go: 'أكمل القصة', st_again: 'حاول مرة أخرى', st_skip: 'اترك القصة', st_skip_ask: 'تحصل على رخصة كاملة وكل المهام. تنتهي القصة ولا تعود.', st_skip_do: 'اترك القصة', st_look: 'غيّر مظهرك',
  needs_level: 'تُفتح عند المستوى {n}', done_n: 'مرات القيادة: {n}', not_done: 'لم تُقد بعد', no_missions: 'لا مهام هنا بعد. اختر نوعاً آخر.', reward: 'المكافأة',
  brief: 'الشرح', b_learn: 'ستتدرّب على', b_junctions: 'التقاطعات المهمة', b_signs: 'لوحات ستراها', b_hazards: 'انتبه إلى', b_lanes: 'بيانات المسارات', b_lanes_d: '{n}% من مسارات هذا الطريق مرسومة. الباقي تقديري وتضع اللعبة علامة عليه.', b_loading: 'نحسب المسار', b_failed: 'تعذّر تجهيز هذا المسار. اختر مهمة أخرى.', b_no_junctions: 'لا منعطفات. ابقَ على هذا الطريق.', lane_any: 'أي مسار', lane_n_from: '{n} من اليسار',
  c_intro: 'تدرّب على رحلة واحدة حتى تحفظها. يقل التوجيه كلما تعلّمت الطريق.', c_empty: 'لا طرق يومية بعد. خطّط مساراً على الخريطة ثم اختر احفظه طريقاً يومياً.', c_plan: 'خطّط طريقاً يومياً', c_runs: 'الرحلات: {n}', c_best: 'أفضل نتيجة {n}', c_new: 'لم تُقد بعد', c_drive: 'قُده', c_memory: 'من الذاكرة', c_f0: 'جديد عليك', c_f1: 'بدأت تعرفه', c_f2: 'تعرف معظمه', c_f3: 'تعرف هذا الطريق',
  school: 'مدرسة القيادة', school_d: 'دروس قصيرة على تقاطعات حقيقية في دبي. ابدأ بأول درس لم تجتزه.',
  garage: 'المرآب', in_use: 'قيد الاستخدام', use_car: 'استخدم هذه السيارة', colour: 'اللون', repair: 'إصلاح', no_damage: 'لا أضرار', damage: 'الأضرار', odometer: 'المسافة', repaired: 'أُصلحت السيارة', g_empty: 'لا تملك سيارة بعد.', power: 'القوة', u_hp: '{n} حصان', mass: 'الوزن', u_kg: '{n} كغ', top_speed: 'السرعة القصوى', zero100: 'من 0 إلى 100', drivetrain: 'الدفع', drive_fwd: 'أمامي', drive_rwd: 'خلفي', drive_awd: 'رباعي', parked_n: '{n} من {of} مواقف مستخدمة',
  col_white: 'أبيض', col_silver: 'فضي', col_black: 'أسود', col_sand: 'رملي', col_teal: 'أخضر الخور', col_blue: 'أزرق الخليج', col_red: 'أحمر', col_amber: 'كهرماني',
  cat_compact: 'صغيرة', cat_sedan: 'سيدان', cat_suv: 'دفع رباعي', cat_luxury: 'فاخرة', cat_sports: 'رياضية', cat_pickup: 'بيك أب', cat_ev: 'كهربائية',
  showroom: 'معرض السيارات', car_names: 'تبيّن الأسماء السيارة الحقيقية التي صُمّم النموذج على مثالها. لا صلة لهذه اللعبة بالشركات المصنّعة، ولم تراجعها.', buy_for: 'اشترِها مقابل {p}', owned: 'تملكها', short_by: 'ينقصك {p}', bought_car: 'السيارة في مرآبك', buy_failed: 'لم تكتمل عملية الشراء. تحقق من رصيدك ومواقفك.', balance: 'الرصيد',
  homes: 'المنازل', your_home: 'منزلك', set_home: 'اجعله منزلي', rent_out: 'يدرّ {p} يومياً عندما لا تسكنه', garage_n: 'مواقف: {n}', bought_home: 'أصبح المنزل لك', home_studio: 'استوديو', home_apartment: 'شقة', home_townhouse: 'تاون هاوس', home_villa: 'فيلا', home_penthouse: 'بنتهاوس',
  progress: 'التقدّم', p_skills: 'المهارات', p_places: 'الأماكن', p_awards: 'الإنجازات', p_history: 'الرحلات', p_no_skill: 'لم تُقَس بعد', p_districts: 'مناطق قدت فيها', p_roads: 'أكثر الطرق التي تعرفها', p_no_places: 'قُد في أي مكان لتظهر المناطق التي زرتها هنا.', p_no_awards: 'أكمل رحلة بلا خطأ لتنال أول إنجاز.', p_no_history: 'تظهر رحلاتك هنا بعد أول قيادة.', p_unfinished: 'لم تكتمل', p_streak: 'أيام قيادة متتالية',
  skill_lane: 'الالتزام بالمسار', skill_speed: 'السرعة', skill_indicator: 'إشارات الانعطاف', skill_route: 'اتباع الطريق', skill_following: 'المسافة الآمنة', skill_mirrors: 'المرايا', skill_signals: 'الإشارات واللوحات', skill_braking: 'سلاسة الفرملة', skill_steering: 'سلاسة التوجيه', skill_hazard: 'المخاطر', skill_parking: 'الوقوف',
  settings: 'الإعدادات', s_controls: 'التحكم', s_offline: 'اللعبة المحفوظة', s_account: 'الحساب والحفظ', s_data: 'بيانات الخريطة',
  s_game: 'اللعبة', s_picture: 'الصورة', s_sound: 'الصوت', s_res: 'الدقة', res_auto: 'تلقائي', res_1080: '1080p', res_1440: '1440p', res_2160: '4K', res_native: 'دقة الشاشة', s_res_draws: 'يرسم {d}', s_res_sharp: 'يرسم {d} ثم يزيد الحدة إلى {c}', s_help: 'مساعدة القيادة', s_world: 'المدينة والسماء', s_see: 'سهولة القراءة', s_screen: 'على الشاشة',
  s_lang: 'اللغة', s_voice: 'التوجيه الصوتي', s_device_voice: 'صوت الجهاز لما تبقّى', s_volume: 'مستوى الصوت', s_music: 'الموسيقى', s_text: 'حجم النص', s_contrast: 'تباين عالٍ', s_cb: 'أشكال لعمى الألوان', s_cb_d: 'تضيف نقوشاً حيث يحمل اللون معنى', s_calm: 'شوارع هادئة', s_calm_d: 'لا أحد يصرخ. يبتعد الناس كالمعتاد وتبقى أبواق السيارات.', s_motion: 'تقليل الحركة', s_quality: 'الرسومات', s_fps: 'حد الإطارات', fps_0: 'بلا حد', fps_30: '30', fps_60: '60',
  quality_auto: 'تلقائي', quality_low: 'منخفض', quality_medium: 'متوسط', quality_high: 'عالٍ', quality_ultra: 'فائق',
  s_camera: 'الكاميرا', cam_cockpit: 'مقعد السائق', cam_chase: 'من الخلف', cam_bonnet: 'غطاء المحرك', cam_bumper: 'المصد', cam_top: 'من الأعلى', cam_free: 'حرة', s_units: 'الوحدات', s_gearbox: 'ناقل الحركة', gear_auto: 'أوتوماتيك', gear_manual: 'يدوي',
  s_density: 'حركة المرور', density_empty: 'خالية', density_light: 'خفيفة', density_normal: 'عادية', density_peak: 'مزدحمة', density_jam: 'اختناق', s_police: 'الشرطة', s_police_d: 'مطاردات في وضع الاستكشاف والقيادة الحرة. الوضع الهادئ لا يتجاوز المستوى 2.', police_on: 'مفعّلة', police_calm: 'هادئة', police_off: 'متوقفة', s_weather: 'الطقس', s_weather_d: 'الطقس والوقت من صنع اللعبة وليسا مباشرين. للمهام والاختبارات والحلبة سماء خاصة بها.', weather_auto: 'يتغير من تلقاء نفسه', weather_clear: 'صافٍ', weather_clouds: 'غيوم خفيفة', weather_overcast: 'غائم', weather_drizzle: 'مطر خفيف', weather_storm: 'عاصفة رعدية', weather_haze: 'غبش', weather_fog: 'ضباب', weather_rain: 'مطر', weather_dust: 'غبار', weather_sandstorm: 'عاصفة رملية', s_time: 'وقت اليوم', s_flow: 'النهار والليل', s_flow_d: 'يدوم النهار ساعتين من القيادة والليل ساعة واحدة.', flow_moves: 'يتقدم الوقت', flow_fixed: 'ساعة ثابتة', s_coach: 'المدرّب', coach_full: 'كامل', coach_errors: 'عند الخطأ فقط', coach_off: 'متوقف', s_minimap: 'الخريطة الصغيرة', minimap_north: 'الشمال للأعلى', minimap_heading: 'الاتجاه للأعلى', s_abs: 'منع انغلاق المكابح', s_tc: 'التحكم بالجر', s_steer_assist: 'مساعدة التوجيه',
  s_input: 'أداة التحكم', input_auto: 'تلقائي', input_keyboard: 'لوحة المفاتيح', input_touch: 'اللمس', input_gamepad: 'ذراع التحكم', input_wheel: 'عجلة قيادة', s_sens: 'حساسية التوجيه', s_dead: 'المنطقة الميتة للتوجيه', s_tilt: 'مدى الإمالة', u_deg: '{n}°', s_touch: 'التوجيه باللمس', touch_wheel: 'عجلة', touch_buttons: 'أزرار', touch_tilt: 'إمالة', s_swap: 'الدواسات على اليسار', s_scale: 'حجم أزرار اللمس', s_keys: 'المفاتيح', s_keys_d: 'اختر أمراً ثم اضغط المفتاح الجديد.', press_key: 'اضغط مفتاحاً', key_used: 'نُقل {key} من {action}',
  act_door: 'النزول والركوب', act_run: 'الركض (على الأقدام)',
  act_throttle: 'تسارع', act_brake: 'فرملة ورجوع', act_left: 'توجيه لليسار', act_right: 'توجيه لليمين', act_handbrake: 'فرملة اليد', act_space: 'فرملة اليد، والقفز على الأقدام', act_indicatorLeft: 'إشارة اليسار', act_indicatorRight: 'إشارة اليمين', act_hazard: 'إشارات الخطر', act_lights: 'المصابيح', act_highBeam: 'الضوء العالي', act_wipers: 'المسّاحات', act_horn: 'البوق', act_camera: 'تغيير الكاميرا', act_lookBack: 'انظر للخلف', act_mirrorLeft: 'المرآة اليسرى', act_mirrorRight: 'المرآة اليمنى', act_gearUp: 'رفع السرعة، للأمام', act_gearDown: 'خفض السرعة، رجوع', act_reverse: 'رجوع أو للأمام', act_gearP: 'وضع P: التوقف', act_gearR: 'وضع R: الرجوع', act_gearN: 'وضع N: الحياد', act_gearD: 'وضع D: القيادة', act_radioPrev: 'الراديو: المحطة السابقة', act_radioNext: 'الراديو: المحطة التالية', act_zoomIn: 'تقريب', act_zoomOut: 'إبعاد', x_way: 'أرني الطريق', x_jump: 'انتقل إلى هناك', route_end: 'إنهاء المسار', look_round: 'انظر حولك', gear_P: 'توقف', gear_R: 'رجوع', gear_N: 'حياد', gear_D: 'قيادة', s_hold_reverse: 'الرجوع بدواسة الفرامل', s_hold_reverse_d: 'اضغط الفرامل من جديد والسيارة متوقفة', s_sensors: 'حساسات الوقوف', sensors_sound: 'صوت وصورة', sensors_picture: 'صورة فقط', sensors_off: 'إيقاف', s_way_line: 'أسهم على الطريق نحو وجهتك', s_mirror_dip: 'المرآة اليمنى تميل إلى الأسفل عند الرجوع', rear_cam: 'كاميرا الرجوع', rear_free: 'الخلف خالٍ', rear_at: 'خلفك {l}: {n}', rear_side_0: 'يساراً', rear_side_1: 'في الوسط', rear_side_2: 'يميناً', front_at: 'أمامك: {n}', act_seatbelt: 'حزام الأمان', act_pause: 'إيقاف مؤقت', act_map: 'فتح الخريطة', act_reset: 'أعد السيارة إلى الطريق',
  off_d: 'اللعبة كاملة محفوظة على هذا الجهاز وتشغل {n}. تبدأ منه وتقود دون إنترنت.', off_none: 'اللعبة غير محفوظة على هذا الجهاز.', off_ask: 'هل تريد إزالتها؟ سيُعاد تنزيلها عند التشغيل التالي.', get_title: 'نزّل اللعبة', get_d: 'تُنزَّل مرة واحدة وتبقى على جهازك. بعدها تبدأ اللعبة بسرعة ولا تنتظر الشوارع الإنترنت.', get_do: 'تنزيل {n}', get_of: '{n} من {of}', get_left: 'بقي نحو {n} دقيقة', get_soon: 'بقي أقل من دقيقة', get_count: 'نحسب الوقت المتبقي', get_new: 'فقط ما تغيّر في الإصدار الجديد', get_open: 'أبقِ هذه الصفحة مفتوحة. إذا انقطع التنزيل يُكمل من حيث توقف.', get_leave: 'يمكنك مغادرة هذه الصفحة أو قفل الهاتف. يستمر التنزيل.', get_hold: 'لا يصل شيء الآن. قد يكون التنزيل متوقفاً مؤقتاً في الإشعارات.', get_save: 'نحفظها على جهازك', get_here: 'أكمل هنا', get_wait: 'لا يوجد إنترنت. يُكمل التنزيل وحده عند عودة الاتصال.', get_space: 'يحتاج جهازك إلى {n} إضافية من المساحة الفارغة.', get_stop: 'توقف التنزيل. حاول مجدداً.', get_without: 'العب دون تنزيل',
  acc_guest: 'أنت تلعب ضيفاً. يبقى الحفظ على هذا الجهاز.', acc_as: 'مسجّل باسم {user}', acc_last: 'آخر مزامنة {when}', acc_never: 'لم تتم المزامنة بعد', acc_user: 'اسم المستخدم', acc_pass: 'كلمة المرور', acc_in: 'تسجيل الدخول', acc_new: 'إنشاء حساب', acc_out: 'تسجيل الخروج', acc_sync: 'زامن الآن', acc_busy: 'جارية المزامنة', acc_offline: 'يمكنك متابعة القيادة. يبقى تقدّمك على هذا الجهاز.',
  save_export: 'تصدير الحفظ', save_import: 'استيراد حفظ', save_done: 'نُزّل ملف الحفظ', import_ok: 'تم استيراد الحفظ', import_bad: 'هذا الملف ليس ملف حفظ من اللعبة.', wipe: 'حذف كل التقدّم', wipe_ask: 'يحذف هذا ملفك وسياراتك ومنازلك من هذا الجهاز.', wipe_do: 'احذف كل شيء',
  d_sources: 'المصادر', d_known: 'حدود معروفة', d_version: 'إصدار الخريطة {v}', d_no_manifest: 'تظهر تفاصيل الخريطة بعد تحميل العالم.', d_notice: 'أداة تدريب. غير معتمدة من هيئة الطرق والمواصلات أو شرطة دبي.', d_voices: 'الأصوات: كلام مولَّد بالحاسوب، ولا صوت منها لشخص حقيقي. الإنجليزية والهندية: Kokoro-82M من hexgrad برخصة Apache 2.0. العربية: Supertonic 3 من Supertone Inc. برخصة OpenRAIL-M: استخدام مجاني، ويُمنع الإضرار والخداع.',
  report: 'أبلغ عن خطأ في الخريطة', rep_d: 'يتضمن البلاغ موقعك الحالي على الخريطة.', rep_kind: 'ما الخطأ؟', rep_road: 'شكل الطريق', rep_lanes: 'المسارات', rep_speed: 'حد السرعة', rep_turn: 'انعطاف أو دخول', rep_name: 'الاسم', rep_note: 'ماذا رأيت؟', rep_send: 'أرسل البلاغ', rep_done: 'حُفظ البلاغ. شكراً لك.',
  from_memory: 'من الذاكرة', off_route: 'مسار جديد في الطريق', toward: 'باتجاه {places}', exit_ref: 'مخرج {ref}', exit_only: 'للخروج فقط', lanes_mapped: 'مسارات مرسومة', lanes_est: 'مسارات تقديرية', then: 'ثم', est: 'تقديري', limit: 'الحد', over_by: 'تجاوز {n}', lane_good: 'مسار مناسب للطريق', move_l: 'انتقل يساراً {n}', move_r: 'انتقل يميناً {n}', score: 'النتيجة',
  sig_red: 'أحمر', sig_amber: 'أصفر', sig_green: 'أخضر', belt: 'الحزام مفتوح', handbrake: 'فرملة اليد', lights_low: 'ضوء منخفض', lights_high: 'ضوء عالٍ', park_in: 'داخل الموقف. ابقَ ثابتاً', park_dist: 'الموقف {d}', park_angle: 'الزاوية {n}°', wheel: 'عجلة القيادة', gas: 'انطلق', brake: 'فرملة', tilt_allow: 'اسمح بالتوجيه بالإمالة',
  mv_depart: 'انطلق', mv_straight: 'تابع مستقيماً', mv_slight_right: 'انحرف يميناً', mv_right: 'انعطف يميناً', mv_sharp_right: 'يمين حاد', mv_slight_left: 'انحرف يساراً', mv_left: 'انعطف يساراً', mv_sharp_left: 'يسار حاد', mv_uturn: 'دوران للخلف', mv_exit_right: 'مخرج يمين', mv_exit_left: 'مخرج يسار', mv_keep_right: 'الزم اليمين', mv_keep_left: 'الزم اليسار', mv_roundabout: 'دوّار', mv_roundabout_n: 'الدوّار، المخرج {n}', mv_merge: 'اندمج', mv_arrive: 'الوصول',
  tone_info: 'نصيحة', tone_warn: 'انتبه', tone_bad: 'خطأ', tone_good: 'أحسنت',
  paused: 'متوقف مؤقتاً', resume: 'متابعة', restart: 'من البداية', put_back: 'أعد السيارة إلى الطريق', end_drive: 'أنهِ القيادة', controls: 'التحكم',
  results: 'قيادتك', r_done: 'اكتملت الرحلة', r_stopped: 'لم تكتمل الرحلة', r_grade: 'التقدير', r_overall: 'المجموع', r_skills: 'المهارات', r_not_measured: 'لم تُقَس', r_mistakes: 'ما عليك تصحيحه', r_none: 'لا أخطاء مسجّلة.', r_good: 'ما أحسنت فيه', r_practice: 'تدرّب لاحقاً على', r_why: 'لماذا يهم', r_fix: 'افعل هذا بدلاً منه', r_law: 'ما يقوله القانون', r_law_d: 'منفصل عن نتيجتك.', r_fine: 'غرامة {p}', r_points: 'النقاط السوداء: {n}', r_no_amount: 'لا يوجد مبلغ مذكور', r_times: 'عدد المرات: {n}', r_replay: 'شاهد الإعادة', r_again: 'قُدها مجدداً', r_continue: 'متابعة', r_critical: 'رسوب بسبب خطأ جسيم', r_level_up: 'وصلت إلى المستوى {n}', r_award: 'إنجاز جديد',
  sev_critical: 'جسيم', sev_major: 'كبير', sev_minor: 'بسيط', ver_verified_primary: 'مطابق للصفحة الرسمية', ver_verified_secondary: 'من تقارير صحفية، لا من الصفحة الرسمية', ver_other: 'غير مؤكد',
  replay: 'الإعادة', r_exit: 'العودة إلى النتائج', rp_all: 'شاهد الرحلة كاملة', rp_play: 'تشغيل', rp_pause: 'إيقاف مؤقت', rp_prev: 'الخطأ السابق', rp_next: 'الخطأ التالي', rp_bar: 'الموضع في الرحلة', rp_time: '{at} من {len}', rp_speed: 'سرعة الإعادة', rp_mark: 'الخطأ {n}: {name}، عند {t}', rp_view: 'غيّر زاوية الرؤية', rp_wait: 'جارٍ تحميل الشارع', rp_clean: 'لا أخطاء في هذه الرحلة',
  // explore
  x_title: 'استكشف دبي', x_travel: 'انتقال سريع', x_cheats: 'الشفرات', x_photo: 'صورة لهذا المكان', x_start: 'انطلق', x_place: 'إلى أين', x_find: 'مكان أو حي أو طريق', x_map: 'اختر من الخريطة', x_car: 'السيارة', x_time: 'الوقت',
};

const dist = (m: number) => m >= 1000 ? (m === 1000 ? 'كيلومتر واحد' : m === 2000 ? 'كيلومترين' : `${+(m / 1000).toFixed(1)} كيلومتر`) : m <= 10 ? `${m} أمتار` : m === 100 ? 'مئة متر' : m === 200 ? 'مئتي متر' : `${m} متر`;
const nth = (n: number) => ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'][n] ?? `رقم ${n}`;
const act = (kind: string, c: SayContext): string => {
  const r = kind.endsWith('right'), to = c.road ? ` إلى ${c.road}` : '', toward = c.road ? ` باتجاه ${c.road}` : '', side = r ? 'يميناً' : 'يساراً';
  switch (kind) {
    case 'right': case 'left': return `انعطف ${side}${to}`;
    case 'slight_right': case 'slight_left': return `انحرف قليلاً ${side}${to}`;
    case 'sharp_right': case 'sharp_left': return `انعطف بشدة ${side}${to}`;
    case 'keep_right': case 'keep_left': return `الزم ${r ? 'اليمين' : 'اليسار'}${toward}`;
    case 'exit_right': case 'exit_left': return `اسلك المخرج${c.ref ? ` ${c.ref}` : ''} على ${r ? 'اليمين' : 'اليسار'}${toward}`;
    case 'uturn': return 'استدر للخلف';
    case 'roundabout': return `اسلك المخرج ${nth(c.exit)} عند الدوّار${to}`;
    case 'depart': return `انطلق${c.road ? ` على ${c.road}` : ''}`;
    default: return `تابع مستقيماً${c.road ? ` على ${c.road}` : ''}`;
  }
};

const ar: Dict = {
  name: 'العربية', dir: 'rtl', locale: 'ar-AE-u-nu-latn', voice: 'ar-SA', ui, content,
  say(key, c) {
    if (key.startsWith('in_')) return `بعد ${dist(c.m)}، ${act(key.slice(3), c)}.`;
    if (key.startsWith('now_')) return `الآن، ${act(key.slice(4), c)}.`;
    switch (key) {
      case 'move_right': case 'move_left': {
        const s = key === 'move_right' ? 'اليمين' : 'اليسار', n = c.n === 1 ? 'مساراً واحداً' : c.n === 2 ? 'مسارين' : `${c.n} مسارات`;
        return c.est ? `بيانات المسارات هنا تقديرية. قد تحتاج إلى الانتقال ${n} إلى ${s}. تأكد من اللوحات.` : `انتقل ${n} إلى ${s} عندما يكون ذلك آمناً.`;
      }
      case 'exit_only': return 'هذا المسار يخرج من الطريق. غيّر مسارك إذا أردت البقاء عليه.';
      case 'too_late': return 'فات أوان تغيير المسار. ابقَ هادئاً وتابع. سنجد لك طريقاً جديداً.';
      case 'merge': return 'طابق سرعة السيارات واندمج عندما تجد فراغاً.';
      case 'arrive_soon': return `وجهتك بعد ${dist(c.m)}.`;
      case 'reroute': return 'لدينا طريق جديد. تابع القيادة.';
      case 'arrived': return 'لقد وصلت.';
      default: return '';
    }
  },
  coach: {
    speeding: 'خفّف سرعتك. أنت فوق الحد.', red_light: 'توقف عند الخط والإشارة حمراء.', no_indicator: 'استخدم الإشارة قبل أن تنتقل.', tailgating: 'أنت قريب جداً. اترك مسافة أكبر.', solid_line_cross: 'لا تعبر الخط المتصل.', wrong_way: 'أنت عكس السير. توقف واستدر بأمان.',
    other_driver_hit: 'السائق الآخر تسبب في هذا الحادث. لن يُحسب عليك.', hard_shoulder: 'توقف على كتف الطريق في الطوارئ فقط. شغّل أضواء التحذير.', shoulder_driving: 'كتف الطريق للطوارئ. عد إلى المسار.', off_road: 'خرجت عن الطريق. أبطئ وعد إليه.', pedestrian_failure: 'أعطِ الأولوية للمشاة على المعبر.', yellow_box: 'اترك المربع الأصفر خالياً. ادخله فقط إذا كان مخرجك سالكاً.', illegal_u_turn: 'الدوران ممنوع هنا. استخدم الفتحة التالية.', stop_sign: 'توقف تماماً عند لوحة قف.',
    harsh_braking: 'افرمل مبكراً وبلطف.', sudden_swerve: 'وجّه السيارة بسلاسة. انظر أولاً ثم انتقل.', roundabout_lane: 'اختر مسارك قبل الدوّار.', wrong_turn_lane: 'هذا المسار لا يؤدي إلى وجهتك. اتبع سهمه.', collision: 'توقف. تأكد من سلامة الجميع.', emergency_yield: 'خلفك مركبة طوارئ. أفسح لها الطريق.',
    seatbelt: 'اربط حزام الأمان.', lights_at_night: 'حلّ الظلام. شغّل المصابيح.', parking: 'اصطفّ ببطء وابقَ داخل الموقف.', live_lane_stop: 'لا تتوقف هنا. تابع إلى مكان آمن.', school_zone: 'منطقة مدارس. أبطئ وانتبه للأطفال.', minimum_speed: 'أنت بطيء في هذا المسار. انتقل يميناً أو جارِ السير.', bus_lane: 'هذا المسار للحافلات وسيارات الأجرة. اخرج منه.', salik_gate: 'بوابة سالك أمامك.', mirror_check: 'انظر في المرايا قبل أن تنتقل.',
  },
};
export default ar;
