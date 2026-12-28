/** One of the twelve pictures of 1994. When its file is missing or the line is down, a plain card with the year and the title takes its place, so every part that needs the picture still plays. */
import { useState } from 'preact/hooks';
import { PICTURES, pictureFile } from '../../game/story/pictures';
import { useUi } from '../ctx';
import { say } from './words';

export function Old({ n, lazy, style }: { n: number; lazy?: boolean; style?: { [k: string]: string | number | undefined } }) {
  const { lang } = useUi(), [gone, setGone] = useState(false);
  return gone ? <div class="st-old" style={style} aria-hidden="true"><b>1994</b><span dir="auto">{say(PICTURES[n - 1].title, lang)}</span></div> : <img src={pictureFile(n)} alt="" draggable={false} loading={lazy ? 'lazy' : undefined} style={style} onError={() => setGone(true)} />;
}
