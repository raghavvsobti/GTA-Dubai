#!/usr/bin/env python3
"""Measures every finished clip and writes a table. Nothing is written down from the sound: this is no speech recognition.

    python pipeline/voice/table.py [--lines lines.json] [--out pipeline/voice/clips.tsv] [--only hash,hash]

For each clip: seconds, characters a second, peak, loudness, longest pause inside, level at both ends.
Flags, in the last column:
    slow, fast     below 9 or above 22 characters of the screen text a second
    clip           a sample at or above -0.2 dBFS
    gap            a pause inside the line longer than 0.6 s
    edge           the clip does not start or end in silence (no fade)
    loud, soft     more than 1.5 LU away from the target loudness
    long           more than 20 s
    missing        the file is not there
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import make  # noqa: E402


def decode(path: Path, rate: int) -> np.ndarray:
    raw = subprocess.run([make.FFMPEG, '-hide_banner', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(rate), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def measure(x: np.ndarray, rate: int, target: float) -> dict:
    import pyloudnorm
    db = make.frames_db(x, rate)
    quiet = db < np.percentile(db, 95) - 38
    # the longest quiet stretch that has speech before and after it
    voiced = np.flatnonzero(~quiet); gap = run = 0
    if len(voiced):
        for q in quiet[voiced[0]:voiced[-1] + 1]:
            run = run + 1 if q else 0; gap = max(gap, run)
    probe = x if len(x) >= rate * .5 else np.tile(x, int(np.ceil(rate * .5 / max(1, len(x)))) + 1)
    loud = pyloudnorm.Meter(rate).integrated_loudness(probe.astype(np.float64))
    edge = int(rate * .004)  # the first and the last 4 ms: a fade starts and ends near nothing
    ends = max(float(np.abs(x[:edge]).max(initial=0)), float(np.abs(x[-edge:]).max(initial=0)))
    peak = float(np.abs(x).max(initial=0))
    return {'sec': len(x) / rate, 'peak_db': 20 * np.log10(max(peak, 1e-6)), 'lufs': loud, 'gap': gap * .01, 'ends_db': 20 * np.log10(max(ends, 1e-6)), 'lu_off': loud - target}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--lines'); ap.add_argument('--out', default=str(HERE / 'clips.tsv')); ap.add_argument('--only', default='')
    a = ap.parse_args()
    cast = make.load_cast(); fmt = cast['format']
    clips = make.plan(make.export_lines(a.lines), cast)
    if a.only: clips = [c for c in clips if c['hash'] in a.only.split(',')]
    rows, count = [], {}
    for c in sorted(clips, key=lambda c: (c['lang'], c['role'], c['line'])):
        path = make.clip_path(c, fmt['ext']); flags = []
        if not path.exists():
            rows.append([c['lang'], c['role'], c['hash'], '', '', '', '', '', '', 'missing', c['text']]); count['missing'] = count.get('missing', 0) + 1; continue
        m = measure(decode(path, fmt['rate']), fmt['rate'], fmt['lufs']); pace = len(re.sub(r'\{name\}[!,.?،]?\s*', '', c['text'])) / max(m['sec'], .1)  # the name of the player is on the screen but not in the clip
        if pace < 9: flags.append('slow')
        if pace > 22: flags.append('fast')
        if m['peak_db'] > -.2: flags.append('clip')
        if m['gap'] > .6: flags.append('gap')
        if m['ends_db'] > -30: flags.append('edge')
        if m['lu_off'] > 1.5: flags.append('loud')
        if m['lu_off'] < -1.5: flags.append('soft')
        if m['sec'] > 20: flags.append('long')
        for f in flags: count[f] = count.get(f, 0) + 1
        rows.append([c['lang'], c['role'], c['hash'], f"{m['sec']:.2f}", f'{pace:.1f}', f"{m['peak_db']:.1f}", f"{m['lufs']:.1f}", f"{m['gap']:.2f}", f"{m['ends_db']:.0f}", ' '.join(flags), c['text']])
    head = ['lang', 'role', 'clip', 'seconds', 'chars_per_s', 'peak_dBFS', 'LUFS', 'longest_pause_s', 'ends_dBFS', 'flags', 'text']
    Path(a.out).write_text('\n'.join('\t'.join(r) for r in [head] + rows) + '\n', encoding='utf-8')
    done = [r for r in rows if r[3]]
    total = sum(float(r[3]) for r in done)
    print(f"{len(done)} clips measured, {total / 60:.1f} minutes of speech, table in {a.out}")
    for lang in make.LANGS:
        sec = [float(r[3]) for r in done if r[0] == lang]
        if sec: print(f"  {lang}: {len(sec)} clips, {sum(sec) / 60:.1f} min, longest {max(sec):.1f} s, pace {np.median([float(r[4]) for r in done if r[0] == lang]):.1f} characters a second in the middle")
    print('  flags: ' + (', '.join(f'{k} {v}' for k, v in sorted(count.items())) or 'none'))


if __name__ == '__main__':
    main()
