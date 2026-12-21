// ATOME — nuage électronique de rayon ~1, électrons, noyau. uP0.xyz = direction caméra au passage, uP1.xyz = droite.
const float RB = 1.75, RN = .08;
float ring(vec3 ro, vec3 rd, vec3 n, float R, float ph, float px, inout vec3 col, vec3 tint) {
  vec3 u = normalize(cross(n, vec3(.31, .7, .4))), v = cross(n, u); float t = -dot(ro, n) / dot(rd, n); float k = uRes.y / 1080.;
  if (t > 0.) { vec3 q = ro + rd * t; float r = length(q), a = atan(dot(q, v), dot(q, u)); float gz = max(abs(dot(rd, n)), .08); float w = max(px * t * 1.2 * k / gz, .0035); float g = exp(-pow((r - R) / w, 2.)) * min(1., .006 / w + .25); float tail = fract((ph - a) / TAU); col += tint * g * (.14 + 4.5 * pow(1. - tail, 7.)) * smoothstep(.35, 1.25, t); }
  vec3 e = (u * cos(ph) + v * sin(ph)) * R; float dd; float d = ptpx(ro, rd, e, dd); if (d >= 0.) { float s = d * px * dd / .030; float nr = smoothstep(.35, 1.25, dd); col += nr * (vec3(1.) * exp(-s * s * 1.6) * 3.5 + tint * exp(-s * .9) * 1.0); } return 0.;
}
vec3 nuc(int i) {   // empilement icosaédrique ; le nucléon 0 est à l'origine, face caméra
  vec3 z = uP0.xyz, x = uP1.xyz, y = cross(z, x); const float RI = RN * 1.93; vec3 c = -z * RI;
  if (i == 0) return vec3(0.); if (i == 12) return c; if (i == 11) return c - z * RI;
  bool lo = i > 5; float a = (float(lo ? i - 6 : i - 1) + (lo ? .5 : 0.)) * TAU / 5.; float h = .4472 * (lo ? -1. : 1.); vec3 p = c + RI * (z * h + .8944 * (x * cos(a) + y * sin(a)));
  return p + .0035 * sin(uT * 9. + vec3(0., 2., 4.) + float(i) * 2.);
}
void main() {
  vec3 ro, rd; camera(ro, rd); float px = pix(); vec3 L = normalize(vec3(.62, .5, .52)); float f = smoothstep(-4., -3.2, uZ);
  bool ins = uD < RB; float dc = length(ro - dot(ro, rd) * rd); float env = ins ? 1. : smoothstep(RB + px * uD, RB - px * uD, dc); if (env <= 0.) { O = vec4(0.); return; }
  float up = dot(rd, uCam[1]); vec3 col = mix(vec3(.004, .006, .030), vec3(.010, .035, .12), smoothstep(-.5, .6, up)) + vec3(.02, .10, .22) * pow(fbm(rd * 3. + 4., 4), 3.) * 1.6;
  for (int i = 0; i < 4; i++) { float t = uD * (.5 + .5 * float(i)); vec3 p = ro + rd * t; vec3 g = floor(p * 5.); vec3 h = h3(g + float(i)); vec3 c = (g + .25 + .5 * h) / 5.; float dd; float q = ptpx(ro, rd, c, dd) * px * dd; if (q >= 0. && dd > .1) col += vec3(.35, .7, 1.) * smoothstep(.007, .002, q) * .35 * h.y * (.5 + .5 * sin(uT * 3. + h.x * 30.)); }
  // nuage de probabilité
  vec2 b = sph(ro, rd, vec3(0.), 1.35); vec3 ax1 = normalize(vec3(.5, .8, .3)), ax2 = normalize(cross(ax1, vec3(.2, .1, .9)));
  if (b.y > 0.) { float t = max(b.x, 0.); float dt = (b.y - t) / 30.; t += dt * grain(); float fade = smoothstep(2.2, .2, uZ) * .80 + .07;
    for (int i = 0; i < 30; i++) { vec3 p = ro + rd * t; float r = length(p); vec3 n = p / max(r, 1e-3); float c1 = dot(n, ax1), c2 = dot(n, ax2);
      float nz = fbm(p * 5.5 + vec3(0., uT * .25, uT * .1), 3); float gr = .55 + .9 * smoothstep(.35, .7, nz);
      float s1 = exp(-pow((r - .42) / .10, 2.)) * .8, s2 = pow(abs(c1 * c2) * 2., 1.6) * exp(-pow((r - .82) / .20, 2.)) * 3.0, s3 = exp(-pow((r - 1.08) / .10, 2.)) * .30 + pow(abs(c1), 8.) * exp(-pow((r - .65) / .20, 2.)) * 1.6;
      col += (vec3(.10, .75, 1.) * s1 + mix(vec3(.12, .32, 1.), vec3(.72, .20, 1.), smoothstep(-.6, .6, c1 * c2 * 2.)) * s2 + vec3(.20, .42, 1.) * s3) * gr * dt * .95 * fade * smoothstep(.03, .3, t); t += dt; } }
  float w = uT * 2.1;
  ring(ro, rd, normalize(vec3(.25, .92, .30)), 1.02, w, px, col, vec3(.35, .85, 1.)); ring(ro, rd, normalize(vec3(-.80, .45, .40)), .98, -w * 1.13 + 2., px, col, vec3(.75, .50, 1.)); ring(ro, rd, normalize(vec3(.62, .25, -.74)), 1.06, w * .91 + 4., px, col, vec3(.35, 1., .85)); ring(ro, rd, normalize(vec3(.1, -.4, .9)), .44, w * 2.1 + 1., px, col, vec3(1., .75, .5));
  // noyau
  vec3 cc = -uP0.xyz * RN * 1.93; float dn; float q = ptpx(ro, rd, cc, dn) * px * dn; if (q >= 0.) col += vec3(1., .45, .22) * (.020 / (.02 + q * q * 5.) * .16 + exp(-q * 9.) * .30) * smoothstep(3.2, 1.2, uZ);
  float best = 1e5; int id = -1; for (int i = 0; i < 13; i++) { vec2 h = sph(ro, rd, nuc(i), RN); if (h.x > 0. && h.x < best) { best = h.x; id = i; } }
  if (id >= 0) { vec3 c = nuc(id), p = ro + rd * best, N = (p - c) / RN; float nv = sat(-dot(N, rd)), fr = pow(1. - nv, 2.5); bool pr = id % 2 == 0; vec3 A = pr ? vec3(1., .20, .06) : vec3(.10, .34, 1.), B = pr ? vec3(1., .70, .25) : vec3(.40, .90, 1.);
    float sw = fbm(N * 3.2 + float(id) * 7. + vec3(0., uT * .5, 0.), 4), s2 = pow(1. - abs(2. * fbm(N * 2.4 + sw * 1.6 + float(id) * 3. - uT * .2, 3) - 1.), 5.);
    float occ = 1.; for (int i = 0; i < 13; i++) if (i != id) { vec3 v = nuc(i) - p; float d = length(v); occ *= 1. - .55 * sat(dot(N, v / d)) * pow(RN / d, 2.); }
    A *= A; vec3 cN = A * (.16 + .95 * sat(dot(N, L) * .7 + .3)) * (.6 + .7 * sw) + B * s2 * .85 + B * fr * .95; cN *= mix(.25, 1., occ); cN += vec3(1.) * pow(sat(dot(N, normalize(L - rd))), 90.) * 1.1; col = mix(col, cN, smoothstep(.01, .06, best)); }
  // bille translucide entourant l'atome (vue de l'extérieur, c'est l'atome de l'ADN)
  if (!ins) { vec2 h = sph(ro, rd, vec3(0.), RB); if (h.x > 0.) { vec3 N = (ro + rd * h.x) / RB; float nv = sat(-dot(N, rd)), fr = pow(1. - nv, 2.2), k = smoothstep(.75, .1, uZ), k0 = smoothstep(-.6, -2.4, uZ);
      vec3 sh = mix(vec3(1., .56, .10), vec3(1., .80, .45), fr) * (.25 + 1.3 * sat(dot(N, L) * .8 + .2)); col = mix(col, sh, max(k0, fr * .75 * k)); col += vec3(1.) * pow(sat(dot(N, normalize(L - rd))), 70.) * .8 * k; } }
  O = vec4(col, 1.) * env * f;
}
