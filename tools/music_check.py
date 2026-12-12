"""Measure PixelLab music takes so the better take of each piece can be picked without listening.
python tools/music_check.py raw/music  -> table + raw/music/spec_<name>.png (both takes stacked)"""
import subprocess, sys, re, glob, os, json
d = sys.argv[1] if len(sys.argv) > 1 else 'raw/music'
def run(args): return subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
rows = {}
for f in sorted(glob.glob(os.path.join(d, '*_[12].mp3'))):
    n = os.path.basename(f)[:-4]
    e = run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true,silencedetect=n=-42dB:d=1.2', '-f', 'null', '-'])
    I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]); LRA = float(re.findall(r'LRA:\s+([\d.]+) LU', e)[-1])
    peak = float(re.findall(r'Peak:\s+(-?[\d.inf]+) dBFS', e)[-1])
    sil = [(float(a), float(b)) for a, b in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', e)]
    dur = float(re.findall(r'Duration: (\d+):(\d+):([\d.]+)', e)[0][2]) + 60 * int(re.findall(r'Duration: (\d+):(\d+):', e)[0][1])
    mids = [s for s in sil if 3 < s[0] - s[1] and s[0] < dur - 3]  # silences not at the start or end
    # loudness in the last 3 s vs the whole: a cut-off ending stays loud
    t = run(['ffmpeg', '-hide_banner', '-sseof', '-2', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'])
    tail = float(re.findall(r'mean_volume: (-?[\d.]+) dB', t)[0])
    rows[n] = dict(I=I, LRA=LRA, peak=peak, gaps=len(mids), gap_s=round(sum(b for _, b in mids), 1), tail=tail, dur=round(dur, 1))
    print(f"{n:14s} I {I:6.1f}  LRA {LRA:5.1f}  peak {peak:5.1f}  mid-gaps {len(mids)} ({rows[n]['gap_s']}s)  last2s {tail:6.1f} dB  {dur:.0f}s")
json.dump(rows, open(os.path.join(d, 'check.json'), 'w'), indent=1)
for base in sorted({k[:-2] for k in rows}):
    a, b = [os.path.join(d, f'{base}_{i}.mp3') for i in (1, 2)]
    if os.path.exists(os.path.join(d, f'spec_{base}.png')) or not (os.path.exists(a) and os.path.exists(b)): continue
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', a, '-i', b, '-filter_complex',
        '[0:a]showspectrumpic=s=900x160:legend=0:scale=log:color=intensity[t1];[1:a]showspectrumpic=s=900x160:legend=0:scale=log:color=intensity[t2];[t1][t2]vstack', '-frames:v', '1', os.path.join(d, f'spec_{base}.png')])
