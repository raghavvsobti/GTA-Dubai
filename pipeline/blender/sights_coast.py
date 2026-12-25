"""Malls, souks, beaches and the water park along the coast, in true size.

  python pipeline/blender/sights_coast.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

Plans are the map outlines of sights_coast_plan.json. Heights: see height_note in data/sights/coast.json. The look comes from openly licensed
photos that were only looked at. No photo is traced, no foreign model is used, names are plain lettering.
"""
import os, sys
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coast_kit import *
import coast_madinat, coast_malls, coast_shore

MODELS = {**coast_madinat.MODELS, **coast_malls.MODELS, **coast_shore.MODELS}
if __name__ == '__main__': run(MODELS, sys.argv[1:])
