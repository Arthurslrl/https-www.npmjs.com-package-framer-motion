// GOUTTE DE ROSÉE — sphère de rayon 1. Dehors : verre et réfraction. Dedans : un étang de micro-organismes.
vec3 L;
vec3 flowerEnv(vec3 d) {   // ce que la goutte réfracte : pétales, cœur doré, ciel
  float a = atan(d.z, d.x), y = d.y;
  float pet = pow(.5 + .5 * cos(a * 11. + sin(y * 9.) * .8), .7);
  vec3 c = mix(vec3(1., .50, .10), vec3(.95, .05, .26), smoothstep(-.95, -.45, y)); c *= .55 + .65 * pet;
  c = mix(c, vec3(1., .42, .58) * (.6 + .5 * pet), smoothstep(-.35, .15, y));
  c = mix(c, vec3(.62, .82, 1.) * 1.25, smoothstep(.15, .42, y)); return c;
}
vec4 over(vec4 a, vec4 b) { return a + (1. - a.a) * b; }     // a devant b, prémultiplié

// volvox : colonie sphérique translucide, cellules en pointillé
vec4 volvox(vec3 ro, vec3 rd, vec3 c, float r, float sd, float fogT) {
  vec2 h = sph(ro, rd, c, r); if (h.y < 0.) return vec4(0.); vec4 o = vec4(0.);
  for (int s = 0; s < 2; s++) {
    float t = s == 0 ? h.x : h.y; if (t < 0.) continue; vec3 n = (ro + rd * t - c) / r; n.xz *= rot(uT * .25 + sd); n.xy *= rot(uT * .17 + sd * 2.);
    // points sur la sphère par projection cubique
    vec3 an = abs(n); vec3 m = an.x > an.y && an.x > an.z ? n.xyz : an.y > an.z ? n.yzx : n.zxy; vec2 g = m.yz / abs(m.x) * 9.; vec2 id = floor(g); vec3 hh = h3(vec3(id, sign(m.x) * 3. + sd)); float d = length(g - id - .3 - .4 * hh.xy);
    float dot_ = smoothstep(.30, .16, d); float fr = pow(1. - abs(dot(n, normalize(n)) * dot((ro + rd * t - c) / r, rd)), 2.5);
    vec4 l = vec4(vec3(.32, .85, .22) * (dot_ * .95) + vec3(.35, .95, .75) * fr * .75 + vec3(.10, .28, .10) * .12, sat(dot_ * .75 + fr * .45 + .05)); o = over(o, l);
  }
  // colonies filles
  for (int i = 0; i < 4; i++) { vec3 q = (h3(vec3(float(i), sd, 2.)) - .5) * 1.05 * r; q.xz *= rot(-uT * .25 - sd); vec2 k = sph(ro, rd, c + q, r * (.17 + .06 * float(i % 3))); if (k.x > 0.) { vec3 n = normalize(ro + rd * k.x - c - q); float fr = pow(1. - abs(dot(n, rd)), 1.5); o = over(vec4(vec3(.16, .62, .12) * (.55 + .7 * vn(n * 9.)) * .8 + fr * vec3(.5, .9, .4) * .5, .82) * (1. - o.a * .4), o); } }
  return o * fogT;
}
// diatomée pennée : capsule de verre doré, striée
vec4 diatom(vec3 ro, vec3 rd, vec3 c, vec3 ax, float len, float w, float fogT) {
  vec3 o = ro - c; float bd = dot(ax, rd), bo = dot(ax, o); float a = 1. - bd * bd, b = dot(o, rd) - bo * bd; float t = -b / max(a, 1e-3); if (t < 0.) return vec4(0.);
  vec3 p = o + rd * t; float x = dot(p, ax) / len; if (abs(x) > 1.) return vec4(0.); float rr = length(p - ax * dot(p, ax)); float ww = w * pow(1. - x * x, .7); float v = rr / ww; if (v > 1.) return vec4(0.);
  float st = .5 + .5 * sin(x * len / w * 26.); float rim = smoothstep(.72, .97, v); float raphe = smoothstep(.10, .03, v); float ch = smoothstep(.55, .35, abs(abs(x) - .38) * 2.6) * smoothstep(.75, .5, v);
  vec3 col = vec3(.95, .74, .30) * (.10 + .22 * st * (1. - rim)) + vec3(1., .92, .66) * (rim * .85 + raphe * .5) + vec3(.62, .38, .04) * ch * .75; float al = sat(.22 + rim * .7 + ch * .6);
  return vec4(col, al) * smoothstep(1., .985, v) * fogT;
}
void main() {
  vec3 ro, rd; camera(ro, rd); L = uP0.xyz; float px = pix();
  vec2 h = sph(ro, rd, vec3(0.), 1.); bool ins = uD < 1.;
  float d = length(ro - dot(ro, rd) * rd); float cov = ins ? 1. : smoothstep(1. + px * uD, 1. - px * uD, d); if (h.y < 0. && !ins) cov = 0.;
  float f = smoothstep(-4., -3.2, uZ);
  if (cov <= 0.) {       // ombre portée et caustique sur le cœur de la fleur
    float t = (-.75 - ro.y) / rd.y; vec3 p = ro + rd * t + L / L.y * .75; float r = length(p.xz); float s = smoothstep(1.35, .55, r) * .45; float cz = smoothstep(.45, .0, length(p.xz - L.xz * .5));
    float on = smoothstep(-2.8, -1.5, uZ) * step(0., t) * smoothstep(1.2, .2, uZ); O = vec4(vec3(1., .72, .30) * cz * .45, s) * on * f; return;
  }
  float in_ = smoothstep(-1.1, 1.15, uZ);
  // --- intérieur ---
  vec3 ent = ins ? ro : ro + rd * h.x; vec3 N = normalize(ent); vec3 rf = ins ? rd : normalize(mix(refract(rd, N, .75), rd, smoothstep(-.2, 1.2, uZ)));
  vec3 inside = vec3(0.);
  if (in_ > 0.) {
    vec3 wd = rd; float up = wd.y * .5 + .5;
    vec3 bg = mix(vec3(.002, .050, .085), vec3(.03, .40, .47), pow(up, 1.7)) + vec3(.55, .95, .75) * pow(sat(dot(wd, L)), 5.) * .55 + vec3(.0, .10, .20) * pow(sat(-wd.y), 3.) * .10;
    // rais de lumière
    vec3 u = normalize(cross(L, vec3(0., 0., 1.))), v = cross(L, u); vec3 pr = ro + wd * .9; vec2 sq = vec2(dot(pr, u), dot(pr, v)); float shaft = pow(vn(vec3(sq * 7., uT * .15)) * .6 + vn(vec3(sq * 15., uT * .2 + 5.)) * .4, 3.); bg += vec3(.45, .95, .85) * shaft * .75 * (.25 + up);
    vec4 acc = vec4(0.);
    // organismes, du plus proche au plus lointain : on trie par distance
    const int NO = 11; vec4 it[NO]; float ds[NO]; int id[NO];
    vec3 r0 = uCam[0], u0 = uCam[1], f0 = uCam[2];
    for (int i = 0; i < NO; i++) { vec3 q = h3(vec3(float(i), 3., 11.)); float an = float(i) * 2.399 + .7, el = (q.x - .5) * 1.7; float R = .36 + .5 * q.y; vec3 c = R * vec3(cos(an) * cos(el), sin(el), sin(an) * cos(el)); c += .025 * sin(uT * .5 + vec3(0., 2., 4.) + float(i)); it[i] = vec4(c, q.z); ds[i] = dot(c - ro, rd); id[i] = i; }
    for (int i = 0; i < NO; i++) for (int j = i + 1; j < NO; j++) if (ds[id[j]] < ds[id[i]]) { int t = id[i]; id[i] = id[j]; id[j] = t; }
    for (int k = 0; k < NO; k++) { int i = id[k]; if (ds[i] < .0 || acc.a > .98) continue; vec3 c = it[i].xyz; float s = it[i].w; float fg = exp(-ds[i] * .55); float near = smoothstep(.02, .14, length(c - ro)); vec4 o = vec4(0.);
      if (i % 3 != 1) { o = volvox(ro, rd, c, .055 + .075 * s * s, float(i), 1.); }
      else { vec3 ax = normalize(h3(vec3(float(i), 7., 1.)) - .5 + .25 * vec3(sin(uT * .3 + float(i)), 0., cos(uT * .3))); o = diatom(ro, rd, c, ax, .11 + .08 * s, .020 + .010 * s, 1.); }
      o.rgb = mix(bg * o.a, o.rgb, fg); acc += (1. - acc.a) * o * near; }
    // particules en suspension
    vec3 pt = vec3(0.); for (int i = 0; i < 5; i++) { float t = .16 + .20 * float(i); vec3 p = ro + rd * t; float sc = 13.; vec3 g = p * sc, ig = floor(g); vec3 hh = h3(ig + float(i) * 9.); vec3 c = (ig + .25 + .5 * hh) / sc; float dd; float q = ptpx(ro, rd, c, dd) * px; float rr = .0012 + .0022 * hh.x; float bl = .004 * abs(dd - max(uD, .15)); q *= dd; if (q >= 0.) pt += vec3(.65, 1., .9) * smoothstep(rr + bl, rr * .4, q) * .55 * rr / (rr + bl) * (.4 + hh.y); }
    inside = acc.rgb + (1. - acc.a) * (bg + pt);
  }
  // --- extérieur ---
  float out_ = ins ? 0. : 1. - smoothstep(.35, 1.30, uZ); vec3 col = inside;
  if (!ins) {
    vec3 ex = ent + rf * max(-2. * dot(ent, rf), 0.); vec3 r2 = normalize(rf - normalize(ex) * .5);
    vec3 refr = flowerEnv(vec3(-r2.x, r2.y, -r2.z)); float nv = sat(-dot(N, rd)); refr *= mix(.35, 1.1, pow(nv, .6)); refr += vec3(1., .82, .45) * pow(sat(dot(normalize(ex), -L)), 7.) * 1.5;
    refr *= .55 + .45 * smoothstep(-.9, .4, dot(N, -L) + .4);
    col = mix(refr, inside, in_);
    vec3 R = reflect(rd, N); float fr = .03 + .97 * pow(1. - nv, 4.5); vec3 sky = mix(vec3(.95, .55, .62) * .5, vec3(.65, .85, 1.) * 1.3, smoothstep(-.1, .35, R.y));
    vec2 w = vec2(dot(R, normalize(cross(L, vec3(0., 1., 0.)))), dot(R, normalize(cross(cross(L, vec3(0., 1., 0.)), L)))); float so = smoothstep(.30, .24, max(abs(w.x), abs(w.y))) * step(0., dot(R, L)) * (.75 + .25 * smoothstep(.0, .02, min(abs(w.x), abs(w.y))));
    col = mix(col, sky, fr * out_ * .9 + fr * .25 * (1. - out_) * step(.0, 1.2 - uZ)); col += vec3(1., .97, .9) * so * 1.5 * mix(.0, 1., out_) + vec3(1.) * pow(sat(dot(R, L)), 700.) * 9. * out_;
  }
  O = vec4(col, 1.) * cov * f;
}
