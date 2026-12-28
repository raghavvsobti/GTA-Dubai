import { render } from 'preact';
import '@fontsource-variable/readex-pro/full.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import './css/type.css';
import './css/base.css';
import './css/screens.css';
import './css/hud.css';
import './css/drive.css';
import './css/front.css';
import './css/play.css';
import './css/tiles.css';
import './css/game.css';
import './css/hand.css';
import type { GameApi } from '../game/api';
import { App } from './App';
import { clickSound } from './click';
import { focusNavigation } from './focus';

/** Mounts the whole interface over the 3D canvas. */
export function mountUI(root: HTMLElement, api: GameApi): void {
  root.classList.add('dd'); render(<App api={api} root={root} />, root);
  focusNavigation(root, api.screen); clickSound(root, api);
}
