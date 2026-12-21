#version 450
// Repère commun : le point visé par la caméra est toujours l'origine de chaque monde.
uniform vec2  uRes;     // taille de l'image
uniform vec2  uJit;     // décalage sous-pixel (anticrénelage)
uniform float uD;       // distance caméra -> point visé, en unités du monde courant
uniform float uZ;       // log-zoom relatif au monde courant (0 = l'objet occupe la moitié du cadre)
uniform float uT;       // temps local en secondes
uniform float uSeed;    // graine de grain, change à chaque image
uniform mat3  uCam;     // droite, haut, avant
uniform vec4  uP0, uP1; // paramètres libres
out vec4 O;

const float PI = 3.14159265, TAU = 6.2831853, FOC = 1.8;
#define sat(x) clamp(x, 0., 1.)

float pix() { return 2. / (FOC * uRes.y); }
void camera(out vec3 ro, out vec3 rd) {
  vec2 u = (2. * (gl_FragCoord.xy + uJit) - uRes) / uRes.y;
  rd = normalize(uCam * vec3(u, FOC));
  ro = -uCam[2] * uD;
}

const uint K1 = 1597334673U, K2 = 3812015801U, K3 = 2798796415U;
float h1(vec3 p) { uvec3 q = uvec3(ivec3(p)) * uvec3(K1, K2, K3); return float((q.x ^ q.y ^ q.z) * K1) * 2.3283064e-10; }
vec3  h3(vec3 p) { uvec3 q = uvec3(ivec3(p)) * uvec3(K1, K2, K3); q = (q.x ^ q.y ^ q.z) * uvec3(K1, K2, K3); return vec3(q) * 2.3283064e-10; }
float h1(vec2 p) { return h1(vec3(p, 7.)); }
vec3  h3(vec2 p) { return h3(vec3(p, 7.)); }
float grain() { return h1(vec3(floor(gl_FragCoord.xy), uSeed)); }

float vn(vec3 x) {
  vec3 i = floor(x), f = x - i; f = f * f * (3. - 2. * f);
  uvec3 a = uvec3(ivec3(i)) * uvec3(K1, K2, K3), b = a + uvec3(K1, K2, K3);
  uvec4 xy = uvec4(a.x ^ a.y, b.x ^ a.y, a.x ^ b.y, b.x ^ b.y);
  vec4 lo = vec4((xy ^ a.z) * K1), hi = vec4((xy ^ b.z) * K1);
  vec4 m = mix(lo, hi, f.z); vec2 n = mix(m.xy, m.zw, f.y);
  return mix(n.x, n.y, f.x) * 2.3283064e-10;
}
float vn(vec2 x) {
  vec2 i = floor(x), f = x - i; f = f * f * (3. - 2. * f);
  uvec2 a = uvec2(ivec2(i)) * uvec2(K1, K2), b = a + uvec2(K1, K2);
  vec4 h = vec4(uvec4(a.x ^ a.y, b.x ^ a.y, a.x ^ b.y, b.x ^ b.y) * K3);
  vec2 n = mix(h.xy, h.zw, f.y); return mix(n.x, n.y, f.x) * 2.3283064e-10;
}
const mat3 R3 = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
const mat2 R2 = mat2(.8, .6, -.6, .8);
float fbm(vec3 p, int o) { float a = .5, s = 0., n = 0.; for (int i = 0; i < o; i++) { s += a * vn(p); n += a; a *= .5; p = R3 * p * 2.03; } return s / n; }
float fbm(vec2 p, int o) { float a = .5, s = 0., n = 0.; for (int i = 0; i < o; i++) { s += a * vn(p); n += a; a *= .5; p = R2 * p * 2.03 + 3.7; } return s / n; }
float ridged(vec2 p, int o) { float a = .5, s = 0., n = 0., w = 1.; for (int i = 0; i < o; i++) { float v = 1. - abs(2. * vn(p) - 1.); v *= v; s += a * v * w; n += a; w = sat(v * 1.6); a *= .5; p = R2 * p * 2.1 + 1.3; } return s / n; }

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec2 sph(vec3 ro, vec3 rd, vec3 c, float r) { ro -= c; float b = dot(ro, rd); vec3 q = ro - b * rd; float h = r * r - dot(q, q); if (h < 0.) return vec2(-1.); h = sqrt(h); return vec2(-b - h, -b + h); }
// distance (en pixels) entre le rayon et un point 3D ; <0 si derrière
float ptpx(vec3 ro, vec3 rd, vec3 p, out float dist) { vec3 v = p - ro; dist = length(v); if (dot(v, rd) < 0.) return -1.; return length(cross(rd, v / dist)) / pix(); }

// ciel étoilé directionnel
vec3 starSky(vec3 rd, float dens) {
  vec3 col = vec3(0.);
  float k = uRes.y / 1080.;
  for (int j = 0; j < 3; j++) {
    float sc = 26. * pow(1.9, float(j));
    vec3 p = rd * sc, id = floor(p), h = h3(id + 40. * float(j));
    if (h.x < dens) {
      vec3 c = id + .25 + .5 * h3(id + 17.);
      float d = length(cross(rd, normalize(c))) / pix() / k;
      float b = pow(h.y, 9.) * 5. + .12;
      vec3 tint = mix(vec3(1., .72, .5), vec3(.6, .76, 1.), h.z);
      col += tint * b * (exp(-d * d * .9) + .018 * b / (1. + d * d * .25));
    }
  }
  return col;
}
