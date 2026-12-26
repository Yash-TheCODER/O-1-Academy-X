// The soft illustrations: small still lifes made of clay, described as distance functions and
// rendered by a shader. `render.mjs` turns each one into an image. No stock art, no licences.

const HELPERS = `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float disc(vec3 p, float r, float h, float e) { vec2 d = vec2(length(p.xz) - r + e, abs(p.y) - h + e); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; }
float ring(vec3 p, float r, float t) { return length(vec2(length(p.xz) - r, p.y)) - t; }
float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float cut(float a, float b, float k) { float h = max(k - abs(-b - a), 0.) / k; return max(a, -b) + h * h * k * .25; }
// A coin with a raised edge.
float coin(vec3 p, float r) { float d = disc(p, r, .085, .04); vec3 q = vec3(p.x, abs(p.y) - .1, p.z); return cut(d, disc(q, r * .76, .045, .02), .03); }
vec2 add(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }
`;

// Each scene: what is in it, the camera, and its colours. Colour 0 is the room, 1 to 4 the clay.
const FRONT = { eye: [0.9, 2.3, 7.4], look: [0, 0.8, 0] };
export const SCENES = {
  payments: {
    ...FRONT,
    map: `
      vec3 q = p - vec3(-.35, .87, -.1); q.xz *= rot(.38); q.yz *= rot(-.24); q.xy *= rot(.1);
      s = add(s, box(q, vec3(1.32, .84, .07), .07), abs(q.y - .36) < .15 ? 2. : 1.);
      s = add(s, box(q - vec3(-.8, -.18, .07), vec3(.2, .15, .03), .03), 4.);
      vec3 c = p - vec3(1.2, .56, .75); c.xz *= rot(-.35); c.yz *= rot(1.35);
      s = add(s, coin(c, .56), 3.);
      s = add(s, length(p - vec3(-1.75, .24, 1.)) - .24, 2.);`,
    colors: ["#1B2742", "#5B78B8", "#34487A", "#DFA283", "#C9D2E3"],
  },
  python: {
    ...FRONT, look: [0, 0.95, 0],
    map: `
      float d = min(ring(p - vec3(0, .27, 0), 1.05, .27), ring(p - vec3(0, .72, 0), .82, .25)); d = melt(d, ring(p - vec3(0, 1.12, 0), .58, .23), .1);
      d = melt(d, rod(p, vec3(.55, 1.15, .2), vec3(.15, 1.72, .5), .2), .2); d = melt(d, rod(p, vec3(.15, 1.72, .5), vec3(-.35, 1.72, .75), .26), .15);
      d = min(d, rod(p, vec3(1., .2, .3), vec3(1.95, .13, .55), .13));
      s = add(s, d, 1.);
      s = add(s, length(p - vec3(-.42, 1.9, .98)) - .06, 2.); s = add(s, length(p - vec3(-.62, 1.88, .78)) - .06, 2.);
      s = add(s, length(p - vec3(-1.75, .25, .8)) - .25, 3.);`,
    colors: ["#17303A", "#4FA3B5", "#0E1A22", "#DFA283", "#C9D2E3"],
  },
  "c-lang": {
    ...FRONT,
    map: `
      vec3 q = p - vec3(-.55, 1.02, -.1); q.xz *= rot(.3); vec3 t = q.xzy;
      float c = ring(t, .72, .25); c = cut(c, box(q - vec3(.85, 0, 0), vec3(.62, .43, .5), .04), .12);
      s = add(s, c, 1.);
      for (int i = 0; i < 3; i++) { float j = float(i); s = add(s, box(p - vec3(1.35, .27 + j * .5, -.1), vec3(.3, .22, .3), .07), i == 1 ? 3. : 2.); }
      s = add(s, rod(p, vec3(.35, .77, .4), vec3(.92, .77, .12), .055), 4.);
      s = add(s, length(p - vec3(.3, .77, .42)) - .14, 4.);`,
    colors: ["#25244A", "#7C7BC4", "#4A498A", "#DFA283", "#C9D2E3"],
  },
  "hash-maps": {
    ...FRONT,
    map: `
      for (int i = 0; i < 5; i++) { float j = float(i); vec3 q = p - vec3(-1.76 + j * .88, .4, i == 3 ? .35 : 0.); float b = cut(box(q, vec3(.38, .4, .38), .08), box(q - vec3(0, .3, 0), vec3(.27, .4, .27), .05), .05); s = add(s, b, i == 3 ? 3. : 1.); }
      s = add(s, length(p - vec3(.88, 1.02, .35)) - .3, 2.);
      s = add(s, length(p - vec3(-1.5, .2, 1.05)) - .2, 4.);`,
    colors: ["#143230", "#3F9C8B", "#E3E7F0", "#DFA283", "#C9D2E3"],
  },
  "two-pointers": {
    ...FRONT,
    map: `
      for (int i = 0; i < 6; i++) { float j = float(i), h = .22 + j * .07; bool in_ = i > 0 && i < 5; s = add(s, box(p - vec3(-1.95 + j * .78, h, 0), vec3(.32, h, .32), .08), in_ ? 1. : 4.); }
      vec3 a = p - vec3(-1.17, .58, 0), b = p - vec3(1.17, 1., 0);
      s = add(s, min(rod(a, vec3(0), vec3(0, .5, 0), .05), length(a - vec3(0, .66, 0)) - .24), 3.); s = add(s, min(rod(b, vec3(0), vec3(0, .5, 0), .05), length(b - vec3(0, .66, 0)) - .24), 2.);`,
    colors: ["#2B2140", "#8A6BC0", "#DFA283", "#5FB0D6", "#C9D2E3"],
  },
  competitive: {
    ...FRONT, look: [0, 1.0, 0],
    map: `
      s = add(s, box(p - vec3(-1.12, .34, 0), vec3(.56, .34, .5), .08), 1.); s = add(s, box(p - vec3(0, .58, 0), vec3(.58, .58, .52), .08), 2.); s = add(s, box(p - vec3(1.12, .22, 0), vec3(.56, .22, .5), .08), 1.);
      vec3 q = p - vec3(0, 1.75, 0);
      float cup = max(length(q) - .46, q.y - .16); cup = cut(cup, length(q - vec3(0, .2, 0)) - .36, .05);
      cup = min(cup, rod(q, vec3(0, -.42, 0), vec3(0, -.56, 0), .09)); cup = min(cup, ring(vec3(abs(q.x) - .5, q.z, q.y + .05), .17, .05));
      s = add(s, cup, 3.); s = add(s, length(p - vec3(-1.12, .96, 0)) - .27, 4.);`,
    colors: ["#1B2742", "#5B78B8", "#3A5190", "#DFA283", "#5FB0D6"],
  },
  "react-state": {
    ...FRONT, look: [0, 1.0, 0],
    map: `
      float r = rod(p, vec3(0, 1.95, 0), vec3(-1.1, 1.12, 0), .065); r = min(r, rod(p, vec3(0, 1.95, 0), vec3(1.1, 1.12, 0), .065));
      r = min(r, rod(p, vec3(-1.1, 1.12, 0), vec3(-1.65, .32, 0), .065)); r = min(r, rod(p, vec3(-1.1, 1.12, 0), vec3(-.55, .32, 0), .065)); r = min(r, rod(p, vec3(1.1, 1.12, 0), vec3(1.1, .32, 0), .065));
      s = add(s, r, 4.); s = add(s, length(p - vec3(0, 1.95, 0)) - .37, 2.); s = add(s, length(p - vec3(-1.1, 1.12, 0)) - .32, 1.); s = add(s, length(p - vec3(1.1, 1.12, 0)) - .32, 3.);
      s = add(s, length(p - vec3(-1.65, .3, 0)) - .3, 1.); s = add(s, length(p - vec3(-.55, .3, 0)) - .3, 1.); s = add(s, length(p - vec3(1.1, .3, 0)) - .3, 3.);`,
    colors: ["#251F44", "#7F6CC9", "#DFA283", "#4FB39A", "#C9D2E3"],
  },
  "express-apis": {
    ...FRONT,
    map: `
      s = add(s, box(p - vec3(-1.45, .75, 0), vec3(.45, .75, .5), .12), 1.); s = add(s, box(p - vec3(1.45, .75, 0), vec3(.45, .75, .5), .12), 2.);
      s = add(s, rod(p, vec3(-1.2, 1.05, .1), vec3(1.2, 1.05, .1), .09), 4.); s = add(s, rod(p, vec3(-1.2, .5, .1), vec3(1.2, .5, .1), .09), 4.);
      s = add(s, length(p - vec3(-.3, 1.05, .1)) - .26, 3.); s = add(s, length(p - vec3(.4, .5, .1)) - .26, 1.);`,
    colors: ["#143230", "#3F9C8B", "#256B60", "#DFA283", "#C9D2E3"],
  },
  "mongo-indexes": {
    ...FRONT,
    map: `
      for (int i = 0; i < 3; i++) s = add(s, disc(p - vec3(-1., .24 + float(i) * .5, -.1), .72, .22, .09), i == 1 ? 3. : 1.);
      for (int i = 0; i < 4; i++) { float j = float(i); vec3 q = p - vec3(1.1, .16 + j * .36, .1); s = add(s, box(q, vec3(.78 - j * .15, .13, .42), .07), i == 2 ? 3. : 2.); }`,
    colors: ["#17303A", "#4B93AE", "#2B607A", "#DFA283", "#C9D2E3"],
  },
  "system-design": {
    eye: [3.3, 3.4, 7.3], look: [0, 0.86, 0],
    map: `
      s = add(s, box(p - vec3(0, .14, 0), vec3(1.7, .13, 1.15), .12), 2.); s = add(s, box(p - vec3(0, .82, 0), vec3(1.45, .12, .98), .11), 1.); s = add(s, box(p - vec3(0, 1.46, 0), vec3(1.2, .11, .8), .1), 4.);
      vec3 a = vec3(abs(p.x) - .98, p.y - .48, abs(p.z) - .6); s = add(s, length(a) - .22, 3.);
      vec3 b = vec3(abs(p.x) - .78, p.y - 1.14, abs(p.z) - .46); s = add(s, length(b) - .2, 3.);
      s = add(s, length(p - vec3(0, 1.98, 0)) - .42, 2.);`,
    colors: ["#1B2742", "#5B78B8", "#34487A", "#DFA283", "#C9D2E3"],
  },

  // For the end of the home page.
  student: {
    ...FRONT,
    map: `
      for (int i = 0; i < 3; i++) { float j = float(i); vec3 q = p - vec3(.08 * sin(j * 4.), .2 + j * .4, 0); q.xz *= rot(.25 * sin(j * 5. + 1.)); s = add(s, box(q, vec3(1.15 - j * .1, .18, .75), .08), i == 1 ? 4. : 1. + step(1.5, j)); }
      vec3 h = p - vec3(0, 1.62, 0); h.xz *= rot(.6); s = add(s, box(h, vec3(.78, .045, .78), .04), 2.); s = add(s, disc(p - vec3(0, 1.43, 0), .46, .18, .06), 2.);
      s = add(s, rod(h, vec3(.7, .02, .7), vec3(.74, -.5, .74), .03), 3.); s = add(s, length(h - vec3(.74, -.55, .74)) - .1, 3.);`,
    colors: ["#1B2742", "#5B78B8", "#34487A", "#DFA283", "#C9D2E3"],
  },
};

const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const vec = (values) => `vec3(${values.map((v) => v.toFixed(4)).join(",")})`;

export const shaderFor = (scene, { dark = false } = {}) => {
  const room = dark ? scene.dark : scene.colors[0];
  return `#version 300 es
precision highp float;
uniform vec2 size; uniform vec2 jitter; out vec4 color;
${HELPERS}
vec2 map(vec3 p) { vec2 s = vec2(p.y, 0.); ${scene.map} return s; }
vec3 normal(vec3 p) { vec2 e = vec2(.0012, 0); return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x)); }
float shade(vec3 p, vec3 l) { float t = .04, r = 1.; for (int i = 0; i < 34; i++) { float h = map(p + l * t).x; r = min(r, .5 + .5 * h / (.11 * t)); if (r < 0. || t > 9.) break; t += clamp(h, .03, .4); } r = clamp(r, 0., 1.); return r * r * (3. - 2. * r); }
float corner(vec3 p, vec3 n) { float a = 0., k = 1.; for (int i = 1; i <= 6; i++) { float h = .09 * float(i); a += (h - map(p + n * h).x) * k; k *= .72; } return clamp(1. - .95 * a, 0., 1.); }
void main() {
  vec2 uv = (gl_FragCoord.xy + jitter - .5 * size) / size.y;
  vec3 eye = ${vec(scene.eye)}, w = normalize(${vec(scene.look)} - eye), u = normalize(cross(w, vec3(0, 1, 0))), v = cross(u, w);
  vec3 ray = normalize(uv.x * u + uv.y * v + 2.15 * w);
  vec3 room = ${vec(rgb(room))}; float dim = ${dark ? ".62" : "1."};
  float t = 1.; vec2 hit = vec2(1., -1.);
  for (int i = 0; i < 150; i++) { hit = map(eye + ray * t); if (hit.x < .0006 * t || t > 40.) break; t += hit.x * .85; }
  vec3 result = room;
  if (t < 40.) {
    vec3 p = eye + ray * t, n = normal(p), l = normalize(vec3(-.55, 1.05, .62));
    float m = hit.y, soft = corner(p, n), sun = shade(p + n * .01, l);
    vec3 clay = m < .5 ? room : m < 1.5 ? ${vec(rgb(scene.colors[1]))} : m < 2.5 ? ${vec(rgb(scene.colors[2]))} : m < 3.5 ? ${vec(rgb(scene.colors[3]))} : ${vec(rgb(scene.colors[4]))};
    float wrap = clamp((dot(n, l) + .35) / 1.35, 0., 1.);
    if (m < .5) result = room * mix(${dark ? ".42" : ".58"}, 1., sun * (.3 + .7 * soft));
    else {
      vec3 sky = mix(room * .75 + .12, vec3(1.), .5 + .5 * n.y);
      result = clay * (wrap * mix(.34, 1., sun) * .8 + sky * .34 * soft);
      result += .05 * pow(max(dot(n, normalize(l - ray)), 0.), 26.) * sun + .07 * pow(1. - max(dot(n, -ray), 0.), 3.5) * soft;
      result *= dim;
    }
    result = mix(result, room, smoothstep(9., 24., t));
  }
  float alpha = 1.;
  vec3 final = pow(result, vec3(1. / 2.2));
  ${scene.clear ? "if (t >= 40. || hit.y < .5) { alpha = clamp(1. - (final / pow(room, vec3(1. / 2.2))).g, 0., 1.); final = vec3(0.); }" : ""}
  color = vec4(final * alpha, alpha); // multiplied, so that averaging the edges is correct
}`;
};
