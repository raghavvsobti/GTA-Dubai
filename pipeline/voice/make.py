#!/usr/bin/env python3
"""Makes the recorded voices of the game: one clip for each spoken line, language and speaker.

    python pipeline/voice/make.py --models <folder with the model files>

The lines come from the TypeScript sources through export.mjs, nothing is copied by hand.
A clip is named after a hash of its voice and its prepared text, so a run makes only the
clips whose text or voice changed. Output:

    public/assets/voice/<lang>/<hash>.mp3     mono, 24 kHz, 48 kbit/s
    src/game/voice/manifest.json              line key -> [hash, seconds]

The voice engines run on this machine with two threads. Models, licences and the way to
get them are in docs/VOICES.md. Needs: pip install -r pipeline/voice/requirements.txt, node, ffmpeg.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
from prep import prepare  # noqa: E402

LANGS = ('en', 'ar', 'hi')
OUT = ROOT / 'public' / 'assets' / 'voice'
MANIFEST = ROOT / 'src' / 'game' / 'voice' / 'manifest.json'
FFMPEG = shutil.which('ffmpeg') or '/usr/local/bin/ffmpeg'
THREADS = 2
#: Part of every hash. Raise it when the sound of all clips changes, for example the loudness.
RECIPE = 2


# ---------------------------------------------------------------- what to make

def export_lines(path: str | None = None) -> dict:
    """All texts of the game, read by export.mjs from the TypeScript sources."""
    if path: return json.loads(Path(path).read_text(encoding='utf-8'))
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'lines.json'
        subprocess.run(['node', str(HERE / 'export.mjs'), str(f)], cwd=ROOT, check=True)
        return json.loads(f.read_text(encoding='utf-8'))


def load_cast() -> dict:
    return json.loads((HERE / 'cast.json').read_text(encoding='utf-8'))


def engine_of(cast: dict, lang: str) -> str | None:
    """The engine that speaks a language. None = no engine has it in its `langs`: the language gets no clips and the browser voice speaks."""
    return next((name for name, e in cast['engines'].items() if lang in e['langs']), None)


def plan(data: dict, cast: dict) -> list[dict]:
    """One entry for each clip: language, role, text on the screen, text for the engine, hash, keys of the lines that use it."""
    clips: dict[tuple[str, str], dict] = {}
    for n, line in enumerate([l for l in data['story'] if l['spoken']] + data['coach']):
        role = cast['roles'].get(line['role'])
        if not role: raise SystemExit(f"cast.json has no role {line['role']}")
        for lang in LANGS:
            text = line['text'].get(lang)
            engine = engine_of(cast, lang)
            if not text or not engine: continue
            # A street name has no sentence around it. Hindi shows it in Latin letters, so the Hindi voice reads it with the sounds of English.
            read = (line.get('read') or {}).get(lang, lang)
            spoken, flags = prepare(text.replace("'", '') if line.get('src') == 'road' and read == 'en' else text, read)
            voice = role[lang] if read == lang else {**role[lang], 'g2p': 'en-us' if read == 'en' else read}
            spec = {'recipe': RECIPE, 'engine': engine, 'model': {k: v for k, v in cast['engines'][engine].items() if k != 'langs'}, 'voice': voice, 'format': cast['format'], 'text': spoken}
            h = hashlib.sha1(json.dumps(spec, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]
            c = clips.setdefault((lang, h), {'lang': lang, 'hash': h, 'role': line['role'], 'src': line.get('src', 'story'), 'read': read, 'engine': engine, 'voice': voice, 'text': text, 'spoken': spoken, 'flags': flags, 'keys': [], 'story': 'beat' in line, 'line': n})
            if line['key'][lang] not in c['keys']: c['keys'].append(line['key'][lang])
    return list(clips.values())


def clip_path(c: dict, ext: str) -> Path:
    return OUT / c['lang'] / f"{c['hash']}.{ext}"


# ---------------------------------------------------------------- engines

class Kokoro:
    """Kokoro 82M through kokoro-onnx. English and Hindi. A voice is a mix of the voices of the model."""

    def __init__(self, models: Path, cfg: dict):
        import onnxruntime as rt
        from kokoro_onnx import Kokoro as K
        o = rt.SessionOptions(); o.intra_op_num_threads = THREADS; o.inter_op_num_threads = 1
        self.k = K.from_session(rt.InferenceSession(str(models / cfg['model']), o, providers=['CPUExecutionProvider']), str(models / cfg['voices']))
        self.back: dict = {}
        self.dropped: set[str] = set()

    def phonemes(self, text: str, lang: str) -> str:
        """espeak-ng sounds in the alphabet the model was trained on. The tables follow misaki (Apache 2.0), the text front end of Kokoro."""
        from phonemizer.backend import EspeakBackend
        if lang not in self.back: self.back[lang] = EspeakBackend(language=lang, preserve_punctuation=True, with_stress=True, tie='^', language_switch='remove-flags')
        ps = self.back[lang].phonemize([text.replace('।', '.')])[0].strip()
        if lang.startswith('en'):
            for old, new in (('ʔˌn\u0329', 'tn'), ('ʔn\u0329', 'tn'), ('ʔn', 'tn'), ('ʔ', 't'), ('a^ɪ', 'I'), ('a^ʊ', 'W'), ('d^ʒ', 'ʤ'), ('e^ɪ', 'A'), ('t^ʃ', 'ʧ'), ('ɔ^ɪ', 'Y'), ('ə^l', 'ᵊl'), ('ʲo', 'jo'), ('ʲə', 'jə'), ('ʲ', ''), ('ɚ', 'əɹ'), ('r', 'ɹ'), ('x', 'k'), ('ç', 'k'), ('ɐ', 'ə'), ('ɬ', 'l'), ('\u0303', '')): ps = ps.replace(old, new)
            ps = re.sub(r'(\S)\u0329', r'ᵊ\1', ps).replace('\u0329', '')
            if lang == 'en-gb': ps = ps.replace('e^ə', 'ɛː').replace('iə', 'ɪə').replace('ə^ʊ', 'Q')
            else: ps = ps.replace('o^ʊ', 'O').replace('ɜːɹ', 'ɜɹ').replace('ɜː', 'ɜɹ').replace('ɪə', 'iə').replace('ː', '')
            ps = ps.replace('e', 'A').replace('o', 'ɔ')
        else:
            for old, new in (('a^ɪ', 'I'), ('a^ʊ', 'W'), ('d^z', 'ʣ'), ('d^ʒ', 'ʤ'), ('e^ɪ', 'A'), ('o^ʊ', 'O'), ('ə^ʊ', 'Q'), ('s^s', 'S'), ('t^s', 'ʦ'), ('t^ʃ', 'ʧ'), ('ɔ^ɪ', 'Y')): ps = ps.replace(old, new)
        ps = ps.replace('^', '').replace('-', '')
        vocab = self.k.tokenizer.vocab
        self.dropped |= {p for p in ps if p not in vocab}
        return ''.join(p for p in ps if p in vocab)

    def say(self, text: str, lang: str, voice: dict) -> tuple[np.ndarray, int]:
        total = sum(voice['voice'].values())
        style = sum(self.k.voices[name] * (w / total) for name, w in voice['voice'].items()).astype(np.float32)
        audio, rate = self.k.create(self.phonemes(text, voice.get('g2p', lang)), voice=style, speed=voice.get('speed', 1.0), is_phonemes=True, trim=False)
        return np.asarray(audio, dtype=np.float32), rate


class Supertonic:
    """Supertonic 3 through sherpa-onnx. Arabic. Ten voices: F1 to F5 are women, M1 to M5 are men."""
    SID = {**{f'F{i + 1}': i for i in range(5)}, **{f'M{i + 1}': i + 5 for i in range(5)}}

    def __init__(self, models: Path, cfg: dict):
        import sherpa_onnx as so
        d = models / cfg['dir']
        self.so, self.steps, self.speed = so, cfg.get('steps', 8), cfg.get('speed', 1.0)
        m = so.OfflineTtsSupertonicModelConfig(duration_predictor=str(d / 'duration_predictor.int8.onnx'), text_encoder=str(d / 'text_encoder.int8.onnx'), vector_estimator=str(d / 'vector_estimator.int8.onnx'), vocoder=str(d / 'vocoder.int8.onnx'), tts_json=str(d / 'tts.json'), unicode_indexer=str(d / 'unicode_indexer.bin'), voice_style=str(d / 'voice.bin'))
        c = so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m, debug=False, num_threads=THREADS, provider='cpu'))
        if not c.validate(): raise SystemExit('Supertonic: model files are missing in ' + str(d))
        self.tts = so.OfflineTts(c)

    def say(self, text: str, lang: str, voice: dict) -> tuple[np.ndarray, int]:
        g = self.so.GenerationConfig(); g.sid = self.SID[voice['voice']]; g.num_steps = self.steps; g.speed = self.speed * voice.get('speed', 1.0); g.extra['lang'] = lang
        a = self.tts.generate(text, g)
        return np.asarray(a.samples, dtype=np.float32), a.sample_rate


ENGINES = {'kokoro': Kokoro, 'supertonic': Supertonic}


# ---------------------------------------------------------------- sound

def frames_db(x: np.ndarray, rate: int, ms: float = 10) -> np.ndarray:
    n = max(1, int(rate * ms / 1000)); k = len(x) // n
    if k == 0: return np.array([-120.0])
    return 10 * np.log10((x[:k * n].reshape(k, n) ** 2).mean(axis=1) + 1e-12)


def quiet_runs(x: np.ndarray, rate: int, floor_db: float = -38, ms: float = 10) -> tuple[list[tuple[int, int]], int]:
    """Stretches below the floor, counted from the loud parts of the clip. Returns (start, end) in samples and the frame length."""
    db = frames_db(x, rate, ms); n = max(1, int(rate * ms / 1000))
    quiet = db < np.percentile(db, 95) + floor_db
    runs, start = [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and start is None: start = i
        elif not q and start is not None: runs.append((start * n, i * n)); start = None
    return runs, n


def limit(x: np.ndarray, rate: int, ceiling: float) -> np.ndarray:
    """Turns single peaks down without touching the rest: the gain falls 3 ms before a peak and comes back 3 ms after it."""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    w = max(3, int(rate * .003) | 1)
    need = np.minimum(1.0, ceiling / np.maximum(maximum_filter1d(np.abs(x), 2 * w + 1), 1e-9))
    return (x * uniform_filter1d(need, w)).astype(np.float32)


def finish(x: np.ndarray, rate: int, f: dict) -> tuple[np.ndarray, dict]:
    """Mono at the output rate, silence cut at both ends, long pauses shortened, one loudness, no clipping, fades."""
    import pyloudnorm
    from scipy.signal import resample_poly
    out = f['rate']
    if x.ndim > 1: x = x.mean(axis=1)
    if rate != out:
        from math import gcd
        g = gcd(rate, out); x = resample_poly(x, out // g, rate // g).astype(np.float32)
    x = x - x.mean()
    runs, n = quiet_runs(x, out)
    lead = runs[0][1] if runs and runs[0][0] == 0 else 0
    tail = runs[-1][0] if runs and runs[-1][1] >= len(x) - n else len(x)
    pad = int(out * .02)
    x = x[max(0, lead - pad):min(len(x), tail + pad)]
    # A pause inside the line is never longer than gap_s: the middle of a longer one is cut out.
    keep, cut, at = int(out * f['gap_s']), 0, 0
    parts, longest = [], 0.0
    runs, n = quiet_runs(x, out)
    for a, b in runs:
        if a == 0 or b >= len(x) - n: continue
        longest = max(longest, (b - a) / out)
        if b - a > keep:
            mid = (a + b) // 2
            parts.append(x[at:mid - (b - a - keep) // 2]); at = mid + (b - a - keep) // 2; cut += 1
    parts.append(x[at:]); x = np.concatenate(parts)
    # Loudness after ITU-R BS.1770. A clip shorter than the measuring window is repeated for the measurement.
    probe = lambda q: q if len(q) >= out * .5 else np.tile(q, int(np.ceil(out * .5 / max(1, len(q)))) + 1)
    meter = pyloudnorm.Meter(out)
    limited = False
    for _ in range(3):  # gain to the target, hold the peaks down, measure again
        loud = meter.integrated_loudness(probe(x).astype(np.float64))
        if not np.isfinite(loud) or abs(f['lufs'] - loud) < .1: break
        x = x * 10 ** ((f['lufs'] - loud) / 20)
        if np.abs(x).max(initial=0) > f['peak']: x = limit(x, out, f['peak']); limited = True
    k = min(int(out * f['fade_ms'] / 1000), len(x) // 2)
    if k:
        ramp = .5 - .5 * np.cos(np.linspace(0, np.pi, k))
        x[:k] *= ramp; x[-k:] *= ramp[::-1]
    return x.astype(np.float32), {'sec': round(len(x) / out, 2), 'cuts': cut, 'gap': round(min(longest, f['gap_s']), 2), 'quiet': limited}


def encode(x: np.ndarray, path: Path, f: dict) -> None:
    import soundfile as sf
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wav, tmp = Path(d) / 'a.wav', Path(d) / ('a.' + f['ext'])
        sf.write(wav, x, f['rate'], subtype='PCM_16')
        subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav), '-ac', '1', '-ar', str(f['rate']), '-c:a', 'libmp3lame', '-b:a', f"{f['kbps']}k", '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '1', str(tmp)], check=True)
        shutil.move(tmp, path)


def seconds_of(path: Path) -> float:
    r = subprocess.run([FFMPEG.replace('ffmpeg', 'ffprobe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True, check=True)
    return round(float(r.stdout.strip()), 2)


# ---------------------------------------------------------------- manifest

def read_manifest() -> dict:
    try: return json.loads(MANIFEST.read_text(encoding='utf-8'))
    except (OSError, ValueError): return {}


def write_manifest(clips: list[dict], ext: str, known: dict[tuple[str, str], float]) -> dict:
    """Only clips that exist are listed. A line without an entry is spoken by the browser."""
    m: dict = {'v': 1, 'ext': ext}
    for lang in LANGS:
        rows = {}
        for c in clips:
            if c['lang'] == lang and (lang, c['hash']) in known:
                for k in c['keys']: rows[k] = [c['hash'], known[(lang, c['hash'])]]
        m[lang] = dict(sorted(rows.items()))
    body = ',\n'.join(f'"{lang}":{{\n' + ',\n'.join(f'{json.dumps(k)}:{json.dumps(v, separators=(",", ":"))}' for k, v in m[lang].items()) + '\n}' for lang in LANGS)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(f'{{"v":1,"ext":{json.dumps(ext)},\n{body}}}\n', encoding='utf-8')
    return m


# ---------------------------------------------------------------- run

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--models', default=os.environ.get('VOICE_MODELS', ''), help='folder with kokoro-v1.0.onnx, voices-v1.0.bin and the Supertonic folder')
    ap.add_argument('--lines', help='JSON written by export.mjs. Without it the exporter runs now')
    ap.add_argument('--langs', default=','.join(LANGS))
    ap.add_argument('--roles', default='', help='only these roles, for example friend,guide')
    ap.add_argument('--part', default='', choices=['', 'story', 'fixed'], help='story = lines of the story and the outings, fixed = coach, yard and tour guide')
    ap.add_argument('--src', default='', help='only these sources: story, coach, yard, text, tour, nav, road')
    ap.add_argument('--limit', type=int, default=0, help='stop after so many new clips')
    ap.add_argument('--sample', action='store_true', help='one line each of four people in every language')
    ap.add_argument('--dry', action='store_true', help='say what would be made')
    ap.add_argument('--keep', action='store_true', help='do not delete clips that no line uses any more')
    a = ap.parse_args()
    try: os.nice(10)
    except OSError: pass

    cast = load_cast(); fmt = cast['format']; ext = fmt['ext']
    clips = plan(export_lines(a.lines), cast)
    langs = [l for l in a.langs.split(',') if l]
    todo = [c for c in clips if c['lang'] in langs and (not a.roles or c['role'] in a.roles.split(',')) and (not a.part or (a.part == 'story') == c['story']) and (not a.src or c['src'] in a.src.split(','))]
    if a.sample:
        todo = []
        for role in ('friend', 'instructor', 'guide', 'examiner'):
            first = next(c for c in clips if c['role'] == role and c['lang'] == 'en' and c['story'] and 45 <= len(c['text']) <= 100 and '{' not in c['text'])
            todo += [c for c in clips if c['role'] == role and c['line'] == first['line']]

    old = read_manifest()
    known: dict[tuple[str, str], float] = {}
    for lang in LANGS:
        for h, sec in (old.get(lang) or {}).values(): known[(lang, h)] = sec
    for c in clips:
        k = (c['lang'], c['hash'])
        if clip_path(c, ext).exists():
            # the bit rate is fixed, so the size tells whether the length in the list still fits the file
            if k not in known or abs(clip_path(c, ext).stat().st_size * 8 / (fmt['kbps'] * 1000) - known[k]) > .3: known[k] = seconds_of(clip_path(c, ext))
        else: known.pop(k, None)

    new = [c for c in todo if not clip_path(c, ext).exists()]
    for c in clips:
        for flag in c['flags']: print(f"look at this: {c['lang']} {flag}: {c['text']}")
    print(f"{len(clips)} clips in the plan, {len(todo)} chosen, {len(new)} to make")
    if a.dry: return
    if new and not a.models: raise SystemExit('Give the folder of the model files with --models or VOICE_MODELS. See docs/VOICES.md')

    made, t0 = 0, time.time()
    for lang in langs:
        batch = [c for c in new if c['lang'] == lang]
        if not batch: continue
        name = engine_of(cast, lang)
        engine = ENGINES[name](Path(a.models), cast['engines'][name])
        for c in batch:
            if a.limit and made >= a.limit: break
            audio, rate = engine.say(c['spoken'], lang, c['voice'])
            audio, info = finish(audio, rate, fmt)
            encode(audio, clip_path(c, ext), fmt)
            known[(lang, c['hash'])] = info['sec']; made += 1
            print(f"{made}/{len(new)} {lang} {c['role']} {c['hash']} {info['sec']}s {len(c['text']) / max(info['sec'], .1):.1f} ch/s{' cut' if info['cuts'] else ''}{' quiet' if info['quiet'] else ''}  [{(time.time() - t0) / 60:.1f} min]", flush=True)
            if made % 20 == 0: write_manifest(clips, ext, known)
        if getattr(engine, 'dropped', None): print('sounds the model does not know, left out:', ' '.join(sorted(engine.dropped)))
        del engine

    m = write_manifest(clips, ext, known)
    full = not a.sample and not a.roles and not a.part and not a.src and not a.limit and set(langs) == set(LANGS)
    if full and not a.keep:
        used = {(c['lang'], c['hash']) for c in clips}
        for lang in LANGS:
            for f in (OUT / lang).glob('*.' + ext):
                if (lang, f.stem) not in used: f.unlink(); print('removed', f.relative_to(ROOT))
    size = sum(f.stat().st_size for f in OUT.rglob('*.' + ext))
    missing = sum(1 for c in clips if (c['lang'], c['hash']) not in known)
    print(f"made {made} clips. Manifest: " + ', '.join(f"{l} {len(m[l])} lines" for l in LANGS) + f". Clips without a file: {missing}. All clips: {size / 1e6:.1f} MB")


if __name__ == '__main__':
    main()
