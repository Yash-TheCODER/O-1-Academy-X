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
export const SCENES = {
  payments: {
    map: `
      vec3 q = p - vec3(-.35, .87, -.1); q.xz *= rot(.38); q.yz *= rot(-.24); q.xy *= rot(.1);
      s = add(s, box(q, vec3(1.32, .84, .07), .07), abs(q.y - .36) < .15 ? 2. : 1.);
      s = add(s, box(q - vec3(-.8, -.18, .07), vec3(.2, .15, .03), .03), 4.);
      vec3 c = p - vec3(1.2, .56, .75); c.xz *= rot(-.35); c.yz *= rot(1.35);
      s = add(s, coin(c, .56), 3.);
      s = add(s, length(p - vec3(-1.75, .24, 1.)) - .24, 2.);`,
    eye: [0.7, 2.2, 7.2], look: [0, 0.78, 0],
    colors: ["#BFC5D8", "#8F9BC4", "#5F6B95", "#D9B4B4", "#D5DAE8"],
  },
  ledgers: {
    map: `
      for (int i = 0; i < 4; i++) {
        float y = .1 + float(i) * .19, j = float(i);
        s = add(s, coin(p - vec3(-1. + .03 * sin(j * 5.), y, .02 * cos(j * 3.)), .52), 1.);
        s = add(s, coin(p - vec3(1. + .03 * cos(j * 4.), y, .02 * sin(j * 7.)), .52), 2.);
      }
      s = add(s, box(p - vec3(0, .86, 0), vec3(1.75, .07, .5), .07), 4.);
      s = add(s, length(p - vec3(0, 1.32, 0)) - .39, 3.);`,
    eye: [1.6, 2.3, 7.4], look: [0, 0.72, 0],
    colors: ["#B9CBC2", "#87A898", "#66897C", "#CDB4C3", "#DCE6E0"],
  },
  reliability: {
    map: `
      vec3 q = p - vec3(.1, 1.12, -.1); q.xz *= rot(.75); q.yz *= rot(1.5708);
      s = add(s, ring(q, .92, .2), 1.);
      s = add(s, length(p - vec3(.1, 1.12, -.1)) - .4, 3.);
      s = add(s, disc(p - vec3(.1, .02, -.1), 1.5, .07, .06), 4.);
      s = add(s, length(p - vec3(-1.6, .2, .95)) - .2, 2.);`,
    eye: [0.2, 2.1, 7.2], look: [0, 0.92, 0],
    colors: ["#B4C9D1", "#7FA3B0", "#5B7F8E", "#D8B5AE", "#D3E1E6"],
  },
  "routing-risk": {
    map: `
      float d = rod(p, vec3(-2.5, .3, .3), vec3(-.7, .3, .1), .2);
      d = melt(d, rod(p, vec3(-.7, .3, .1), vec3(1.3, .3, -1.15), .2), .3);
      d = melt(d, rod(p, vec3(-.7, .3, .1), vec3(1.65, .3, .05), .2), .3);
      d = melt(d, rod(p, vec3(-.7, .3, .1), vec3(1.0, .3, 1.15), .2), .3);
      s = add(s, d, 1.);
      s = add(s, length(p - vec3(1.3, .5, -1.15)) - .5, 2.);
      s = add(s, length(p - vec3(1.65, .5, .05)) - .5, 2.);
      s = add(s, box(p - vec3(1.05, .46, 1.2), vec3(.42), .12), 3.);
      s = add(s, length(p - vec3(-2.05, .72, .24)) - .26, 4.);`,
    eye: [-1.1, 4.3, 6.8], look: [-0.25, 0.3, 0.05],
    colors: ["#C3C0D6", "#A19CC6", "#746F9F", "#D3A9A9", "#E1DFEC"],
  },
  disputes: {
    map: `
      vec3 l = p - vec3(-.62, .94, 0), r = p - vec3(.62, .94, 0);
      s = add(s, cut(length(l) - .94, -l.x, .06), 1.);
      s = add(s, cut(length(r) - .94, r.x, .06), 2.);
      vec3 q = p - vec3(0, .6, 0); q.xy *= rot(1.5708);
      s = add(s, coin(q, .58), 3.);
      s = add(s, length(p - vec3(1.8, .2, .85)) - .2, 4.);`,
    eye: [2.0, 2.3, 7.0], look: [0, 0.8, 0],
    colors: ["#D3BFC4", "#B896A2", "#8E7285", "#A9BDB4", "#EADDE0"],
  },
  scaling: {
    map: `
      for (int i = 0; i < 5; i++) {
        float h = .16 + float(i) * .19;
        s = add(s, disc(p - vec3(-1.76 + float(i) * .88, h, 0), .36, h, .1), i == 4 ? 2. : 1.);
      }
      s = add(s, length(p - vec3(1.76, 2.17, 0)) - .33, 3.);
      s = add(s, length(p - vec3(-1.1, .2, 1.)) - .2, 4.);`,
    eye: [1.9, 2.7, 7.6], look: [0.05, 0.95, 0],
    colors: ["#BCC9CB", "#93ABAE", "#5F7D83", "#C9AFC6", "#DDE6E7"],
  },
  architecture: {
    map: `
      s = add(s, box(p - vec3(0, .14, 0), vec3(1.7, .13, 1.15), .12), 2.);
      s = add(s, box(p - vec3(0, .82, 0), vec3(1.45, .12, .98), .11), 1.);
      s = add(s, box(p - vec3(0, 1.46, 0), vec3(1.2, .11, .8), .1), 4.);
      vec3 a = vec3(abs(p.x) - .98, p.y - .48, abs(p.z) - .6); s = add(s, length(a) - .22, 3.);
      vec3 b = vec3(abs(p.x) - .78, p.y - 1.14, abs(p.z) - .46); s = add(s, length(b) - .2, 3.);
      s = add(s, length(p - vec3(0, 1.98, 0)) - .42, 2.);`,
    eye: [3.0, 3.1, 6.6], look: [0, 0.95, 0],
    colors: ["#BAC6D0", "#94A8BC", "#647A93", "#CBB3C6", "#DAE3EA"],
  },
  welcome: {
    map: `
      float d = box(p - vec3(0, 1.2, -.3), vec3(1.25, 1.35, .3), .22);
      float gap = min(disc(vec3(p.x, p.z + .3, p.y - 1.2), .66, .8, .02), box(p - vec3(0, .4, -.3), vec3(.66, .82, .8), .02));
      s = add(s, cut(d, gap, .1), 1.);
      s = add(s, box(p - vec3(0, .06, .5), vec3(1.05, .06, .8), .06), 4.);
      s = add(s, length(p - vec3(.1, .52, .55)) - .4, 3.);
      s = add(s, disc(p - vec3(1.75, .3, .5), .26, .3, .08), 2.);
      s = add(s, length(p - vec3(-1.7, .26, .75)) - .26, 2.);`,
    eye: [1.5, 2.2, 7.4], look: [0, 1.0, 0],
    colors: ["#BDCAC9", "#93AFAC", "#64837F", "#CFB3BD", "#DEE8E7"],
  },
  hero: {
    map: `
      vec3 q = p - vec3(.55, 1.6, -1.); q.xz *= rot(.35); q.yz *= rot(1.5708);
      s = add(s, ring(q, 1.3, .27), 1.);
      vec3 c = p - vec3(-.15, 1.0, .25); c.xz *= rot(.42); c.yz *= rot(-.26); c.xy *= rot(.16);
      s = add(s, box(c, vec3(1.3, .82, .07), .07), abs(c.y - .35) < .14 ? 2. : 4.);
      s = add(s, box(c - vec3(-.78, -.18, .07), vec3(.2, .15, .03), .03), 3.);
      for (int i = 0; i < 6; i++) { float j = float(i); s = add(s, coin(p - vec3(2.35 + .035 * sin(j * 5.), .1 + j * .19, .05 + .03 * cos(j * 3.)), .56), 2.); }
      for (int i = 0; i < 3; i++) { float j = float(i); s = add(s, coin(p - vec3(1.45 + .03 * cos(j * 4.), .1 + j * .19, 1.05), .5), 3.); }
      s = add(s, length(p - vec3(2.35, 1.6, .05)) - .38, 3.);
      s = add(s, length(p - vec3(-2.05, .42, .35)) - .42, 1.);
      s = add(s, length(p - vec3(-1.35, .2, 1.35)) - .2, 3.);
      s = add(s, disc(p - vec3(-2.3, .5, -1.1), .42, .5, .12), 2.);`,
    eye: [0.8, 2.6, 9.4], look: [0.1, 1.12, 0],
    colors: ["#E8ECEE", "#A5BFBB", "#7391A2", "#CFB5C0", "#C2CADD"],
    dark: "#1D2428",
    clear: true, // no room, only the things and their shadows, so it blends into the page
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
