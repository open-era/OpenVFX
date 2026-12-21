import { defineShape } from '../core/define.ts';

export const woodPetal = defineShape({
  name: 'carved-wood-petals',
  about: 'Fluted flower cut from a single board, with a turned boss and a travelling reflection on the bevels.',
  params: { count: 8, fullness: 0.88, grain: 7, bevel: 0.25, beam: 0.32, button: 0.19,
    cut: 0, slope: 0.4, pass: 0, layer: 0, strength: 1, stained: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Fold the surface into radial wedges. A narrow root opens toward a rounded, pointed tip.
  float r = length(uv);
  float sector = 6.2831853 / p_count;
  float a = atan(uv.y, uv.x + 0.00001) - p_cut;
  float local = mod(a + 0.5 * sector, sector) - 0.5 * sector;
  float along = clamp((r - 0.08) / 0.86, 0.0, 1.0);
  float span = 0.5 * sector * p_fullness * sqrt(max(0.0, 4.0 * along * (1.0 - along)));
  float side = local / max(span, 0.001);
  float edge = abs(side);
  float d = max((abs(local) - span) * r, max(0.08 - r, r - 0.94));
  float cap = r - p_button;
  float lip = smoothstep(1.0 - p_bevel, 1.0 - p_bevel + 0.045, edge);
  float flute = abs(side + 0.07 * sin(along * 4.8));
  float face = smoothstep(-0.06, 0.04, side);
  float ridge = 1.0 - smoothstep(0.02, 0.12, flute);
  float key = dot(uv, normalize(vec2(1.0, -p_slope)));
  float delta = abs(key - p_pass) / p_beam;
  float beam = (1.0 - smoothstep(0.04, 1.0, delta)) * p_strength;
  float body = fillw(d, 0.12);
  float button = fillw(cap, 0.12);
  if (p_layer < 1.5) {
    // Growth lines cross the cuts rather than restarting on each petal.
    float x = uv.x + p_cut;
    float grain = uv.y + 0.24 * x + 0.046 * sin(6.0 * x + uv.y * 4.0) + 0.018 * sin(11.0 * uv.y - x * 7.0);
    float ring = 6.2831853 * (p_grain * grain + PLAY + 0.22 * sin(9.0 * grain + x));
    float band = 0.89 + 0.07 * sin(ring) - 0.2 * smoothstep(0.63, 0.99, cos(ring)) + 0.045 * sin(3.0 * ring + 6.0 * x);
    // Natural wood takes only a tint of the surroundings; a supplied stain colors the cuts separately.
    float shadow = mix(0.39 - 0.21 * face, 0.91 - 0.87 * face, p_stained);
    vec3 timber = mix(c0, c1, shadow);
    float chamfer = smoothstep(0.86 - p_bevel, 0.95 - p_bevel, edge);
    timber = mix(timber, c2, mix(0.18 * along + 0.21 * lip, 0.84 * chamfer, p_stained));
    float light = 0.48 + 0.29 * face + 0.21 * along + 0.14 * ridge;
    light *= mix(1.0, 0.53 + 0.68 * (1.0 - face), lip);
    light *= 0.58 + 0.42 * smoothstep(p_button, p_button + 0.18, r);
    if (p_layer < 0.5) {
      return vec4(inked(timber * light * band, d * 2.7), body);
    }
    float h = r / p_button;
    float lathe = 1.0 - smoothstep(0.03, 0.085, abs(h - 0.66));
    float crown = 0.72 + dot(uv, vec2(-0.32, 0.4)) / p_button - lathe * 0.39;
    vec3 heart = mix(c0, c1, 0.12 + 0.29 * lathe);
    return vec4(inked(heart * band * max(0.16, crown) + 0.12 * c2 * smoothstep(0.78, 0.82, h), cap * 2.2), button);
  }
  float rim = 1.0 - smoothstep(0.02, 0.09, abs(r / p_button - 0.77));
  float polish = mix(max(lip, ridge), rim, button);
  float mask = max(body, button);
  if (p_layer < 2.5) {
    float shine = beam * (0.29 + 0.49 * polish + 0.15 * face);
    vec3 sun = mix(c0, c1, 0.15 * polish) * (1.22 + 0.62 * polish);
    return vec4(sun, mask * (EDGE < 0.2 ? step(0.34, shine) : shine));
  }
  float strip = 1.0 - smoothstep(0.025, 0.11, abs(edge - (1.0 - p_bevel)));
  float line = mix(max(strip, ridge * 0.82), rim, button);
  float glint = line * beam * beam;
  return vec4(mix(c0, c1, 0.23), mask * (EDGE < 0.2 ? step(0.28, glint) : glint));
}`,
});

export interface ExtrudeSolid {
  readonly kind: 'extrude';
  readonly outline: readonly (readonly [number, number])[];
  readonly depth: number;
  readonly bevel?: number;
}

/** Extruded carved rosette silhouette matching count, fullness, cut and button (in normalized radius units). */
export function buildPetalSolid(count: number, fullness: number, cut: number, button: number): ExtrudeSolid {
  const n = Math.round(count);
  const sector = (2 * Math.PI) / n;
  const rRoot = Math.max(0.11, button * 0.68);
  const along0 = Math.max(0.05, Math.min(0.4, (rRoot - 0.08) / 0.86));
  const samples = [along0, 0.38, 0.68, 0.9, 1];
  const outline: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a0 = cut + i * sector;
    for (let k = 0; k < samples.length - 1; k += 1) {
      const along = samples[k]!;
      const r = 0.08 + 0.86 * along;
      const span = 0.49 * sector * fullness * Math.sqrt(Math.max(0, 4 * along * (1 - along)));
      const a = a0 - span;
      outline.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    outline.push([Math.cos(a0) * 0.915, Math.sin(a0) * 0.915]);
    for (let k = samples.length - 2; k >= 0; k -= 1) {
      const along = samples[k]!;
      const r = 0.08 + 0.86 * along;
      const span = 0.49 * sector * fullness * Math.sqrt(Math.max(0, 4 * along * (1 - along)));
      const a = a0 + span;
      outline.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  return { kind: 'extrude', outline, depth: 0.14 };
}

/** Extruded turned center boss knob standing proud from the carved flower. */
export function buildBossSolid(button: number): ExtrudeSolid {
  const r = button * 0.96;
  const segs = 16;
  const outline: [number, number][] = [];
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * 2 * Math.PI;
    outline.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return { kind: 'extrude', outline, depth: 0.12, bevel: 0.022 };
}
