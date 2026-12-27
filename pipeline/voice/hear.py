#!/usr/bin/env python3
"""A machine ear for the finished clips. It is no listener: it finds a clip whose words came out wrong.

    python pipeline/voice/hear.py --whisper <folder> [--langs ar] [--all] [--retake 4 --models <folder>]

Whisper small writes every clip down. The script counts the wrong characters against the text on the
screen and against the text given to the engine, and the smaller count wins, so "220" and "two hundred
and twenty" both pass. Output: pipeline/voice/heard.tsv, the worst clips first, and a line for each role.
A clip that has a row in the table is not checked again, unless --all is given.

Whisper makes its own mistakes, above all with one word, a name or a brand. A high count is a reason to
look at a line, not a proof. A low count does not say that a voice sounds natural.

--retake N: Supertonic gives a different take each time. A clip above the limit is made again up to N times
and the best take stays. Kokoro gives the same take each time, so nothing is made again there.

The folder for --whisper holds small-encoder.int8.onnx, small-decoder.int8.onnx and small-tokens.txt from
sherpa-onnx-whisper-small (github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models, MIT).
"""
from __future__ import annotations

import argparse
import collections
import re
import subprocess
import unicodedata
from pathlib import Path

import numpy as np

import make

LIMIT = 25  # percent of wrong characters above which a clip is listed and made again


def norm(t: str) -> str:
    """Letters only: no case, no marks, no punctuation. Arabic letters that are written in two ways count as one."""
    t = unicodedata.normalize('NFKD', t.replace('{name}', '').lower())
    t = ''.join(c for c in t if not unicodedata.combining(c) or '\u0900' <= c <= '\u097f')
    t = re.sub(r'[\u064b-\u0652\u0640\u093c]', '', t)
    t = re.sub(r'[أإآٱ]', 'ا', t).replace('ة', 'ه').replace('ى', 'ي')
    return re.sub(r'[^\w\u0900-\u097f]+', '', t)


def distance(a: str, b: str) -> int:
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


class Ear:
    def __init__(self, folder: Path, lang: str):
        import sherpa_onnx
        self.rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=str(folder / 'small-encoder.int8.onnx'), decoder=str(folder / 'small-decoder.int8.onnx'), tokens=str(folder / 'small-tokens.txt'), language=lang, task='transcribe', num_threads=make.THREADS)

    def write_down(self, x: np.ndarray, rate: int) -> str:
        s = self.rec.create_stream(); s.set_option('max_tokens_per_second', '30'); s.accept_waveform(rate, np.asarray(x, dtype=np.float32)); self.rec.decode_stream(s)
        return s.result.text.strip()

    def wrong(self, c: dict, x: np.ndarray, rate: int) -> tuple[float, str]:
        """Percent of wrong characters and what Whisper wrote."""
        got = self.write_down(x, rate); h = norm(got)
        return min(100 * distance(r, h) / len(r) for r in (norm(c['spoken']), norm(c['text'])) if r), got


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run([make.FFMPEG, '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--whisper', required=True, help='folder with the three files of sherpa-onnx-whisper-small')
    ap.add_argument('--lines', help='JSON written by export.mjs. Without it the exporter runs now')
    ap.add_argument('--langs', default=','.join(make.LANGS))
    ap.add_argument('--src', default='', help='only these sources, for example nav,road')
    ap.add_argument('--out', default=str(make.HERE / 'heard.tsv'))
    ap.add_argument('--all', action='store_true', help='check every clip of the chosen languages again, also those that have a row in the table')
    ap.add_argument('--retake', type=int, default=0, help='make a Supertonic clip above the limit again, so many times at most')
    ap.add_argument('--models', default='', help='folder of the voice models, for --retake')
    a = ap.parse_args()
    cast = make.load_cast(); fmt = cast['format']; ext = fmt['ext']
    clips = make.plan(make.export_lines(a.lines), cast); langs = [l for l in a.langs.split(',') if l]
    out = Path(a.out); rows: dict[tuple[str, str], list] = {}
    live = {(c['lang'], c['hash']) for c in clips}
    if out.exists():  # a clip is named after its content, so a row of an earlier run still holds. Rows of clips that are gone are dropped
        for line in out.read_text(encoding='utf-8').splitlines()[1:]:
            r = line.split('\t')
            if len(r) == 8 and (r[0], r[2]) in live and not (a.all and r[0] in langs): rows[(r[0], r[2])] = r
    retaken: dict[tuple[str, str], float] = {}
    for lang in langs:
        ears: dict[str, Ear] = {}; engine = None
        for c in [c for c in clips if c['lang'] == lang and (not a.src or c['src'] in a.src.split(','))]:
            f = make.clip_path(c, ext)
            if not f.exists() or (lang, c['hash']) in rows: continue
            # a street name in a Hindi line is read with English sounds, so the ear listens for English there
            ear = ears.get(c['read']) or ears.setdefault(c['read'], Ear(Path(a.whisper), c['read']))
            bad, got = ear.wrong(c, decode(f), 16000); takes = 0
            while bad > LIMIT and takes < a.retake and c['engine'] == 'supertonic':
                if engine is None: engine = make.ENGINES[c['engine']](Path(a.models), cast['engines'][c['engine']])
                takes += 1; x, rate = engine.say(c['spoken'], lang, c['voice']); x, info = make.finish(x, rate, fmt)
                b, g = ear.wrong(c, x, fmt['rate'])
                if b < bad: bad, got = b, g; make.encode(x, f, fmt); retaken[(lang, c['hash'])] = info['sec']; print(f"{lang} {c['role']} {c['hash']} take {takes}: {b:.0f}% wrong, kept", flush=True)
            rows[(lang, c['hash'])] = [lang, 'street' if c['src'] == 'road' else c['role'], c['hash'], f'{bad:.0f}', str(takes), c['text'], c['spoken'], got.replace('\t', ' ')]
    if retaken:  # a new take has a new length
        old = make.read_manifest(); known = {(l, h): sec for l in make.LANGS for h, sec in (old.get(l) or {}).values()}; known.update(retaken)
        make.write_manifest(clips, ext, known)
    head = ['lang', 'role', 'clip', 'wrong_percent', 'retakes', 'text', 'given_to_engine', 'written_by_whisper']
    order = sorted(rows.values(), key=lambda r: (make.LANGS.index(r[0]), -int(r[3]), r[1], r[2]))
    out.write_text('\n'.join('\t'.join(r) for r in [head] + order) + '\n', encoding='utf-8')
    for lang in langs:
        per: dict[str, list[float]] = collections.defaultdict(list)
        for r in order:
            if r[0] == lang: per[r[1]].append(float(r[3]))
        for role, v in sorted(per.items()): print(f"{lang} {role:10s} {len(v):3d} clips, {np.mean(v):5.1f}% wrong characters on average, {sum(x > LIMIT for x in v)} clips above {LIMIT}%")
        every = [x for v in per.values() for x in v]
        if every: print(f"{lang} all: {len(every)} clips, {np.mean(every):.1f}% wrong characters on average, {sum(x > LIMIT for x in every)} clips above {LIMIT}%")
    print(f"table in {out}" + (f", {len(retaken)} clips have a new take: run table.py again" if retaken else ''))


if __name__ == '__main__':
    main()
