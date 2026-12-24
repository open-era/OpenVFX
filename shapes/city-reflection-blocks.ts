import { defineShape } from '../core/define.ts';

// Shared layout of the blocky city: towers standing on the kerb line at y = 0, spread across x -1..1 in
// reach units. Both the upright skyline and its mirrored reflection in the wet street read the same layout,
// so the blocks above and below line up. Returns (body distance, lit window mask, window tone, block tone).
const towerLib = `
vec4 cityBlocks(vec2 g, float tall, float count, float seed) {
  float d = 1e4;
  float win = 0.0;
  float tone = 0.0;
  float bodyTone = 0.0;
  float n = clamp(count, 1.0, 8.0);
  float span = 2.0 / n;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float h1 = hash21(vec2(fi * 1.37 + seed * 13.1, 2.3 + seed * 5.7));
    float h2 = hash21(vec2(fi * 2.11 + 4.7, seed * 9.3 + 1.1));
    float h3 = hash21(vec2(fi * 3.07 + 9.2, seed * 7.1 + 4.9));
    float cx = -1.0 + span * (fi + 0.5) + (h1 - 0.5) * span * 0.14;
    float w = span * (0.66 + 0.2 * h2);
    float peak = 0.50 + 0.50 * sin(3.14159265 * (fi + 0.5) / n);
    float h = tall * peak * (0.30 + 0.54 * h3);
    vec2 q = abs(g - vec2(cx, h * 0.5)) - vec2(w * 0.5, h * 0.5);
    float box = max(q.x, q.y);
    // Stepped crown on some towers so the skyline is not a row of flat slabs.
    float capW = w * (0.4 + 0.25 * h1);
    float capH = tall * (0.04 + 0.03 * h2) * step(0.45, h2) * on;
    vec2 cq = abs(g - vec2(cx, h + capH * 0.5)) - vec2(capW * 0.5, capH * 0.5);
    box = min(box, mix(1e4, max(cq.x, cq.y), step(0.001, capH)));
    d = min(d, mix(1e4, box, on));
    bodyTone = max(bodyTone, on * (0.35 + 0.65 * h2));

    // Lit window grid on the front face of the block.
    float padY = 0.035 * tall;
    float cols = max(2.0, floor(w / 0.085 + 0.5));
    float rows = max(2.0, floor((h - 2.0 * padY) / 0.11 + 0.5));
    float px = w / cols;
    float py = (h - 2.0 * padY) / rows;
    vec2 grid = vec2((g.x - (cx - w * 0.5)) / px, (g.y - padY) / py);
    vec2 cell = floor(grid);
    vec2 f = fract(grid);
    float inside = step(0.0, grid.x) * step(grid.x, cols) * step(0.0, grid.y) * step(grid.y, rows) * on;
    float winD = max((abs(f.x - 0.5) - 0.28) * px, (abs(f.y - 0.5) - 0.26) * py);
    float wcov = fillw(winD, 0.06);
    float lit = step(0.40, hash21(cell + vec2(fi * 7.3 + seed * 31.0, seed * 17.0 + 2.0)));
    float wm = wcov * lit * inside;
    win = max(win, wm);
    tone = max(tone, wm * hash21(cell + vec2(3.1, fi * 4.7 + 9.0)));

    // Roof antenna and its beacon on the taller blocks.
    float antH = tall * 0.07 * step(0.52, h1) * on;
    float antBase = h + capH;
    float antD = max(abs(g.x - cx) - 0.006 * tall, abs(g.y - (antBase + antH * 0.5)) - antH * 0.5);
    float hasAnt = step(0.001, antH);
    d = min(d, mix(1e4, antD, hasAnt));
    float beacon = (1.0 - smoothstep(0.0, 0.035 * tall, length(g - vec2(cx, antBase + antH)))) * hasAnt;
    win = max(win, beacon);
    tone = max(tone, beacon);
  }
  return vec4(d, win, tone, bodyTone);
}
`;

export const citySkyline = defineShape({
  name: 'city-reflection-skyline',
  about: 'A blocky night skyline of towers with grids of lit windows, roof antennas and blinking beacons.',
  params: { tall: 1.5, towers: 6, far: 0, seed: 0 },
  glsl: `${towerLib}
vec4 shape(vec2 uv) {
  float far = step(0.5, p_far);
  float seed = PLAY + p_seed + far * 7.3;
  float count = min(p_towers + far * 1.0, 8.0);
  float tall = p_tall;
  vec2 g = vec2(uv.x * 1.07, uv.y * (tall * 0.5 + 0.07) + tall * 0.5);
  vec4 t = cityBlocks(g, tall, count, seed);
  float du = t.x;
  float lit = clamp(t.y, 0.0, 1.0) * mix(1.0, 0.72, far);
  // Deep secondary walls with an accent wash low down, dimmer in the far row.
  vec3 wall = mix(c1, c2, mix(0.06 + 0.34 * (1.0 - smoothstep(0.0, tall, g.y)) + 0.22 * t.w, 0.45, far));
  wall *= mix(1.0, 0.72, far);
  // Lit windows and roof beacons swing between the hot core and the accent.
  vec3 winCol = mix(c0, c2, 0.45 * t.z) * mix(1.0, 0.74, far);
  vec3 col = mix(wall, winCol, lit);
  col = mix(col, c0, EDGE * 0.32 * lit * halo(max(t.x, 0.0), 0.16));
  return vec4(inked(col, du), fillw(du, 0.45));
}
`,
});

export const cityReflection = defineShape({
  name: 'city-reflection-blocks',
  about: 'A mirrored city in a wet street, split into square blocks that turn in a staggered wave.',
  params: { tall: 1.5, towers: 6, cols: 5, gap: 0.32, ripple: 0.06, twist: 1, spin: 1.0472, sway: 0, seed: 0 },
  glsl: `${towerLib}
vec4 shape(vec2 uv) {
  // Reach units: x -1..1 across the street, y 0..2 down the wet street from the kerb line.
  vec2 g = vec2(uv.x, 1.0 - uv.y);
  float cols = clamp(floor(p_cols + 0.5), 2.0, 8.0);
  float s = 2.0 / cols;
  float seed = PLAY + p_seed;
  float ph = T * 6.2831853 / 6.0;

  // Wet street patch: a rounded slab with a gently wobbling edge.
  vec2 gs = g - vec2(0.0, 1.0);
  vec2 qq = abs(gs) - vec2(0.84, 0.84);
  float sdStreet = length(max(qq, 0.0)) + min(max(qq.x, qq.y), 0.0) - 0.085;
  sdStreet += 0.02 * (vnoise(vec2(g.x * 2.7 + seed * 17.0, g.y * 2.3 + seed * 3.0)) - 0.5);
  float street = fillw(sdStreet, 0.5);

  // Square reflection blocks in a cols x cols grid; each turns in place in a staggered wave.
  vec2 cell = floor(vec2((g.x + 1.0) / s, g.y / s));
  vec2 q = (vec2(fract((g.x + 1.0) / s), fract(g.y / s)) - 0.5) * s;
  vec2 centre = vec2(-1.0 + (cell.x + 0.5) * s, (cell.y + 0.5) * s);
  float hsh = hash21(cell + vec2(seed * 41.0, seed * 23.0 + 3.7));
  float phase = (cell.x + cell.y * 0.72) * p_twist + hsh * 1.4;
  float theta = phase + p_spin * T + p_sway * sin(6.2831853 * U + phase);
  vec2 p = rot2(theta) * q;
  float halfTile = 0.5 * s * (1.0 - p_gap);
  float tileD = max(abs(p.x), abs(p.y)) - halfTile;

  // Mirrored city image, bent and sliced by the wet street ripple.
  vec2 gS = centre + p;
  float wav = sin(gS.y * 13.0 + gS.x * 3.1 + ph * 2.1 + seed * 12.0)
            + 0.5 * sin(gS.y * 27.0 - gS.x * 5.3 - ph * 3.4 + seed * 5.0);
  float gx = gS.x + p_ripple * (0.45 + 0.55 * min(gS.y, 1.4)) * wav;
  float gy = gS.y + p_ripple * 0.4 * cos(gS.y * 11.0 + gS.x * 2.0 - ph * 2.6);
  float skyY = gy * 0.5 * p_tall;
  vec4 t = cityBlocks(vec2(gx, skyY), p_tall, clamp(p_towers, 1.0, 8.0), seed);
  float bodyCov = fillw(t.x, 0.12);
  float lit = clamp(t.y, 0.0, 1.0);
  vec3 water = mix(c1, c2, 0.52) * 0.42;
  vec3 wallRef = mix(c1, c2, 0.22 + 0.30 * (1.0 - smoothstep(0.0, p_tall, skyY)) + 0.18 * t.w);
  wallRef = mix(wallRef, water, 0.18);
  vec3 winRef = mix(c0, c2, 0.3 * t.z);
  vec3 refl = mix(water, wallRef, bodyCov);
  refl = mix(refl, winRef, lit);
  refl *= 0.82 + 0.18 * sin(gy * 20.0 + gx * 4.5 + ph * 2.7);
  refl = mix(refl, c0, EDGE * 0.34 * lit * halo(max(t.x, 0.0), 0.14));

  // Turning block rim catches a glint as it swings.
  float edge = halfTile - max(abs(p.x), abs(p.y));
  float rim = 1.0 - smoothstep(0.0, 0.026, edge);
  float glintT = 0.5 + 0.5 * sin(theta * 2.0 + hsh * 6.0);
  vec3 tileCol = mix(refl, mix(c2, c0, 0.35 + 0.5 * glintT), rim * 0.8);
  tileCol = inked(tileCol, tileD);

  // Grout of wet stone between the blocks, with the blocks' soft shadow.
  vec3 base = mix(c1, c2, 0.34) * 0.46;
  float seamGlint = 0.5 + 0.5 * sin(g.y * 15.0 + g.x * 4.2 + ph * 2.3);
  base = mix(base, c0, 0.08 * seamGlint);
  float shadow = 1.0 - smoothstep(0.0, 0.075, tileD + 0.015);
  base *= 1.0 - 0.4 * shadow;

  vec3 col = mix(base, tileCol, fillw(tileD, s * 0.45));
  col = inked(col, sdStreet);
  return vec4(col, street);
}
`,
});
