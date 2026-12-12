"""Rebuild the subset fonts after changing any text in the game.
    python tools/fonts.py [folder with GenWanMin2TW-R.otf and GenWanMin2TW-SB.otf, default raw/font]
Fonts: 源雲明體 GenWanMin2 TW, https://github.com/ButTaiwan/genwan-font (release GenWanMin2TW-otf.zip), SIL OFL 1.1.
Needs fonttools and brotli (pip install fonttools brotli)."""
import glob, io, os, subprocess, sys
src = sys.argv[1] if len(sys.argv) > 1 else "raw/font"
chars = set()
for f in glob.glob('js/**/*.js', recursive=True) + glob.glob('*.html'):
    chars |= set(io.open(f, encoding='utf-8').read())
chars |= set(chr(c) for c in range(0x20, 0x7f)) | set('，。、；：？！「」『』（）《》〈〉…—・·～　０１２３４５６７８９')
chars = ''.join(sorted(c for c in chars if ord(c) >= 0x20))
io.open('chars.tmp', 'w', encoding='utf-8').write(chars)
for w in ('R', 'SB'):
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', os.path.join(src, f'GenWanMin2TW-{w}.otf'), '--text-file=chars.tmp',
                           '--flavor=woff2', '--layout-features=*', f'--output-file=assets/fonts/GenWanMin2TW-{w}.subset.woff2'])
os.remove('chars.tmp')
print(len(chars), 'characters')
