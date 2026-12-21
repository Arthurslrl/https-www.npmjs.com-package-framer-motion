// PLANÈTE — rayon 1, on vise son pôle (l'origine), au milieu d'un océan.
// uP0.xyz = direction du soleil
const vec3 C = vec3(0., -1., 0.);

float landH(vec3 n, int o) {
  vec3 q = n * 1.75 + vec3(4.2, 1.3, 7.7);
  q += .55 * (vec3(vn(q * 1.7 + 9.), vn(q * 1.7 + 19.), vn(q * 1.7 + 29.)) - .5);
  float h = fbm(q, o) - .485;
  float a = length(n.xz) + (1. - step(0., n.y)) * 3.;
  h -= .30 * exp(-a * a * 9.);                                   // bassin océanique autour du point visé
  float sp = fbm(n * 16. + 3., 4);
  h += .30 * exp(-a * a * 9.) * smoothstep(.62, .74, sp) * smoothstep(.10, .2, a);  // archipels
  return h;
}
float clouds(vec3 n) {
  vec3 q = n * 2.3 + vec3(0., 0., uT * .008);
  vec3 w = vec3(fbm(q + 1.7, 3), fbm(q + 8.3, 3), fbm(q + 15.1, 3)) - .5;
  float c = fbm(q * 1.5 + w * 2.6, 6), d = fbm(q * 6. + w * 7., 4);
  float a = length(n.xz) + (1. - step(0., n.y)) * 3.;
  return smoothstep(.47, .74, c + (d - .5) * .28 - .22 * exp(-a * a * 38.));
}

void main() {
  vec3 ro, rd; camera(ro, rd); vec3 L = uP0.xyz;
  vec3 o = ro - C; float b = dot(o, rd); vec3 q = o - b * rd; float d = length(q);
  float px = max(-b, uD) * pix(); float cov = smoothstep(1. + px, 1. - px, d);
  if (b > 0. && dot(o, o) > 1.) cov = 0.;
  vec3 col = vec3(0.); float al = 0.;
  vec3 qn = q / d; float day = smoothstep(-.35, .55, dot(qn, L));
  float hal = exp(-max(d - 1., 0.) / .022) * .9 + exp(-max(d - 1., 0.) / .075) * .28;
  vec3 atm = mix(vec3(1., .42, .16), vec3(.24, .52, 1.), smoothstep(-.2, .35, dot(qn, L)));
  if (b < 0.) col += atm * hal * day * 1.5;
  if (cov > 0.) {
    float t = -b - sqrt(max(1. - d * d, 0.)); vec3 N = normalize(o + rd * t); float nl = dot(N, L), nv = sat(-dot(N, rd));
    int oc = uZ > 1. ? 9 : 7;
    float h = landH(N, oc); float e = max(.0035, 2. * px);
    vec3 T1 = normalize(cross(N, vec3(.3, .2, .9))), T2 = cross(N, T1);
    vec3 Nb = N;
    if (h > -.02) { float hx = landH(normalize(N + T1 * e), oc), hy = landH(normalize(N + T2 * e), oc); Nb = normalize(N - (T1 * (hx - h) + T2 * (hy - h)) / e * .16); }
    float sun = smoothstep(-.06, .3, nl);
    vec3 warm = mix(vec3(1., .45, .2), vec3(1., .97, .92), smoothstep(-.02, .42, nl));
    // océan
    vec3 deep = mix(vec3(.004, .022, .07), vec3(.01, .075, .16), smoothstep(-.3, -.02, h));
    deep = mix(deep, vec3(.03, .32, .36), smoothstep(-.045, .0, h));
    vec3 H = normalize(L - rd); float gl = pow(sat(dot(N, H)), 60.) * .75 + pow(sat(dot(N, H)), 420.) * 1.6;
    vec3 sea = deep * (.15 + 1.9 * sat(nl)) + warm * gl * sun;
    // terres
    float lat = abs(dot(N, normalize(vec3(.75, .2, .62)))), m = fbm(N * 5. + 31., 4), alt = smoothstep(.02, .22, h);
    vec3 g = mix(vec3(.035, .10, .03), vec3(.13, .16, .05), smoothstep(.35, .6, m));
    g = mix(g, vec3(.46, .30, .15), smoothstep(.5, .66, m + .25 * (lat - .4)));
    g = mix(g, vec3(.26, .20, .16), alt); g = mix(g, vec3(.95), smoothstep(.17, .24, h + (m - .5) * .12) + smoothstep(.80, .88, lat + (m - .5) * .2));
    g = mix(vec3(.62, .52, .34), g, smoothstep(.0, .018, h));
    vec3 land = g * (.05 + 2.1 * sat(dot(Nb, L)) * sun);
    float city = smoothstep(.62, .9, vn(N * 60.)) * smoothstep(.5, .7, fbm(N * 9. + 50., 4)) * vn(N * 260.);
    land += vec3(1., .62, .25) * city * 2.6 * smoothstep(.05, -.18, nl);
    vec3 s = mix(sea, land, smoothstep(-.002, .003, h));
    float cs = clouds(normalize(N + L * .012)), c = clouds(N);
    s *= 1. - .6 * cs * (1. - c);
    float cl = clouds(normalize(N + T1 * .01 + L * .02));
    c *= 1. - smoothstep(2.6, 3.6, uZ) * smoothstep(.42, .30, length(N.xz));
    vec3 cc = warm * (.12 + 1.25 * smoothstep(-.1, .75, nl)) * (1. - .35 * cl) * sun + vec3(.02, .035, .07) * .4;
    s = mix(s, cc, c * .94);
    float fr = pow(1. - nv, 2.6);
    s = mix(s, mix(vec3(1., .4, .15), vec3(.26, .55, 1.), smoothstep(-.1, .4, nl)) * 1.15 * day, fr * .85 * day);
    s += vec3(.03, .075, .16) * sat(nl + .15) * .55;
    col = mix(col, s, cov); al = cov;
  }
  // lune
  { vec3 M = uP1.xyz; float RM = uP1.w, dm; float q2 = ptpx(ro, rd, M, dm) * pix() * dm; float em = dm * pix(); float cm = smoothstep(RM + em, RM - em, q2);
    if (q2 >= 0. && cm > 0. && dm < length(ro)) {
      vec2 h = sph(ro, rd, M, RM); vec3 N = normalize(ro + rd * max(h.x, 0.) - M); vec3 Nb = N; float mare = smoothstep(.42, .62, fbm(N * 2.1 + 3., 5));
      for (int i = 0; i < 4; i++) {                                 // cratères
        float s = 3.2 * pow(1.9, float(i)); vec3 g = N * s, id = floor(g);
        for (int z = 0; z < 8; z++) { vec3 c = id + vec3(z & 1, (z >> 1) & 1, z >> 2) * sign(fract(g) - .5); vec3 hh = h3(c + 9. * float(i)); vec3 cc = normalize(c + .2 + .6 * hh); float rr = (.16 + .26 * hh.x) / s; vec3 v = N - cc; float x = length(v) / rr; if (x < 1.5 && hh.y > .35) { float sl = x < 1. ? x * x * 1.1 : -2.2 * (1.5 - x); Nb += normalize(v + 1e-5) * -sl * .30 * smoothstep(.45, .12, em / RM * s); } } }
      Nb = normalize(Nb + (vec3(vn(N * 60.), vn(N * 60. + 9.), vn(N * 60. + 19.)) - .5) * .22 * smoothstep(.02, .004, em / RM));
      vec3 mc = mix(vec3(.62, .58, .54), vec3(.27, .27, .29), mare) * (.75 + .5 * fbm(N * 14., 4)) * (sat(dot(Nb, L)) * smoothstep(-.05, .15, dot(N, L)) * 1.35 + .010);
      float gm = cm * smoothstep(-3., -1.8, uZ); col = mix(col, mc, gm); al = max(al, gm);
    } }
  float f = smoothstep(-4.3, -3.4, uZ);
  O = vec4(col, al) * f;
}
