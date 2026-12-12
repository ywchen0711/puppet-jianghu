# Credits

*掌中江湖・雙界戲緣* is an unofficial fan work. It is not affiliated with or endorsed by the rights holders below.

## The characters

- **霹靂布袋戲** — the characters, their names, titles, looks and the names of their moves belong to **霹靂國際多媒體**
  (黃強華・黃文擇). The 30 霹靂 sprites come from the fan roster [霹靂點將錄・像素譜](https://ywchen0711.github.io/pili-roster/).
- **天宇布袋戲** — the characters, their names, titles, looks and the names of their moves belong to **天宇布袋戲**, created
  and voiced by **黃文耀**. The 天宇 sprites come from the fan roster [天宇點將錄・像素譜](https://ywchen0711.github.io/tianyu-roster/).
  Moves the show does not record are marked 自擬 in that roster.
- 疏樓龍宿, 劍子仙跡, 佛劍分說, 慕少艾, 意琦行 and 一步蓮華 (霹靂) were drawn for this game from their looks in the show;
  the names of their moves here are this game's own (自擬).
- The 18 martial-arts manuals (流雲劍法, 九霄雷動, 牽絲戲法…) are invented for this game (自擬).
- The story, the hero 阿弦, 弦伯, 斷弦人, 絲影, 木魁 and the townsfolk are original to this game.

## Art

Every sprite, tile and building was generated with [PixelLab](https://pixellab.ai) from text descriptions: the characters
(the two rosters above plus the six 霹靂 masters, the hero, 弦伯, 斷弦人, 絲影, 木魁 and eleven townsfolk), six Wang terrain tilesets (river, road, flagstones,
forest highlands, cursed ground, wooden floor) and 57 map objects (the puppet stage, houses, shops, inn, teahouse, tavern, forge, palace, drum tower, temple, pagoda, gates, moon gate, stone bridges,
courtyard walls, fences, boats, trees, props; the wall pieces were cut from a generated wall and tidied by hand). None of it is official art.

## Music

An original score made for this game with PixelLab's music generator (<https://pixellab.ai>), from written descriptions of
each scene: 北管 gongs and drums, suona, erhu, dizi, pipa and guzheng with orchestra, and the electric-guitar-and-orchestra
sound of 布袋戲 fight scenes for the battles. Each piece was then remade by PixelLab as a seamless loop; the game plays the
intro once and repeats the loop (the ending is heard in the Music Gallery). Re-encoded to 128 kb/s MP3
(`tools/music_install.py`); loop points in `assets/music/loops.json`.

| File | Where it plays | Title | Loop |
|---|---|---|---|
| `title.mp3` | title screen | 掌中江湖 | 55.3–191.0 s |
| `prologue.mp3` | 戲棚村 on the night of the show | 中秋夜 | 46.1–128.9 s |
| `village.mp3` | 戲棚村 | 戲棚村 | 53.1–151.1 s |
| `town.mp3` | 渡口鎮 | 渡口鎮 | 53.6–135.0 s |
| `liuli.mp3` | 琉璃仙境 | 琉璃仙境 | 50.7–146.7 s |
| `kuangren.mp3` | 狂人台 | 狂人台 | 45.3–118.0 s |
| `tianyu.mp3` | 天宇山・紅雲居 | 紅雲居 | 49.9–144.6 s |
| `yinjie.mp3` | 陰界幽谷 | 陰界幽谷 | 50.3–175.1 s |
| `moyu.mp3` | 魔域 | 魔域 | 54.5–165.7 s |
| `beiwulin.mp3` | 北武林 | 北武林 | 52.9–142.2 s |
| `changcheng.mp3` | 時空長城 | 時空長城 | 55.0–144.8 s |
| `world.mp3` | the world map | 雙界行 | 65.8–160.7 s |
| `battle.mp3` | battles | 交鋒 | 52.4–151.1 s |
| `boss.mp3` | boss battles | 強敵 | 55.0–155.6 s |
| `final.mp3` | 無相戲台 and the last battles | 斷弦 | 68.1–189.7 s |
| `ending.mp3` | the ending | 曲終人未散 | once |

## Font

源雲明體 GenWanMin2 TW by ButTaiwan, SIL Open Font License 1.1 (<https://github.com/ButTaiwan/genwan-font>; licence
text in `assets/fonts/OFL.txt`). Subset to the characters the game uses (`tools/fonts.py`).

## Sound effects

Synthesised in the browser (Web Audio) by the game itself.
