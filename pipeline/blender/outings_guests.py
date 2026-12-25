"""Seeds of guests: nobody comes to an evening out in a helmet. The same numbers as rng and fromSeed in src/render/cast.ts."""
def next_of(seed, skip):
    r = None
    for _ in range(skip + 1): M = 0xffffffff; seed = (seed + 0x6d2b79f5) & M; t = ((seed ^ seed >> 15) * (1 | seed)) & M; t = ((t + (((t ^ t >> 7) * (61 | t)) & M)) & M) ^ t; r = ((t ^ t >> 14) & M) / 4294967296
    return r
def guest(seed):
    """The next seed whose person wears clothes for the evening. The choice is random number 1: work clothes lie between .31 and .43."""
    while .31 <= next_of(seed * 7919 + 13, 0) < .43: seed += 1000
    return seed
