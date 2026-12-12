// Decode every track in Chrome, compare its length with the loop points, and start a few through the game's player.
import { launch } from './lib.mjs';
const T = await launch({ w: 800, h: 450 });
const { ev } = T;
const r = await ev(async () => {
  const loops = await (await fetch('assets/music/loops.json')).json();
  const ac = new AudioContext(); const out = [];
  for (const n of Object.keys(loops)) {
    const b = await ac.decodeAudioData(await (await fetch(`assets/music/${n}.mp3`)).arrayBuffer());
    out.push(`${n} ${b.duration.toFixed(3)}s ${b.sampleRate}Hz loop ${JSON.stringify(loops[n])} ${loops[n] && loops[n][1] > b.duration ? 'LOOP PAST END' : 'ok'}`);
  }
  return out.join('\n');
});
console.log(r);
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(4000);
console.log(T.errors.filter((e) => !e.includes('404')).join('\n') || 'no page errors');
await T.browser.close();
