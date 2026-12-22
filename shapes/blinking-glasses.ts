import { defineShape } from '../core/define.ts';

type TempleSolid = {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
};

/** One sleek spectacle temple arm running back from its pinned hinge along +away. Local axes are [right, away, up]. */
export function buildTempleArmSolid(side: -1 | 1, height: number, rim: number): TempleSolid {
  const x0 = side * 0.875;
  const x1 = side * 0.915;
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const yCenter = height * 0.57;
  const halfH = Math.min(0.038, Math.max(0.022, rim * 0.72));
  const ys = [0.06, 0.34, 0.68, 0.92];
  const zs = [
    [yCenter - halfH, yCenter + halfH],
    [yCenter - halfH * 0.92, yCenter + halfH * 0.96],
    [yCenter - halfH * 0.82, yCenter + halfH * 0.82],
    [yCenter - halfH * 1.15, yCenter + halfH * 0.45],
  ] as const;

  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    const id = positions.length / 3;
    positions.push(x, y, z);
    return id;
  };
  const rings = ys.map((y, i) => {
    const [zLo, zHi] = zs[i]!;
    // 0: bottom-left, 1: bottom-right, 2: top-right, 3: top-left
    return [add(minX, y, zLo), add(maxX, y, zLo), add(maxX, y, zHi), add(minX, y, zHi)] as const;
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    const a = rings[i]!;
    const b = rings[i + 1]!;
    for (let k = 0; k < 4; k += 1) {
      const kn = (k + 1) % 4;
      indices.push(a[k]!, a[kn]!, b[kn]!, a[k]!, b[kn]!, b[k]!);
    }
  }
  const f = rings[0]!;
  const e = rings[rings.length - 1]!;
  indices.push(f[0], f[3], f[2], f[0], f[2], f[1]);
  indices.push(e[0], e[1], e[2], e[0], e[2], e[3]);
  return { kind: 'custom', positions, indices };
}

// Work in half-frame widths. The brow sweeps up at the hinges and the lower rim draws in.
const contour = `
vec2 lensPoint(vec2 uv) {
  float x = abs(uv.x) - 0.488;
  float y = uv.y * 0.5 - 0.071 * x;
  return vec2(x * (1.0 - 0.22 * y), y);
}
float lensEdge(vec2 q) {
  float r = p_height * (0.68 - 0.22 * q.y / p_height);
  vec2 d = abs(q) - vec2(0.394, p_height) + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}`;

export const spectacleRims = defineShape({
  name: 'spectacle-rims', about: 'Swept brow rims joined by a saddle bridge, with pinned hinges.',
  params: { height: 0.29, rim: 0.04 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  vec2 p = vec2(abs(uv.x), uv.y * 0.5);
  float lens = lensEdge(q);
  float w = p_rim * (0.88 + 0.33 * q.y / p_height);
  float bridge = max(abs(p.y - 0.125 + 3.4*p.x*p.x) - 0.82*p_rim, p.x - 0.132);
  vec2 tab = abs(p - vec2(0.887, p_height * 0.57));
  float hinge = max(tab.x - 0.073, tab.y - 0.05);
  float edge = min(min(abs(lens) - w, bridge), hinge);
  vec3 metal = mix(c1, c0, smoothstep(-0.16, 0.21, q.y));
  float lip = fillw(abs(lens - w * 0.46) - 0.19*w, 0.05) * smoothstep(-0.2, 0.15, q.y);
  float stud = fillw(length(tab - vec2(0.025, 0.0)) - 0.012, 0.025);
  metal = mix(metal, c2, max(0.65 * lip, stud));
  return vec4(inked(metal, edge*4.5), fillw(edge, 0.096));
}`,
});

export const spectacleGlass = defineShape({
  name: 'spectacle-glass', about: 'Tinted curved lenses with a lighter bevel along the bottom edge.',
  params: { height: 0.29, tint: 0.6 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float d = lensEdge(q);
  float h = q.y / p_height + 1.3 * q.x*q.x;
  float sky = smoothstep(-0.42, 0.95, -h);
  vec3 glass = mix(c0, c1, sky * 0.27) * (0.5 + 0.18 * sky);
  float lower = smoothstep(0.4, 0.96, sky);
  glass = mix(glass, c2, lower * (0.35 + 0.48 * fillw(abs(d+0.055) - 0.014, 0.04)));
  return vec4(inked(glass, d * 4.0), fillw(d, 0.11) * p_tint);
}`,
});

export const lensSweep = defineShape({
  name: 'spectacle-sweep', about: 'Twin bars of reflected sky bent around the two lenses.',
  params: { height: 0.29, lean: 0.4, width: 0.05, shift: 0, rim: 0.04 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float d = lensEdge(q) + p_rim;
  float x = sign(uv.x) * q.x + 0.18 - p_lean*q.y + 0.6*q.y*q.y - p_shift;
  float bars = min(abs(x) - p_width, abs(x + 1.72*p_width) - 0.24*p_width);
  float level = smoothstep(-0.72, 0.9, q.y / p_height);
  vec3 band = mix(c0, c1, level * 0.28);
  float shine = EDGE > 0.2 ? 0.2 + 0.54*level : 1.0;
  return vec4(band, fillw(max(d, bars), 0.12) * shine);
}`,
});

export const mirroredLamps = defineShape({
  name: 'spectacle-lamps', about: 'Paired images of a row of blinking lamps, with hot centres, glare and a displaced internal reflection.',
  params: { height: 0.29, rim: 0.04, count: 4, radius: 0.062, phase: 0, shift: 0, level: 0, duty: 0.4, calm: 0 },
  glsl: `${contour}
vec4 shape(vec2 uv) {
  vec2 q = lensPoint(uv);
  float d = lensEdge(q) + p_rim;
  float side = sign(uv.x);
  float dx = 0.586 / p_count;
  float x = q.x * side - p_shift + side * 0.026;
  float i = clamp(floor(x/dx + 0.5*p_count), 0.0, p_count-1.0);
  float cx = (i - 0.5*(p_count-1.0)) * dx;
  float y = (p_level + 0.43*cx - 2.0*cx*cx) * p_height;
  vec2 v = vec2(x - cx, q.y - y);
  float wave = cos(6.2831853 * (p_phase - i / p_count));
  float lit = smoothstep(0.61-p_duty*1.85, 1.04-p_duty, wave);
  lit = mix(lit, 0.68 + 0.16*wave, p_calm);
  float r = p_radius * min(1.0, 5.45*dx) * (0.38 + 0.62*lit);
  vec2 a = vec2(v.x - 0.12*v.y, v.y*0.84);
  float bulb = length(a) - r;
  float ghost = length(a + vec2(-0.026, 0.083)) - 0.38*r;
  float ray = abs(v.x - 0.12*v.y)*1.45 + abs(v.y)*0.18 - r*(0.48*lit*lit - 0.055);
  float mask = min(min(bulb, ghost), ray);
  float hot = fillw(length(a) - r*0.56, 0.042);
  vec3 hue = mix(c0, c1, mod(i, 2.0));
  vec3 lamp = mix(hue, max(c2, hue * 1.45), max(hot, fillw(ray, 0.03)) * lit);
  float body = fillw(mask, 0.068);
  float windowFade = 1.0 - smoothstep(0.32*dx, 0.5*dx, abs(v.x));
  float mist = EDGE * lit * 0.71 * halo(max(0.0, bulb), 1.8*r) * windowFade;
  float power = EDGE > 0.2 ? 0.14 + lit*0.86 : 1.0;
  return vec4(lamp, fillw(d, 0.065) * max(body*power, mist));
}`,
});
