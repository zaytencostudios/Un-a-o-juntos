"""Música original instrumental (lo-fi, La menor, 84 bpm) para la animación.
Genera musica.wav (44 s, estéreo). Sólo numpy."""
import sys, wave
import numpy as np

SR = 44100
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 44.0
END = DUR - 4
CLAP = DUR * 0.36
MEL = DUR * 0.6
BPM = 84
BEAT = 60 / BPM
N = int(SR * DUR)
L = np.zeros(N)
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    out[0][i:i + len(sig)] += sig * (1 - pan) * 0.5 * 2 ** 0.5
    out[1][i:i + len(sig)] += sig * (1 + pan) * 0.5 * 2 ** 0.5


out = [np.zeros(N), np.zeros(N)]


def pluck(f, dur=1.6):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for k in range(1, 9):
        s += (1 / k ** 1.2) * np.sin(2 * np.pi * f * k * (1 + 0.0004 * k) * t) * np.exp(-t * (1.8 + 1.6 * k))
    s *= np.minimum(1, t / 0.004)
    return s


def pad(freqs, dur):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for f in freqs:
        for d in (-0.15, 0.15):
            s += np.sin(2 * np.pi * (f + d) * t + 0.3 * np.sin(2 * np.pi * 4.5 * t) * 0.02)
            s += 0.25 * np.sin(2 * np.pi * 2 * (f + d) * t)
    env = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return s * env / (len(freqs) * 2)


def kick():
    t = np.arange(int(0.4 * SR)) / SR
    f = 45 + 80 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def clap():
    t = np.arange(int(0.25 * SR)) / SR
    n = rng.standard_normal(len(t))
    n = np.diff(n, prepend=0)
    return n * np.exp(-t * 22) * 0.5


def hat():
    t = np.arange(int(0.06 * SR)) / SR
    n = np.diff(np.diff(rng.standard_normal(len(t)), prepend=0), prepend=0)
    return n * np.exp(-t * 70) * 0.12


def lead(f, dur):
    t = np.arange(int(dur * SR)) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / 0.3)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    s = np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)
    env = np.minimum(1, t / 0.03) * np.exp(-t * 1.2) * np.minimum(1, (dur - t) / 0.05)
    return s * env


# Progresión original: Am - F - C - G
CHORDS = [
    [57, 64, 69, 72],  # Am
    [53, 60, 65, 69],  # F
    [48, 55, 60, 64],  # C
    [55, 62, 67, 71],  # G
]
ARP = [0, 1, 2, 3, 2, 1, 2, 3]
PENTA = [69, 72, 74, 76, 79, 81]

bar = 4 * BEAT
nbars = int(DUR / bar) + 1
for b in range(nbars):
    t0 = b * bar
    ch = CHORDS[b % 4]
    if t0 > DUR - 0.5:
        break
    last = t0 >= END
    add(pad([hz(m) for m in ch[1:]], bar + 0.6 if not last else DUR - t0), t0, 0.22)
    if 3.4 <= t0 < END:
        for i, idx in enumerate(ARP):
            add(pluck(hz(ch[idx])), t0 + i * BEAT / 2, 0.20, pan=-0.3 + 0.2 * (i % 2))
    elif t0 < 3.4:
        add(pluck(hz(ch[0])), t0, 0.22)
        add(pluck(hz(ch[3])), t0 + BEAT * 2, 0.18)
    if 4 <= t0 < END:
        add(pluck(hz(ch[0] - 12), 2.5), t0, 0.35)
        add(kick(), t0, 0.55)
        add(kick(), t0 + 2.5 * BEAT, 0.35)
    if CLAP <= t0 < END:
        for k in (1, 3):
            add(clap(), t0 + k * BEAT, 0.45, pan=0.1)
        for k in range(8):
            add(hat(), t0 + k * BEAT / 2, 1.0 if k % 2 else 0.6, pan=0.35)
        add(kick(), t0 + 2 * BEAT, 0.4)
    if MEL <= t0 < END:
        # melodía original sobre la pentatónica
        r = np.random.default_rng(b * 13 + 1)
        notes = [ch[3] + 12 if ch[3] + 12 in PENTA else r.choice(PENTA)]
        rhythm = [1.5, 0.5, 1, 1] if b % 2 == 0 else [1, 0.5, 0.5, 2]
        tt = t0
        for j, d in enumerate(rhythm):
            m = notes[-1] if j == 0 else PENTA[int(np.clip(PENTA.index(notes[-1]) + r.choice([-2, -1, 1, 1, 2]), 0, len(PENTA) - 1))]
            notes.append(m)
            add(lead(hz(m), d * BEAT * 0.95), tt, 0.10, pan=0.15)
            tt += d * BEAT

# acorde final
add(pluck(hz(57), 4), END, 0.3)
add(pluck(hz(64), 4), END + 0.08, 0.25)
add(pluck(hz(69), 4), END + 0.16, 0.25)
add(pluck(hz(72), 4), END + 0.24, 0.25)

# reverb sencilla por convolución FFT
ir_len = int(1.4 * SR)
tir = np.arange(ir_len) / SR
for c in range(2):
    ir = np.random.default_rng(c + 3).standard_normal(ir_len) * np.exp(-tir * 4.0)
    ir[0] = 0
    n = N + ir_len
    nf = 1 << (n - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(out[c], nf) * np.fft.rfft(ir, nf), nf)[:N]
    wet /= np.max(np.abs(wet)) + 1e-9
    dry = out[c] / (np.max(np.abs(out[c])) + 1e-9)
    out[c] = dry * 0.8 + wet * 0.25

st = np.stack(out, 1)
t = np.arange(N) / SR
st *= np.minimum(1, t / 1.0)[:, None] * np.clip((DUR - t) / 3.0, 0, 1)[:, None]
st = np.tanh(st * 1.1)
st /= np.max(np.abs(st))
st *= 0.89
data = (st * 32767).astype(np.int16)
path = sys.argv[1] if len(sys.argv) > 1 else "musica.wav"
with wave.open(path, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(data.tobytes())
print("ok", path)
