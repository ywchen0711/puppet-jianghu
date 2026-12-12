"""Install the PixelLab score: for each piece pick the loop take with the longest loop, re-encode to 128 kb/s MP3
into assets/music/<name>.mp3 and write assets/music/loops.json ({name: [loopStart, loopEnd]}, null = play once).
python tools/music_install.py   (reads tools/music_loops.txt; song takes in tools/music_takes.txt; downloads to raw/music)"""
import os, json, subprocess
R = 'raw/music'
os.makedirs(R, exist_ok=True)
ONCE = {'ending': 1}  # pieces that play once: the plain song take, no loop
best = {}
for line in open('tools/music_loops.txt', encoding='utf-8'):
    n, sid, a, b, url = line.split()
    a, b = float(a), float(b)
    if n not in best or b - a > best[n][2] - best[n][1]: best[n] = (sid, a, b, url)
loops = {}
def get(url, path):
    if not os.path.exists(path): subprocess.run(['curl', '-sfL', '-o', path, url], check=True)
for n, (sid, a, b, url) in sorted(best.items()):
    src = f'{R}/loop_{n}.mp3'; get(url, src)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-c:a', 'libmp3lame', '-b:a', '128k', f'assets/music/{n}.mp3'], check=True)
    loops[n] = [a, b]
    print(n, sid, f'loop {a:.2f}-{b:.2f} ({b - a:.0f}s)')
for n, take in ONCE.items():
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', f'{R}/{n}_{take}.mp3', '-c:a', 'libmp3lame', '-b:a', '128k', f'assets/music/{n}.mp3'], check=True)
    loops[n] = None
    print(n, 'take', take, 'plays once')
json.dump(loops, open('assets/music/loops.json', 'w'), indent=1)
