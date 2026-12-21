"""Bande-son synthétisée, bouclée au sample près : tout est mixé « en anneau » (modulo la durée)."""
import sys
import numpy as np
from render import DURATION, LOGS, RATE, START, TOTAL, Z0
import wave

SR = 48000
N = int(round(DURATION * SR)); T = N / SR; t = np.arange(N) / SR
rng = np.random.default_rng(7)
at = lambda i, z=0.0: ((START[i % 10] + z - Z0) / RATE) % T          # instant vidéo où le monde i est au zoom z
mix = np.zeros((2, N)); wet = np.zeros((2, N))


def add(bus, sig, when, gain=1.0, pan=0.0):
    """Ajoute un évènement (mono ou stéréo) en repliant ce qui dépasse sur le début."""
    s = np.atleast_2d(sig); s = np.repeat(s, 2, 0) if s.shape[0] == 1 else s
    g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])[:, None] * gain * 1.414
    idx = (int(when * SR) + np.arange(s.shape[1])) % N
    for c in (0, 1): np.add.at(bus[c], idx, s[c] * g[c])


def band(x, lo, hi, soft=.35):
    """Filtre passe-bande circulaire (FFT) à flancs doux."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9
    g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)); return np.fft.irfft(X * g, len(x))


def ringenv(center, width, power=2.0):
    """Cloche centrée sur un instant, périodique sur la boucle."""
    d = (t - center + T / 2) % T - T / 2; return np.exp(-np.abs(d / width) ** power)


noise = rng.standard_normal((2, N))

# 1. Glissando de Shepard-Risset : 4 octaves descendues sur la boucle, sans jamais arriver en bas
OCT = 4; x = np.zeros((2, N))
for c, det in enumerate((-.0011, .0011)):
    start = {}
    for k in (9, 5, 1, 7, 3, 8, 4, 0, 6, 2):                          # la composante k finit là où k-4 commence : on chaîne les phases
        raw = k - OCT * t / T; pos = raw % 10; f = 27.5 * 2.0 ** pos * (1 + det)
        start.setdefault(k, 0.0); ph = start[k] + np.concatenate([[0], np.cumsum(f)[:-1]]) / SR; end = ph[-1] + f[-1] / SR; nxt = (k - OCT) % 10
        if nxt in start: ph += np.where(raw < 0, start[nxt] - end, 0)  # saut de phase placé là où la composante est muette
        else: start[nxt] = end
        a = np.exp(-((pos - 3.6) / 1.75) ** 2) * np.clip(pos / .4, 0, 1) * np.clip((10 - pos) / .4, 0, 1); p2 = 2 * np.pi * ph
        x[c] += a * (np.sin(p2) + .28 * np.sin(2 * p2) + .10 * np.sin(3 * p2))
breathe = .75 + .25 * np.sin(2 * np.pi * 5 * t / T - 1)
swell = .55 + .75 * sum(ringenv(at(i, -.55), 1.0) for i in range(10))      # tout enfle avant chaque passage
mix += .026 * x * breathe * swell; wet += .026 * x * swell

# 2. Nappes : un accord par monde, progression circulaire
A = 440.0; nt = lambda m: A * 2 ** ((m - 69) / 12)
CH = [(45, 52, 59, 60, 64), (41, 48, 55, 57, 64), (48, 55, 59, 62, 64), (43, 50, 57, 59, 66), (50, 57, 61, 64, 66),
      (47, 54, 57, 62, 64), (52, 55, 59, 62, 66), (48, 52, 59, 62, 67), (45, 52, 57, 60, 67), (40, 47, 54, 55, 62)]
for i, ch in enumerate(CH):
    a0 = at(i, -1.4); ln = LOGS[i] / RATE + 3.2; n = int(ln * SR); tt = np.arange(n) / SR
    e = np.clip(tt / 1.6, 0, 1) ** 1.5 * np.clip((ln - tt) / 1.9, 0, 1) ** 1.5; s = np.zeros((2, n))
    for m in ch:
        for v in range(4):
            f = nt(m) * (1 + rng.uniform(-.0022, .0022)); ph = rng.uniform(0, 1); pan = rng.uniform(-.8, .8)
            o = sum(np.sin(2 * np.pi * h * (f * tt + ph) + .4 * np.sin(2 * np.pi * .13 * tt + v)) / h ** 1.75 for h in range(1, 7) if h * f < 9000)
            s[0] += o * (1 - pan) * .5; s[1] += o * (1 + pan) * .5
    add(mix, s * e, a0, .0105 if m < 90 else 0); add(wet, s * e, a0, .012)
    b = np.sin(2 * np.pi * nt(ch[0] - 12) * tt) + .3 * np.sin(2 * np.pi * nt(ch[0]) * tt); add(mix, b * e, a0, .062)

# 3. Passage d'un monde à l'autre : souffle montant puis impact grave
for i in range(10):
    c = at(i, -.35); air = np.stack([band(noise[k], 260 + 40 * i, 2600, .5) for k in (0, 1)])
    rise = ringenv(c - .55, .75, 2.2); mix += .034 * air * rise; wet += .03 * air * rise
    tt = np.arange(int(2.6 * SR)) / SR; f = 34 + 46 * np.exp(-tt * 7); hit = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2.1) * np.clip(tt / .006, 0, 1)
    add(mix, hit, c, .17); add(wet, hit, c, .05)

def bell(f, dur=2.4, br=1.0):
    tt = np.arange(int(dur * SR)) / SR
    return sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * d) for r, a, d in ((1, 1, 2.2), (2.01, .45 * br, 3.4), (2.99, .22 * br, 5), (5.4, .10 * br, 9))) * np.clip(tt / .003, 0, 1)

# 4. Couleur propre à chaque monde
for k in range(34):                                                    # galaxie : poussière d'étoiles
    add(wet, bell(nt(rng.choice([76, 79, 81, 83, 86, 88, 91])), 1.8), (at(0) + rng.uniform(-2.2, 3.4)) % T, .012 * rng.uniform(.4, 1), rng.uniform(-.9, .9))
rumble = np.stack([band(noise[k], 28, 110, .3) for k in (0, 1)]); mix += .20 * rumble * ringenv(at(1, .7), 1.5)      # l'étoile et la géante qui frôle
wind = np.stack([band(noise[k], 380, 1500, .3) for k in (0, 1)]) * (.6 + .4 * np.sin(2 * np.pi * 13 * t / T)); mix += .040 * wind * ringenv(at(3, .7), 1.7)
surf = np.stack([band(noise[k], 500, 6500, .6) for k in (0, 1)]) * (np.sin(np.pi * 9 * t / T) ** 4)[None]; mix += .045 * surf * ringenv(at(3, 1.2), 2.0)
for k in range(26):                                                    # prairie et fleur : oiseaux
    b0 = (at(4, .9) + rng.normal(0, 1.7)) % T; f0 = rng.uniform(2500, 4300)
    for j in range(rng.integers(2, 6)):
        tt = np.arange(int(rng.uniform(.05, .11) * SR)) / SR; q = tt / tt[-1]; f = f0 * (1 + rng.uniform(-.22, .3) * q + .05 * np.sin(q * 25)); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * q) ** 1.5
        add(mix, s, b0 + j * .105, .010, np.sin(k * 2.1) * .8); add(wet, s, b0 + j * .105, .013, np.sin(k * 2.1) * .8)
tt = np.arange(int(.5 * SR)) / SR; plop = np.sin(2 * np.pi * np.cumsum(380 + 900 * np.clip(tt / .10, 0, 1) ** 2) / SR) * np.exp(-tt * 15) * np.clip(tt / .004, 0, 1)
add(mix, plop, at(6, 1.25), .16); add(wet, plop, at(6, 1.25), .16)     # on perce la goutte
under = np.stack([band(noise[k], 60, 420, .3) for k in (0, 1)]) * (.7 + .3 * np.sin(2 * np.pi * 21 * t / T)); mix += .10 * under * ringenv(at(7, -.6), 2.6, 3)
for k in range(46):                                                    # bulles
    tt = np.arange(int(rng.uniform(.05, .16) * SR)) / SR; f0 = rng.uniform(420, 1500); s = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2.4 * tt)) / SR) * np.exp(-tt * 26) * np.clip(tt / .003, 0, 1)
    p = rng.uniform(-.9, .9); w0 = (at(7, -.4) + rng.normal(0, 1.7)) % T; add(mix, s, w0, .020, p); add(wet, s, w0, .024, p)
for k in range(9):                                                     # cellule : pulsation
    for d, g in ((0, 1), (.21, .65)):
        tt = np.arange(int(.35 * SR)) / SR; s = np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-tt * 30)) / SR) * np.exp(-tt * 13) * np.clip(tt / .005, 0, 1); add(mix, s, at(7, .1) + k * .62 + d, .15 * g * np.exp(-((k - 3.5) / 3.2) ** 2))
arp = [69, 72, 76, 79, 83, 79, 76, 72]
for k in range(44):                                                    # ADN : arpège en hélice
    w0 = at(8, -1.5) + k * .125; g = np.exp(-((k - 20) / 14) ** 2); s = bell(nt(arp[k % 8] + (12 if (k // 8) % 2 else 0)), 1.1, .7); p = np.sin(k * .6) * .85
    add(mix, s, w0, .015 * g, p); add(wet, s, w0, .022 * g, p)
el = ringenv(at(9, .7), 2.3, 3); am = .5 + .5 * np.sin(2 * np.pi * round(9 * T) / T * t)   # atome : électrons en orbite
bz = sum(np.sin(2 * np.pi * round(f * T) / T * t + p) / (j + 1) for j, (f, p) in enumerate(((165, 0), (247, 1), (331, 2), (662, 3), (993, 1))))
pn = np.sin(2 * np.pi * round(1.35 * T) / T * t); mix += .017 * np.stack([(1 - pn), (1 + pn)]) * bz * am * el; wet += .012 * np.stack([(1 + pn), (1 - pn)]) * bz * am * el

# 5. Réverbération circulaire, équilibre, saturation douce
L = int(4.2 * SR); tt = np.arange(L) / SR; ir = rng.standard_normal((2, L)) * np.exp(-tt * 1.55) * np.clip(tt / .02, 0, 1)
ir = np.stack([band(ir[k], 180, 5200, .5) for k in (0, 1)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
rev = np.stack([np.fft.irfft(np.fft.rfft(wet[c]) * np.fft.rfft(ir[c], N), N) for c in (0, 1)])
out = mix + .85 * rev; out = np.stack([band(out[c], 24, 15000, .3) for c in (0, 1)])
out /= np.percentile(np.abs(out), 99.9); out = np.tanh(out * .80) * .74
print(f"durée {T:.3f}s  crête {np.abs(out).max():.2f}  rms {20*np.log10(np.sqrt((out**2).mean())):.1f} dBFS  saut de boucle {np.abs(out[:,0]-out[:,-1]).max():.4f}  pas max {np.abs(np.diff(out)).max():.4f}")
with wave.open(sys.argv[1], "wb") as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out.T * 32767).astype("<i2").tobytes())
