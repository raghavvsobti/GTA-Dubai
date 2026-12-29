import type { Dict, SayContext } from '../i18n';
import base from './content/hi';
import { STORY_WORDS } from '../../game/story/missions';
import { OUTING_WORDS } from '../../game/story/outings';
const content = { ...OUTING_WORDS.hi, ...STORY_WORDS.hi, ...base };

const ui: Dict['ui'] = {
  app: 'ड्राइव दुबई', tagline: 'दुबई घूमें और यहाँ जिएँ',
  back: 'वापस', close: 'बंद करें', cancel: 'रद्द करें', save: 'सहेजें', delete: 'हटाएँ', next: 'आगे', retry: 'फिर कोशिश करें', on: 'चालू', off: 'बंद', start: 'शुरू करें', level: 'स्तर {n}',
  u_km: '{n} किमी', u_m: '{n} मी', u_min: '{n} मिनट', u_h: '{h} घं {m} मि', u_sec: '{n} से', u_aed: 'AED {n}', u_kmh: '{n} किमी/घं', kmh: 'किमी/घं', u_mb: '{n} MB', u_xp: '{n} XP',
  attribution: '© OpenStreetMap contributors, Overture Maps Foundation',
  loading: 'लोड हो रहा है', load_wait: 'सड़कें तैयार हो रही हैं', error_title: 'गेम आगे नहीं चल सका', error_help: 'फिर कोशिश करें। अगर यह बार-बार हो, तो पहले सेटिंग में जाकर अपना सेव निर्यात करें।', open_menu: 'मुख्य मेनू',
  load_map: 'नक्शा खुल रहा है', load_roads: 'सड़कें पढ़ी जा रही हैं', load_places: 'जगहें पढ़ी जा रही हैं', load_graphics: 'ग्राफ़िक्स शुरू हो रहे हैं', load_streets: 'सड़कें बन रही हैं', load_route: 'रास्ता तैयार हो रहा है', load_ready: 'तैयार',
  daily_title: '{from} से {to}', weekly_title: 'सैर: {stops}',
  off_fail: 'डाउनलोड रुक गया। अपना कनेक्शन और खाली जगह देखें।', acc_e_server: 'सर्वर ने जवाब नहीं दिया।', acc_e_signed_out: 'आप साइन आउट हो गए हैं। फिर से साइन इन करें।', acc_e_failed: 'यह नहीं हो सका।',
  rotate: 'चलाने के लिए फ़ोन को आड़ा करें',
  ob_name_ph: 'आपका नाम', 
  ob_notice_1: 'यह अभ्यास का साधन है। RTA और दुबई पुलिस इसका समर्थन नहीं करते, और यह ड्राइविंग की कक्षा की जगह नहीं लेता।', ob_notice_2: 'सड़कें बदलती रहती हैं। हमेशा असली संकेत, सिग्नल और पुलिस के निर्देश मानें।', ob_notice_3: 'कुछ लेन और गति सीमाएँ अनुमान हैं। गेम हर बार उन पर निशान लगाता है।', 
  m_drive: 'ड्राइव', m_life: 'आपका दुबई', m_map: 'मंज़िल चुनें', m_missions: 'मिशन', m_commute: 'मेरा रोज़ का रास्ता', m_school: 'ड्राइविंग स्कूल', m_garage: 'गैराज', m_showroom: 'कार शोरूम', m_goout: 'घूमने जाएँ', m_homes: 'घर', m_progress: 'प्रगति', m_settings: 'सेटिंग',
  m_up_next: 'आगे', m_first: 'अपना पहला पाठ लें', m_next_commute: '{name} का अभ्यास करें', m_next_mission: '{name} आज़माएँ', m_streak: 'लगातार {n} दिन',
  map: 'नक्शा', search_ph: 'जगह या सड़क खोजें', saved: 'सहेजे हुए', recent: 'हाल के', no_results: '"{q}" से कोई जगह नहीं मिली। इलाके या सड़क का नाम आज़माएँ।', no_saved: 'यहाँ सहेजने के लिए नक्शे पर कोई जगह चुनें।',
  from: 'से', to: 'तक', stop_n: 'पड़ाव {n}', my_position: 'मेरी जगह', pick_dest: 'नक्शे पर जगह चुनें या मंज़िल खोजें', set_from: 'यहाँ से शुरू', set_to: 'मंज़िल बनाएँ', add_stop: 'पड़ाव जोड़ें', save_place: 'जगह सहेजें', place_saved: 'जगह सहेजी गई', remove: 'हटाएँ', drive_from_here: 'यहाँ से चलाना शुरू करें',
  opt_tolls: 'टोल से बचें', opt_highways: 'हाईवे से बचें', opt_prefer: 'हाईवे को पसंद करें', route_n: 'रास्ता {n}', route_best: 'सबसे तेज़', no_tolls: 'कोई टोल नहीं', tolls: 'सालिक: {names}', no_route: 'इस जगह तक कोई सार्वजनिक सड़क नहीं जाती। पिन को सड़क के पास ले जाएँ।', via_one: 'पड़ाव वाले रास्ते में एक ही विकल्प दिखता है।',
  preview: 'झलक', start_drive: 'चलाना शुरू करें', save_commute: 'रोज़ के रास्ते में सहेजें', commute_name: 'इस रास्ते का नाम', commute_saved: 'रास्ता सहेजा गया', how: 'आप इसे कैसे चलाना चाहते हैं?', coverage: 'नक्शे की कवरेज', zoom_in: 'पास लाएँ', zoom_out: 'दूर करें', centre: 'मेरी जगह दिखाएँ', gulf: 'अरब की खाड़ी',
  cov_intro: 'घेरा बताता है कि कितनी सड़कों की लेन नक्शे में दर्ज हैं। बाकी अनुमान हैं।', cov_unverified: 'सड़क पर जाँच नहीं हुई', cov_partial: 'कुछ जाँच हुई', cov_verified: 'सड़क पर जाँचा गया', cov_lanes: '{n}% लेन दर्ज', cov_speed: '{n}% गति सीमाएँ दर्ज', cov_none: 'कवरेज का डेटा अभी उपलब्ध नहीं है।', cov_all: 'अभी किसी इलाके की सड़क पर जाँच नहीं हुई है।', cov_some: '{n} इलाकों की सड़क पर जाँच हुई है।',
  mode_free: 'खुली ड्राइव', mode_navigate: 'मार्गदर्शन के साथ', mode_commute: 'रोज़ के रास्ते का अभ्यास', mode_school: 'पाठ', mode_assessment: 'परीक्षा', mode_mission: 'मिशन', mode_memory: 'याद से', mode_hazard: 'खतरे का अभ्यास', mode_parking: 'पार्किंग का अभ्यास', mode_explore: 'खोजें',
  mode_navigate_d: 'हर मोड़ पर आवाज़ और संकेत', mode_memory_d: 'कोई मार्गदर्शन नहीं। अपनी याद परखें', mode_assessment_d: 'मार्गदर्शन चालू, अंक सख़्त',
  missions: 'मिशन', commutes: 'रोज़ के रास्ते', all: 'सभी', kind_journey: 'यात्राएँ', kind_lesson: 'पाठ', kind_assessment: 'परीक्षाएँ', kind_hazard: 'खतरे', kind_parking: 'पार्किंग', kind_daily: 'रोज़ाना', kind_weekly: 'साप्ताहिक',
  ob_story: 'कहानी', m_story: 'कहानी', m_phone: 'फ़ोन', needs_licence: 'लाइसेंस मिलने पर खुलेगा', st_pass: 'पास', st_fail: 'अभी पास नहीं', st_go: 'कहानी आगे बढ़ाएँ', st_again: 'फिर कोशिश करें', st_skip: 'कहानी छोड़ें', st_skip_ask: 'आपको पूरा लाइसेंस और सारे मिशन मिलते हैं। कहानी ख़त्म हो जाती है और वापस नहीं आती।', st_skip_do: 'कहानी छोड़ें', st_look: 'अपना रूप बदलें',
  needs_level: 'स्तर {n} पर खुलेगा', done_n: '{n} बार पूरा', not_done: 'अभी नहीं चलाया', no_missions: 'यहाँ अभी कोई मिशन नहीं है। दूसरा प्रकार चुनें।', reward: 'इनाम',
  brief: 'जानकारी', b_learn: 'आप अभ्यास करेंगे', b_junctions: 'मुख्य चौराहे', b_signs: 'ये संकेत मिलेंगे', b_hazards: 'इनसे सावधान', b_lanes: 'लेन का डेटा', b_lanes_d: 'इस रास्ते की {n}% लेन नक्शे में दर्ज हैं। बाकी अनुमान हैं, और गेम उन पर निशान लगाता है।', b_loading: 'रास्ता तैयार हो रहा है', b_failed: 'यह रास्ता तैयार नहीं हो सका। दूसरा मिशन चुनें।', b_no_junctions: 'कोई मोड़ नहीं। इसी सड़क पर रहें।', lane_any: 'कोई भी लेन', lane_n_from: 'बाएँ से {n}',
  c_intro: 'एक ही यात्रा का अभ्यास करें, जब तक याद न हो जाए। रास्ता सीखने के साथ मार्गदर्शन घटता जाता है।', c_empty: 'अभी कोई रोज़ का रास्ता नहीं है। नक्शे पर रास्ता बनाएँ और रोज़ के रास्ते में सहेजें।', c_plan: 'रोज़ का रास्ता बनाएँ', c_runs: '{n} यात्राएँ', c_best: 'सबसे अच्छा अंक {n}', c_new: 'अभी नहीं चलाया', c_drive: 'इसे चलाएँ', c_memory: 'याद से', c_f0: 'आपके लिए नया', c_f1: 'पहचान बन रही है', c_f2: 'ज़्यादातर याद है', c_f3: 'आप यह सड़क जानते हैं',
  school: 'ड्राइविंग स्कूल', school_d: 'दुबई के असली चौराहों पर छोटे पाठ। जो पाठ अभी पास नहीं किया, उससे शुरू करें।',
  garage: 'गैराज', in_use: 'इस्तेमाल में', use_car: 'यह कार लें', colour: 'रंग', repair: 'मरम्मत', no_damage: 'कोई नुकसान नहीं', damage: 'नुकसान', odometer: 'चली हुई', repaired: 'कार की मरम्मत हो गई', g_empty: 'आपके पास अभी कोई कार नहीं है।', power: 'ताकत', u_hp: '{n} hp', mass: 'वज़न', u_kg: '{n} किग्रा', top_speed: 'अधिकतम गति', zero100: '0 से 100', drivetrain: 'ड्राइव', drive_fwd: 'अगले पहिए', drive_rwd: 'पिछले पहिए', drive_awd: 'चारों पहिए', parked_n: '{of} में से {n} पार्किंग भरी',
  col_white: 'सफ़ेद', col_silver: 'चाँदी', col_black: 'काला', col_sand: 'रेतीला', col_teal: 'क्रीक हरा', col_blue: 'खाड़ी नीला', col_red: 'लाल', col_amber: 'अंबर',
  cat_compact: 'छोटी', cat_sedan: 'सेडान', cat_suv: 'SUV', cat_luxury: 'लग्ज़री', cat_sports: 'स्पोर्ट्स', cat_pickup: 'पिकअप', cat_ev: 'इलेक्ट्रिक',
  showroom: 'कार शोरूम', car_names: 'नाम बताते हैं कि मॉडल किस असली कार पर बना है। इस गेम का निर्माताओं से कोई संबंध नहीं है, और उन्होंने इसे जाँचा नहीं है।', buy_for: '{p} में खरीदें', owned: 'आपकी है', short_by: '{p} और चाहिए', bought_car: 'कार आपके गैराज में है', buy_failed: 'खरीद पूरी नहीं हुई। अपना बैलेंस और पार्किंग देखें।', balance: 'बैलेंस',
  homes: 'घर', your_home: 'आपका घर', set_home: 'इसे घर बनाएँ', rent_out: 'जब यह आपका घर न हो, रोज़ {p} कमाता है', garage_n: 'पार्किंग की जगह: {n}', bought_home: 'घर अब आपका है', home_studio: 'स्टूडियो', home_apartment: 'अपार्टमेंट', home_townhouse: 'टाउनहाउस', home_villa: 'विला', home_penthouse: 'पेंटहाउस',
  progress: 'प्रगति', p_skills: 'कौशल', p_places: 'जगहें', p_awards: 'उपलब्धियाँ', p_history: 'यात्राएँ', p_no_skill: 'अभी नापा नहीं', p_districts: 'जहाँ आपने चलाया', p_roads: 'सबसे जानी-पहचानी सड़कें', p_no_places: 'कहीं भी चलाएँ, आपके इलाके यहाँ दिखेंगे।', p_no_awards: 'पहली उपलब्धि के लिए बिना गलती एक यात्रा पूरी करें।', p_no_history: 'पहली ड्राइव के बाद आपकी यात्राएँ यहाँ दिखेंगी।', p_unfinished: 'पूरी नहीं हुई', p_streak: 'लगातार ड्राइविंग के दिन',
  skill_lane: 'लेन में रहना', skill_speed: 'गति', skill_indicator: 'इंडिकेटर', skill_route: 'रास्ते पर चलना', skill_following: 'सुरक्षित दूरी', skill_mirrors: 'शीशे', skill_signals: 'सिग्नल और संकेत', skill_braking: 'आराम से ब्रेक', skill_steering: 'आराम से मोड़ना', skill_hazard: 'खतरे', skill_parking: 'पार्किंग',
  settings: 'सेटिंग', s_controls: 'कंट्रोल', s_offline: 'ऑफ़लाइन नक्शे', s_account: 'खाता और सेव', s_data: 'नक्शे का डेटा',
  s_game: 'खेल', s_picture: 'तस्वीर', s_sound: 'आवाज़', s_res: 'रिज़ॉल्यूशन', res_auto: 'ऑटो', res_1080: '1080p', res_1440: '1440p', res_2160: '4K', res_native: 'स्क्रीन जितना', s_res_draws: '{d} में बनती है', s_res_sharp: '{d} में बनती है, {c} तक तेज़ की जाती है', s_help: 'ड्राइविंग मदद', s_world: 'शहर और आसमान', s_see: 'पढ़ने में आसान', s_screen: 'स्क्रीन पर',
  s_lang: 'भाषा', s_voice: 'आवाज़ से मार्गदर्शन', s_device_voice: 'बाक़ी के लिए डिवाइस की आवाज़', s_device_voice_d: 'खेल रिकॉर्ड की हुई आवाज़ों में बोलता है। जिस सड़क की रिकॉर्डिंग नहीं है और निकास का नंबर स्क्रीन पर रहते हैं। अगर आपको हर शब्द सुनना ज़रूरी है तो इसे चालू करें: तब ऐसा वाक्य आपके डिवाइस की आवाज़ पढ़ती है। वह कम स्वाभाविक लगती है।', s_volume: 'वॉल्यूम', s_music: 'संगीत', s_text: 'अक्षरों का आकार', s_contrast: 'ज़्यादा कंट्रास्ट', s_cb: 'रंगों के साथ आकृतियाँ', s_cb_d: 'जहाँ रंग का अर्थ हो, वहाँ पैटर्न जोड़ता है', s_calm: 'शांत सड़कें', s_calm_d: 'कोई चीखता नहीं। लोग फिर भी हटते हैं और गाड़ियाँ हॉर्न बजाती हैं।', s_motion: 'कम हलचल', s_quality: 'ग्राफ़िक्स', s_fps: 'फ़्रेम सीमा', fps_0: 'कोई नहीं', fps_30: '30', fps_60: '60',
  quality_auto: 'ऑटो', quality_low: 'कम', quality_medium: 'मध्यम', quality_high: 'ऊँचा', quality_ultra: 'अल्ट्रा',
  s_camera: 'कैमरा', cam_cockpit: 'ड्राइवर की सीट', cam_chase: 'पीछे से', cam_bonnet: 'बोनट', cam_bumper: 'बम्पर', cam_top: 'ऊपर से', cam_free: 'खुला', s_units: 'इकाई', s_gearbox: 'गियर', gear_auto: 'ऑटोमैटिक', gear_manual: 'मैनुअल',
  s_density: 'ट्रैफ़िक', density_empty: 'खाली', density_light: 'कम', density_normal: 'सामान्य', density_peak: 'व्यस्त', density_jam: 'जाम', s_police: 'पुलिस', s_police_d: 'एक्सप्लोर और फ़्री ड्राइव में पीछा। शांत में स्तर 2 से ऊपर नहीं जाता।', police_on: 'चालू', police_calm: 'शांत', police_off: 'बंद', s_weather: 'मौसम', s_weather_d: 'मौसम और समय खेल के बनाए हुए हैं, लाइव नहीं। मिशन, टेस्ट और ट्रैक का अपना मौसम रहता है।', weather_auto: 'अपने आप बदलता है', weather_clear: 'साफ़', weather_clouds: 'हल्के बादल', weather_overcast: 'घने बादल', weather_drizzle: 'हल्की बारिश', weather_storm: 'गरज के साथ बारिश', weather_haze: 'धुंधला', weather_fog: 'कोहरा', weather_rain: 'बारिश', weather_dust: 'धूल', weather_sandstorm: 'रेत का तूफ़ान', s_time: 'दिन का समय', s_flow: 'दिन और रात', s_flow_d: 'दिन दो घंटे की ड्राइविंग तक चलता है, रात एक घंटा।', flow_moves: 'समय चलता है', flow_fixed: 'तय समय', s_coach: 'प्रशिक्षक', coach_full: 'पूरा', coach_errors: 'सिर्फ़ गलती पर', coach_off: 'बंद', s_minimap: 'छोटा नक्शा', minimap_north: 'उत्तर ऊपर', minimap_heading: 'दिशा ऊपर', s_abs: 'एंटी-लॉक ब्रेक', s_tc: 'ट्रैक्शन कंट्रोल', s_steer_assist: 'स्टीयरिंग मदद',
  s_input: 'इनपुट', input_auto: 'ऑटो', input_keyboard: 'कीबोर्ड', input_touch: 'टच', input_gamepad: 'कंट्रोलर', input_wheel: 'स्टीयरिंग व्हील', s_sens: 'स्टीयरिंग की संवेदनशीलता', s_dead: 'स्टीयरिंग डेड ज़ोन', s_tilt: 'झुकाव की सीमा', u_deg: '{n}°', s_touch: 'टच स्टीयरिंग', touch_wheel: 'व्हील', touch_buttons: 'बटन', touch_tilt: 'झुकाव', s_swap: 'पैडल बाईं ओर', s_scale: 'टच कंट्रोल का आकार', s_keys: 'कुंजियाँ', s_keys_d: 'एक कंट्रोल चुनें, फिर नई कुंजी दबाएँ।', press_key: 'कुंजी दबाएँ', key_used: '{key} को {action} से हटाया गया',
  act_door: 'उतरें, बैठें', act_run: 'दौड़ें (पैदल)',
  act_throttle: 'गति बढ़ाएँ', act_brake: 'ब्रेक, रिवर्स', act_left: 'बाएँ मोड़ें', act_right: 'दाएँ मोड़ें', act_handbrake: 'हैंडब्रेक', act_space: 'हैंडब्रेक, पैदल: कूदें', act_indicatorLeft: 'बायाँ इंडिकेटर', act_indicatorRight: 'दायाँ इंडिकेटर', act_hazard: 'हैज़र्ड लाइट', act_lights: 'हेडलाइट', act_highBeam: 'हाई बीम', act_wipers: 'वाइपर', act_horn: 'हॉर्न', act_camera: 'कैमरा बदलें', act_lookBack: 'पीछे देखें', act_mirrorLeft: 'बायाँ शीशा', act_mirrorRight: 'दायाँ शीशा', act_gearUp: 'गियर ऊपर, आगे', act_gearDown: 'गियर नीचे, रिवर्स', act_reverse: 'रिवर्स या आगे', act_gearP: 'गियर P: पार्क', act_gearR: 'गियर R: रिवर्स', act_gearN: 'गियर N: न्यूट्रल', act_gearD: 'गियर D: ड्राइव', act_radioPrev: 'रेडियो: पिछला स्टेशन', act_radioNext: 'रेडियो: अगला स्टेशन', act_zoomIn: 'पास लाएँ', act_zoomOut: 'दूर करें', x_way: 'रास्ता दिखाएँ', x_jump: 'सीधे वहाँ पहुँचें', route_end: 'रास्ता बंद करें', look_round: 'चारों ओर देखें', gear_P: 'पार्क', gear_R: 'रिवर्स', gear_N: 'न्यूट्रल', gear_D: 'ड्राइव', s_hold_reverse: 'ब्रेक से रिवर्स', s_hold_reverse_d: 'रुकी गाड़ी में ब्रेक फिर से दबाकर पकड़ें', s_sensors: 'पार्किंग सेंसर', sensors_sound: 'बीप और तस्वीर', sensors_picture: 'सिर्फ़ तस्वीर', sensors_off: 'बंद', s_way_line: 'मंज़िल तक सड़क पर तीर', s_mirror_dip: 'रिवर्स में दायाँ शीशा नीचे झुकता है', s_pad_gear: 'कंट्रोलर: B से R और D बदलते हैं। P के लिए A पकड़कर B दबाएँ। Y से उतरें और बैठें। RB हैंडब्रेक है, बाईं स्टिक दबाने से हॉर्न बजता है।', rear_cam: 'रियर कैमरा', rear_free: 'पीछे जगह खाली', rear_at: 'पीछे {l}: {n}', rear_side_0: 'बाएँ', rear_side_1: 'बीच में', rear_side_2: 'दाएँ', front_at: 'आगे: {n}', act_seatbelt: 'सीट बेल्ट', act_pause: 'रोकें', act_map: 'नक्शा खोलें', act_reset: 'कार को सड़क पर रखें',
  off_d: 'बिना इंटरनेट चलाने के लिए इलाका डाउनलोड करें।', off_get: 'डाउनलोड', off_have: 'डाउनलोड हो गया', off_part: '{n}% डाउनलोड', off_none: 'डाउनलोड के लिए कोई इलाका उपलब्ध नहीं है।',
  acc_guest: 'आप मेहमान के रूप में खेल रहे हैं। सेव इसी डिवाइस पर रहता है।', acc_as: '{user} के नाम से साइन इन', acc_last: 'पिछला सिंक {when}', acc_never: 'अभी सिंक नहीं हुआ', acc_user: 'यूज़र नाम', acc_pass: 'पासवर्ड', acc_in: 'साइन इन करें', acc_new: 'खाता बनाएँ', acc_out: 'साइन आउट करें', acc_sync: 'अभी सिंक करें', acc_busy: 'सिंक हो रहा है', acc_offline: 'आप चलाते रह सकते हैं। आपकी प्रगति इसी डिवाइस पर रहती है।',
  save_export: 'सेव निर्यात करें', save_import: 'सेव आयात करें', save_done: 'सेव फ़ाइल डाउनलोड हुई', import_ok: 'सेव आयात हुआ', import_bad: 'यह Drive Dubai की सेव फ़ाइल नहीं है।', wipe: 'सारी प्रगति हटाएँ', wipe_ask: 'इससे इस डिवाइस से आपकी प्रोफ़ाइल, कारें और घर हट जाएँगे।', wipe_do: 'सब कुछ हटाएँ',
  d_sources: 'स्रोत', d_known: 'ज्ञात सीमाएँ', d_version: 'नक्शा संस्करण {v}', d_no_manifest: 'नक्शे की जानकारी दुनिया के साथ लोड होती है।', d_notice: 'अभ्यास का साधन। RTA या दुबई पुलिस का समर्थन नहीं है।', d_voices: 'आवाज़ें: कंप्यूटर से बनी बोली, कोई आवाज़ किसी असली इंसान की नहीं। अंग्रेज़ी और हिंदी: hexgrad का Kokoro-82M, Apache 2.0। अरबी: Supertone Inc. का Supertonic 3, OpenRAIL-M: इस्तेमाल मुफ़्त, नुक़सान और धोखा मना।',
  report: 'नक्शे की गलती बताएँ', rep_d: 'रिपोर्ट में नक्शे पर आपकी मौजूदा जगह शामिल होती है।', rep_kind: 'क्या गलत है?', rep_road: 'सड़क का आकार', rep_lanes: 'लेन', rep_speed: 'गति सीमा', rep_turn: 'मोड़ या प्रवेश', rep_name: 'नाम', rep_note: 'आपने क्या देखा?', rep_send: 'रिपोर्ट भेजें', rep_done: 'रिपोर्ट सहेजी गई। धन्यवाद।',
  from_memory: 'याद से', off_route: 'नया रास्ता बन रहा है', toward: '{places} की ओर', exit_ref: 'निकास {ref}', exit_only: 'सिर्फ़ निकास', lanes_mapped: 'दर्ज लेन', lanes_est: 'अनुमानित लेन', then: 'फिर', est: 'अनुमान', limit: 'सीमा', over_by: '{n} ज़्यादा', lane_good: 'रास्ते के लिए सही लेन', move_l: '{n} लेन बाएँ', move_r: '{n} लेन दाएँ', score: 'अंक',
  sig_red: 'लाल', sig_amber: 'पीला', sig_green: 'हरा', belt: 'बेल्ट खुली है', handbrake: 'हैंडब्रेक', lights_low: 'लो बीम', lights_high: 'हाई बीम', park_in: 'जगह के अंदर। रुके रहें', park_dist: 'पार्किंग {d}', park_angle: 'कोण {n}°', wheel: 'स्टीयरिंग व्हील', gas: 'चलें', brake: 'ब्रेक', tilt_allow: 'झुकाव से मोड़ने की अनुमति दें',
  mv_depart: 'चलें', mv_straight: 'सीधे जाएँ', mv_slight_right: 'हल्का दाएँ', mv_right: 'दाएँ मुड़ें', mv_sharp_right: 'तेज़ दाएँ', mv_slight_left: 'हल्का बाएँ', mv_left: 'बाएँ मुड़ें', mv_sharp_left: 'तेज़ बाएँ', mv_uturn: 'यू-टर्न', mv_exit_right: 'दाएँ निकास', mv_exit_left: 'बाएँ निकास', mv_keep_right: 'दाएँ रहें', mv_keep_left: 'बाएँ रहें', mv_roundabout: 'गोल चक्कर', mv_roundabout_n: 'गोल चक्कर, निकास {n}', mv_merge: 'मिलें', mv_arrive: 'मंज़िल',
  tone_info: 'सुझाव', tone_warn: 'ध्यान दें', tone_bad: 'गलती', tone_good: 'अच्छा',
  paused: 'रुका हुआ', resume: 'जारी रखें', restart: 'फिर से शुरू', put_back: 'कार को सड़क पर रखें', end_drive: 'ड्राइव खत्म करें', controls: 'कंट्रोल',
  results: 'आपकी ड्राइव', r_done: 'यात्रा पूरी हुई', r_stopped: 'यात्रा पूरी नहीं हुई', r_grade: 'ग्रेड', r_overall: 'कुल', r_skills: 'कौशल', r_not_measured: 'नापा नहीं गया', r_mistakes: 'क्या सुधारें', r_none: 'कोई गलती दर्ज नहीं हुई।', r_good: 'क्या अच्छा रहा', r_practice: 'अब इसका अभ्यास करें', r_why: 'यह क्यों ज़रूरी है', r_fix: 'इसके बजाय यह करें', r_law: 'कानून क्या कहता है', r_law_d: 'आपके अंकों से अलग।', r_fine: 'जुर्माना {p}', r_points: '{n} ब्लैक पॉइंट', r_no_amount: 'कोई रकम दर्ज नहीं', r_times: '{n} बार', r_replay: 'रीप्ले देखें', r_again: 'फिर से चलाएँ', r_continue: 'आगे बढ़ें', r_critical: 'गंभीर गलती के कारण असफल', r_level_up: 'आप स्तर {n} पर पहुँचे', r_award: 'नई उपलब्धि',
  sev_critical: 'गंभीर', sev_major: 'बड़ी', sev_minor: 'छोटी', ver_verified_primary: 'सरकारी पेज से मिलाया गया', ver_verified_secondary: 'अख़बारों से, सरकारी पेज से नहीं', ver_other: 'जाँचा नहीं गया',
  replay: 'रीप्ले', r_exit: 'नतीजों पर वापस', rp_all: 'पूरी ड्राइव देखें', rp_play: 'चलाएँ', rp_pause: 'रोकें', rp_prev: 'पिछली गलती', rp_next: 'अगली गलती', rp_bar: 'ड्राइव में स्थान', rp_time: '{len} में से {at}', rp_speed: 'रीप्ले की गति', rp_mark: 'गलती {n}: {name}, {t} पर', rp_view: 'नज़रिया बदलें', rp_wait: 'सड़क लोड हो रही है', rp_clean: 'इस ड्राइव में कोई गलती नहीं',
  // explore
  x_title: 'दुबई घूमें', x_travel: 'तुरंत पहुँचें', x_cheats: 'चीट कोड', x_photo: 'इस जगह की फ़ोटो', x_start: 'चलें', x_place: 'कहाँ जाना है', x_find: 'जगह, इलाक़ा या सड़क', x_map: 'नक्शे से चुनें', x_car: 'गाड़ी', x_time: 'समय',
};

const dist = (m: number) => m >= 1000 ? `${+(m / 1000).toFixed(1)} किलोमीटर` : `${m} मीटर`;
const nth = (n: number) => ['', 'पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पाँचवाँ', 'छठा'][n] ?? `${n} नंबर का`;
const act = (kind: string, c: SayContext): string => {
  const side = kind.endsWith('right') ? 'दाएँ' : 'बाएँ', on = c.road ? `${c.road} पर ` : '', toward = c.road ? `${c.road} की ओर ` : '';
  switch (kind) {
    case 'right': case 'left': return `${on}${side} मुड़ें`;
    case 'slight_right': case 'slight_left': return `${on}हल्का ${side} मुड़ें`;
    case 'sharp_right': case 'sharp_left': return `${on}तेज़ ${side} मुड़ें`;
    case 'keep_right': case 'keep_left': return `${toward}${side} रहें`;
    case 'exit_right': case 'exit_left': return `${toward}${side} ओर ${c.ref ? `निकास ${c.ref}` : 'निकास'} लें`;
    case 'uturn': return 'यू-टर्न लें';
    case 'roundabout': return `गोल चक्कर पर ${nth(c.exit)} निकास लें${c.road ? `, ${c.road} की ओर` : ''}`;
    case 'depart': return `${on}चलना शुरू करें`;
    default: return `${on}सीधे चलते रहें`;
  }
};

const hi: Dict = {
  name: 'हिन्दी', dir: 'ltr', locale: 'hi-IN-u-nu-latn', voice: 'hi-IN', ui, content,
  say(key, c) {
    if (key.startsWith('in_')) return `${dist(c.m)} बाद, ${act(key.slice(3), c)}।`;
    if (key.startsWith('now_')) return `अब ${act(key.slice(4), c)}।`;
    switch (key) {
      case 'move_right': case 'move_left': {
        const s = key === 'move_right' ? 'दाईं' : 'बाईं', n = c.n === 1 ? 'एक लेन' : `${c.n} लेन`;
        return c.est ? `यहाँ लेन की जानकारी अनुमान है। शायद आपको ${n} ${s} ओर जाना होगा। संकेत देखें।` : `सुरक्षित होने पर ${n} ${s} ओर जाएँ।`;
      }
      case 'exit_only': return 'यह लेन सड़क से बाहर जाती है। इसी सड़क पर रहना हो तो लेन बदलें।';
      case 'too_late': return 'अब लेन बदलने में देर हो गई है। शांत रहें और चलते रहें। हम नया रास्ता बना देंगे।';
      case 'merge': return 'ट्रैफ़िक की गति से चलें और जगह मिलने पर मिल जाएँ।';
      case 'arrive_soon': return `आपकी मंज़िल ${dist(c.m)} आगे है।`;
      case 'reroute': return 'नया रास्ता मिल गया है। चलते रहें।';
      case 'arrived': return 'आप पहुँच गए हैं।';
      default: return '';
    }
  },
  coach: {
    speeding: 'गति घटाएँ। आप सीमा से ऊपर हैं।', red_light: 'लाल बत्ती पर लाइन से पहले रुकें।', no_indicator: 'लेन बदलने से पहले इंडिकेटर दें।', tailgating: 'आप बहुत पास हैं। ज़्यादा दूरी रखें।', solid_line_cross: 'ठोस लाइन पार न करें।', wrong_way: 'आप उलटी दिशा में हैं। रुकें और सुरक्षित मुड़ें।',
    other_driver_hit: 'यह टक्कर दूसरे ड्राइवर की गलती थी। इसका असर आपके स्कोर पर नहीं होगा।', hard_shoulder: 'किनारे पर सिर्फ़ आपात स्थिति में रुकें। हैज़र्ड लाइट चालू करें।', shoulder_driving: 'सड़क का किनारा आपात स्थिति के लिए है। लेन में लौटें।', off_road: 'आप सड़क से उतर गए हैं। धीमे हों और वापस आएँ।', pedestrian_failure: 'क्रॉसिंग पर पैदल लोगों को पहले जाने दें।', yellow_box: 'पीला बॉक्स खाली रखें। आगे जगह हो तभी जाएँ।', illegal_u_turn: 'यहाँ यू-टर्न मना है। अगले कट से मुड़ें।', stop_sign: 'स्टॉप के निशान पर पूरी तरह रुकें।',
    harsh_braking: 'पहले और धीरे ब्रेक लगाएँ।', sudden_swerve: 'आराम से मोड़ें। पहले देखें, फिर बढ़ें।', roundabout_lane: 'गोल चक्कर से पहले लेन चुनें।', wrong_turn_lane: 'यह लेन आपके रास्ते नहीं जाती। इसका तीर मानें।', collision: 'रुकें। देखें कि सब सुरक्षित हैं।', emergency_yield: 'पीछे आपात वाहन है। किनारे होकर रास्ता दें।',
    seatbelt: 'सीट बेल्ट लगाएँ।', lights_at_night: 'अँधेरा है। हेडलाइट जलाएँ।', parking: 'धीरे से सीध में आएँ और लाइनों के अंदर रहें।', live_lane_stop: 'यहाँ न रुकें। किसी सुरक्षित जगह तक आगे बढ़ें।', school_zone: 'स्कूल क्षेत्र। धीमे चलें और बच्चों का ध्यान रखें।', minimum_speed: 'इस लेन के लिए आप धीमे हैं। दाएँ जाएँ या गति मिलाएँ।', bus_lane: 'यह लेन बस और टैक्सी के लिए है। इससे निकलें।', salik_gate: 'आगे सालिक टोल गेट है।', mirror_check: 'लेन बदलने से पहले शीशे देखें।',
  },
};
export default hi;
