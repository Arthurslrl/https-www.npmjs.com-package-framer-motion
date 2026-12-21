// ADN — double hélice moléculaire. uP0.xyz = axe, uP1.xyz = direction radiale du brin visé.
vec3 AX, U, V; const float HR = 1.0, DX = .34, DA = .598;   // rayon, montée et rotation par paire de bases
vec3 L;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec3 baseCol(float t) { return t < .25 ? vec3(.10, .75, .95) : t < .5 ? vec3(1., .28, .42) : t < .75 ? vec3(.30, .92, .45) : vec3(1., .72, .12); }
// distance + couleur mélangée
vec4 map(vec3 p) {
  p += U * HR;                                     // l'axe passe à -U*HR ; l'atome visé est à l'origine
  float x = dot(p, AX); vec2 q = vec2(dot(p, U), dot(p, V)); float rr = length(q);
  if (rr > 1.7) return vec4(rr - 1.45, vec3(0.));
  float n0 = floor(x / DX + .5); float d = 9.; vec3 c = vec3(0.); float ws = 0.;
  for (int j = -1; j <= 1; j++) {
    float n = n0 + float(j); vec3 h = h3(vec3(n, 2., 6.)); float dx = x - n * DX;
    for (int s = 0; s < 2; s++) {
      float a = n * DA + (s == 0 ? 0. : 2.45); vec2 e = vec2(cos(a), sin(a)), g = vec2(-e.y, e.x); vec3 l = vec3(dx, dot(q, e), dot(q, g));
      bool foc = n == 0. && s == 0;
      float dp = length(l - vec3(0., HR, 0.)) - (foc ? .115 : .175);                       // phosphate
      float o1 = length(l - vec3(.10, HR + .15, .11)) - .095, o2 = length(l - vec3(-.10, HR + .13, -.10)) - .095;
      float su = length(l - vec3(.02, HR - .24, .12)) - .150, s2 = length(l - vec3(-.05, HR - .20, -.10)) - .125;
      float d1 = min(dp, min(o1, o2)), d2 = min(su, s2);
      vec3 bc = baseCol(s == 0 ? h.x : fract(h.x + (h.x < .5 ? (h.x < .25 ? .25 : .75) : (h.x < .75 ? .25 : .75))));
      float b = 9.; for (int k = 0; k < 4; k++) { float y = .56 - .155 * float(k); b = min(b, length(l - vec3(.0, y, (k & 1) == 0 ? .075 : -.075)) - .115); } b = min(b, length(l - vec3(0., .56 - .23, .0)) - .10);
      float dd = min(min(d1, d2), b); if (dd < .35) {
        float w1 = exp(-d1 * 34.), w2 = exp(-d2 * 34.), w3 = exp(-b * 34.); vec3 pc = o1 < dp || o2 < dp ? vec3(.98, .16, .12) : vec3(1., .56, .10);
        c += pc * w1 + vec3(.42, .52, .78) * w2 + bc * w3; ws += w1 + w2 + w3; }
      d = smin(d, d1, .05); d = smin(d, d2, .06); d = smin(d, b, .05);
    }
  }
  return vec4(d, c / max(ws, 1e-5));
}
// hélices lointaines, floues
vec3 farHelix(vec3 ro, vec3 rd, vec3 c, vec3 ax, float R, float bl, vec3 col) {
  vec3 o = ro - c; float b = dot(rd, ax), d = dot(rd, o), e = dot(ax, o); float den = 1. - b * b; float t = (b * e - d) / den; if (t < 0.) return vec3(0.);
  float x = e + t * b; vec3 pr = o + rd * t - ax * x; vec3 sd = normalize(cross(ax, rd)); float y = dot(pr, sd); if (abs(y) > R * 1.8) return vec3(0.); vec3 r = vec3(0.);
  for (int s = 0; s < 2; s++) { float a = x / R * 1.75 + float(s) * 2.45 + uT * .15; float yy = cos(a) * R; float z = sin(a) * .5 + .5; float g = exp(-pow((y - yy) / bl, 2.)); r += col * g * (.35 + .65 * z); }
  float ph = x / R * 1.75; float ru = pow(.5 + .5 * cos(ph * 10.5 / 1.0), 3.); float y0 = cos(ph + uT * .15) * R, y1 = cos(ph + 2.45 + uT * .15) * R; float inr = smoothstep(min(y0, y1) - bl, min(y0, y1) + bl, y) * smoothstep(max(y0, y1) + bl, max(y0, y1) - bl, y); r += col.zxy * ru * inr * .45; return r * smoothstep(.8, 4., t);
}
void main() {
  vec3 ro, rd; camera(ro, rd); AX = uP0.xyz; U = uP1.xyz; V = cross(AX, U); L = normalize(vec3(.62, .5, .52)); float px = pix(); float f = smoothstep(-2.1, -1.1, uZ);
  // milieu : intérieur du noyau, limité à sa silhouette tant qu'on est dehors
  const float RN = 7.0; float dc = length(ro - dot(ro, rd) * rd); float env = uD < RN ? 1. : smoothstep(RN, RN * .55, dc); env *= smoothstep(-2.4, -.7, uZ);
  float up = dot(rd, uCam[1]);
  vec3 bg = mix(vec3(.014, .010, .075), vec3(.055, .10, .38), smoothstep(-.6, .7, up)) + vec3(.55, .12, .60) * pow(sat(dot(rd, normalize(uCam[2] - uCam[0] * .55 - uCam[1] * .3))), 14.) * .30 + vec3(.05, .35, .75) * pow(sat(dot(rd, normalize(uCam[2] + uCam[0] * .6 + uCam[1] * .35))), 16.) * .45;
  bg *= .75 + .6 * fbm(rd * 3. + vec3(0., uT * .03, 0.), 3);
  for (int i = 0; i < 6; i++) { vec3 h = h3(vec2(float(i), 77.)); vec3 c = uCam[2] * (5. + 5. * h.x); float a = float(i) * 1.05 + .3; c = -uCam[2] * 0. + vec3(0.) + (AX * (h.y - .5) * 4. + U * cos(a) * (5. + 3. * h.z) + V * sin(a) * (5. + 3. * h.x)) ; vec3 ax = normalize(AX + (h - .5) * 1.5); vec3 cc = i % 2 == 0 ? vec3(.22, .40, 1.) : vec3(.75, .25, .95); bg += farHelix(ro, rd, c, ax, 1., .16 + .05 * float(i % 3), cc) * .20 * smoothstep(-1.2, .2, uZ); }
  for (int i = 0; i < 6; i++) { float t = uD * (.45 + .38 * float(i)); vec3 p = ro + rd * t; float sc = 2.2 / uD * exp2(floor(log2(uD))); sc = 1.6; vec3 ig = floor(p * sc); vec3 hh = h3(ig + float(i) * 3.); vec3 c = (ig + .25 + .5 * hh) / sc; float dd; float q = ptpx(ro, rd, c, dd) * px * dd; float bl = .012 + .035 * abs(dd - uD) / max(uD, .4); if (q >= 0. && dd > .25) bg += mix(vec3(.35, .65, 1.), vec3(1., .5, .85), hh.z) * smoothstep(bl, bl * .55, q) * .16 * hh.y * smoothstep(-1., .5, uZ) * smoothstep(3., 2., uZ); }
  vec3 col = bg * env; float al = env;
  // hélice
  float t = max(0., uD - 9.), tmax = uD + 14.; bool hit = false; vec4 m; float gl = 0.; float lim = 13.; bool free = false;      // si la caméra traverse un atome, on en sort avant de chercher une surface
  for (int i = 0; i < 72; i++) { m = map(ro + rd * t); if (m.x > px * t * .6 + 1e-4) free = true; else if (free) { hit = true; break; } gl += .010 / (.10 + m.x * m.x * 9.) * step(m.x, 1.); t += max(abs(m.x) * .92, px * t * .6 + 2e-4); if (t > tmax) break; }
  vec3 p = ro + rd * t; float ext = abs(dot(p, AX)); float hv = hit ? smoothstep(RN, RN * .55, length(p)) : 0.; if (uD < RN) hv = hit ? smoothstep(lim, 6., ext) : 0.;
  col += vec3(.18, .30, 1.) * min(gl, 1.) * .22 * env * smoothstep(2.95, 2.1, uZ);
  if (hit && hv > 0.) {
    float e = max(.0016, px * t); vec2 k = vec2(1., -1.); vec3 N = normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x + 1e-7);
    float ao = 0.; for (int i = 1; i <= 3; i++) { float q = .085 * float(i); ao += (q - map(p + N * q).x) / float(i); } ao = sat(1. - ao * 2.6);
    float sh = 1., s = .05; for (int i = 0; i < 10; i++) { float d = map(p + L * s).x; sh = min(sh, 6. * d / s); if (sh < .02) break; s += clamp(d, .05, .35); } sh = sat(sh) * .85 + .15;
    vec3 A = pow(m.yzw, vec3(1.35)); float nv = sat(-dot(N, rd)), fr = pow(1. - nv, 3.); float nl = sat(dot(N, L) * .8 + .2); vec3 H = normalize(L - rd);
    vec3 c = A * (vec3(2.05, 1.80, 1.60) * nl * sh + vec3(.18, .24, .52) * ao + vec3(.5, .12, .5) * sat(dot(N, -uCam[1]) * .5 + .3) * ao * .5) + A * A * .18 + mix(vec3(.35, .55, 1.), A, .3) * fr * .9 * ao + vec3(1.) * pow(sat(dot(N, H)), 70.) * .75 * sh;
    c = mix(bg, c, exp(-max(t - uD, 0.) * .17)); hv *= smoothstep(.10, .55, t) * smoothstep(3.02, 2.45, uZ);                                       // brume + fondu très près
    // l'atome visé devient transparent quand on y entre
    if (length(p) < .125) hv *= smoothstep(2.6, 1.6, uZ);
    col = mix(col, c, hv); al = max(al, hv);
  }
  O = vec4(col, al) * f;
}
