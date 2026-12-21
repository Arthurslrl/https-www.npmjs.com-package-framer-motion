// CELLULE — sphère translucide de rayon 1, organites, noyau visé au centre.
vec3 L;
float cap(vec3 p, vec3 a, float h, float r) { float x = clamp(dot(p, a), -h, h); return length(p - a * x) - r; }
const int NM = 16;
vec3 mc(int i) { float k = float(i) + .5; float y = 1. - 2. * k / float(NM), a = k * 2.39996; float s = sqrt(1. - y * y); return vec3(cos(a) * s, y, sin(a) * s) * (.66 + .13 * h1(vec2(float(i), 4.))); }
vec3 ma(int i) { return normalize(h3(vec2(float(i), 8.)) - .5); }
vec4 MC[NM]; vec3 MA[NM];                     // calculés une fois par pixel, pas à chaque pas
void initMito() { for (int i = 0; i < NM; i++) { MC[i] = vec4(mc(i) + .008 * sin(uT * .8 + vec3(0., 2., 4.) + float(i)), .055 + .045 * h1(vec2(float(i), 5.))); MA[i] = ma(i); } }
// x=distance, y=matière, z=paramètre
vec3 map(vec3 p) {
  vec3 r = vec3(9., 0., 0.); float R = length(p);
  // réticulum : feuillets autour du noyau
  if (R < .62) { float w = (vn(p * 7. + 3.) - .5) * .09; float gap = vn(p * 6.2 + 20.) - .43 + smoothstep(1.45, 2.0, uZ) * .5; for (int i = 0; i < 4; i++) { float d = abs(R - .405 - .043 * float(i) + w) - .0065; d = max(d, (gap + .035 * float(i)) * .22); d *= .75; if (d < r.x) r = vec3(d, 1., float(i)); } }
  // mitochondries
  for (int i = 0; i < NM; i++) { vec3 q = p - MC[i].xyz; if (dot(q, q) < .06) { vec3 a = MA[i]; float hh = MC[i].w; q += .22 * cross(a, vec3(0., 1., 0.)) * (dot(q, a) * dot(q, a)) * 8.; float d = cap(q, a, hh, .042); if (d < r.x) r = vec3(d, 2., dot(q, a)); } else r.x = min(r.x, length(q) - .15); }
  // vésicules
  float Rs = max(.57 - R, R - .93); if (Rs > .0) r.x = min(r.x, Rs + .02); else { vec3 g = p * 7.5, id = floor(g), fr = g - id; vec3 bd = min(fr, 1. - fr); float d = min(bd.x, min(bd.y, bd.z)) / 7.5 + .006 + 1.6 * pix() * uD; float y = 0., z = 0.; vec3 h = h3(id + 50.);
    if (h.z > .62) { float rr = .08 + .16 * h.x; vec3 c = id + .5 + (h3(id + 90.) - .5) * (.92 - 2. * rr); float cr = length(c) / 7.5; if (cr > .60 && cr < .90) { float e = (length(g - c) - rr) / 7.5; if (e < d) { d = e; y = 3.; z = h.y; } } }
    if (d < r.x) r = vec3(d, y, z); }
  // Golgi : saccules empilées
  { vec3 q = p - vec3(-.30, .30, .46); q.xy *= rot(.7); q.yz *= rot(.5); for (int i = 0; i < 5; i++) { vec3 k = q; k.y -= .030 * float(i) - .06 + dot(q.xz, q.xz) * 2.2; float w = .150 - .018 * abs(float(i) - 2.); float d = length(vec2(max(length(k.xz * vec2(1., 1.7)) - w, 0.), k.y)) - .0095; d *= .7; if (d < r.x) r = vec3(d, 4., float(i)); } }
  return r;
}
vec3 bgc(vec3 rd) { return mix(vec3(.006, .022, .060), vec3(.035, .19, .27), pow(rd.y * .5 + .5, 1.4)) + vec3(1., .42, .35) * pow(sat(dot(rd, L)), 3.) * .30; }
void main() {
  vec3 ro, rd; camera(ro, rd); L = uP0.xyz; float px = pix(); float f = smoothstep(-2.5, -1.4, uZ);
  vec2 h = sph(ro, rd, vec3(0.), 1.); bool ins = uD < 1.; float dc = length(ro - dot(ro, rd) * rd);
  float cov = ins ? 1. : smoothstep(1. + px * uD, 1. - px * uD, dc); if (!ins && h.y < 0.) cov = 0.;
  if (cov <= 0.) { float g = exp(-(dc - 1.) * 9.) * .18; O = vec4(vec3(.35, .9, .85) * g * f, 0.); return; }
  initMito();
  float t = max(h.x, 0.), t1 = h.y; vec3 bg = bgc(rd); vec3 col = bg; float tn = 9.;
  // noyau
  const float RN = .34; vec2 n = sph(ro, rd, vec3(0.), RN);
  bool hit = false, free = false; vec3 m; float tm = t; float gl = 0.;
  for (int i = 0; i < 110; i++) { m = map(ro + rd * tm); if (m.x > px * tm * .7 + 1e-4) free = true; else if (free) { hit = true; break; } gl += .0016 / (.012 + m.x) * step(1.5, m.y) * step(m.y, 2.5); tm += max(abs(m.x) * .8, px * tm + 2e-4); if (tm > t1) break; }
  if (hit) {
    vec3 p = ro + rd * tm; float e = max(.0010, px * tm); vec2 k = vec2(1., -1.); vec3 N = normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x + 1e-7);
    float ao = sat(.35 + .65 * map(p + N * .05).x / .05); float nl = dot(N, L), fr = pow(1. - sat(-dot(N, rd)), 2.5); vec3 A;
    if (m.y < 1.5) A = mix(vec3(.20, .36, .95), vec3(.55, .30, .98), m.z / 3.) * (.65 + .6 * smoothstep(.55, .8, vn(p * 130.)) * smoothstep(1.7, 1.2, uZ));
    else if (m.y < 2.5) { float s = sin(m.z * 190. + sin(p.y * 60.) * 1.3) * .5 + .5; A = mix(vec3(1., .20, .07), vec3(1., .62, .20), pow(s, 2.)); }
    else if (m.y < 3.5) A = m.z < .4 ? vec3(.06, .72, .74) : m.z < .62 ? vec3(1., .52, .08) : vec3(.96, .20, .48);
    else A = mix(vec3(1., .42, .62), vec3(1., .72, .45), m.z / 4.);
    vec3 H = normalize(L - rd); vec3 c = (m.y > 2.5 && m.y < 3.5 ? A * mix(.62, 1.3, fr) : A) * (vec3(1.65, 1.45, 1.25) * (sat(nl * .7 + .3)) * mix(.5, 1., ao) + vec3(.16, .26, .36) * ao) + A * A * .16 + mix(A, vec3(.8, 1., 1.), .45) * fr * .70 + pow(sat(dot(N, H)), 50.) * .55;
    float dd = tm - max(h.x, 0.); c = mix(bg, c, exp(-dd * .50)); float nr = ins ? smoothstep(.015, .11, tm) : 1.; if (m.y > 2.5 && m.y < 3.5) nr *= .72 + .28 * fr; col = mix(col, c, nr); tn = nr > .5 ? tm : 9.;
  }
  col += vec3(1., .35, .12) * min(gl, 1.2) * .22;
  // enveloppe nucléaire, pores, chromatine
  if (n.y > 0.) for (int s = 1; s >= 0; s--) { float tt = s == 0 ? n.x : n.y; if (tt < 0. || tt > tn) continue; vec3 q = (ro + rd * tt) / RN; vec3 Nn = q; float nv = abs(dot(Nn, rd)), fr = pow(1. - nv, 2.);
    vec3 an = abs(q); vec3 mm = an.x > an.y && an.x > an.z ? q.xyz : an.y > an.z ? q.yzx : q.zxy; vec2 g = mm.yz / abs(mm.x) * 7.; vec2 id = floor(g); vec3 hh = h3(vec3(id, sign(mm.x) * 2.)); float dp = length(g - id - .35 - .3 * hh.xy); float pore = smoothstep(.20, .13, dp), ring = smoothstep(.07, .02, abs(dp - .23));
    float near = ins ? smoothstep(.02, .20, tt) : 1.;
    if (s == 1) { vec3 ic = mix(vec3(.035, .02, .15), vec3(.30, .12, .62), pow(1. - nv, 1.)); float ch = pow(1. - abs(2. * fbm(q * 3.2 + 7., 4) - 1.), 6.); ic += vec3(.45, .30, 1.) * ch * .55; col = mix(col, ic, n.x > 0. || uD < RN ? .94 : .94); }
    vec3 c = mix(vec3(.30, .14, .74), vec3(.80, .52, 1.), fr) * (.45 + .8 * sat(dot(Nn, L) * (s == 0 ? 1. : -1.) * .5 + .5)) + vec3(.9, .6, 1.) * ring * .55; float a = (s == 0 ? .30 : .20) + .6 * fr; a = mix(a, .85, ring * .8); a *= 1. - pore * .85;
    if (s == 0) a *= mix(1., .35, smoothstep(1.4, 2.4, uZ)); col = mix(col, c, sat(a) * near); }
  // cytosquelette et poussière lumineuse
  { vec3 pt = vec3(0.); for (int i = 0; i < 4; i++) { float tt = max(h.x, 0.) + .10 + .22 * float(i); if (tt > min(tn, t1)) continue; vec3 p = ro + rd * tt; float sc = 16.; vec3 ig = floor(p * sc); vec3 hh = h3(ig + float(i) * 5.); vec3 c = (ig + .25 + .5 * hh) / sc; float dd; float q = ptpx(ro, rd, c, dd) * px * dd; float bl = .0016 + .003 * abs(tt - uD * .8); if (length(c) < .36) continue; if (q >= 0.) pt += mix(vec3(1., .8, .55), vec3(.5, 1., .95), hh.z) * smoothstep(bl, bl * .3, q) * .35 * hh.y; } col += pt; }
  // membrane
  if (!ins) {
    vec3 N = normalize(ro + rd * h.x); vec3 b = vec3(vn(N * 9. + uT * .1), vn(N * 9. + 30.), vn(N * 9. + 60.)) - .5; N = normalize(N + b * .16); float nv = sat(-dot(N, rd)), fr = pow(1. - nv, 2.4);
    vec3 R = reflect(rd, N); float k = smoothstep(1.5, .7, uZ); float gr = vn(N * 48.);
    vec3 mc_ = mix(vec3(.10, .62, .62), vec3(.55, 1., .88), fr) * (.55 + .7 * sat(dot(N, L) * .6 + .4)); col = mix(col, mc_, sat(.05 + .10 * gr + fr * .82) * k); col += vec3(1.) * (pow(sat(dot(R, L)), 60.) * .75 + pow(sat(dot(N, normalize(L - rd))), 9.) * .10) * k;
  }
  O = vec4(col, 1.) * cov * f;
}
