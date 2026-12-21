// PRAIRIE — vue rapprochée : herbe en couches, fleurs instanciées. La fleur centrale est le monde suivant.
const float SOL = -.17;
vec3 L;

vec2 sway(vec2 p) { return (vec2(vn(p * 3.1 + uT * .5), vn(p * 3.1 + 40. - uT * .4)) - .5) * .30 + (vec2(vn(p * 11.), vn(p * 11. + 70.)) - .5) * .34; }

// une fleur vue de dessus : d = position relative / rayon ; renvoie couleur + couverture
vec4 bloom(vec2 d, vec3 h, float aa) {
  float r = length(d); if (r > 1.05) return vec4(0.);
  float a = atan(d.y, d.x) + h.x * TAU; int sp = int(h.y * 5.);
  float n = sp == 0 ? 13. : sp == 1 ? 5. : sp == 2 ? 9. : sp == 3 ? 6. : 8.;
  float s = a * n / TAU, f = fract(s) - .5, id = floor(s); float v = h1(vec3(id, h.xz * 50.));
  float edge = (.86 + .14 * v) * (sp == 1 ? pow(cos(f * 2.2), .5) : pow(max(cos(f * PI), 0.), .42));
  float cov = smoothstep(edge + aa, edge - aa, r);
  // second rang de pétales, décalé et plus sombre
  float f2 = fract(s + .5) - .5; float e2 = (sp == 1 ? .95 : .92) * pow(max(cos(f2 * PI), 0.), .4); float cov2 = smoothstep(e2 + aa, e2 - aa, r);
  vec3 c0, c1, cc = vec3(.95, .62, .06);
  if (sp == 0)      { c0 = vec3(.93, .92, .88); c1 = vec3(.72, .74, .80); }                              // marguerite
  else if (sp == 1) { c0 = vec3(.92, .06, .03); c1 = vec3(.30, .0, .01); cc = vec3(.03, .03, .025); }     // coquelicot
  else if (sp == 2) { c0 = vec3(.20, .26, .95); c1 = vec3(.32, .08, .62); cc = vec3(.18, .05, .30); }     // bleuet
  else if (sp == 3) { c0 = vec3(1., .74, .03); c1 = vec3(.95, .40, .01); cc = vec3(.62, .30, .02); }      // bouton d'or
  else              { c0 = vec3(.98, .42, .66); c1 = vec3(.80, .10, .38); cc = vec3(1., .72, .10); }      // cosmos
  vec3 base = mix(c1, c0, smoothstep(.1, .75, r));
  float vein = .90 + .10 * sin(f * 40.) * smoothstep(.2, .5, r);
  float shade = (.72 + .42 * cos(f * 3.4)) * (.80 + .3 * v) * vein * mix(.62, 1.06, smoothstep(.12, .7, r));
  float lit = .80 + .30 * cos(a - h.x * TAU - atan(L.z, L.x)) * (sp == 1 ? 1. : .7);
  vec3 c = mix(base * shade * lit * .52, base * shade * lit, cov);
  float cr = sp == 0 ? .30 : sp == 1 ? .20 : .22; float ce = smoothstep(cr + aa, cr - aa, r);
  float dots = vn(d * 34.) * .6 + vn(d * 70.) * .4; c *= mix(.45, 1., smoothstep(cr, cr + .16, r));
  c = mix(c, cc * (.45 + .95 * dots) * (.7 + .6 * sqrt(max(1. - r * r / (cr * cr), 0.))) * lit, ce);
  return vec4(c, max(cov, cov2));
}

// grille de fleurs à hauteur donnée
vec4 flowers(vec2 p, float cell, float dens, float sd, float pw) {
  vec2 g = p / cell, id = floor(g); vec4 best = vec4(0.); float bz = -1.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(x, y); vec3 h = h3(vec3(c, sd)); vec3 h2 = h3(vec3(c, sd + 31.));
    float pd = dens * (.45 + 1.1 * vn(c * cell * 2.3 + sd * 3.));
    if (h.z > pd) continue;
    vec2 q = (c + .15 + .7 * h.xy) * cell; if (length(q) < .19) continue;
    h2.y = fract(floor(vn(q * 1.6 + 20.) * 9.) * .31 + step(.62, h2.y) * h2.y);
    q += (vec2(vn(vec2(uT * .7, h.x * 90.)), vn(vec2(uT * .7, h.y * 90. + 50.))) - .5) * .02;
    float R = cell * (.24 + .22 * h2.z);
    vec2 d = (p - q) / R; vec2 ti = normalize(h2.xz - .5) * (.12 + .25 * h2.x); d += ti * dot(d, ti);   // légère inclinaison
    if (dot(d, d) > 1.1) continue;
    vec4 b = bloom(d, vec3(h2.x, h2.y, h.x), pw / R * 1.2); if (b.a > .01 && h2.z > bz) { best = mix(best, vec4(b.rgb, 1.), b.a); best.a = max(best.a, b.a); bz = h2.z; }
  }
  return best;
}

void main() {
  vec3 ro, rd; camera(ro, rd); L = uP0.xyz; float px = pix();
  if (rd.y > -.02) rd = normalize(vec3(rd.x, -.02, rd.z));
  float tg = (SOL - ro.y) / rd.y; vec3 pg = ro + rd * tg;
  float R = mix(3.2, 12., smoothstep(-1.4, .1, uZ)); float al = uZ > .7 ? 1. : 1. - smoothstep(R * .35, R, length(pg.xz));
  if (al <= 0.) { O = vec4(0.); return; }
  vec3 sunC = vec3(2.1, 1.92, 1.55), amb = vec3(.20, .27, .34);
  float pw = px * tg;
  vec3 col = vec3(0.); float A = 0.;
  // trois étages de fleurs, du plus haut au plus bas, puis l'herbe entre eux
  float ys[3] = float[3](-.015, -.055, -.10); float cl[3] = float[3](.235, .19, .15); float dn[3] = float[3](.62, .66, .74);
  int NL = uZ > .3 ? 46 : 28; float topY = -.035; float swMean = 1.; vec2 sw = sway(pg.xz);
  int nf = 0;
  for (int i = 0; i <= NL && A < .98; i++) {
    float y = mix(topY, SOL, float(i) / float(NL)); float hh = 1. - float(i) / float(NL);
    while (nf < 3 && ys[nf] >= y) {
      float t = (ys[nf] - ro.y) / rd.y; vec3 p = ro + rd * t;
      if (t > 0.) { vec4 f = flowers(p.xz, cl[nf], dn[nf], float(nf) * 7. + 1., px * t);
        if (f.a > .003) {
          vec2 so = p.xz + L.xz / L.y * .06; float s = 1.; if (nf > 0) s = 1. - .5 * flowers(so, cl[0], dn[0], 1., .03).a;
          float dcl = smoothstep(.02, .2, length(p.xz));
          col += (1. - A) * f.a * f.rgb * (sunC * .62 * s + amb * .7) * (1. - .16 * float(nf)); A += (1. - A) * f.a; } }
      nf++;
    }
    float t = (y - ro.y) / rd.y; if (t <= 0.) continue; vec3 p = ro + rd * t;
    float k = hh * hh; vec2 q = p.xz + sw * k * .10;
    for (int j = 0; j < 2; j++) {
      float cell = j == 0 ? .0135 : .021; float lod = smoothstep(1.1, .35, px * t / cell);
      vec2 g = (j == 0 ? R2 * q : q + 3.) / cell, id = floor(g); vec3 h = h3(vec3(id, 5. + float(j)));
      float bh = .35 + .65 * h.z; if (hh > bh) continue;
      vec2 c = id + .3 + .4 * h.xy; float an = h.x * TAU; vec2 di = vec2(cos(an), sin(an)); vec2 d = g - c + di * k * .35;
      float w = (1. - hh / bh) * .5 + .06; float along = dot(d, di), ac = dot(d, vec2(-di.y, di.x));
      float cov = smoothstep(w, w * .55, length(vec2(along * .7, ac * 1.7))) * lod;
      if (cov > .01) {
        vec3 gc = mix(vec3(.045, .115, .018), vec3(.20, .33, .055), h.y); gc = mix(gc, vec3(.34, .36, .10), step(.90, h.x) * .7); if (j == 1) gc *= vec3(.82, 1.02, .9);
        float li = mix(.10, 1.25, pow(hh, 1.25)) * (.72 + .5 * dot(di, normalize(L.xz)) * .5 + .25);
        col += (1. - A) * cov * gc * (sunC * li + amb * (.15 + .6 * hh)); A += (1. - A) * cov;
      }
    }
  }
  vec3 gr = mix(vec3(.030, .055, .014), vec3(.085, .15, .030), vn(pg.xz * 40.));
  float far = smoothstep(.35, 1.1, pw / .0135); gr = mix(gr * .6, vec3(.115, .205, .036) * (.75 + .6 * vn(pg.xz * 7.)) * 1.9, far);
  // ombre douce de la fleur centrale
  vec2 so = pg.xz + L.xz / L.y * .13; float hs = 1. - .55 * smoothstep(.13, .05, length(so)) * smoothstep(-2.5, -.5, uZ);
  col = (col + (1. - A) * gr) * mix(1., hs, 1.);
  col *= .84 + .32 * fbm(pg.xz * .9 + uT * .05, 3);
  col = mix(col, vec3(.30, .42, .36), (1. - exp(-max(tg - uD, 0.) * .10)) * .6);
  al *= smoothstep(-2.1, -1.0, uZ);
  O = vec4(col * al, al);
}
