"""Regenerate the fixed example with g++, Python and Node. Never edit the installed scene automatically."""
import json
import subprocess as sp
import sys
import tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
scene = here.parent / 'scene.js'
source = scene.read_text(encoding='utf8')
prefix, rest = source.split('const design=', 1)
old, suffix = rest.split(';\nconst cues=', 1)

with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    def run(*args, **kwargs):
        sp.run(args, cwd=root, check=True, **kwargs)
    # Record pads in their final positions. The scene keeps SMD pads first.
    grab = prefix + """
canvas=require('@napi-rs/canvas').createCanvas(1500,1200);
c=canvas.getContext('2d'); collect=true; oldTime=72; components();
console.log(JSON.stringify({lands,through}));
"""
    with (root / 'points.json').open('w') as f:
        sp.run(['node', '-'], input=grab, text=True, stdout=f, cwd=here.parent, check=True)
    run(sys.executable, here/'nets.py')
    run('g++', '-O3', '-std=c++17', here/'route.cpp', '-o', root/'router')
    with (root/'input.txt').open() as inp, (root/'output.txt').open('w') as out:
        run(root/'router', stdin=inp, stdout=out)
    run(sys.executable, here/'verify.py')
    new = (root/'board.json').read_text()
    if json.loads(old) == json.loads(new):
        print('Routing data matches scene.js')
    else:
        with Path('scene.new.js').open('x', encoding='utf8') as f:
            f.write(prefix + 'const design=' + new + ';\nconst cues=' + suffix)
        print('Review scene.new.js before replacing scene.js')
