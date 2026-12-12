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
        # the template walk lost the sword and shrank the figure; this skeleton walk matches the base pose,
        # and the south idle (also off-model) is replaced by the base pose itself
        'alias': {'walk': 'walk_matched'}, 'idle_rot': ['south'],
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
    # 霹靂 characters beyond the roster, drawn for this game; move names are the game's own (自擬)
    'p_longsu': {'id': '745e9716-7b72-4ff6-8d94-745e0dace231', 'name': '疏樓龍宿', 'title': '儒門龍首・三教頂峰', 'world': '霹靂', 'faction': '三教頂峰', 'fid': 'sanjiao',
                 'look': '紫髮金冠，紫金華服綴滿珍珠，手持珠扇，雍容華貴。', 'about': '儒門天下之主，與劍子仙跡、佛劍分說並稱三教頂峰。招式名為本作自擬。', 'attack': '珠扇揮',
                 'moves': [{'k': 'm1', 'name': '紫龍出岫', 'fx': 'beam', 'color': '#c080ff'}, {'k': 'm2', 'name': '珠璣漫天', 'fx': 'rain', 'color': '#ffe8a0'},
                           {'k': 'm3', 'name': '儒門天下・龍首威', 'fx': 'burst', 'color': '#a040ff'}], 'original': False},
    'p_jianzi': {'id': '01688a00-1e22-4b8d-aa87-5730fca4f30e', 'name': '劍子仙跡', 'title': '道門劍仙・三教頂峰', 'world': '霹靂', 'faction': '三教頂峰', 'fid': 'sanjiao',
                 'look': '銀白長髮，白色道袍綴淡藍，背負古劍，手執拂塵。', 'about': '道門代表，居豁然之境，與龍宿是多年好友兼宿敵。招式名為本作自擬。', 'attack': '拂塵掃',
                 'moves': [{'k': 'm1', 'name': '古塵・一劍出', 'fx': 'beam', 'color': '#d0f0ff'}, {'k': 'm2', 'name': '道法自然', 'fx': 'aura', 'color': '#e0ffe8'},
                           {'k': 'm3', 'name': '仙跡・萬劍歸宗', 'fx': 'rain', 'color': '#a8e0ff'}], 'original': False},
    'p_fojian': {'id': 'f005bee7-beb2-4061-a8ad-aa8dea96ddb5', 'name': '佛劍分說', 'title': '佛門劍者・三教頂峰', 'world': '霹靂', 'faction': '三教頂峰', 'fid': 'sanjiao',
                 'look': '黑色長髮配金色佛箍，紅金袈裟，背負巨大的金色佛牒。', 'about': '佛門代表，以佛牒渡化罪業，嚴峻寡言。招式名為本作自擬。', 'attack': '佛牒擊',
                 'moves': [{'k': 'm1', 'name': '佛牒斷業', 'fx': 'slash', 'color': '#ffd060'}, {'k': 'm2', 'name': '金剛伏魔', 'fx': 'burst', 'color': '#ffb040'},
                           {'k': 'm3', 'name': '業途靈渡', 'fx': 'beam', 'color': '#fff0a0'}], 'original': False},
    'p_mushao': {'id': '4f576a54-23f8-4392-950d-6b1f8c515035', 'name': '慕少艾', 'title': '藥師', 'world': '霹靂', 'faction': '藥師', 'fid': 'sanjiao',
                 'look': '蓬鬆白髮，淡綠與淡紫的醫者長衫，手持細長水煙管，腰掛藥葫蘆。', 'about': '人稱「藥師」，醫術高明，愛抽水煙，口頭禪「呼呼呼」。招式名為本作自擬。', 'attack': '煙管點',
                 'moves': [{'k': 'm1', 'name': '煙管點穴', 'fx': 'qi', 'color': '#c0ffd0'}, {'k': 'm2', 'name': '妙手回春', 'fx': 'aura', 'color': '#90ff90'},
                           {'k': 'm3', 'name': '呼呼呼・醉煙陣', 'fx': 'sound', 'color': '#d0c0ff'}], 'original': False},
    'p_yiqi': {'id': '08a359c3-83b5-4eef-9561-eca04e5873aa', 'name': '意琦行', 'title': '絕代劍宿', 'world': '霹靂', 'faction': '劍宿', 'fid': 'sanjiao',
               'look': '白髮銀冠，一身純白鑲金長袍與白披風，手持細長銀劍。', 'about': '人稱絕代劍宿，劍法孤高，傲視群倫。招式名為本作自擬。', 'attack': '劍光',
               'moves': [{'k': 'm1', 'name': '澡雪・寒光', 'fx': 'beam', 'color': '#e8f8ff'}, {'k': 'm2', 'name': '劍宿・九天', 'fx': 'clone', 'color': '#c8e8ff'},
                         {'k': 'm3', 'name': '絕代・劍雨', 'fx': 'rain', 'color': '#ffffff'}], 'original': False},
    'p_yibu': {'id': '87862881-1b15-4869-9e95-a6ffb722b919', 'name': '一步蓮華', 'title': '佛門聖者', 'world': '霹靂', 'faction': '佛門', 'fid': 'sanjiao',
               'look': '極長白髮，金蓮冠，白金僧袍披淡金袈裟，手持念珠。', 'about': '佛門聖者，慈悲為懷。招式名為本作自擬。', 'attack': '念珠拂',
               'moves': [{'k': 'm1', 'name': '蓮華明光', 'fx': 'qi', 'color': '#fff0c0'}, {'k': 'm2', 'name': '大悲咒', 'fx': 'aura', 'color': '#ffe8a0'},
                         {'k': 'm3', 'name': '佛光普照・萬法歸一', 'fx': 'burst', 'color': '#ffd860'}], 'original': False},
    # 斷弦人's two lieutenants, original to this game
    'o_siying': {'id': '0bc43a90-8b86-48bb-8f00-48fe45e52b02', 'name': '絲影', 'title': '傀儡坊主', 'world': '雙界', 'faction': '幕後', 'fid': 'orig',
                 'look': '半張黑漆面具，雙長辮，紫黑緊身衣，指間纏著發光的紫色絲線，雙短刀。', 'about': '斷弦人的弟子，把活人做成傀儡。', 'attack': '絲刃',
                 'moves': [{'k': 'm1', 'name': '千絲刺', 'fx': 'clone', 'color': '#c080ff'}, {'k': 'm2', 'name': '縛影', 'fx': 'sound', 'color': '#9060d0'},
                           {'k': 'm3', 'name': '斷魂絲', 'fx': 'beam', 'color': '#e0a0ff'}]},
    'o_mukui': {'id': '43b55078-07f5-4a7c-a9d4-52e9143dce43', 'name': '木魁', 'title': '傀儡將軍', 'world': '雙界', 'faction': '幕後', 'fid': 'orig',
                'look': '關節外露的巨大木傀儡，裂開的紅黑臉譜，鐵甲與巨大鐵錘，肩上拖著黑線。', 'about': '絲影最得意的作品。', 'attack': '鐵錘砸',
                'moves': [{'k': 'm1', 'name': '碎地錘', 'fx': 'burst', 'color': '#ff9050'}, {'k': 'm2', 'name': '傀儡怒', 'fx': 'aura', 'color': '#ff4040'},
                          {'k': 'm3', 'name': '崩天錘', 'fx': 'burst', 'color': '#ffb060'}]},
    # townsfolk (standing sprites)
    'v_scholar': {'id': 'dc91e16f-6328-4630-bf6d-65eb4ba3a2d4', 'name': '書生', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_granny': {'id': '4d8f169c-e8aa-4915-b974-0d09badae0ed', 'name': '老婆婆', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_ronin': {'id': '4f9a3763-85ce-4799-bb91-db7f45505daf', 'name': '江湖客', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_maiden': {'id': '70bed0d7-ff6b-4967-8760-ca36272db878', 'name': '姑娘', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_monk': {'id': 'c9818360-8885-46db-8a16-8a8c93fdf3c8', 'name': '小和尚', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_guard': {'id': 'aaa21cf8-8523-4240-8983-cdc6a18dc2b1', 'name': '侍衛', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_boatman': {'id': '67c3f67e-6aba-4454-b43c-17e61fbe98d5', 'name': '船夫', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
    'v_vendor': {'id': 'a38d895b-b9ef-4076-85af-14a883339819', 'name': '小販', 'title': '', 'world': '', 'faction': '', 'look': '', 'attack': '', 'moves': []},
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
            fr = rot(d) if a == 'idle' and d in c.get('idle_rot', ()) else frames(c.get('alias', {}).get(a, a), d)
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
        out[key] = {'name': c['name'], 'title': c['title'], 'world': c['world'], 'faction': c['faction'], 'fid': c.get('fid', 'orig'),
                    'look': c['look'], 'about': c.get('about', ''), 'weapon': '', 'attack': c['attack'], 'moves': c['moves'], 'original': c.get('original', True),
                    'sheet': {'src': 'pili', 'cell': cell, 'foot': foot, 'anims': anims, 'dirs': 3}}
        print(key, cell, foot, list(anims))
    json.dump(out, open(os.path.join(ROOT, 'tools', 'originals.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
