// GALAXIE — disque spiral volumétrique, rayon ~1. On vise une étoile perdue dans un bras.
const vec3 C = vec3(-.46, 0., .2);
const float WIND = 3.1;

void galaxy(vec3 p, out vec3 em, out vec3 ab) {
  vec2 q = p.xz - C.xz; float r = length(q) + 1e-4, lr = log(r + .03);
  float a = atan(q.y, q.x) - uT * .035;
  float ph = 2. * (a - lr * WIND);
  float bulge = exp(-(dot(q, q) + p.y * p.y * 3.) * 70.);
  float h = .02 + .05 * exp(-r * r * 30.);
  float v = exp(-p.y * p.y / (h * h));
  // bruit étiré le long des bras
  float a2 = a - lr * WIND * .72; vec3 w = vec3(cos(a2) * r, p.y * 1.6, sin(a2) * r);
  float n = fbm(w * 7. + 3.1, 4), n2 = fbm(w * 19. + 9.7, 3);
  float arm = pow(.5 + .5 * cos(ph + (n - .5) * 2.6), 2.2);
  float arm2 = pow(.5 + .5 * cos(ph * 2. + 1.3 + (n2 - .5) * 3.), 3.) * .35;
  float edge = smoothstep(1.25, .55, r + (n - .5) * .5);
  float disk = exp(-r * 1.75) * edge * v;
  float dens = disk * (.035 + (arm * 1.25 + arm2 * .6) * smoothstep(.02, .22, r)) * pow(n * 1.2 + n2 * .75, 3.2) * .95;
  vec3 cool = mix(vec3(.38, .52, 1.), vec3(.62, .36, 1.), smoothstep(.35, .75, n2));
  vec3 c = mix(vec3(1., .72, .42), cool, smoothstep(.06, .42, r));
  em = c * dens * 21.;
  float knot = smoothstep(.60, .76, n2) * arm * disk;
  em += vec3(1., .22, .42) * knot * 34.;
  em += vec3(1., .74, .44) * bulge * 26. + vec3(1., .86, .7) * exp(-(dot(q, q) + p.y * p.y) * 700.) * 90.;
  float dust = pow(.5 + .5 * cos(ph + .95 + (n - .5) * 3.), 4.) * smoothstep(.38, .7, n2 * .6 + n * .5) * disk * smoothstep(.04, .16, r);
  ab = vec3(.55, .85, 1.25) * (dust * 190. + dens * 1.2);
}

vec3 starPlanes(vec3 ro, vec3 rd) {
  vec3 col = vec3(0.); float k = uRes.y / 1080.;
  for (int j = 0; j < 3; j++) {
    float y = (float(j) - 1.) * .012;
    float t = (y - ro.y) / rd.y; if (t <= 0. || t > 60.) continue;
    vec3 p = ro + rd * t;
    float r = length(p.xz - C.xz);
    float dn = exp(-r * 2.) * smoothstep(1.25, .5, r) * (.35 + 1.1 * pow(.5 + .5 * cos(2. * (atan(p.z - C.z, p.x - C.x) - uT * .035 - log(r + .03) * WIND)), 1.5));
    if (dn < .002) continue;
    float cell = .11;
    for (int i = 0; i < 9; i++) {
      float cp = cell / (t * pix()) / k;
      float w = smoothstep(5., 12., cp) * smoothstep(900., 250., cp);
      if (w > 0.) {
        vec2 id = floor(p.xz / cell); vec3 h = h3(vec3(id, float(i * 3 + j)));
        if (h.z < .05 + dn * .42) {
          vec3 s = vec3((id.x + .2 + .6 * h.x) * cell, y, (id.y + .2 + .6 * h.y) * cell);
          float dd; float d = ptpx(ro, rd, s, dd) / k;
          if (d >= 0.) {
            float b = pow(fract(h.z * 91.7), 10.) * 6. + .14;
            vec3 tint = mix(vec3(1., .66, .42), vec3(.55, .72, 1.), smoothstep(.2, .7, fract(h.x * 57.3)));
            col += tint * b * w * (exp(-d * d * .8) + .03 * b / (1. + d * d * .3));
          }
        }
      }
      cell *= .5;
    }
  }
  return col;
}

void main() {
  vec3 ro, rd; camera(ro, rd);
  float T = .2; float tA = (T - ro.y) / rd.y, tB = (-T - ro.y) / rd.y;
  float t0 = max(min(tA, tB), 0.), t1 = max(tA, tB);
  vec2 b = sph(ro, rd, C, 1.45);
  vec3 col = vec3(0.), tr = vec3(1.);
  if (b.y > 0.) {
    t0 = max(t0, b.x); t1 = min(t1, b.y);
    if (t1 > t0) {
      const int N = 44; float dt = (t1 - t0) / float(N); float t = t0 + dt * grain();
      for (int i = 0; i < N; i++) {
        vec3 em, ab; galaxy(ro + rd * t, em, ab);
        vec3 a = exp(-ab * dt); col += tr * em * dt; tr *= a; t += dt;
        if (tr.r < .01) break;
      }
    }
  }
  float inside = smoothstep(1.2, 3.2, uZ);
  col *= mix(1., .55, inside);
  col += starPlanes(ro, rd) * mix(vec3(1.), tr, .6) * mix(.55, 1.4, smoothstep(-.6, 1.4, uZ)) * smoothstep(-2.4, -.4, uZ);
  // tant que la caméra est dehors, l'univers tient dans une bille de verre : un nucléon
  const float RB = 2.48; vec2 g = sph(ro, rd, C, RB); vec3 o = ro - C; bool ins = dot(o, o) < RB * RB;
  float dc = length(o - dot(o, rd) * rd), e = pix() * length(o); float bg = ins ? 1. : smoothstep(RB + e, RB - e, dc);
  col += starSky(rd, .07) * tr * smoothstep(-1.6, .2, uZ) * .7 + vec3(.004, .005, .014) * tr;
  if (!ins && bg > 0.) {
    vec3 N = normalize(o + rd * g.x); float nv = sat(-dot(N, rd)), fr = pow(1. - nv, 2.6), k = smoothstep(.45, -.3, uZ);
    vec3 R = reflect(rd, N); col += (mix(vec3(1., .30, .10), vec3(1., .72, .35), fr) * fr * 1.5 + vec3(.12, .03, .05) * (1. - nv)) * k + vec3(1., .9, .8) * pow(sat(dot(R, normalize(vec3(.62, .5, .52)))), 300.) * 2.4 * smoothstep(-.2, -1.2, uZ);
  }
  float f = smoothstep(-4.2, -3.6, uZ);
  O = vec4(col * bg, bg) * f;
}
