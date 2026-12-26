"""How fast a road may change its height. Used by the height steps and by the check of a finished map."""
import heapq
import numpy as np

LIMIT = .12   # 12 % is the steepest grade a road in the map may have, counted over the ground
RAMP = .085   # ramps aim for this and use more only where the space is short

def ease(z, G, g=LIMIT):
    """Heights z of the vertices of a road graph, changed only where a road climbs faster than g. Both ends of a step
    move half of the way. G holds the length between neighbours (symmetric, CSR)."""
    def cap(z):
        z = z.copy(); row = np.repeat(np.arange(len(z)), np.diff(G.indptr)); hot = np.unique(row[z[G.indices] > z[row] + g * G.data + 1e-9])
        h = [(z[i], i) for i in hot]; heapq.heapify(h)
        while h:
            v, i = heapq.heappop(h)
            if v > z[i] + 1e-12: continue
            for k in range(G.indptr[i], G.indptr[i + 1]):
                j = G.indices[k]; n = v + g * G.data[k]
                if n < z[j] - 1e-9: z[j] = n; heapq.heappush(h, (n, j))
        return z
    return (cap(z) - cap(-z)) / 2

def fit(s, want, hold, z):
    """Heights along one road that follow `want` and still meet z where `hold` is set, without a step. None when the
    held heights are too close to each other for any allowed grade."""
    d = np.abs(s[:, None] - s[None]); i = np.nonzero(hold)[0]
    for g in (RAMP, .1, LIMIT):
        lo = (z[i] - g * d[:, i]).max(1) if len(i) else np.full(len(s), -np.inf); hi = (z[i] + g * d[:, i]).min(1) if len(i) else np.full(len(s), np.inf)
        if (lo <= hi + 1e-6).all(): return np.clip(((want + g * d).min(1) + (want - g * d).max(1)) / 2, lo, np.maximum(lo, hi))
    return None

def steepest(P, o):
    """Largest change of height per metre along one road."""
    return float((np.abs(np.diff(o)) / np.maximum(np.hypot(*np.diff(P, axis=0).T), .5)).max()) if len(P) > 1 else 0.
