"""Letters as outlines, without Blender: Readex Pro (OFL) shaped by HarfBuzz.

  python pipeline/blender/transit_letters.py     writes src/render/models/lettering.json, the words of the vehicles built in TypeScript
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '../..'))
import shapely, shapely.geometry as sg, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

_fonts = {}
def _font(ar, bold):
    k = (ar, bold)
    if k not in _fonts:
        import io
        f = TTFont(os.path.join(ROOT, f'node_modules/@fontsource-variable/readex-pro/files/readex-pro-{"arabic" if ar else "latin"}-wght-normal.woff2')); f = instantiateVariableFont(f, {'wght': 700 if bold else 500}); f.flavor = None; b = io.BytesIO(); f.save(b); _fonts[k] = (f, f.getGlyphSet(), hb.Font(hb.Face(b.getvalue())))
    return _fonts[k]


def letters(text, h, bold=True, steps=3):
    """Outline of a line of text, centred on 0, capital height h. Arabic letters are joined by HarfBuzz."""
    ar = any('\u0600' <= c <= '\u06ff' for c in text); f, gs, hf = _font(ar, bold); b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(hf, b); x = 0; polys = []; order = f.getGlyphOrder()
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        pen = DecomposingRecordingPen(gs); gs[order[i.codepoint]].draw(pen); ring = []; o = (x + p.x_offset, p.y_offset)
        for op, a in pen.value:
            if op == 'moveTo': ring = [a[0]]
            elif op == 'lineTo': ring.append(a[0])
            elif op == 'qCurveTo':
                pts = [ring[-1], *a]
                for k in range(1, len(pts) - 1):
                    c = pts[k]; e = pts[k + 1] if k == len(pts) - 2 else ((c[0] + pts[k + 1][0]) / 2, (c[1] + pts[k + 1][1]) / 2); s = ring[-1]; ring += [((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]) for t in (j / steps for j in range(1, steps + 1))]
            elif op == 'closePath' and len(ring) > 2: polys.append(sg.Polygon([(q[0] + o[0], q[1] + o[1]) for q in ring])); ring = []
        x += p.x_advance
    # TrueType: outer rings run clockwise, holes the other way
    turn = lambda p: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p.exterior.coords, p.exterior.coords[1:])) # is_ccw looks at the highest corner only and fails on rings that cross themselves
    g = shapely.union_all([p.buffer(0) for p in polys if turn(p) < 0]).difference(shapely.union_all([shapely.make_valid(p) for p in polys if turn(p) > 0])).buffer(0); x0, y0, x1, y1 = g.bounds; k = h / (700 if not ar else 640)
    return shapely.affinity.translate(shapely.affinity.scale(g, k, k, origin=(0, 0)), -(x0 + x1) / 2 * k, -(0 if not ar else 60) * k)


if __name__ == '__main__':
    # word: [capital height 1] points u, v and triangles, once fine and once for the light models
    out = {}
    for w in ('TAXI', 'تاكسي', 'POLICE', 'شرطة', '999', 'L', 'LEARNER', 'متدرب', 'CIVIL DEFENCE', 'الدفاع المدني', '997'):
        for k, (steps, tol) in dict(hi=(3, .006), lo=(1, .035)).items():
            P, I = {}, []
            for t in shapely.get_parts(shapely.constrained_delaunay_triangles(letters(w, 1, True, steps).simplify(tol))):
                c = [(round(x, 3), round(y, 3)) for x, y in list(t.exterior.coords)[:3]]; a = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1]); c = c if a > 0 else c[::-1]
                if abs(a) > 1e-6: I += [P.setdefault(q, len(P)) for q in c]
            out.setdefault(w, {})[k] = dict(p=[v for q in P for v in q], i=I)
        print(w, len(out[w]['hi']['i']) // 3, len(out[w]['lo']['i']) // 3)
    json.dump(out, open(os.path.join(ROOT, 'src/render/models/lettering.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
