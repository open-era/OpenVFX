import { defineShape } from '../core/define.ts';

export const beachSieve = defineShape({
  name: 'beach-sieve',
  about: 'A rolled metal lip around two crossing sets of bowed wires.',
  params: { cells: 4 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float rim = abs(r - 0.815) - 0.099;
    vec2 q = vec2(uv.x + uv.y, uv.x - uv.y) * 0.7071;
    q *= 0.84 + 0.24 * r * r;
    vec2 wires = abs(fract(q * p_cells + 0.5) - 0.5) / p_cells;
    float wire = PIXEL > 0.0 ? max(0.019, PIXEL * 0.39) : 0.032;
    float mesh = max(min(wires.x, wires.y) - wire, r - 0.765);
    float edge = fillw(rim, 0.18);
    vec3 braid = mix(c1, c0, 0.26 + 0.47 * step(wires.x, wires.y));
    float light = clamp(0.46 + 0.45 * uv.y - 0.24 * uv.x, 0.0, 1.0);
    vec3 rimColor = mix(c1, c0, 0.2 + 0.8 * light);
    rimColor = mix(rimColor, c2, stroke(r - 0.84, 0.042) * (0.28 + 0.72 * light));
    return vec4(mix(braid, inked(rimColor, rim * 1.6), edge), max(edge, fillw(mesh, 0.065)));
  }`,
});

export const sieveGrip = defineShape({
  name: 'sieve-grip',
  about: 'Rounded grip with a binding at the neck and a hole for hanging it up.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.0, 0.36);
    float handle = length(vec2(q.x - clamp(q.x, -0.66, 0.74), q.y)) - (0.21 - 0.05 * q.x);
    float hole = length(q + vec2(0.65, 0.0)) - 0.102;
    float d = max(handle, -hole);
    vec3 shade = mix(c1, c0, smoothstep(-0.12, 0.03, q.y));
    shade = mix(shade, c2, 0.78 * stroke(q.y - 0.095, 0.043));
    shade = mix(shade, c2, fillw(abs(q.x - 0.52) - 0.085, 0.15));
    return vec4(inked(shade, d), fillw(d, 0.35));
  }`,
});

export const beachScallop = defineShape({
  name: 'beach-scallop',
  about: 'A fluted fan shell with a narrow hinge, scalloped rim and growth band.',
  params: { ribs: 7 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.32 + vec2(0.0, 0.66);
    float a = atan(q.x, max(q.y, 0.001));
    float r = length(q);
    float flute = cos(a * p_ribs * 3.45);
    float lip = 1.447 - 0.51 * a * a + 0.055 * flute;
    float side = 0.62 * abs(q.x) - 0.785 * q.y - 0.046;
    float fan = max(r - lip, side);
    float hinge = max(abs(q.x) - 0.31 + 0.39 * q.y, abs(q.y - 0.06) - 0.146);
    float d = min(fan, hinge);
    float ridge = smoothstep(-0.84, 0.93, flute);
    vec3 shell = mix(c1, c0, 0.25 + 0.67 * ridge);
    shell = mix(shell, c2, (0.14 + 0.64 * ridge) * smoothstep(0.29, 1.24, r));
    shell = mix(shell, c1, 0.65 * stroke(r - lip + 0.19, 0.075));
    shell = mix(shell, c2, 0.78 * fillw(hinge, 0.25));
    return vec4(inked(shell, d), fillw(d, 0.56));
  }`,
});
