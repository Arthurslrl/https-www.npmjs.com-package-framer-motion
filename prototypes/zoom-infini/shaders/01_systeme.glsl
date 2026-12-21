// SYSTÈME STELLAIRE — on vise la petite planète bleue ; une géante annelée frôle la caméra.
// uP0.xyz = direction du soleil, uP1.xyz = position de la géante
const float RHO = 1.55;

vec3 giantTex(vec3 n, vec3 ax) {
  float l = dot(n, ax); vec3 u = normalize(cross(ax, vec3(.3, .1, .9))), v = cross(ax, u);
  float a = atan(dot(n, v), dot(n, u)) + uT * .05;
  float w = fbm(vec3(cos(a) * 2.2, l * 7., sin(a) * 2.2), 4) - .5;
  float w2 = fbm(vec3(cos(a) * 5., l * 26., sin(a) * 5.) + w * 3., 4);
  float s = l * 9. + w * 1.6;
  vec3 c = mix(vec3(.93, .74, .52), vec3(.62, .33, .2), smoothstep(.2, .8, .5 + .5 * sin(s * 1.7)));
  c = mix(c, vec3(1., .92, .8), smoothstep(.45, .95, .5 + .5 * sin(s * 3.1 + 1.)) * .6);
  return c * (.62 + .76 * w2);
}

void main() {
  vec3 ro, rd; camera(ro, rd);
  vec3 L = uP0.xyz, S = L * RHO; float k = uRes.y / 1080.;
  float bg = smoothstep(-1.7, .3, uZ);
  float neb = pow(fbm(rd * 2.4 + 5. + fbm(rd * 3.1, 4), 6), 3.6) * 1.5;
  vec3 sky = starSky(rd, .10) + neb * mix(vec3(.03, .07, .22), vec3(.20, .06, .16), fbm(rd * 1.7 + 20., 3)) * .9;
  vec3 col = sky * bg; float al = bg;

  // Orbites, dans le plan contenant l'étoile et la planète visée
  vec3 n = normalize(vec3(0., 1., 0.) - L * L.y), ux = -L, uy = cross(n, ux);
  float tp = dot(S - ro, n) / dot(rd, n);
  float vis = smoothstep(-1.4, -.3, uZ) * smoothstep(3.6, 2.2, uZ);
  if (tp > 0. && vis > 0.) {
    vec3 q = ro + rd * tp - S; vec2 pp = vec2(dot(q, ux), dot(q, uy)); float r = length(pp), a = atan(pp.y, pp.x);
    float px = tp * pix() / abs(dot(rd, n));
    float R[5] = float[5](.52, .98, RHO, 2.5, 3.35);
    for (int i = 0; i < 5; i++) {
      float ph = i == 2 ? 0. : h1(vec2(float(i), 3.)) * TAU + uT * .25 / R[i];
      float tail = fract((ph - a) / TAU);                      // traînée qui s'efface derrière la planète
      float w = max(px * 1.1 * k, .0016);
      float g = exp(-pow((r - R[i]) / w, 2.)) * min(1., .0022 / w + .35);
      col += vec3(.55, .72, 1.) * g * (.10 + 1.5 * pow(1. - tail, 5.)) * vis;
    }
    // ceinture d'astéroïdes
    float bd = exp(-pow((r - 2.02) / .09, 2.));
    if (bd > .01) for (int i = 0; i < 4; i++) {
      float sc = .05 / pow(1.8, float(i)); vec2 g = pp / sc, id = floor(g); vec3 h = h3(vec3(id, 60. + float(i)));
      vec3 s = S + (ux * (id.x + .2 + .6 * h.x) + uy * (id.y + .2 + .6 * h.y)) * sc + n * (h.z - .5) * .05; float dd;
      float d = ptpx(ro, rd, s, dd) / k; if (d >= 0.) col += vec3(.9, .76, .6) * bd * exp(-d * d * .7) * (.2 + h.z * .8) * vis;
    }
    // petites planètes
    for (int i = 0; i < 5; i++) if (i != 2) {
      float ph = h1(vec2(float(i), 3.)) * TAU + uT * .25 / R[i];
      vec3 c = S + R[i] * (ux * cos(ph) + uy * sin(ph)); float rr = .022 + .03 * h1(vec2(float(i), 9.));
      vec2 h = sph(ro, rd, c, rr);
      float dd; float d = ptpx(ro, rd, c, dd) * pix() * dd; float cov = smoothstep(rr + dd * pix(), rr - dd * pix(), d);
      if (cov > 0. && d >= 0.) {
        vec3 N = normalize(ro + rd * max(h.x, dd) - c); float nl = sat(dot(N, normalize(S - c)));
        vec3 c0 = i == 0 ? vec3(.8, .5, .35) : i == 1 ? vec3(.95, .8, .55) : i == 3 ? vec3(.8, .42, .25) : vec3(.4, .65, .9);
        col = mix(col, c0 * (nl * 2.2 + .01) * (.7 + .6 * fbm(N * 6., 3)), cov * bg);
      }
    }
  }

  // Étoile
  float ds; float dpx = ptpx(ro, rd, S, ds); const float RS = .2;
  if (dpx >= 0.) {
    float d = dpx * pix() * ds, x = d / RS;
    vec3 v = normalize(ro + rd * dot(S - ro, rd) - S + 1e-5);
    float halo = exp(-max(x - 1., 0.) * 3.2) * .9 + .16 / (1. + x * x * .55) * exp(-x * .16);
    float ray = fbm(v * 5. + vec3(uT * .12), 4);
    vec3 cor = mix(vec3(1., .42, .12), vec3(1., .78, .45), exp(-max(x - 1., 0.) * 2.)) * halo * (.55 + 1.1 * ray) * 1.15;
    float cov = smoothstep(RS + ds * pix(), RS - ds * pix(), d);
    vec3 surf = vec3(0.);
    if (cov > 0.) {
      vec2 h = sph(ro, rd, S, RS); vec3 N = normalize(ro + rd * h.x - S); float mu = sat(-dot(N, rd));
      float g = fbm(N * 9. + uT * .1, 5), g2 = fbm(N * 26. + g * 4. - uT * .15, 4);
      surf = mix(vec3(1., .20, .02), vec3(1., .72, .30), smoothstep(.3, .72, g * .5 + g2 * .55)) * (.75 + 1.25 * pow(mu, .7)) * (1. - .55 * smoothstep(.62, .75, fbm(N * 4. + 7., 4)));
    }
    float seen = smoothstep(-4.4, -2.6, uZ);
    float px = RS / (ds * pix()) / k;
    float dd2 = dpx / k; vec3 pt = vec3(1., .8, .55) * exp(-dd2 * dd2 / max(px * px, 2.)) * 6. * smoothstep(5., 1.5, px);
    cor *= smoothstep(0., .55, dot(S - ro, rd) / ds);          // s'éteint avant de passer derrière la caméra
    col += (cor * smoothstep(-3.2, -1., uZ) + surf * cov + pt) * seen; al = max(al, cov * seen);
  }

  // Géante annelée au premier plan
  vec3 G = uP1.xyz; float RG = uP1.w; vec3 ax = normalize(vec3(.35, .86, -.3)); vec3 Lg = normalize(S - G);
  float gv = smoothstep(-1.4, -.2, uZ);
  if (gv > 0.) {
    float dg; float dp = ptpx(ro, rd, G, dg); vec2 h = sph(ro, rd, G, RG);
    float tr = dot(G - ro, ax) / dot(rd, ax); vec4 ring = vec4(0.);
    if (tr > 0.) {
      vec3 q = ro + rd * tr - G; float r = length(q) / RG;
      if (r > 1.25 && r < 2.45) {
        float b = fbm(vec2(r * 22., 1.), 5), b2 = vn(vec2(r * 140., 4.));
        float a = smoothstep(1.25, 1.45, r) * smoothstep(2.45, 2.3, r) * (.25 + .9 * smoothstep(.3, .65, b)) * (.75 + .35 * b2);
        a *= 1. - .92 * smoothstep(.035, .01, abs(r - 2.02));
        vec2 sh = sph(G + q, Lg, G, RG); float sd = sh.y > 0. ? .06 : 1.;
        ring = vec4(mix(vec3(.75, .56, .4), vec3(1., .9, .74), b) * (.5 + b) * 1.25 * sd * (.4 + .9 * abs(dot(Lg, ax)) + .3), a * .94);
      }
    }
    vec4 ball = vec4(0.);
    if (dp >= 0.) {
      float d = dp * pix() * dg, e = dg * pix(); float cov = smoothstep(RG + e, RG - e, d);
      if (cov > 0. && h.x + h.y > 0.) {
        vec3 P = ro + rd * max(h.x, 0.); vec3 N = normalize(P - G); float nl = dot(N, Lg);
        float tq = dot(G - P, ax) / dot(Lg, ax); float rr = length(P + Lg * tq - G) / RG;
        float shd = tq > 0. ? 1. - .75 * smoothstep(1.25, 1.45, rr) * smoothstep(2.45, 2.3, rr) : 1.;
        vec3 c = giantTex(N, ax) * smoothstep(-.12, .9, nl) * 1.7 * shd;
        c += vec3(1., .7, .45) * pow(1. - sat(-dot(N, rd)), 3.) * smoothstep(-.1, .6, nl) * .6;
        ball = vec4(c, cov);
      }
    }
    bool front = tr < h.x; ring *= vec4(vec3(1.), gv); ball.a *= gv;
    if (h.x + h.y > 0. && h.x > 0. || h.x < 0. && dp >= 0.) {
      if (front) { col = mix(col, ball.rgb, ball.a); col = mix(col, ring.rgb, ring.a); }
      else       { col = mix(col, ring.rgb, ring.a); col = mix(col, ball.rgb, ball.a); }
    }
    al = max(al, max(ball.a, ring.a));
  }
  O = vec4(col * smoothstep(4.7, 3.7, uZ), al);
}
