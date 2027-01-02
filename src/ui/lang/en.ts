import type { SayContext } from '../i18n';

const ui = {
  app: 'Drive Dubai', tagline: 'Explore and live in Dubai',
  // common
  back: 'Back', close: 'Close', cancel: 'Cancel', save: 'Save', delete: 'Delete', next: 'Next', retry: 'Try again', on: 'On', off: 'Off', start: 'Start', level: 'Level {n}',
  u_km: '{n} km', u_m: '{n} m', u_min: '{n} min', u_h: '{h} h {m} min', u_sec: '{n} s', u_aed: 'AED {n}', u_kmh: '{n} km/h', kmh: 'km/h', u_mb: '{n} MB', u_xp: '{n} XP',
  attribution: '© OpenStreetMap contributors, Overture Maps Foundation',
  // loading, error
  loading: 'Loading', load_wait: 'Preparing the roads', error_title: 'The game could not continue', error_help: 'Try again. If it keeps happening, open settings and export your save first.', open_menu: 'Main menu',
  // loading steps
  load_map: 'Opening the map', load_roads: 'Reading the roads', load_places: 'Reading the places', load_graphics: 'Starting the graphics', load_streets: 'Building the streets', load_route: 'Working out the route', load_ready: 'Ready',
  // daily and weekly drives
  daily_title: '{from} to {to}', weekly_title: 'Tour: {stops}',
  acc_e_server: 'The server did not answer.', acc_e_signed_out: 'You were signed out. Sign in again.', acc_e_failed: 'That did not work.',
  rotate: 'Turn your phone sideways to drive',
  // onboarding
  ob_name_ph: 'Your name', 
  ob_notice_1: 'This is a training aid. RTA and Dubai Police do not endorse it, and it does not replace driving lessons.', ob_notice_2: 'Roads change. Always follow the real signs, signals and police directions.', ob_notice_3: 'Some lanes and speed limits are estimates. The game marks them every time.', 
  // menu
  m_drive: 'Drive', m_life: 'Your Dubai', m_map: 'Choose a destination', m_missions: 'Missions', m_commute: 'Learn my commute', m_school: 'Driving school', m_garage: 'Garage', m_showroom: 'Car showroom', m_goout: 'Going out', m_homes: 'Homes', m_progress: 'Progress', m_settings: 'Settings',
  m_up_next: 'Up next', m_first: 'Take your first lesson', m_next_commute: 'Practise {name}', m_next_mission: 'Try {name}', m_streak: '{n} day streak',
  // map
  map: 'Map', search_ph: 'Search a place or road', saved: 'Saved', recent: 'Recent', no_results: 'No place matches "{q}". Try a district or a road name.', no_saved: 'Choose any place on the map to save it here.',
  from: 'From', to: 'To', stop_n: 'Stop {n}', my_position: 'My position', pick_dest: 'Choose a place on the map or search', set_from: 'Start here', set_to: 'Set as destination', add_stop: 'Add a stop', save_place: 'Save place', place_saved: 'Place saved', remove: 'Remove', drive_from_here: 'Start driving here',
  opt_tolls: 'Avoid tolls', opt_highways: 'Avoid highways', opt_prefer: 'Prefer highways', route_n: 'Route {n}', route_best: 'Fastest', no_tolls: 'No tolls', tolls: 'Salik: {names}', no_route: 'No route reaches this place by public road. Move the pin closer to a road.', via_one: 'Routes with stops show one option.',
  preview: 'Preview', start_drive: 'Start driving', save_commute: 'Save as commute', commute_name: 'Name this commute', commute_saved: 'Commute saved', how: 'How do you want to drive it?', coverage: 'Map coverage', zoom_in: 'Zoom in', zoom_out: 'Zoom out', centre: 'Show my position', gulf: 'Arabian Gulf',
  cov_intro: 'The ring shows the share of road length with mapped lanes. The rest are estimates.', cov_unverified: 'Not checked on the road', cov_partial: 'Partly checked', cov_verified: 'Checked on the road', cov_lanes: '{n}% lanes mapped', cov_speed: '{n}% speed limits mapped', cov_none: 'Coverage data is not available yet.', cov_all: 'No district has been checked on the road yet.', cov_some: '{n} districts have been checked on the road.',
  // modes
  mode_free: 'Free drive', mode_navigate: 'With guidance', mode_commute: 'Commute practice', mode_school: 'Lesson', mode_assessment: 'Assessment', mode_mission: 'Mission', mode_memory: 'From memory', mode_hazard: 'Hazard practice', mode_parking: 'Parking practice', mode_explore: 'Explore',
  mode_navigate_d: 'Voice and signs for every turn', mode_memory_d: 'No guidance. Test what you know', mode_assessment_d: 'Guidance on, scored strictly',
  // missions
  missions: 'Missions', commutes: 'Commutes', all: 'All', kind_journey: 'Journeys', kind_lesson: 'Lessons', kind_assessment: 'Assessments', kind_hazard: 'Hazards', kind_parking: 'Parking', kind_daily: 'Daily', kind_weekly: 'Weekly',
  ob_story: 'The story', m_story: 'Story', m_phone: 'Phone', needs_licence: 'Opens with your licence', st_pass: 'Passed', st_fail: 'Not passed yet', st_go: 'Continue the story', st_again: 'Try again', st_skip: 'Leave the story', st_skip_ask: 'You get a full licence and all missions. The story ends and does not come back.', st_skip_do: 'Leave the story', st_look: 'Change your look',
  needs_level: 'Opens at level {n}', done_n: 'Times driven: {n}', not_done: 'Not driven yet', no_missions: 'No missions here yet. Pick another type.', reward: 'Reward',
  brief: 'Briefing', b_learn: 'You will practise', b_junctions: 'Key junctions', b_signs: 'Signs to expect', b_hazards: 'Watch for', b_lanes: 'Lane data', b_lanes_d: '{n}% of the lanes on this route are mapped. The rest are estimates, and the game marks them.', b_loading: 'Working out the route', b_failed: 'This route could not be prepared. Choose another mission.', b_no_junctions: 'No turns. Stay on this road.', lane_any: 'Any lane', lane_n_from: '{n} from the left',
  // commutes
  c_intro: 'Practise one journey until you know it. Guidance fades as you learn the route.', c_empty: 'No commutes yet. Plan a route on the map, then choose Save as commute.', c_plan: 'Plan a commute', c_runs: 'Runs: {n}', c_best: 'best score {n}', c_new: 'Not driven yet', c_drive: 'Drive it', c_memory: 'From memory', c_f0: 'New to you', c_f1: 'Getting there', c_f2: 'You know most of it', c_f3: 'You know this road',
  // school
  school: 'Driving school', school_d: 'Short lessons on real Dubai junctions. Start with the first one you have not passed.',
  // garage
  garage: 'Garage', in_use: 'In use', use_car: 'Use this car', colour: 'Colour', repair: 'Repair', no_damage: 'No damage', damage: 'Damage', odometer: 'Driven', repaired: 'Car repaired', g_empty: 'You do not own a car yet.', power: 'Power', u_hp: '{n} hp', mass: 'Weight', u_kg: '{n} kg', top_speed: 'Top speed', zero100: '0 to 100', drivetrain: 'Drive', drive_fwd: 'Front wheel', drive_rwd: 'Rear wheel', drive_awd: 'All wheel', parked_n: '{n} of {of} parking spaces used',
  col_white: 'White', col_silver: 'Silver', col_black: 'Black', col_sand: 'Sand', col_teal: 'Creek green', col_blue: 'Gulf blue', col_red: 'Red', col_amber: 'Amber',
  cat_compact: 'Compact', cat_sedan: 'Sedan', cat_suv: 'SUV', cat_luxury: 'Luxury', cat_sports: 'Sports', cat_pickup: 'Pickup', cat_ev: 'Electric',
  showroom: 'Car showroom', car_names: 'The names say which real car stood as the model. This game has no link to the makers, and they did not check it.', buy_for: 'Buy for {p}', owned: 'Owned', short_by: 'You need {p} more', bought_car: 'The car is in your garage', buy_failed: 'The purchase did not go through. Check your balance and parking spaces.', balance: 'Balance',
  // property
  homes: 'Homes', your_home: 'Your home', set_home: 'Make this home', rent_out: 'Earns {p} a day when it is not your home', garage_n: 'Parking for {n}', bought_home: 'The home is yours', home_studio: 'Studio', home_apartment: 'Apartment', home_townhouse: 'Townhouse', home_villa: 'Villa', home_penthouse: 'Penthouse',
  // progress
  progress: 'Progress', p_skills: 'Skills', p_places: 'Places', p_awards: 'Achievements', p_history: 'Journeys', p_no_skill: 'Not measured yet', p_districts: 'Districts driven', p_roads: 'Roads you know best', p_no_places: 'Drive anywhere and the districts you visit appear here.', p_no_awards: 'Finish a journey without a fault to earn your first achievement.', p_no_history: 'Your journeys appear here after your first drive.', p_unfinished: 'Not finished', p_streak: 'Driving days in a row',
  skill_lane: 'Lane position', skill_speed: 'Speed', skill_indicator: 'Indicators', skill_route: 'Following the route', skill_following: 'Safe distance', skill_mirrors: 'Mirrors', skill_signals: 'Signals and signs', skill_braking: 'Smooth braking', skill_steering: 'Smooth steering', skill_hazard: 'Hazards', skill_parking: 'Parking',
  // settings
  settings: 'Settings', s_controls: 'Controls', s_offline: 'Saved game', s_account: 'Account and save', s_data: 'Map data',
  s_game: 'Game', s_picture: 'Picture', s_sound: 'Sound', s_res: 'Resolution', res_auto: 'Auto', res_1080: '1080p', res_1440: '1440p', res_2160: '4K', res_native: 'Native', s_res_draws: 'Draws {d}', s_res_sharp: 'Draws {d}, sharpened to {c}', s_help: 'Driving help', s_world: 'City and sky', s_see: 'Easy to read', s_screen: 'On the screen',
  s_lang: 'Language', s_voice: 'Voice guidance', s_device_voice: 'Device voice for the rest', s_volume: 'Volume', s_music: 'Music', s_text: 'Text size', s_contrast: 'High contrast', s_cb: 'Colour-blind shapes', s_cb_d: 'Adds patterns wherever colour carries meaning', s_calm: 'Calm streets', s_calm_d: 'Nobody screams. People still step aside and cars still use the horn.', s_motion: 'Reduce motion', s_quality: 'Graphics', s_fps: 'Frame limit', fps_0: 'None', fps_30: '30', fps_60: '60',
  quality_auto: 'Auto', quality_low: 'Low', quality_medium: 'Medium', quality_high: 'High', quality_ultra: 'Ultra',
  s_camera: 'Camera', cam_cockpit: 'Driver seat', cam_chase: 'Behind', cam_bonnet: 'Bonnet', cam_bumper: 'Bumper', cam_top: 'Above', cam_free: 'Free', s_units: 'Units', s_gearbox: 'Gearbox', gear_auto: 'Automatic', gear_manual: 'Manual',
  s_density: 'Traffic', density_empty: 'Empty', density_light: 'Light', density_normal: 'Normal', density_peak: 'Busy', density_jam: 'Jam', s_police: 'Police', s_police_d: 'Chases in Explore and free drives. Calm stays at level 2.', police_on: 'On', police_calm: 'Calm', police_off: 'Off', s_weather: 'Weather', s_weather_d: 'Weather and time are made up by the game, not live. Missions, tests and the track keep their own sky.', weather_auto: 'Changes by itself', weather_clear: 'Clear', weather_clouds: 'Light clouds', weather_overcast: 'Overcast', weather_drizzle: 'Light rain', weather_storm: 'Thunderstorm', weather_haze: 'Haze', weather_fog: 'Fog', weather_rain: 'Rain', weather_dust: 'Dust', weather_sandstorm: 'Sandstorm', s_time: 'Time of day', s_flow: 'Day and night', s_flow_d: 'A day lasts two hours of driving, a night one hour.', flow_moves: 'Moves on', flow_fixed: 'Fixed hour', s_coach: 'Instructor', coach_full: 'Full', coach_errors: 'Mistakes only', coach_off: 'Off', s_minimap: 'Small map', minimap_north: 'North up', minimap_heading: 'Direction up', s_abs: 'Anti-lock brakes', s_tc: 'Traction control', s_steer_assist: 'Steering help',
  s_input: 'Input', input_auto: 'Auto', input_keyboard: 'Keyboard', input_touch: 'Touch', input_gamepad: 'Controller', input_wheel: 'Steering wheel', s_sens: 'Steering sensitivity', s_dead: 'Steering dead zone', s_tilt: 'Tilt range', u_deg: '{n}°', s_touch: 'Touch steering', touch_wheel: 'Wheel', touch_buttons: 'Buttons', touch_tilt: 'Tilt', s_swap: 'Pedals on the left', s_scale: 'Touch control size', s_keys: 'Keys', s_keys_d: 'Choose a control, then press the new key.', press_key: 'Press a key', key_used: '{key} moved from {action}',
  act_door: 'Get out, get in', act_run: 'Run (on foot)',
  act_throttle: 'Accelerate', act_brake: 'Brake, reverse', act_left: 'Steer left', act_right: 'Steer right', act_handbrake: 'Handbrake', act_space: 'Handbrake, jump on foot', act_indicatorLeft: 'Left indicator', act_indicatorRight: 'Right indicator', act_hazard: 'Hazard lights', act_lights: 'Headlights', act_highBeam: 'High beam', act_wipers: 'Wipers', act_horn: 'Horn', act_camera: 'Change camera', act_lookBack: 'Look back', act_mirrorLeft: 'Left mirror', act_mirrorRight: 'Right mirror', act_gearUp: 'Gear up, drive', act_gearDown: 'Gear down, reverse', act_reverse: 'Reverse or drive', act_gearP: 'Gear P: park', act_gearR: 'Gear R: reverse', act_gearN: 'Gear N: neutral', act_gearD: 'Gear D: drive', act_radioPrev: 'Radio: previous station', act_radioNext: 'Radio: next station', act_zoomIn: 'Closer', act_zoomOut: 'Farther', x_way: 'Show the way', x_jump: 'Jump there', route_end: 'End the route', look_round: 'Look around', gear_P: 'Park', gear_R: 'Reverse', gear_N: 'Neutral', gear_D: 'Drive', s_hold_reverse: 'Brake selects reverse', s_hold_reverse_d: 'Press the brake again at a standstill', s_sensors: 'Parking sensors', sensors_sound: 'Beeps and picture', sensors_picture: 'Picture only', sensors_off: 'Off', s_way_line: 'Arrows on the road to your goal', s_mirror_dip: 'Right mirror tips down in reverse', rear_cam: 'Rear camera', rear_free: 'Free behind', rear_at: 'Behind {l}: {n}', rear_side_0: 'left', rear_side_1: 'middle', rear_side_2: 'right', front_at: 'In front: {n}', act_seatbelt: 'Seat belt', act_pause: 'Pause', act_map: 'Open map', act_reset: 'Put car back on road',
  off_d: 'The whole game is saved on this device and takes {n}. It starts from there and drives without internet.', off_none: 'The game is not saved on this device.', off_ask: 'Remove it? The next start downloads it again.', get_title: 'Download the game', get_d: 'It comes once and stays on your device. After that the game starts fast and the streets do not wait for the internet.', get_do: 'Download {n}', get_of: '{n} of {of}', get_left: 'About {n} min left', get_soon: 'Less than a minute left', get_count: 'Working out the time left', get_new: 'Only what the new version changed', get_open: 'Keep this page open. A break is no problem, it goes on where it stopped.', get_leave: 'You can leave this page or lock your phone. The download goes on.', get_hold: 'Nothing is coming. The download may be paused in your notifications.', get_save: 'Saving it on your device', get_here: 'Go on here', get_wait: 'No internet. It goes on by itself when you are back online.', get_space: 'Your device needs {n} more free space.', get_stop: 'The download stopped. Try again.', get_without: 'Play without the download',
  acc_guest: 'You are playing as a guest. Your save stays on this device.', acc_as: 'Signed in as {user}', acc_last: 'Last sync {when}', acc_never: 'Not synced yet', acc_user: 'User name', acc_pass: 'Password', acc_in: 'Sign in', acc_new: 'Create account', acc_out: 'Sign out', acc_sync: 'Sync now', acc_busy: 'Syncing', acc_offline: 'You can keep driving. Your progress stays on this device.',
  save_export: 'Export save', save_import: 'Import save', save_done: 'Save file downloaded', import_ok: 'Save imported', import_bad: 'That file is not a Drive Dubai save.', wipe: 'Delete all progress', wipe_ask: 'This deletes your profile, cars and homes on this device.', wipe_do: 'Delete everything',
  d_sources: 'Sources', d_known: 'Known limits', d_version: 'Map version {v}', d_no_manifest: 'Map details load with the world.', d_notice: 'Training aid. Not endorsed by RTA or Dubai Police.', d_voices: 'Voices: computer speech, no voice is a real person. English and Hindi: Kokoro-82M by hexgrad, Apache 2.0. Arabic: Supertonic 3 by Supertone Inc., OpenRAIL-M: free to use, harm and deception are forbidden.',
  report: 'Report a map error', rep_d: 'The report includes your current position on the map.', rep_kind: 'What is wrong?', rep_road: 'Road shape', rep_lanes: 'Lanes', rep_speed: 'Speed limit', rep_turn: 'Turn or access', rep_name: 'Name', rep_note: 'What did you see?', rep_send: 'Send report', rep_done: 'Report saved. Thank you.',
  // hud
  from_memory: 'From memory', off_route: 'New route coming', toward: 'Toward {places}', exit_ref: 'Exit {ref}', exit_only: 'Exit only', lanes_mapped: 'Mapped lanes', lanes_est: 'Estimated lanes', then: 'Then', est: 'Est.', limit: 'Limit', over_by: '{n} over', lane_good: 'Right lane for the route', move_l: 'Move left {n}', move_r: 'Move right {n}', score: 'Score',
  sig_red: 'Red', sig_amber: 'Amber', sig_green: 'Green', belt: 'Belt off', handbrake: 'Handbrake', lights_low: 'Low beam', lights_high: 'High beam', park_in: 'In the bay. Hold still', park_dist: 'Bay {d}', park_angle: 'Angle {n}°', wheel: 'Steering wheel', gas: 'Go', brake: 'Brake', tilt_allow: 'Allow tilt steering',
  mv_depart: 'Set off', mv_straight: 'Go straight', mv_slight_right: 'Bear right', mv_right: 'Turn right', mv_sharp_right: 'Sharp right', mv_slight_left: 'Bear left', mv_left: 'Turn left', mv_sharp_left: 'Sharp left', mv_uturn: 'U-turn', mv_exit_right: 'Exit right', mv_exit_left: 'Exit left', mv_keep_right: 'Keep right', mv_keep_left: 'Keep left', mv_roundabout: 'Roundabout', mv_roundabout_n: 'Roundabout, exit {n}', mv_merge: 'Merge', mv_arrive: 'Arrive',
  tone_info: 'Tip', tone_warn: 'Careful', tone_bad: 'Mistake', tone_good: 'Good',
  // pause
  paused: 'Paused', resume: 'Resume', restart: 'Restart', put_back: 'Put car back on road', end_drive: 'Finish drive', controls: 'Controls',
  // results
  results: 'Your drive', r_done: 'Journey complete', r_stopped: 'Journey not finished', r_grade: 'Grade', r_overall: 'Overall', r_skills: 'Skills', r_not_measured: 'Not measured', r_mistakes: 'What to fix', r_none: 'No mistakes recorded.', r_good: 'What went well', r_practice: 'Practise next', r_why: 'Why it matters', r_fix: 'Do this instead', r_law: 'What the law says', r_law_d: 'Separate from your score.', r_fine: 'Fine {p}', r_points: '{n} black points', r_no_amount: 'No amount listed', r_times: '{n} times', r_replay: 'Watch replay', r_again: 'Drive it again', r_continue: 'Continue', r_critical: 'Failed on a critical mistake', r_level_up: 'You reached level {n}', r_award: 'New achievement',
  sev_critical: 'Critical', sev_major: 'Major', sev_minor: 'Minor', ver_verified_primary: 'Checked against the official page', ver_verified_secondary: 'From press reports, not the official page', ver_other: 'Not verified',
  // replay
  replay: 'Replay', r_exit: 'Back to results', rp_all: 'Watch the whole drive', rp_play: 'Play', rp_pause: 'Pause', rp_prev: 'Previous mistake', rp_next: 'Next mistake', rp_bar: 'Position in the drive', rp_time: '{at} of {len}', rp_speed: 'Replay speed', rp_mark: 'Mistake {n}: {name}, at {t}', rp_view: 'Change view', rp_wait: 'Loading the street', rp_clean: 'No mistakes in this drive',
  // explore
  x_title: 'Explore Dubai', x_travel: 'Fast travel', x_cheats: 'Cheats', x_photo: 'Photo of this place', x_start: 'Drive', x_place: 'Where to', x_find: 'Place, district or road', x_map: 'Pick on the map', x_car: 'Car', x_time: 'Time',
};

const dist = (m: number) => m >= 1000 ? `${+(m / 1000).toFixed(1)} kilometre${m === 1000 ? '' : 's'}` : `${m} metres`;
const nth = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][n] ?? `number ${n}`;
const act = (kind: string, c: SayContext): string => {
  const side = kind.endsWith('right') ? 'right' : 'left', onto = c.road ? ` onto ${c.road}` : '', toward = c.road ? ` toward ${c.road}` : '';
  switch (kind) {
    case 'right': case 'left': return `turn ${side}${onto}`;
    case 'slight_right': case 'slight_left': return `bear ${side}${onto}`;
    case 'sharp_right': case 'sharp_left': return `take the sharp ${side}${onto}`;
    case 'keep_right': case 'keep_left': return `keep ${side}${toward}`;
    case 'exit_right': case 'exit_left': return `${c.ref ? `take exit ${c.ref}` : 'take the exit'} on the ${side}${toward}`;
    case 'uturn': return 'make a U-turn';
    case 'roundabout': return `take the ${nth(c.exit)} exit at the roundabout${onto}`;
    case 'depart': return `start driving${onto}`;
    default: return `continue straight${onto}`;
  }
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default {
  name: 'English', dir: 'ltr' as const, locale: 'en-AE', voice: 'en-GB', ui,
  say(key: string, c: SayContext): string {
    if (key.startsWith('in_')) return `In ${dist(c.m)}, ${act(key.slice(3), c)}.`;
    if (key.startsWith('now_')) return `${cap(act(key.slice(4), c))} now.`;
    switch (key) {
      case 'move_right': case 'move_left': {
        const s = key === 'move_right' ? 'right' : 'left', n = c.n === 1 ? `one lane to the ${s}` : `${c.n} lanes to the ${s}`;
        return c.est ? `Lane data here is an estimate. You will probably need to move ${n}. Check the signs.` : `Move ${n} when it is safe.`;
      }
      case 'exit_only': return 'This lane leaves the road. Change lanes if you want to stay on.';
      case 'too_late': return 'It is too late to change lanes. Stay calm and continue. We will find a new route.';
      case 'merge': return 'Match the traffic speed and merge when there is a gap.';
      case 'arrive_soon': return `Your destination is ${dist(c.m)} ahead.`;
      case 'reroute': return 'We have a new route. Keep driving.';
      case 'arrived': return 'You have arrived.';
      default: return '';
    }
  },
  coach: {
    speeding: 'Ease off. You are above the limit.', red_light: 'Stop at the line when the light is red.', no_indicator: 'Indicate before you move across.', tailgating: 'You are too close. Leave more space.', solid_line_cross: 'Do not cross a solid line.', wrong_way: 'You are facing traffic. Stop and turn around safely.',
    other_driver_hit: 'The other driver caused this. It does not count against you.', hard_shoulder: 'Stop on the shoulder only in an emergency. Put your hazard lights on.', shoulder_driving: 'The shoulder is for emergencies. Move back to a lane.', off_road: 'You have left the road. Slow down and steer back.', pedestrian_failure: 'Give way to people on the crossing.', yellow_box: 'Keep the yellow box clear. Enter only when your exit is free.', illegal_u_turn: 'You cannot make a U-turn here. Use the next opening.', stop_sign: 'Come to a full stop at the stop sign.',
    harsh_braking: 'Brake earlier and more gently.', sudden_swerve: 'Steer smoothly. Check first, then move.', roundabout_lane: 'Choose your lane before the roundabout.', wrong_turn_lane: 'This lane does not go your way. Follow its arrow.', collision: 'Stop. Check that everyone is safe.', emergency_yield: 'An emergency vehicle is behind you. Move over and let it pass.',
    seatbelt: 'Fasten your seat belt.', lights_at_night: 'It is dark. Turn on your headlights.', parking: 'Line up slowly and stay inside the bay.', live_lane_stop: 'Do not stop here. Drive on to a safe place.', school_zone: 'School zone. Slow down and watch for children.', minimum_speed: 'You are slow for this lane. Move right or keep up.', bus_lane: 'This lane is for buses and taxis. Move out.', salik_gate: 'Salik toll gate ahead.', mirror_check: 'Check your mirrors before you move.',
  } as Record<string, string>,
};
