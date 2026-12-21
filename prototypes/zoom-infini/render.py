"""Moteur du zoom infini : chaque « monde » est un shader, emboîté à l'échelle dans le précédent.

Tout ce qui bouge dépend du temps LOCAL de chaque monde : la dernière image se
raccorde donc exactement à la première (boucle parfaite, sans fondu).
"""
import argparse, math, os, subprocess, sys, time
import numpy as np
import moderngl

HERE = os.path.dirname(os.path.abspath(__file__))
FOC, DIST, RATE = 1.8, 4.0, 0.75          # focale, distance de cadrage, vitesse de zoom (log/s)

# nom du shader, rapport d'échelle avec le monde suivant, début et fin d'activité (log-zoom local)
WORLDS = [
    ("00_galaxie", 30, -4.2, 0.35),
    ("01_systeme", 26, -4.4, 1.5),
    ("02_planete", 24, -4.3, 0.85),
    ("03_ile",     24, -4.0, 0.75),
    ("04_prairie", 12, -2.1, 2.7),
    ("05_fleur",   14, -4.0, 1.4),
    ("06_goutte",  14, -4.0, 1.4),
    ("07_cellule", 22, -2.5, -0.5),
    ("08_adn",     16, -2.1, 0.85),
    ("09_atome",   31, -4.0, 0.75),
]
LOGS = [math.log(w[1]) for w in WORLDS]
START = [sum(LOGS[:i]) for i in range(len(LOGS))]
TOTAL = sum(LOGS)
DURATION = TOTAL / RATE
Z0 = 0.70                                   # la vidéo s'ouvre sur la galaxie plein cadre


# profondeur de champ : quand le monde i arrive entre a et b, tout ce qui est derrière se floute (niveau m)
DOF = {5: (-1.2, .8, 3.4), 6: (-.6, 1.2, 3.6), 8: (-1.0, 1.0, 3.2), 9: (-1.0, .8, 3.6)}


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)


def norm(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v)


SUN = norm((.62, .50, .52))


def cam(Z):
    """Base caméra (droite, haut, avant), périodique sur la boucle : un tour complet en orbite."""
    u = 2 * math.pi * (Z / TOTAL)
    az = u - 0.55
    el = math.radians(47 + 9 * math.sin(u - 1.2))
    d = np.array([math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az)])
    f = -d; r = norm(np.cross(f, (0, 1, 0))); up = np.cross(r, f)
    a = math.radians(7) * math.sin(u * 2)
    r2 = r * math.cos(a) + up * math.sin(a); u2 = -r * math.sin(a) + up * math.cos(a)
    return r2, u2, f


def world_params(i):
    if i == 1:
        r, u, f = cam(START[1] + 1.45)
        g = -f * .86 + r * .40 - u * .11
        return (*SUN, 0), (*g, .135)
    if i == 2:                                      # une lune croise la caméra avant l'arrivée
        r, u, f = cam(START[2] - .55); return (*SUN, 0), (*(-f * 5.2 - r * 1.05 + u * .42), .27)
    if i == 8:                                      # hélice en diagonale de l'écran, brin visé face caméra
        r, u, f = cam(START[8] + .6)
        ax = norm(r * .80 + u * .52 + f * .30); rad = norm(-f - ax * np.dot(-f, ax) + .35 * u)
        rad = norm(rad - ax * np.dot(rad, ax)); return (*ax, 0), (*rad, 0)
    if i == 9:                                      # noyau : le nucléon visé est devant les autres
        r, u, f = cam(START[9] + 1.8); return (*(-f), 0), (*r, 0)
    return (*SUN, 0), (0, 0, 0, 0)


class Engine:
    def __init__(self, w, h, taa=False):
        self.w, self.h, self.taa, self.primed = w, h, taa, False
        self.ctx = c = moderngl.create_context(standalone=True, backend="egl")
        self.vbo = c.buffer(np.array([-1, -1, 3, -1, -1, 3], "f4").tobytes())
        vs = "#version 450\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
        common = open(f"{HERE}/shaders/common.glsl").read()
        self.progs = {}
        for i, (name, *_r) in enumerate(WORLDS):
            path = f"{HERE}/shaders/{name}.glsl"
            if not os.path.exists(path): continue
            p = c.program(vertex_shader=vs, fragment_shader=common + "#line 1\n" + open(path).read())
            self.progs[i] = (p, c.simple_vertex_array(p, self.vbo, "p"))
        post = open(f"{HERE}/shaders/post.glsl").read()
        self.post = {}
        for k in ("DOWN", "BLUR", "DEFOCUS", "TAA", "FINAL"):
            p = c.program(vertex_shader=vs, fragment_shader=post.replace("#version 450", f"#version 450\n#define {k}"))
            self.post[k] = (p, c.simple_vertex_array(p, self.vbo, "p"))
        def tex(w, h, comp=4, dt="f2"):
            t = c.texture((w, h), comp, dtype=dt); t.repeat_x = t.repeat_y = False
            t.filter = (moderngl.LINEAR, moderngl.LINEAR); return t, c.framebuffer([t])
        self.hdr, self.fhdr = tex(w, h)
        self.tmp, self.ftmp = tex(w, h); self.hist, self.fhist = tex(w, h)
        self.mips = []
        mw, mh = w, h
        for _ in range(6):
            mw, mh = max(mw // 2, 2), max(mh // 2, 2)
            self.mips.append((tex(mw, mh), tex(mw, mh)))
        self.out = c.framebuffer([c.texture((w, h), 3)])

    @staticmethod
    def _set(p, **kw):
        for k, v in kw.items():
            if k in p: p[k].value = v

    def frame(self, Z, seed=0, only=None, stats=None):
        c = self.ctx; Z = Z % TOTAL
        self.fhdr.use(); self.fhdr.clear(0, 0, 0, 0)
        c.enable(moderngl.BLEND); c.blend_equation = moderngl.FUNC_ADD
        act = []
        for i, (name, s, za, zb) in enumerate(WORLDS):
            if i not in self.progs or (only is not None and i not in only): continue
            for k in (-1, 0, 1):
                z = Z - START[i] - k * TOTAL
                if za < z < LOGS[i] + zb: act.append((k * len(WORLDS) + i, i, z))
        act.sort()
        r, u, f = cam(Z)
        basis = tuple(np.concatenate([r, u, f]).tolist())
        jit = [(-.125, -.375), (.375, -.125), (.125, .375), (-.375, .125)][seed % 4] if self.taa else (0, 0)
        if act:
            for _, i, z in act:
                p, va = self.progs[i]; d = DIST * math.exp(-z); p0, p1 = world_params(i)
                rad = (6 if i == 2 else 2.6) * FOC * self.h / 2 / max(d, 1e-6)
                if z < -1.7:
                    x0, y0 = max(int(self.w / 2 - rad - 6), 0), max(int(self.h / 2 - rad - 6), 0)
                    c.scissor = (x0, y0, self.w - 2 * x0, self.h - 2 * y0)
                else: c.scissor = None
                self._set(p, uRes=(self.w, self.h), uJit=jit, uD=d, uZ=z, uT=z / RATE, uSeed=float(seed % 997), uCam=basis, uP0=p0, uP1=p1)
                c.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
                if i in DOF:
                    a, b, m = DOF[i]; l = m * smooth(a, b, z)
                    if l > .02: self.defocus(l + math.log2(self.h / 1080) if l > 1 else l); self.fhdr.use(); c.enable(moderngl.BLEND)
                t0 = time.time(); va.render()
                if stats is not None: c.finish(); stats[i] = stats.get(i, 0) + time.time() - t0
        c.scissor = None; c.disable(moderngl.BLEND)

    @staticmethod
    def blur_amount(Z):
        """Un ciel à l'infini ne défile pas quand on avance : on y coupe presque le flou de zoom."""
        Z = Z % TOTAL
        return 1 - .85 * smooth(START[1] - 1.2, START[1] - .2, Z) * (1 - smooth(START[2] + 1.6, START[2] + 2.4, Z))

    def pyramid(self, src):
        p, va = self.post["DOWN"]
        for (t, fb), _ in self.mips:
            fb.use(); src.use(0); self._set(p, uTex=0, uPx=(1 / src.width, 1 / src.height)); va.render(); src = t
        p, va = self.post["BLUR"]
        for (t, fb), (t2, fb2) in self.mips:
            fb2.use(); t.use(0); self._set(p, uTex=0, uDir=(1 / t.width, 0)); va.render()
            fb.use(); t2.use(0); self._set(p, uTex=0, uDir=(0, 1 / t.height)); va.render()

    def defocus(self, lod):
        c = self.ctx; sc = c.scissor; c.scissor = None; c.disable(moderngl.BLEND)
        self.pyramid(self.hdr)
        p, va = self.post["DEFOCUS"]; self.ftmp.use(); self.hdr.use(0)
        for k, ((t, _), _b) in enumerate(self.mips[:5]): t.use(k + 1); self._set(p, **{f"uB{k}": k + 1})
        self._set(p, uTex=0, uRes=(self.w, self.h), uLod=max(lod, 0)); va.render()
        c.copy_framebuffer(self.fhdr, self.ftmp); c.scissor = sc

    def shoot(self, Z, seed=0, fps=30, only=None, stats=None):
        self.frame(Z, seed, only, stats)
        c = self.ctx
        if self.taa:                                # anticrénelage temporel : image précédente reprojetée par le zoom
            if self.primed:
                p, va = self.post["TAA"]; self.ftmp.use(); self.hdr.use(0); self.hist.use(1)
                self._set(p, uTex=0, uB0=1, uRes=(self.w, self.h), uZoom=math.exp(-RATE / fps * self.blur_amount(Z))); va.render()
                c.copy_framebuffer(self.fhdr, self.ftmp)
            c.copy_framebuffer(self.fhist, self.fhdr); self.primed = True
        self.pyramid(self.hdr)
        p, va = self.post["FINAL"]
        self.out.use(); self.hdr.use(0)
        for k, ((t, _), _b) in enumerate(self.mips): t.use(k + 1); self._set(p, **{f"uB{k}": k + 1})
        self._set(p, uTex=0, uRes=(self.w, self.h), uZoom=RATE / fps * .5 * self.blur_amount(Z), uSeed=float(seed % 997)); va.render()
        a = np.frombuffer(self.out.read(components=3, alignment=1), "u1").reshape(self.h, self.w, 3)[::-1]
        return a


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("-W", type=int, default=1920); ap.add_argument("-H", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--sheet", help="planche de contrôle PNG"); ap.add_argument("--zs", help="log-zooms, ou monde:zlocal")
    ap.add_argument("--cols", type=int, default=3); ap.add_argument("--only")
    ap.add_argument("--range", help="début:fin en images"); ap.add_argument("--out"); ap.add_argument("--crf", type=int, default=12)
    a = ap.parse_args()
    e = Engine(a.W, a.H, taa=not a.sheet)
    only = [int(x) for x in a.only.split(",")] if a.only else None
    if a.sheet:
        from PIL import Image
        ims = []
        for tok in a.zs.split(","):
            if ":" in tok: i, z = tok.split(":"); Z = START[int(i)] + float(z)
            else: Z = float(tok)
            st = {}; t = time.time(); ims.append(e.shoot(Z, 1, only=only, stats=st))
            print(tok, f"{time.time()-t:.2f}s", {WORLDS[k][0]: round(v, 2) for k, v in st.items()}, flush=True)
        rows = [np.concatenate(ims[i:i + a.cols] + [np.zeros_like(ims[0])] * (a.cols - len(ims[i:i + a.cols])), 1) for i in range(0, len(ims), a.cols)]
        Image.fromarray(np.concatenate(rows, 0)).save(a.sheet); return
    n = round(DURATION * a.fps); s, f = (int(x) for x in a.range.split(":")) if a.range else (0, n)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{a.W}x{a.H}", "-r", str(a.fps),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf), "-pix_fmt", "yuv420p", a.out], stdin=subprocess.PIPE)
    t = time.time()
    for k in range(s - 4, s): e.shoot(Z0 + TOTAL * k / n, k, a.fps)          # amorce l'historique
    for k in range(s, f):
        ff.stdin.write(e.shoot(Z0 + TOTAL * k / n, k, a.fps).tobytes())
        if k % 10 == 0: print(k, n, f"{(time.time()-t)/(k-s+1):.2f}s/img", flush=True)
    ff.stdin.close(); ff.wait()


if __name__ == "__main__":
    main()
