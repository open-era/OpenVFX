// Custom shape for destruction.microscopic-shell-break: a tiny porous spherical micro-shell (diatom/pollen
// skeleton) with a bright membrane rim, a fine hexagonal pore lattice on the sphere, a hollow inner ring, and
// branching hairline fractures that race across it before the fissures open and the shell splits into plates.
//
// c0 (`primary`): bright outer rim, hollow inner membrane ring and lit side of the film
// c1 (`secondary`): hexagonal rib lattice and the translucent shell film
// c2 (`accent`): microscopic pore dots and the jagged fracture seams with their glow
import { defineShape } from '../core/define.ts';

export const microShell = defineShape({
  name: 'micro-shell',
  about:
    'A porous microscopic spherical shell: bright rim, hexagonal pore lattice and hollow inner ring, cracking along jagged hairline fractures until it splits apart.',
  params: {
    /** Shell radius as a fraction of the quad's half-size. Leave room outside for the rim glow. */
    radius: 0.8,
    /** Rim thickness multiplier. */
    rim: 1,
    /** Pore cells across the visible face; rounded to a whole number. */
    cells: 7,
    /** Line thickness multiplier (pass a larger value in flat themes). */
    line: 1,
    /** Fracture growth 0..1 and beyond: longer, wider jagged cracks. */
    crack: 0,
    /** Fracture reach multiplier from the effect's own fracture parameter. */
    reach: 1,
    /** Break apart 0 (intact) to 1 (gone): fissures open and the plates erode away. */
    brk: 0,
    /** 1 draws with no see-through film, for flat themes that have no transparency. */
    solid: 0,
  },
  glsl: `
float shellHex(vec2 p) {
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 a = mod(p, r) - r * 0.5;
  vec2 b = mod(p - r * 0.5, r) - r * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 q = abs(g);
  return 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);
}
vec4 shellOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
// Distance to a jagged fracture ray from the origin, over t in 0..len, in unit-sphere coordinates.
float crackRay(vec2 q, float ang, float len, float wig, float salt) {
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 nrm = vec2(-dir.y, dir.x);
  float t = dot(q, dir);
  float c = dot(q, nrm);
  float tc = clamp(t, 0.0, len);
  float j1 = (vnoise(vec2(tc * 7.5, salt)) - 0.5) * wig;
  float j2 = (vnoise(vec2(tc * 21.0, salt + 5.0)) - 0.5) * wig * 0.4;
  return length(vec2(t - tc, c + j1 + j2));
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float brk = clamp(p_brk, 0.0, 1.0);
  if (brk >= 0.995) return vec4(0.0);

  float R = clamp(p_radius, 0.2, 0.98);
  float len = length(uv);
  float d = len - R;
  vec2 s = uv / R;
  float r2 = min(dot(s, s), 1.0);
  float z = sqrt(1.0 - r2);
  float edge = 1.0 - z;
  float base = fillw(d, 0.6);
  float edgeM = mix(
    (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)))),
    step(max(abs(uv.x), abs(uv.y)), 0.96),
    S
  );

  // Pore lattice lives on the sphere surface, turning slowly with time.
  vec3 n = vec3(s, z);
  n.yz = rot2(0.3) * n.yz;
  float cells = max(2.0, floor(p_cells + 0.5));
  vec2 g = vec2(atan(n.x, n.z), asin(clamp(n.y, -1.0, 1.0))) * (cells * 2.0 / TURN);
  g += vec2(PLAY * 5.0 + T * 1.1, PLAY * 2.3);
  float h = shellHex(g);
  float cellU = (TURN / (cells * 2.0)) * R;
  float edgeDist = h * cellU;
  float centerDist = (0.5 - h) * cellU;
  float gate = mix(
    (1.0 - smoothstep(0.82, 1.0, sqrt(r2))),
    step(sqrt(r2), 0.94),
    S
  );

  float poreR = cellU * mix(0.20, 0.26, S);
  float poreMask = fillw(centerDist - poreR, 0.3) * gate;
  float ribW = max(0.007, mix(0.032, 0.042, S) * cellU) * p_line;
  float ribMask = stroke(edgeDist, ribW) * gate;

  // Hollow inner membrane ring.
  float innerW = max(0.009 * p_line, 0.9 * PIXEL);
  float innerMask = stroke(abs(len - 0.56 * R), innerW) * gate;

  // Bright outer membrane rim.
  float rimW = max(0.026 * p_rim, PIXEL * 0.85);
  float dRim = abs(d + rimW) - rimW;
  float rimMask = fillw(dRim, 0.3);

  // Branching jagged fractures racing out from a seeded point on the shell: four main rays and three short
  // forked branches, each wiggling independently.
  float growLen = clamp(1.05 * p_crack + 0.05, 0.0, 1.75) * clamp(p_reach, 0.2, 2.5);
  vec2 co = vec2(cos(PLAY * TURN) * 0.28 - 0.12, sin(PLAY * TURN) * 0.28 + 0.1);
  float dCr = 1e3;
  float salt = PLAY * 43.0 + 2.0;
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    float h1 = hash21(vec2(fk + 1.7, PLAY * 9.3));
    float h2 = hash21(vec2(fk + 4.1, PLAY * 17.0));
    bool branch = k >= 4;
    float ang = PLAY * TURN + fk * (TURN / 7.0) + (h1 - 0.5) * 0.9;
    float frac = branch ? 0.34 + 0.3 * h2 : 1.0 - 0.15 * fk * (0.4 + 0.6 * h2);
    vec2 root = co;
    if (branch) {
      float ab = PLAY * TURN + fk * 2.1 + h2 * 2.4;
      root = co + vec2(cos(ab), sin(ab)) * (0.26 + 0.2 * h1);
      ang = ab + (h1 - 0.5) * 0.7;
    }
    dCr = min(dCr, crackRay(s - root, ang, growLen * max(frac, 0.25), 0.22, salt + fk * 3.7));
  }
  float crkD = dCr * R;
  float flare = 1.0 + 0.55 * brk;
  float crkW = (0.009 + 0.014 * p_crack) * p_line * flare;
  float crkOn = smoothstep(0.0, 0.06, p_crack) * (1.0 - smoothstep(0.82, 1.0, brk));
  crkOn = mix(crkOn, step(0.5, crkOn), S);
  float crkMask = stroke(crkD, crkW) * base * crkOn;

  // Break apart: fissures gape open and irregular erosion eats the remaining plates.
  float gapW = 0.004 + 0.095 * brk;
  float cutMask = stroke(crkD, gapW) * smoothstep(0.0, 0.12, brk);
  float erN = fbm(s * 2.8 + vec2(PLAY * 13.0, PLAY * 7.0));
  float erode = smoothstep(0.32, 1.0, brk * 1.6 - erN * 0.45 + 0.05);
  float liveRaw = (1.0 - cutMask) * (1.0 - erode);
  float live = mix(liveRaw, step(0.5, liveRaw), S);
  float body = base * live;

  // Surface shading: a shell lit from the upper left, translucent film only in soft themes.
  float lit = clamp(0.55 - 0.55 * s.x - 0.32 * s.y, 0.0, 1.0);
  float shade = clamp(0.6 + 0.4 * lit, 0.55, 1.0);
  vec3 filmRgb = mix(c1, c0, 0.6 * lit) * shade;
  float filmA = (1.0 - S) * (0.10 + 0.36 * edge * edge + 0.16 * lit) * body;

  vec4 col = vec4(filmRgb, clamp(filmA, 0.0, 1.0));
  col = shellOver(vec4(c1, clamp(ribMask * body, 0.0, 1.0)), col);
  col = shellOver(vec4(c0, clamp(innerMask * body, 0.0, 1.0)), col);
  col = shellOver(vec4(c2, clamp(poreMask * body, 0.0, 1.0)), col);
  col = shellOver(vec4(c0, clamp(rimMask * live, 0.0, 1.0)), col);

  // Hot fracture seams in the main shell colour, with a soft glow in soft themes.
  float crkGlow = (1.0 - S) * EDGE * 0.85 * halo(crkD, 0.10 + 0.05 * p_crack) * base * crkOn;
  float crkKeep = mix(1.0 - 0.6 * erode, step(0.5, 1.0 - 0.6 * erode), S);
  col = shellOver(vec4(mix(c0, c1, 0.35), clamp(crkGlow * 0.55, 0.0, 1.0)), col);
  col = shellOver(vec4(mix(c0, c1, 0.35), clamp(crkMask * crkKeep, 0.0, 1.0)), col);

  // Soft crescent highlight on the upper left of the film, only in soft themes.
  vec2 hs = rot2(0.75) * (s - vec2(-0.42, 0.42));
  float hlD = length(hs / vec2(0.34, 0.16));
  float spec = (1.0 - S) * (1.0 - smoothstep(0.45, 1.0, hlD)) * (1.0 - smoothstep(0.72, 1.0, sqrt(r2)));
  col = shellOver(vec4(mix(c0, c1, 0.25), clamp(spec * 0.45 * body, 0.0, 1.0)), col);

  // Ink only the solid shell, before the soft outer halo.
  col.rgb = inked(col.rgb, d);

  // Soft outer rim glow, only outside the shell.
  float outside = smoothstep(-0.012, 0.012, d);
  float glowOut = (1.0 - S) * EDGE * 0.62 * halo(max(d, 0.0), 0.16) * outside * (1.0 - smoothstep(0.65, 1.0, brk));
  vec4 haloCol = vec4(c0, clamp(glowOut * 0.55, 0.0, 1.0));
  col = shellOver(col, haloCol);

  col.a *= edgeM;
  return vec4(clamp(col.rgb, 0.0, 1.0), clamp(col.a, 0.0, 1.0));
}`,
});
