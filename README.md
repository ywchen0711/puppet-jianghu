# 掌中江湖・雙界戲緣 Puppet Jianghu: Twin Stages

A wuxia role-playing game made from the characters of the Taiwanese glove-puppet dramas **霹靂布袋戲** and **天宇布袋戲**.
You explore a free world map and its towns, recruit heroes from both shows, and fight turn-based tactical battles on a grid.
The story is original. All text is in Traditional Chinese.

This is an unofficial fan work. The 霹靂 characters belong to 霹靂國際多媒體 (黃強華・黃文擇) and the 天宇 characters to 天宇布袋戲
(黃文耀). The sprites, tiles and buildings were generated with [PixelLab](https://pixellab.ai) from text descriptions; they are
not official art. The music is an original score, also made with PixelLab. See [CREDITS.md](CREDITS.md).

**Play:** https://ywchen0711.github.io/puppet-jianghu/

## The story

戲棚村's old puppet master 弦伯 is putting on his last big show, 「雙界奇緣」, with heroes of both shows on one stage. During
the show a masked figure, 斷弦人, appears with black strings in his hands. The stage's ancient 戲神鈴 shatters into six pieces,
and 弦伯's apprentice (you; you name him) is pulled through the curtain into **雙界**, where the 苦境 of 霹靂 and the world of
天宇 have fallen on top of each other.

Win back the six 戲魂鈴 in any order:

| Bell | Where | Who holds it |
|---|---|---|
| 流光鈴 | 狂人台 | 黑白郎君 |
| 紅雲鈴 | 天宇山 | 兩卷書, under attack from 時空長城 |
| 幽冥鈴 | 陰界幽谷 | 七大先天 and 黑暗冥尊 |
| 鬼王鈴 | 魔域 | 鬼王棺 and 萬魔天指 |
| 武典鈴 | 北武林 | 歐陽上智 and 天殘武祖 |
| 長城鈴 | 時空長城 (opens after four bells) | 魔空, then 山川之父 |

Off the main road (the world map is twice as wide and tall as it was, with five more places):

| Where | What |
|---|---|
| 萬象城 | a canal city: bookshop for martial-arts manuals, a dojo, 意琦行 in the tavern, and the magistrate's 傀儡失蹤案 |
| 傀儡坊 | the missing people are here, with 木魁 and 絲影, two students of 斷弦人; 慕少艾 joins after |
| 疏樓西風 | 疏樓龍宿 duels you, then joins |
| 雲渡山 | 佛劍分說 duels you; 一步蓮華 follows him |
| 豁然之境 | 劍子仙跡, mid-game of 棋 |

With all six, 無相戲台 rises in the middle of the world map. After the ending you can keep exploring, recruiting and training;
中嶽天皇 waits on 天宇山 for a last duel.

## Playing

| | Keyboard | Mouse / touch |
|---|---|---|
| Walk | arrows / WASD, Shift to run | click or tap the ground |
| Talk | Space / Enter / Z facing someone | click or tap the person |
| Menu (party, items, 江湖誌, save, load) | Esc / M / Tab | ☰ 選單 |

**Battles.** Units act in order of speed; the strip at the top shows who moves next. On your turn, pick a blue cell to move
to (your own cell to stay), then 攻擊, 武學, 道具 or 待機 (guard: 30% less damage until your next turn). Hits from behind do 40%
more and from the side 15% more. When you hit a single enemy, allies standing next to it may follow up with a 合擊. Each
character's named moves come from the show and are learned as they level up; the last one is a 絕招 with a cooldown. The
「自動」 button lets the computer play your side.

**Skills by kind.** Each move's effect in the source rosters sets its shape on the grid:

| Effect | Shape |
|---|---|
| slash | sweeps the three cells in front |
| qi | one target 2–4 cells away |
| beam | a straight line of five cells |
| burst | the eight cells around you |
| rain | a 3×3 area up to four cells away |
| throw | one target 2–5 away, knocked back a cell |
| sound | everything within two cells; may seal acupoints (lose a turn) |
| clone | up to three enemies within three cells |
| aura | raises attack and defence for three turns and heals a little |
| aura with a healing name (佛、蓮、普照…) | heals allies in an area |

**Martial-arts manuals (武學秘笈).** 18 manuals in three tiers: tier 1 sold in 渡口鎮, tier 2 in 萬象城's bookshop, tier 3
given by masters or found. Use one from 道具 to teach it to anyone; each person holds three at most (learning a fourth asks
which to forget). Learned arts appear under 武學 next to the person's own moves.

**Recruiting.** People with a 「！」 over their heads can join. Some ask for money, some want a duel first, some only join
once you have enough bells. Up to six fight; the rest wait in reserve and still earn half the experience. The 擂台 in 渡口鎮
is for training and random challengers, some of whom will join. The 江湖人物誌 in the menu fills in as you meet or fight
the 104 characters.

Saves go to the browser's local storage (three slots); the innkeeper in 渡口鎮 can open the save menu too.

## Files

```
index.html, style.css
js/main.js        boot, main loop, menus, title
js/story.js       the story: events, every NPC, recruitment, bosses, ending
js/maps.js        map builder; the world map is generated (noise, river, roads), scenes are laid out by hand
js/explore.js     exploration: grid movement, NPCs, click-to-walk
js/battle.js      grid tactics: turn order, movement, skills, flanking, 合擊, AI
js/units.js       stats and skills derived from the roster data
js/tilemap.js     Wang-tile rendering on a dual grid, objects, collision
js/sprite.js      character sheets, tinting (the black-string puppets), portraits
js/mapstyle.js    each place's mood: colour grade, vignette, particles in the air (see docs/ART_SPEC.md)
js/ambient.js     draws that mood in the explore view
js/fx.js, js/audio.js, js/ui.js
js/data_chars.js  generated by tools/build_assets.py
js/data_tiles.js  generated by tools/build_tiles.py
assets/chars/     character sheets: p_* 霹靂, t_* 天宇, and the game's own characters
assets/tiles/     PixelLab Wang tilesets (+ metadata)
assets/obj/       PixelLab map objects
assets/vfx/       battle effects from PixelLab's VFX workbench (packed by tools/build_vfx.py)
docs/ART_SPEC.md  map art rules and the look of each place
```

## Rebuilding

```
python tools/build_originals.py   # download the hero, 弦伯, 斷弦人 and villagers from PixelLab
python tools/build_assets.py      # pack C:/PiliRoster and C:/TianyuRoster sprites, write js/data_chars.js
python tools/build_tiles.py       # tileset corner maps -> js/data_tiles.js
python tools/sizes.py             # per-character draw scale so everyone stands the same size -> js/data_sizes.js
python tools/fonts.py             # re-subset the font after changing text (needs raw/font/*.otf)
python tools/music_install.py      # chosen PixelLab loop takes -> assets/music/*.mp3 + loops.json
node tools/story.mjs              # autopilot through the whole story in headless Chrome
node tools/t_mapart.mjs           # map art lint (overlaps, things on water/cliffs, empty screens) + shots/review_*.png
```
