"""Turns the captured arena pages into the files of the editor. Usage: build.py <captures> <out>"""
import html, json, re, shutil, sys
from pathlib import Path
from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])
here = Path(__file__).resolve().parent
repo = here.parents[1]
shutil.rmtree(out, ignore_errors=True)
for name in ('scenes', 'img'):
    (out / name).mkdir(parents=True)
images = {}

def image(match):
    path = match.group(0)
    file = repo / path.lstrip('/') if path.startswith('/src/') else repo / 'public' / path.lstrip('/')
    images[file.name] = file
    return f'./img/{file.name}'

# flags.json: the address of each flag in the game, with a file name and the picture itself
flags = json.loads((src / 'flags.json').read_text())

def flag(match):
    code, svg = flags[html.unescape(match.group(0))]
    (out / 'img' / f'flag-{code}.svg').write_text(svg)
    return f'./img/flag-{code}.svg'

ASSET = re.compile(r"/(?:src/)?assets/[^\"')\s&]+")
FLAG = re.compile(r'https://upload\.wikimedia\.org/[^"]+')
css = ''
for file in sorted(src.glob('*_*.html')):
    shot, state = file.stem.split('_')
    mode, size = shot.split('-')
    page = file.read_text()
    css = css or '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', page, re.S))
    body = page.split('<div id="root">', 1)[1].rsplit('</div>', 1)[0]
    body = re.sub(r'<canvas[^>]*></canvas>|<!--.*?-->|<script.*?</script>', '', body, flags=re.S)
    (out / 'scenes' / f"{'bid' if state == 'bid' else mode}-{size}.html").write_text(FLAG.sub(flag, ASSET.sub(image, body)).strip())
(out / 'game.css').write_text(ASSET.sub(image, css))
for name, file in images.items():
    if file.suffix == '.svg':
        shutil.copy(file, out / 'img' / name)
        continue
    picture = Image.open(file)
    picture.thumbnail((1280, 1280) if 'night' in name else (360, 360))
    picture.save(out / 'img' / name, quality=82)
for name in ('index.html', 'editor.css', 'editor.js'):
    shutil.copy(here / name, out / name)
