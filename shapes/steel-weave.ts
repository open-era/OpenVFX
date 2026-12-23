import { defineShape } from '../core/index.ts';

// The three passes use the same wire coordinates, even when the screen itself is hidden.
export const steelWeave = defineShape({
  name: 'steel-weave',
  about: 'Alternating wire crowns and a grazing reflection on a rolled steel grille.',
  params: {
    pass: 0, height: 0.57, count: 12, gauge: 0.14, slant: 0.4, breadth: 0.32,
    travel: 0, rim: 0.06, tint: 1, strength: 1, reveal: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
    vec2 box = vec2(0.91, p_height);
    vec2 corner = abs(uv) - box + 0.075;
    float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.075;
    float frame = fillw(edge, 0.055) * (1.0 - fillw(edge + p_rim, 0.045));
    float inside = fillw(edge + p_rim * 0.94, 0.05);
    float pitch = 1.8 / p_count;
    vec2 grid = vec2(uv.x + uv.y, uv.x - uv.y) / pitch;
    vec2 cell = floor(grid + 0.5);
    vec2 wire = grid - cell;
    float over = mod(cell.x + cell.y, 2.0);
    float gauge = min(0.32, max(p_gauge, PIXEL * 0.68 / pitch));
    vec2 d = (abs(wire) - gauge) * pitch * 0.7071;
    float mesh = fillw(min(d.x, d.y), 0.028) * inside;
    float pick = mix(step(d.y, d.x), over, fillw(max(d.x, d.y), 0.02));
    float across = mix(wire.x, wire.y, pick) / gauge;
    float along = mix(grid.y, grid.x, pick);
    float knuckle = 0.5 + 0.5 * cos(3.141593 * (along + mix(cell.x, cell.y + 1.0, pick)));
    float crown = max(0.0, 1.0 - abs(across + 0.28));
    float bevel = clamp(-edge / p_rim, 0.0, 1.0);
    float lip = max(0.0, 1.0 - abs(4.0 * bevel - 1.0));
    vec2 screw = abs(uv) - box + vec2(p_rim * 0.62);
    float bolt = fillw(length(screw) - p_rim * 0.31, 0.018);
    float body = max(mesh, max(frame, bolt));
    float y = uv.y / p_height;
    float crossLight = uv.x - p_slant * uv.y - p_travel + (PLAY - 0.5) * 0.12;
    float track = y - (PLAY - 0.5) * 0.52 + uv.x * 0.22;
    float band = exp(-pow(abs(abs(crossLight) / p_breadth), 2.0) - 1.45 * track * track);
    float veil = 1.0 - smoothstep(p_reveal * 1.53 - 0.29, p_reveal * 1.53, length(vec2(uv.x, y * 0.61)));
    float silver = (c0.r + c0.g + c0.b) / 3.0;
    vec3 base = mix(vec3(silver), c0, p_tint);
    vec3 steel = mix(base, c1, p_tint * (0.15 + 0.16 * knuckle));
    float ridge = mix(0.44 * crown * knuckle, 0.18 + 0.57 * lip, frame);
    steel = mix(steel, c2, p_tint * ridge);
    float relief = mix(0.22 + crown * (0.27 + 0.42 * knuckle), 0.24 + 0.52 * lip + 0.1 * bevel, frame);
    vec3 rgb = steel * relief;
    rgb = mix(rgb, c2 * (0.37 + 0.43 * step(0.0, screw.y - screw.x)), bolt);
    float coverage = body;
    if (p_pass > 0.5) {
      float shine = band * (0.38 + 0.62 * crown) * (0.55 + 0.45 * knuckle);
      shine = mix(shine, (0.32 + 0.68 * lip) * exp(-1.5 * abs(crossLight) / p_breadth), frame);
      float gleam = pow(band, 3.0) * smoothstep(0.28, 0.86, crown) * knuckle;
      rgb = mix(mix(c0, c1, 0.23 + 0.55 * crown), c2, gleam) * (0.66 + 0.34 * shine);
      coverage = body * clamp((shine + 0.38 * gleam) * p_strength, 0.0, 1.0);
    }
    if (p_pass > 1.5) {
      float knot = length(vec2(wire.x, wire.y) * vec2(1.0, 0.72));
      float speck = fillw((knot - gauge * 1.18) * pitch, 0.023);
      float scatter = hash21(mod(cell, 17.0) + PLAY * 3.0);
      coverage = inside * speck * smoothstep(0.14, 0.9, band) * (0.25 + 0.75 * scatter) * p_strength;
      rgb = mix(c0, c1, scatter);
    }
    if (EDGE < 0.2) {
      coverage = step(0.27, coverage * veil);
    } else {
      coverage *= veil;
    }
    return vec4(rgb, clamp(coverage, 0.0, 1.0));
  }`,
});
