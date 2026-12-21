#version 450
uniform sampler2D uTex, uB0, uB1, uB2, uB3, uB4, uB5; uniform vec2 uPx, uDir, uRes; uniform float uZoom, uSeed; out vec4 O;
float h(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673U, 3812015801U); return float((q.x ^ q.y ^ uint(uSeed) * 2798796415U) * 1597334673U) * 2.3283064e-10; }
#ifdef DOWN
void main() { vec2 u = gl_FragCoord.xy * 2. * uPx; vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; vec3 c = min(texture(uTex, u + o * uPx).rgb, 40.); s += c; } O = vec4(s * .25, 1.); }
#endif
#ifdef DEFOCUS
uniform float uLod;                                            // profondeur de champ : fond remplacé par sa version floutée
vec3 lv(int i, vec2 u) { return i == 0 ? texture(uB0, u).rgb : i == 1 ? texture(uB1, u).rgb : i == 2 ? texture(uB2, u).rgb : i == 3 ? texture(uB3, u).rgb : texture(uB4, u).rgb; }
void main() { vec2 u = gl_FragCoord.xy / uRes; float l = clamp(uLod, 0., 5.); vec3 c = l < 1. ? mix(texture(uTex, u).rgb, lv(0, u), l) : mix(lv(int(l) - 1, u), lv(min(int(l), 4), u), fract(l));
  O = vec4(c, 1.); }
#endif
#ifdef TAA
vec3 tm(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } vec3 it(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
void main() { ivec2 q = ivec2(gl_FragCoord.xy); vec3 c = tm(texelFetch(uTex, q, 0).rgb), m = c, s = c * c; vec3 lo = c, hi = c;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) if (x != 0 || y != 0) { vec3 v = tm(texelFetch(uTex, clamp(q + ivec2(x, y), ivec2(0), ivec2(uRes) - 1), 0).rgb); m += v; s += v * v; lo = min(lo, v); hi = max(hi, v); }
  m /= 9.; vec3 sd = sqrt(max(s / 9. - m * m, 0.)); vec3 a = max(lo, m - 1.25 * sd), b = min(hi, m + 1.25 * sd);
  vec2 u = (gl_FragCoord.xy / uRes - .5) * uZoom + .5; vec3 h = clamp(tm(texture(uB0, u).rgb), a, b);
  O = vec4(it(mix(c, h, .58)), 1.); }
#endif
#ifdef BLUR
void main() { vec2 u = gl_FragCoord.xy / vec2(textureSize(uTex, 0)); vec3 s = texture(uTex, u).rgb * .2270270;
  s += (texture(uTex, u + uDir * 1.3846).rgb + texture(uTex, u - uDir * 1.3846).rgb) * .3162162;
  s += (texture(uTex, u + uDir * 3.2308).rgb + texture(uTex, u - uDir * 3.2308).rgb) * .0702703; O = vec4(s, 1.); }
#endif
#ifdef FINAL
vec3 aces(vec3 x) {
  const mat3 A = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  x = A * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(B * x, 0., 1.);
}
void main() {
  vec2 u = gl_FragCoord.xy / uRes, c = u - .5; vec3 col = vec3(0.); float r2 = dot(c, c), j = h(gl_FragCoord.xy);
  const int N = 7;                                             // flou de mouvement radial : la vitesse du zoom est connue
  for (int i = 0; i < N; i++) { float k = ((float(i) + j) / float(N) - .5) * uZoom; vec2 v = .5 + c * (1. + k); float ca = r2 * .0022;
    col += vec3(texture(uTex, v + c * ca).r, texture(uTex, v).g, texture(uTex, v - c * ca).b); }
  col /= float(N);
  vec3 b = texture(uB0, u).rgb * .10 + texture(uB1, u).rgb * .16 + texture(uB2, u).rgb * .20 + texture(uB3, u).rgb * .20 + texture(uB4, u).rgb * .18 + texture(uB5, u).rgb * .16;
  col = mix(col, b, .16);
  col = aces(col * 1.15); col = pow(col, vec3(1. / 2.2));
  col = mix(vec3(dot(col, vec3(.25, .65, .1))), col, 1.10); col = mix(col, col * col * (3. - 2. * col), .35);
  col *= 1. - .55 * smoothstep(.12, .62, r2 * vec3(1.).x);
  col += (h(gl_FragCoord.xy + 91.) - .5) * .018;
  O = vec4(col, 1.);
}
#endif
