"""Download the characters made for this game from PixelLab and pack them like the 霹靂 sheets.

  python tools/build_originals.py          # then python tools/build_assets.py
Writes assets/chars/<key>.png and tools/originals.json (merged into js/data_chars.js by build_assets.py).
"""
import io, json, os, re, urllib.request, zipfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw')
os.makedirs(RAW, exist_ok=True)

CHARS = {
    'hero': {
        'id': 'a726c328-308b-44b2-970c-1fc28a46d4af', 'name': '阿弦', 'title': '戲棚村・老戲師之徒', 'world': '戲棚村', 'faction': '主角',
        'look': '黑髮束髻繫白綢帶，天藍短褂配白色內袍，腰間一柄素劍與一尊小戲偶。', 'attack': '素劍斬',
        'moves': [{'k': 'm1', 'name': '弦劍・一線天', 'fx': 'beam', 'color': '#7fe0ff'},
                  {'k': 'm2', 'name': '迴風斬', 'fx': 'burst', 'color': '#b8f0ff'},
                  {'k': 'm3', 'name': '牽絲・萬象登台', 'fx': 'sound', 'color': '#ffd45a'}],
    },
    'duanxian': {
        'id': '89415092-52cb-403b-b718-d666bd395292', 'name': '斷弦人', 'title': '無相戲主', 'world': '雙界', 'faction': '幕後',
        'look': '裂紋白瓷面具，黑紫層疊長袍末端散成黑線，雙手垂下數十條發光的紫色戲偶絲線。', 'attack': '絲鞭',
        'moves': [{'k': 'm1', 'name': '千絲縛魂', 'fx': 'sound', 'color': '#b070ff'},
                  {'k': 'm2', 'name': '斷弦風暴', 'fx': 'burst', 'color': '#8040d0'},
                  {'k': 'm3', 'name': '無相・落幕', 'fx': 'beam', 'color': '#e0a0ff'}],
    },
    'xianbo': {'id': '6ad5ba2c-aff7-480b-ab52-6a2ad424f64e', 'name': '弦伯', 'title': '戲棚村老戲師', 'world': '戲棚村', 'faction': '戲棚村',
               'look': '白髮白鬚，圓框眼鏡，褪色的褐色長衫，右手套著一尊小戲偶。', 'attack': '戲偶點', 'moves': []},
    'v_aunt': {'id': '69eb2e37-e7a2-44e5-a7f5-a688df0b4f99', 'name': '村婦', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_keeper': {'id': '237dc93f-efc6-45cb-9db8-fb62ceea9fe7', 'name': '掌櫃', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_kid': {'id': 'ecf1c49c-2c6e-4eab-bec0-875b346d8dc2', 'name': '村童', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
}
ROWS = [('idle_s', 'idle', 'south'), ('idle_e', 'idle', 'east'), ('idle_n', 'idle', 'north'),
        ('walk_s', 'walk', 'south'), ('walk_e', 'walk', 'east'), ('walk_n', 'walk', 'north'),
        ('attack', 'attack', 'east'), ('m1', 'm1', 'east'), ('m2', 'm2', 'east'), ('m3', 'm3', 'east'), ('m4', 'm4', 'east'),
        ('guard', 'guard', 'east'), ('hurt', 'hurt', 'east'), ('death', 'death', 'east')]
FPS = {'idle': 6, 'walk': 10, 'attack': 14, 'm1': 11, 'm2': 11, 'm3': 11, 'm4': 11, 'guard': 12, 'hurt': 12, 'death': 9}


def fetch(cid, key):
    p = os.path.join(RAW, key + '.zip')
    req = urllib.request.Request(f'https://api.pixellab.ai/mcp/characters/{cid}/download', headers={'User-Agent': 'puppet-jianghu-build'})
    data = urllib.request.urlopen(req, timeout=120).read()
    open(p, 'wb').write(data)
    return zipfile.ZipFile(io.BytesIO(data))


def main():
    out = {}
    for key, c in CHARS.items():
        z = fetch(c['id'], key)
        names = z.namelist()
        def frames(anim, d):
            fs = sorted(n for n in names if re.search(rf'/animations/{anim}/{d}/frame_\d+\.png$', n))
            return [Image.open(io.BytesIO(z.read(n))).convert('RGBA') for n in fs]
        def rot(d):
            n = [x for x in names if x.endswith(f'/rotations/{d}.png')]
            return [Image.open(io.BytesIO(z.read(n[0]))).convert('RGBA')] if n else []
        rows = []
        for name, a, d in ROWS:
            fr = frames(a, d)
            if not fr and a == 'idle':
                fr = rot(d)
            if not fr and a == 'walk':
                fr = frames('idle', d) or rot(d)
            if fr:
                rows.append((name, fr))
        cell = max(max(f.width, f.height) for _, fr in rows for f in fr)
        cell = (cell + 7) // 8 * 8
        ncol = max(len(fr) for _, fr in rows)
        sheet = Image.new('RGBA', (ncol * cell, len(rows) * cell))
        anims = {}
        for i, (name, fr) in enumerate(rows):
            for j, f in enumerate(fr):
                # centre each canvas in the cell (PixelLab frames are centred on the character)
                sheet.paste(f, (j * cell + (cell - f.width) // 2, i * cell + (cell - f.height) // 2), f)
            base = name.split('_')[0]
            anims[name] = {'row': i, 'frames': len(fr), 'fps': FPS.get(base, 10)}
        # feet: lowest opaque row of the first south idle frame
        r0 = anims['idle_s']['row']
        bb = sheet.crop((0, r0 * cell, cell, r0 * cell + cell)).getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        foot = bb[3] - 1 if bb else cell - 8
        sheet.save(os.path.join(ROOT, 'assets', 'chars', key + '.png'), optimize=True)
        out[key] = {'name': c['name'], 'title': c['title'], 'world': c['world'], 'faction': c['faction'], 'fid': 'orig',
                    'look': c['look'], 'about': '', 'weapon': '', 'attack': c['attack'], 'moves': c['moves'], 'original': True,
                    'sheet': {'src': 'pili', 'cell': cell, 'foot': foot, 'anims': anims, 'dirs': 3}}
        print(key, cell, foot, list(anims))
    json.dump(out, open(os.path.join(ROOT, 'tools', 'originals.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
