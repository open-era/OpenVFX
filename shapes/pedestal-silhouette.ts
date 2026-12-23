import { defineShape } from '../core/index.ts';

/** Octagonal lathe solid matching pedestalProfile's stepped base, tapered waist, shoulder and crown. */
export function pedestalLathe(rNorm: number, waist: number): { readonly kind: 'lathe'; readonly profile: readonly [number, number][]; readonly segments: number } {
  const flatToCorner = 0.90 / Math.cos(Math.PI / 8);
  const r = (f: number) => Math.max(0.02, f * rNorm * flatToCorner);
  const profile: [number, number][] = [
    [0, -0.49],
    [r(1.0), -0.49],
    [r(1.0), -0.38],
    [r(0.78), -0.38],
    [r(0.78), -0.32],
    [r(waist + 0.032), -0.32],
    [r(waist), 0],
    [r(waist + 0.03), 0.23],
    [r(0.76), 0.23],
    [r(0.76), 0.32],
    [r(0.96), 0.32],
    [r(0.96), 0.47],
    [0, 0.47],
  ];
  return { kind: 'lathe', profile, segments: 8 };
}

// The same projected moulding supplies the stone, its luminous bevel and the spill outside it.
export const pedestalProfile = defineShape({
  name: 'pedestal-profile',
  about: 'A cut stone pedestal viewed slightly from above, with a luminous rim and inset flutes.',
  params: { span: 0.57, rise: 0.57, waist: 0.51, bevel: 0.021, spread: 0.11, beat: 0.5, pass: 0, grooves: 5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x) / p_span;
    float y = uv.y / p_rise;
    // Flatten an octagonal ledge onto its front plane; the ends turn away from the viewer.
    float turn = max(x - 0.69, 0.0) * 0.43;
    float v = y - turn;
    float stem = p_waist + 0.075 * v * v;
    float shaft = max((x - stem) * p_span, (abs(v) - 0.66) * p_rise);
    float shoulder = max((x - 0.76) * p_span, (abs(v - 0.605) - 0.085) * p_rise);
    float crown = max((x - 0.96) * p_span, (abs(v - 0.75) - 0.108) * p_rise);
    float table = max((x - 0.96) * p_span, (abs(y - 0.986) + turn - 0.13) * p_rise);
    float foot = max((x - 0.78) * p_span, max(-0.77 - v, y + 0.54) * p_rise);
    float base = max((x - 1.0) * p_span, max(-0.975 - v, y + 0.68 + turn * 0.4) * p_rise);
    float d = min(min(shaft, shoulder), min(min(crown, table), min(foot, base)));
    float flatPaint = 1.0 - step(0.201, EDGE);
    float w = p_bevel * (0.8 + 0.4 * p_beat);
    w = mix(w, min(w, 0.052 * p_rise), flatPaint);
    if (p_pass < 0.5) {
      float aura = halo(max(d, 0.0), p_spread * (0.68 + 0.32 * p_beat));
      float band = fillw(d - p_spread * (0.18 + 0.18 * p_beat), 0.06);
      float outside = 1.0 - fillw(d, 0.04);
      return vec4(mix(c0, c1, smoothstep(-0.65, 0.65, y)), outside * mix(aura * (0.24 + 0.18 * p_beat), band, flatPaint));
    }
    if (p_pass < 1.5) {
      float facet = smoothstep(0.53, 0.57, x / p_waist);
      float horizontal = 1.0 - smoothstep(-0.005, 0.005, table);
      vec3 stone = mix(c0, c1, 0.1 + 0.08 * facet) * (0.28 + 0.29 * facet);
      stone = mix(stone, c2 * 0.54, horizontal);
      return vec4(inked(stone, d), fillw(d, 0.08));
    }
    if (p_pass < 2.5) {
      float rim = stroke(d, w * 1.45);
      float lip = max(abs(v - 0.856) * p_rise, (x - 0.96) * p_span);
      float stair = max(abs(v + 0.82) * p_rise, (x - 0.94) * p_span);
      float stripe = stroke(min(lip, stair), w);
      float glint = pow(max(0.0, 1.0 - abs(uv.x / p_span + 0.82 - 1.64 * p_beat)), 5.0);
      vec3 edge = mix(c0, c1, 0.62 * smoothstep(-0.8, 0.9, v) + 0.3 * glint);
      edge = mix(c2, edge, smoothstep(-0.77, -0.42, v));
      return vec4(edge, max(rim, stripe) * mix(0.62 + 0.24 * p_beat, 1.0, flatPaint));
    }
    float col = uv.x / (p_span * p_waist);
    float spacing = 1.55 / p_grooves;
    float parity = mod(p_grooves, 2.0);
    float lane = floor(col / spacing + 0.5 * parity) + 0.5 * (1.0 - parity);
    float tip = 0.395 + 0.05 * cos(4.0 * abs(lane) + 6.283185 * PLAY) + 0.055 * p_beat;
    float cutWidth = max(w * 0.42, PIXEL * 0.51);
    float flute = max(abs(col - lane * spacing) * p_span * p_waist - cutWidth,
                      (abs(y) - tip) * p_rise + abs(col - lane * spacing) * 0.65);
    flute = max(flute, (abs(col) - 0.8) * p_waist * p_span);
    float gem = (abs(col) * 0.68 + abs(y) - 0.225) * p_rise;
    float inlay = max(max(flute, w * 1.7 - gem), (0.25 - abs(lane)) * p_span);
    float etch = max(fillw(inlay, 0.035), stroke(gem, w * 1.15));
    return vec4(mix(c0, c1, 1.0 - smoothstep(0.0, 0.15, gem)), etch * mix(0.48 + 0.38 * p_beat, 1.0, flatPaint));
  }`,
});
