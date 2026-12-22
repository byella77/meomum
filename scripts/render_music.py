"""Render three original, gentle worship-style instrumentals (no song covers).
Requires Python 3, NumPy, FFmpeg and the TimGM6mb GPL-2 SoundFont with FluidSynth 3.
"""
import ctypes as c
from ctypes.util import find_library
from pathlib import Path
import random
import subprocess
import tempfile
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/music"
SR = 44100
SF = "/usr/share/sounds/sf2/TimGM6mb.sf2"
lib = c.CDLL(find_library("fluidsynth"))
def bind(name, result, *args):
    f = getattr(lib, name)
    f.restype, f.argtypes = result, args
    return f
P, I, D, S = c.c_void_p, c.c_int, c.c_double, c.c_char_p
new_settings = bind("new_fluid_settings", P)
setnum = bind("fluid_settings_setnum", I, P, S, D)
new_synth = bind("new_fluid_synth", P, P)
sfload = bind("fluid_synth_sfload", I, P, S, I)
program = bind("fluid_synth_program_change", I, P, I, I)
noteon = bind("fluid_synth_noteon", I, P, I, I, I)
noteoff = bind("fluid_synth_noteoff", I, P, I, I)
cc = bind("fluid_synth_cc", I, P, I, I, I)
write = bind("fluid_synth_write_float", I, P, I, P, I, I, P, I, I)
del_synth = bind("delete_fluid_synth", None, P)
del_settings = bind("delete_fluid_settings", None, P)

# Each bar: bass, quiet arpeggio voicing, melody notes (beat, pitch, duration).
TRACKS = [
    ("stillness", 70, [
        (48,[55,60,64,67],[(0.5,72,1.3),(2.3,74,.7),(3.2,76,.65)]),
        (43,[55,59,62,69],[(0,74,1.9),(2.5,71,1.3)]),
        (45,[52,57,60,64],[(.3,72,1.2),(2,69,1.6)]),
        (41,[53,57,60,67],[(.5,67,1.4),(2.25,69,.7),(3.1,72,.7)]),
        (40,[55,60,64,67],[(0,76,1.65),(2,74,.8),(3,72,.8)]),
        (41,[53,57,60,64],[(.4,69,1.6),(2.5,67,1.3)]),
        (38,[53,57,60,65],[(0,65,1.4),(2,69,1.7)]),
        (43,[55,60,62,67],[(0,74,1.8),(2.25,71,1.5)]),
        (45,[52,57,60,67],[(.5,72,1.3),(2,76,1.7)]),
        (41,[53,57,60,64],[(0,77,1.2),(1.5,76,1),(3,72,.7)]),
        (43,[55,60,62,67],[(0,74,1.6),(2.15,71,1.4)]),
        (48,[55,60,64,67],[(0,72,3.35)]),
    ]),
    ("grace", 66, [
        (43,[55,59,62,69],[(0,71,1.5),(1.75,74,1.5)]),
        (47,[54,59,62,66],[(.25,69,1.75),(2.25,66,1.5)]),
        (40,[52,55,59,62],[(0,67,1.5),(2,71,1.25),(3.5,74,.35)]),
        (48,[55,60,64,67],[(0,72,2.1),(2.5,67,1.2)]),
        (45,[52,57,60,64],[(0,69,1.25),(1.5,72,1.2),(3,76,.75)]),
        (43,[55,59,62,67],[(0,74,1.65),(2.1,71,1.6)]),
        (50,[54,57,62,64],[(0,69,1.2),(1.6,66,1.2),(3,69,.6)]),
        (43,[55,59,62,67],[(0,67,2.7)]),
        (40,[52,55,59,62],[(.4,71,1.3),(2,74,1.5)]),
        (48,[55,60,64,67],[(0,76,1.4),(1.7,74,.8),(3,72,.6)]),
        (50,[54,57,62,64],[(0,69,1.4),(2,66,1.6)]),
        (43,[55,59,62,69],[(0,67,3.3)]),
    ]),
    ("rest", 73, [
        (50,[57,62,66,69],[(.3,74,1.45),(2,76,1.5)]),
        (45,[57,61,64,69],[(0,73,1.85),(2.5,69,1.2)]),
        (47,[54,59,62,66],[(.4,71,1.2),(2,74,1.5)]),
        (43,[55,59,62,69],[(0,69,2.15),(2.5,67,1.1)]),
        (42,[54,57,62,66],[(.4,66,1.3),(2,69,1.5)]),
        (43,[55,59,62,66],[(0,71,1.6),(2.2,74,1.35)]),
        (40,[55,59,62,67],[(.5,76,.95),(1.75,74,1.0),(3,71,.65)]),
        (45,[57,61,64,69],[(0,73,2.7)]),
        (47,[54,59,62,66],[(.3,74,1.5),(2,78,1.5)]),
        (43,[55,59,62,69],[(0,76,1.5),(1.8,74,1.1),(3.1,71,.6)]),
        (45,[57,61,64,69],[(0,73,1.7),(2.1,69,1.55)]),
        (50,[57,62,66,69],[(0,74,3.3)]),
    ]),
]

def render(track):
    name, bpm, bars = track
    rng = random.Random(name)
    sec = 60 / bpm
    events = []
    def ev(beat, func, *args):
        events.append((max(0, round(beat * sec * SR)), func, args))
    def key(beat, pitch, duration, velocity):
        start = max(0, beat + rng.uniform(-.012,.012))
        ev(start, noteon, 0, pitch, velocity+rng.randint(-2,2))
        ev(start+duration, noteoff, 0, pitch)
    for i,(bass, chord, melody) in enumerate(bars):
        b = i*4
        ev(b, cc,0,64,0)
        ev(b+.075, cc,0,64,100)
        key(b,bass,2.8,47)
        # Let the instrument breathe: sparse broken-chord accompaniment.
        for k,(offset,idx) in enumerate([(0.27,0),(0.92,1),(1.55,2),(2.10,3),(2.75,1),(3.35,2)]):
            key(b+offset,chord[idx],.48 if k>=4 else .61,39+(k==2)*4)
        for offset,pitch,duration in melody:
            key(b+offset,pitch,duration,57)
    ev(len(bars)*4-.2,cc,0,64,0)
    events.sort(key=lambda x:x[0])
    settings=new_settings()
    setnum(settings,b"synth.sample-rate",SR)
    setnum(settings,b"synth.gain",.75)
    synth=new_synth(settings)
    assert sfload(synth,SF.encode(),1)>=0
    program(synth,0,0)
    pos=0
    blocks=[]
    def take(n):
        if not n:return
        out=np.empty((n,2),dtype=np.float32)
        assert write(synth,n,out.ctypes.data,0,2,out.ctypes.data,1,2)==0
        blocks.append(out)
    for idx,func,args in events:
        take(idx-pos)
        func(synth,*args)
        pos=idx
    take(round(len(bars)*4*sec*SR+1.6*SR)-pos)
    del_synth(synth)
    del_settings(settings)
    arr=np.concatenate(blocks)
    # Shape the loop with a naturally lingering final chord and clean silence.
    fadein=int(SR*.025); fadeout=int(SR*.8)
    arr[:fadein]*=np.linspace(0,1,fadein)[:,None]
    arr[-fadeout:]*=np.linspace(1,0,fadeout)[:,None]
    arr*=.72/max(.05,np.max(np.abs(arr)))
    OUT.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as d:
        wav=Path(d)/"score.wav"
        with wave.open(str(wav),"wb") as f:
            f.setparams((2,2,SR,0,"NONE","not compressed"))
            f.writeframes((arr*32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(wav),
            "-codec:a","libmp3lame","-b:a","64k","-ar","32000","-metadata",
            "title="+name,"-metadata","artist=Meomum",str(OUT/(name+".mp3"))],check=True)

if __name__=="__main__":
    for track in TRACKS: render(track)
