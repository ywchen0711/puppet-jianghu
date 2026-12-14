# 掌中江湖 map art spec

How the places should look, so every map is built and fixed by the same rules instead of by eye one at a time.
The mood part of this spec is live data in `js/mapstyle.js` (colour grade, vignette, particles in the air);
the rules part is checked by `node tools/t_mapart.mjs`, which also writes `shots/review_<map>.png` for a look at each whole map.

## Rules for every map

**Grounding.** Everything that stands on the ground casts a soft contact shadow, leaning right (light from the upper left).
Buildings three cells wide or more also sit on a patch of trodden earth. Both are baked into the ground layer
(`TileMap.groundObjects`). Thin wall pieces, fences, banners and flat things (lotus, gardens, bridges) have none.

**Scale.** One cell is 32 px; a person is about 1.5 cells tall. Footprints are in `OBJDEF` (tilemap.js):

| kind | footprint (cells) | drawn width / footprint |
|---|---|---|
| trees (pine, peach, willow, plum, maple, bamboo, dead tree) | 1×1 | 2–2.5: the canopy spreads past the trunk cell |
| homes, shops, smithy, farmhouse | 3×2 | about 1 |
| inn, teahouse, tavern | 4×2–3 | about 1 |
| temple, palace, stage | 5×3 | about 1 |
| gates set in walls (gate, moongate, citygate, paifang) | 3–5 wide | about 1; they replace the wall pieces under them |
| props (well, stall, rack, crates, cart, lantern, lion, stele, incense) | 1–2 | 0.75–1.9 |

A roadside shrine (`shrine`) is a small wayside altar, not a hall; for a temple use `temple`.

**Placement** (checked):
- no two solid things share a cell (a watchtower on a rampart is the one stack allowed);
- nothing stands on water or highland, except boats, bridges and lotus on water, and trees and boundary walls on the highland edge;
- no screen-sized stretch (20×12 cells) of one kind of open ground with fewer than three things on it.
  Open squares that are meant to be open (a boss arena) still get a frame: a line of steles, lanterns or braziers that leads to what matters.

**Composition** (by eye, using the review sheets):
- every screen has one thing to look at (a building, a landmark tree, a gate, a shrine);
- roads lead to doors and gates; doors face the road;
- plants cluster (three to seven of a kind) instead of spreading evenly; the edge of a forest is ragged, not a line;
- the walkable heart of a place is lighter and emptier than its edges, which are denser and darker.

## The places

| place | ground mix | plants | signature props | air and colour (`mapstyle.js`) |
|---|---|---|---|---|
| 雙界 (world) | grass, dirt roads, rivers, highland | pine, peach, bamboo, mixed | the twelve place icons | warm light, a few petals, thin mist |
| 戲棚村 | grass 70, dirt 20, flagstone square 10 | willow by the stream, peach, plum, bamboo | the puppet stage, kitchen gardens, farmhouses, lotus pond | warm afternoon, peach petals |
| 渡口鎮 | grass 60, dirt 20, flagstone 15, river 5 | willow along the river, peach | the pier and boats, drum tower, market stalls, the inn | warm, petals and road dust |
| 萬象城 | flagstone 40, grass 40, dirt 20 | peach, plum in courtyards | the city gate with stone lions, the big stage, shops | warm evening, petals and lantern motes |
| 琉璃仙境 | grass 60, water 25, flagstone 15 | plum, peach, willow | moon gate, pavilions over water, lotus | cool and dreamy, light motes, petals, mist |
| 狂人台 | dirt 50, grass 40, stone 10 | sparse pine | the leitai (fighting platform), weapon racks, banners | dusty amber, blowing dust |
| 天宇山・紅雲居 | grass 60, flagstone 30, highland | pine, bamboo | the temple, steles, incense | fresh green, leaves, mist |
| 雲渡山 | flagstone 50 (the long stair and yard), grass 30, highland | pine, bamboo | temple, twin pagodas, lotus ponds, banners on the stair | pale and cool, mist, leaves |
| 疏樓西風 | grass 60, flagstone 30 | maple (red), plum | the gate with lions, lanterns | autumn amber, falling maple leaves |
| 豁然之境 | grass 70, water 20, stone 10 | plum, willow | the octagonal pavilion, stone table, rocks | soft green, fireflies, petals, mist |
| 北武林・至尊殿 | stone 50, grass 40 | pine, willow | rampart with towers, city gate, palace, smithy | cold blue-grey, snow |
| 時空長城 | stone 60, dirt 30 | sparse | the great wall, fort walls | dusk orange, dust and ash |
| 陰界幽谷 | cursed ground 70, highland | dead trees | graves, cave mouth, boulders | cold violet, ghost wisps, mist, darkened |
| 魔域・鬼王之境 | cursed ground 80, highland | dead trees | the demon gate, graves, steles and braziers on the approach | blood red, embers and ash, darkened |
| 傀儡坊 | cursed ground 60, wood floor 20, highland | dead trees | the workshop halls, racks, crates, cart | sickly violet, ash, wisps, darkened |
| 無相戲台 | stage boards, darkness | none | the stage | gold stage light, motes and embers, darkened |

## Known gaps (step 2: new ground art)

- **Ground variety.** Each terrain has one look; large lawns and squares repeat. Planned: 3–4 variants per ground,
  placed by noise, and a layer of small ground details (flowers, pebbles, grass tufts, fallen leaves, moss) scattered by rule
  (clustered, thinning toward roads, never on roads).
- **Cursed highland.** The highland tileset is green forest everywhere, so in 陰界, 魔域 and 傀儡坊 the borders and
  islands read as green meadow inside cursed ground. These maps need a dark highland (dead forest or black rock).
- **Boulders on cursed ground** have a green mossy base; a bare-rock version would sit better there.
- **Hard terrain edges** between flagstone and grass (萬象城, 雲渡山) need a kerb or a worn edge.
