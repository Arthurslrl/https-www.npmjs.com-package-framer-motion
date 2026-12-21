// FLEUR — dahlia, rayon ~1, au cœur duquel repose la goutte de rosée (monde suivant).
vec3 L; const float YB = -.13;      // le cœur est légèrement sous l'origine : la goutte y repose
const int NK = 7; float TE[NK];     // tangente de l'inclinaison de chaque rang
void initTE() { for (int k = 0; k < NK; k++) { float fk = float(k); TE[k] = tan(.02 + fk * .105 + fk * fk * .012) * .8; } }

// un rang de pétales en répétition angulaire ; x=distance, y=position radiale 0..1, z=travers, w=hasard
vec4 ring(vec3 p, float r, float a, int k) {
  float fk = float(k), n = floor(15. - fk * .8); float st = TAU / n;
  float len = 1.0 - fk * .108, r0 = .13 + .006 * fk; float te = TE[k];       // rangs intérieurs plus dressés
  float off = fk * 2.399; float s = (a + off) / st; vec4 best = vec4(9.);
  for (int j = 0; j < 2; j++) {
    float id = floor(s) + (j == 0 ? 0. : (fract(s) > .5 ? 1. : -1.)); float da = (s - id - .5) * st;
    float hz = h1(vec3(mod(id, n), fk, 3.));
    float x = r * cos(da), z = r * sin(da); float L1 = len * (.92 + .12 * hz);
    float u = (x - r0) / (L1 - r0); float uc = sat(u);
    float wd = .178 * len * (1. + .04 * fk) * pow(sin(PI * pow(uc * .955 + .03, .72)), .72);
    float y = YB - .035 + fk * .012 + (x - r0) * te + .055 * sin(uc * PI) * len - .05 * uc * uc * uc * len + (hz - .5) * .035 * uc;
    y += 1.9 * z * z * (1. - .45 * uc) + (j == 0 ? 0. : .010) * uc - .008 * smoothstep(.022, .0, abs(z));      // pétale en gouttière + nervure
    y += .0022 * sin(z * 210.) * smoothstep(.1, .5, uc);
    float sl = te + .15; float dy = abs(p.y - y) / sqrt(1. + sl * sl + 14. * z * z) - .005; float dx = max(abs(z) - wd, (x - L1)); dx = max(dx, r0 - x);
    float d = dx > 0. ? length(vec2(max(dy, 0.), dx)) : max(dy, dx);
    if (d < best.x) best = vec4(d, uc, z / max(wd, .01), hz + fk);
  }
  return best;
}
// cœur : fleurons rangés selon l'angle d'or
vec3 core(vec3 p, float r, float a) {
  float dome = YB + .055 - r * r * 1.6; const float GA = 2.39996323, SC = .0125;
  float d = 9., id = 0.; if (r > .24 || p.y > dome + .10) return vec3(max(r - .20, p.y - dome - .05), 0., 0.);
  float n0 = floor(r * r / (SC * SC));
  for (int i = -14; i <= 14; i++) {
    float n = n0 + float(i); if (n < 1. || n > 235.) continue;
    // on ne garde que les candidats proches en angle
    float an = n * GA; float da = mod(an - a + PI, TAU) - PI; float rn = SC * sqrt(n); if (abs(da) * rn > .034) continue;
    vec3 c = vec3(cos(an) * rn, YB + .05 - rn * rn * 1.6 + .018 * smoothstep(.02, .16, rn), sin(an) * rn);
    vec3 q = p - c; q.y *= .55; float e = length(q) - (.0098 + .004 * rn / .19); if (e < d) { d = e; id = n; }
  }
  float bs = p.y - dome + .01; bs = max(bs, r - .20); return vec3(min(d, bs), d < bs ? 1. : 0., id);
}
vec4 gHit; vec3 gCore;
float map(vec3 p) {
  float r = length(p.xz), a = atan(p.z, p.x); float d = 9.;
  for (int k = 0; k < NK; k++) { float far = r - (1.05 - float(k) * .1); if (far > .14) { d = min(d, far); continue; }
    float fk = float(k), y0 = YB - .035 + fk * .012, rr = r - .13 - .006 * fk, iq = 1. / sqrt(1. + (TE[k] + .15) * (TE[k] + .15));     // rejet rapide des rangs trop hauts ou trop bas
    float up = (p.y - y0 - rr * TE[k] - .16) * iq, dn = (y0 + rr * .84 * TE[k] - .09 - p.y) * iq; float cu = max(up, dn); if (cu > .14) { d = min(d, cu); continue; }
    vec4 h = ring(p, r, a, k); if (h.x < d) { d = h.x; gHit = h; } }
  gCore = core(p, r, a); if (gCore.x < d) { d = gCore.x; gHit = vec4(d, -1., gCore.y, gCore.z); }
  return d;
}
void main() {
  vec3 ro, rd; camera(ro, rd); L = uP0.xyz; float px = pix();
  float f = smoothstep(-4., -3.2, uZ); initTE();
  // dalle englobante
  vec2 b = sph(ro, rd, vec3(0., .02, 0.), 1.12); if (b.y < 0.) { O = vec4(0.); return; }
  float t = max(b.x, 0.), t1 = b.y; float ty0 = (.50 - ro.y) / rd.y, ty1 = (-.24 - ro.y) / rd.y; if (rd.y < 0.) { t = max(t, ty0); t1 = min(t1, ty1); }
  bool hit = false; float md = 9.;
  for (int i = 0; i < 96; i++) { float d = map(ro + rd * t); float e = px * t * .6; if (d < e) { hit = true; break; } md = min(md, d / (px * t)); t += max(d * .62, e); if (t > t1) break; }
  if (!hit) { O = vec4(0.); return; }
  vec3 p = ro + rd * t; map(p); vec4 h = gHit; float e = max(.0012, px * t);
  vec2 k = vec2(1., -1.); vec3 N = normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
  if (dot(N, rd) > 0.) N = -N;
  // ombre + occlusion
  float sh = 1., s = .02; for (int i = 0; i < 14; i++) { float d = map(p + N * .006 + L * s); sh = min(sh, 7. * d / s); if (sh < .02) break; s += clamp(d, .02, .12); if (s > .9) break; } sh = sat(sh);
  float ao = 0.; for (int i = 1; i <= 4; i++) { float q = .035 * float(i); ao += (q - map(p + N * q)) / exp2(float(i)); } ao = sat(1. - ao * 9.);
  vec3 sunC = vec3(2.3, 2.05, 1.70), amb = vec3(.30, .34, .46); float nl = dot(N, L);
  vec3 col;
  if (h.y >= 0.) {
    float fk = floor(h.w), hz = fract(h.w), u = h.y, v = h.z;
    vec3 A = mix(vec3(1., .62, .14), vec3(1., .13, .22), smoothstep(.0, .30, u)); A = mix(A, vec3(.86, .035, .30), smoothstep(.25, .8, u)); A = mix(A, vec3(1., .50, .66), smoothstep(.72, 1.02, u + .12 * abs(v)) * .75);
    float ve = sin(v * 26. + sin(u * 9. + hz * 9.) * .7) * .5 + .5; A *= .86 + .16 * ve; A *= mix(.72, 1., smoothstep(0., .14, abs(v))); A *= .88 + .24 * hz;
    float tr = sat(-nl) * .65 + .35 * pow(sat(dot(rd, L) * .5 + .5), 2.);      // lumière traversant le pétale
    col = A * (sunC * (sat(nl) * .85 * sh + .10 * sh) + amb * ao * (.55 + .45 * N.y)) + A * A * sunC * tr * (.25 + .55 * sh) * mix(.4, 1., ao) + A * vec3(.5, .08, .12) * ao * .35;
    vec3 H = normalize(L - rd); col += vec3(1., .85, .85) * pow(sat(dot(N, H)), 28.) * .16 * sh + vec3(1., .75, .8) * pow(1. - sat(-dot(N, rd)), 4.) * .16 * ao;
    col *= mix(.45, 1., ao);
  } else {
    vec3 A = h.z > .5 ? mix(vec3(1., .74, .12), vec3(1., .38, .04), smoothstep(20., 200., h.w)) : vec3(.35, .09, .02); A *= .8 + .4 * fract(h.w * .618);
    col = A * (sunC * sat(nl) * .8 * sh + amb * ao + vec3(.35, .16, .03) * ao); vec3 H = normalize(L - rd); col += pow(sat(dot(N, H)), 40.) * .35 * sh; col *= mix(.35, 1., ao);
  }
  O = vec4(col * f, f);
}
