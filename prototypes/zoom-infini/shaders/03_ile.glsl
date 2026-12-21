// ÎLE — relief ~1 unité, on vise une clairière fleurie. uP0.xyz = soleil
const float MEAD = .085;
vec3 L;

float terr(vec2 p, int o) {
  float n = fbm(p * 1.9 + 4., 3);
  float base = 1.0 - length((p + vec2(.12, -.02)) * vec2(.88, 1.04)) + (n - .5) * 1.25;
  if (o > 4) base += (fbm(p * 9., 3) - .5) * .12;
  float h = base / (.35 + abs(base)) * .14;
  vec2 a = p - vec2(-.50, -.36), b = p - vec2(.56, -.42), c = p - vec2(-.35, .62);
  float m = exp(-dot(a, a) * 5.), m2 = exp(-dot(b, b) * 11.), m3 = exp(-dot(c, c) * 14.);
  float rg = ridged(p * 2.6 + 1.7, o);
  h += m * (.20 + .72 * rg) + m2 * (.04 + .42 * rg) + m3 * (.02 + .3 * rg);
  h -= .16 * exp(-dot(p - vec2(.62, .34), p - vec2(.62, .34)) * 16.);    // lagon
  float w = smoothstep(.36, .12, length(p) + (n - .5) * .12);
  return mix(h, MEAD + (n - .5) * .012, w);
}
float forest(vec2 p, float h) {
  float w = smoothstep(.15, .24, length(p) + (vn(p * 16.) - .5) * .12);
  return smoothstep(.022, .032, h) * smoothstep(.62, .46, h + (vn(p * 9.) - .5) * .2) * w * smoothstep(.22, .36, vn(p * 6. + 3.) + .22 + smoothstep(.5, .3, length(p)));
}
// houppiers : x = hauteur, y = teinte
vec2 canopy1(vec2 p, float sc, float sd) {
  vec2 g = p * sc, id = floor(g); vec2 r = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(x, y); vec3 h = h3(vec3(c, sd)); vec2 d = g - c - h.xy; float R = .30 + .62 * h.z * h.z;
    float v = 1. - dot(d, d) / (R * R); if (v > 0.) { v = pow(v, .6) * R * 1.15; if (v > r.x) r = vec2(v, fract(h.z * 7.3 + h.x)); } }
  return vec2(r.x / sc, r.y);
}
vec2 canopy(vec2 p, float sc) {
  p += (vec2(vn(p * 60.), vn(p * 60. + 9.)) - .5) * .010;
  vec2 a = canopy1(p, sc * .8, 1.), b = canopy1(p, sc * 1.7, 2.); a.x += .003 * step(.001, a.x);
  return a.x > b.x ? a : b;
}
float cloudCov(vec2 p) { return smoothstep(.50, .78, fbm(p * 1.5 + vec2(uT * .02, 3.), 5) - .34 * exp(-dot(p, p) * .75) + .05); }

void main() {
  vec3 ro, rd; camera(ro, rd); L = uP0.xyz; ro.y += MEAD;
  float px = pix(); vec3 skyC = vec3(.30, .52, .82);
  if (rd.y > -.004) { float f = smoothstep(.6, 1.6, uZ); O = vec4(mix(skyC, vec3(.75, .86, .95), exp(-rd.y * 8.)) * f, f); return; }
  float ts = -ro.y / rd.y; vec3 ps = ro + rd * ts;
  float R = mix(2.4, 9., smoothstep(-1., .4, uZ)); float al = 1. - smoothstep(R * .5, R, length(ps.xz));
  if (uZ > .8) al = 1.;
  if (al <= 0.) { O = vec4(0.); return; }

  // relief
  float t = ts; bool hit = false; vec2 b = sph(ro, rd, vec3(0., .05, 0.), 1.75);
  float camh = ro.y;
  if (b.y > 0.) {
    t = max(b.x, 0.); if (ro.y > .98) t = max(t, (.98 - ro.y) / rd.y);
    float tl = t, dl = 0.;
    for (int i = 0; i < 90; i++) {
      vec3 p = ro + rd * t; if (t > ts || t > b.y) { t = ts; break; }
      float d = p.y - terr(p.xz, 4) - .006;
      if (d < px * t * .7) { hit = true; t -= px * t * .5; break; }
      tl = t; t += max(d * .5, px * t * .7);
    }
  }
  vec3 col; float dist = t; vec3 p = ro + rd * t; float cs = 1. - .62 * cloudCov((p + L * (.9 / L.y)).xz) * smoothstep(-1.3, .2, uZ);
  float pw = px * t; vec3 amb = vec3(.16, .25, .40);
  vec3 sunC = vec3(2.15, 1.90, 1.52);
  if (hit) {
    float h = terr(p.xz, 7); float e = max(.002, pw);
    float hx = terr(p.xz + vec2(e, 0.), 7), hz = terr(p.xz + vec2(0., e), 7);
    vec3 N0 = normalize(vec3(h - hx, e, h - hz)), N = N0;
    float slope = 1. - N0.y; float fo = forest(p.xz, h) * smoothstep(.42, .28, slope);
    float n1 = fbm(p.xz * 14., 4), n2 = vn(p.xz * 60.);
    // ombre portée du relief
    float sh = 1.; float s = .012;
    for (int i = 0; i < 16; i++) { vec3 q = p + L * s; float d = q.y - terr(q.xz, 3); sh = min(sh, 9. * d / s + .25); if (sh < 0. || q.y > .95) break; s += max(d * .7, .018); }
    sh = sat(sh) * cs;
    vec3 grass = mix(vec3(.10, .19, .035), vec3(.24, .33, .07), n1 * .8 + n2 * .3);
    vec3 rock = mix(vec3(.20, .165, .14), vec3(.40, .35, .30), n1) * (.75 + .5 * vn(vec2(h * 90., n1 * 4.)));
    vec3 a = mix(grass, rock, smoothstep(.30, .46, slope + (n1 - .5) * .2)); a = mix(a, rock * 1.15, smoothstep(.46, .66, h + (n1 - .5) * .18));
    a = mix(vec3(.86, .74, .52), a, smoothstep(.016, .032, h + (n2 - .5) * .008)); a *= mix(.72, 1., smoothstep(.0, .008, h));
    float ao = 1.;
    // arbres : grande échelle puis détail
    float sc = 44.; float seen = smoothstep(.75, .2, pw * sc);
    if (fo > .02) {
      vec2 c = canopy(p.xz, sc); float cx = canopy(p.xz + vec2(.004, 0.), sc).x, cz = canopy(p.xz + vec2(0., .004), sc).x;
      vec3 Nt = normalize(vec3((c.x - cx) / .004 * 1.1, 1., (c.x - cz) / .004 * 1.1));
      float leaf = seen * smoothstep(.004, .0006, pw); float lf = vn(p * 700.) * .6 + vn(p * 1700.) * .4;
      vec3 tc = mix(vec3(.020, .070, .016), vec3(.095, .175, .030), c.y * .7 + n1 * .5); tc = mix(tc, vec3(.20, .22, .04), smoothstep(.82, .95, c.y) * .7);
      tc *= mix(1., .45 + 1.1 * lf, leaf);
      ao = mix(1., mix(.62, sat(.22 + c.x * sc * 1.5), seen), fo);
      a = mix(a, tc, fo); N = normalize(mix(N, normalize(N0 + (Nt - vec3(0., 1., 0.)) * .8 * seen), fo));
    }
    // clairière : herbe et points de fleurs
    float md = smoothstep(.34, .22, length(p.xz) + (n1 - .5) * .1) * (1. - fo);
    if (md > 0.) {
      float g3 = vn(p.xz * 240.) * .5 + vn(p.xz * 700.) * .5;
      vec3 mg = mix(vec3(.055, .125, .020), vec3(.15, .25, .045), g3 * .8 + n1 * .3);
      for (int i = 0; i < 4; i++) { float fs = 120. * pow(1.7, float(i)); vec2 wq = p.xz + (vec2(vn(p.xz * 90.), vn(p.xz * 90. + 7.)) - .5) * .006; vec2 g = R2 * wq * fs + float(i) * 5.3, id = floor(g); vec3 hh = h3(vec3(id, float(i))); vec2 d = g - id - .25 - .5 * hh.xy;
        float pt = vn(p.xz * 26. + float(i) * 11.); hh.z += smoothstep(.62, .30, pt) * .6; hh.x = fract(floor(vn(p.xz * 17. + float(i) * 31.) * 7.) * .37 + step(.8, hh.y) * .3);
        float dotm = smoothstep(.26, .15, length(d)) * step(hh.z, .62) * smoothstep(1.6, .4, pw * fs);
        vec3 fc = hh.x < .25 ? vec3(1., .12, .30) : hh.x < .5 ? vec3(1., .78, .10) : hh.x < .75 ? vec3(.95, .93, .9) : vec3(.55, .28, .95);
        mg = mix(mg, fc * .85, dotm * .9); mg = mix(mg, fc * .8, .05 * step(hh.z, .62) * smoothstep(.4, 1.6, pw * fs)); }
      a = mix(a, mg, md);
    }
    float nl = sat(dot(N, L));
    col = a * (sunC * nl * sh + amb * (.45 + .55 * N.y) * ao + vec3(.10, .12, .05) * ao);
    col *= mix(.55, 1., ao);
    // écume
    float fm = smoothstep(.007, .0, h) * (.4 + .6 * vn(p.xz * 50. + uT * .3)); col = mix(col, vec3(1.) * (sh * .8 + .35), fm * .8);
  } else {
    p = ps; float h = terr(p.xz, 5); float r = length(p.xz); if (r > 2.4) h = -.12;
    float dep = max(-h, 0.);
    float lod = smoothstep(.02, .002, pw), lod2 = smoothstep(.004, .0005, pw); vec2 wv = vec2(0.);
    vec2 q = p.xz + vec2(uT * .006, uT * .004);
    wv += (vec2(vn(q * 34.), vn(q * 34. + 50.)) - .5) * .10 * lod + (vec2(vn(q * 120.), vn(q * 120. + 50.)) - .5) * .12 * lod2;
    vec3 N = normalize(vec3(wv.x, 1., wv.y));
    vec3 deep = vec3(.004, .022, .07) * 1.12 + vec3(.010, .026, .055);
    vec3 sea = mix(vec3(.02, .36, .42), vec3(.006, .10, .22), smoothstep(.004, .055, dep)); sea = mix(sea, deep, smoothstep(.05, .118, dep));
    float reef = fbm(p.xz * 11., 4); sea *= 1. - .45 * smoothstep(.5, .7, reef) * smoothstep(.10, .03, dep) * smoothstep(.004, .02, dep);
    sea = mix(vec3(.62, .66, .50), sea, smoothstep(.0, .014, dep));
    float ca = pow(1. - abs(2. * vn(p.xz * 70. + uT * .1) - 1.), 5.) * smoothstep(.05, .01, dep) * lod; sea += ca * vec3(.10, .16, .13);
    float swell = fbm(p.xz * 7. + uT * .02, 4); float sun = mix(1., cs, smoothstep(2.6, 1.6, r));
    col = sea * (.35 + .85 * sun) * (.88 + .24 * swell);
    vec3 H = normalize(L - rd); float sp = pow(sat(dot(N, H)), mix(90., 260., lod)); col += vec3(1., .9, .72) * sp * .8 * sun * mix(1., 1.6, lod);
    col = mix(col, skyC, pow(1. - sat(-rd.y), 5.) * .5);
    float w = sin(dep * 900. - uT * 1.6 + vn(p.xz * 14.) * 9.); float fm = smoothstep(.011, .0, dep) * smoothstep(-.1, .7, w + .5 * vn(p.xz * 90.)) + smoothstep(.0035, .0, dep);
    if (r < 2.2) col = mix(col, vec3(.95, .98, 1.) * (.4 + .65 * sun), sat(fm) * smoothstep(.02, .004, pw) * .9);
  }
  // voile atmosphérique
  col = mix(col, vec3(.16, .30, .52), (1. - exp(-min(dist, 5.) * .045)) * .75 * smoothstep(-1.8, -.2, uZ));
  // nuages traversés par la caméra
  float y0 = .86, y1 = 1.12; float ta = (y1 - ro.y) / rd.y, tb = (y0 - ro.y) / rd.y; ta = max(ta, 0.);
  if (tb > ta && uZ > -3.) {
    float dt = (tb - ta) / 9., tt = ta + dt * grain(); float T = 1.; vec3 C = vec3(0.);
    for (int i = 0; i < 9; i++) {
      vec3 q = ro + rd * tt; float yy = (q.y - y0) / (y1 - y0); float r = length(q.xz);
      if (r < 5.) {
        float d = cloudCov(q.xz) * smoothstep(0., .25, yy) * smoothstep(1., .45, yy); if (d > .01) d *= sat(.35 + 1.5 * (fbm(q * 7. + vec3(uT * .03, 0., 0.), 4) - .25));
        float a = 1. - exp(-d * dt * 22.); vec3 lc = mix(vec3(.50, .60, .76), vec3(1.18, 1.12, 1.04), smoothstep(.1, .9, yy + .25 * (vn(q * 9.) - .5)));
        a *= smoothstep(.04, .5, tt); C += T * a * lc; T *= 1. - a;
      }
      tt += dt;
    }
    float k = smoothstep(-1.3, .2, uZ); col = mix(col, col * T + C, k);
  }
  al *= smoothstep(-4., -3.2, uZ);
  O = vec4(col * al, al);
}
