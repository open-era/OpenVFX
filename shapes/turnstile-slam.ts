// Flat-view drawings of the tripod turnstile prop: the pedestal, the turning rotor and the beacon lens.
// They are the fallbacks of the 3D solid meshes, so the same design reads as a turnstile in every 2D host.
// Colours arrive as roles: c0 is the lit body, c1 its shaded side and c2 the accent collar or hot highlight.
import { defineShape } from '../core/define.ts';

/** Pedestal, front elevation: flared plinth, column, hub collar, cap and lamp cup. */
export const turnstilePost = defineShape({
  name: 'turnstile-post',
  about: 'A shaded checkpoint turnstile pedestal with a flared foot, hub collar, cap and lamp cup.',
  params: {
    aspect: 0.62, base: 0.56, baseY: -0.9, col: 0.22, hub: 0.31, hubY: 0.42, hubH: 0.12,
    neckY: 0.62, cap: 0.26, cupY: 0.8, cup: 0.2,
  },
  glsl: `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 rr = max(b - vec2(r), vec2(0.0));
  vec2 d = abs(p) - rr;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float baseH = (p_baseY + 1.0) * 0.5;
  float baseC = (p_baseY - 1.0) * 0.5;
  float dBase = sdRBox(q - vec2(0.0, baseC), vec2(p_base, baseH), min(0.05, baseH * 0.5));
  float colH = max((p_neckY - p_baseY) * 0.5 + 0.02, 0.02);
  float colC = (p_neckY + p_baseY) * 0.5 + 0.02;
  float dCol = sdRBox(q - vec2(0.0, colC), vec2(p_col, colH), min(p_col * 0.55, colH * 0.5));
  float dHub = sdRBox(q - vec2(0.0, p_hubY), vec2(p_hub, p_hubH), min(p_hubH * 0.85, p_hub * 0.6));
  float capH = max((p_cupY - p_neckY) * 0.5, 0.02);
  float capC = (p_cupY + p_neckY) * 0.5;
  float dCap = sdRBox(q - vec2(0.0, capC), vec2(p_cap, capH), min(capH * 0.85, 0.05));
  float cupH = max((1.0 - p_cupY) * 0.5, 0.02);
  float cupC = (1.0 + p_cupY) * 0.5;
  float dCup = sdRBox(q - vec2(0.0, cupC), vec2(p_cup, cupH), min(cupH * 0.8, p_cup * 0.5));
  float d = min(min(dBase, dCol), min(dHub, min(dCap, dCup)));
  // Shaded metal: a bright flank down the left, darker toward the right.
  float flank = clamp(0.56 - 0.46 * q.x / max(p_base, 0.08), 0.0, 1.0);
  vec3 col = c0 * (0.6 + 0.44 * flank);
  // Plinth foot, a touch darker toward the floor.
  col = mix(col, c0 * (0.42 + 0.34 * flank), step(dBase, d));
  // Hub collar: an accent bulge with a dark bolt at its centre.
  float hubLR = length(q - vec2(0.0, p_hubY)) / max(p_hub, 1e-3);
  vec3 hubCol = c2 * (0.62 + 0.4 * flank);
  hubCol = mix(hubCol, c0 * 0.36, 1.0 - smoothstep(0.18, 0.3, hubLR));
  col = mix(col, hubCol, step(dHub, d));
  // Cap collar in accent.
  col = mix(col, c2 * (0.56 + 0.44 * flank), step(dCap, d));
  // Lamp cup, shaded back toward the body.
  col = mix(col, c0 * (0.46 + 0.34 * flank), step(dCup, d));
  return vec4(inked(col, d * SIZE.y), fillw(d, 0.08));
}`,
});

/** Turning rotor, seen in the picture plane: hub, radial bars and accent grip blocks, turned by `spin`. */
export const turnstileRotor = defineShape({
  name: 'turnstile-rotor',
  about: 'A rotating hub with radial turnstile bars and accent tips, shaded like a flat top view.',
  params: { spin: 0, arms: 3, length: 0.93, thick: 0.05, hub: 0.19, tip: 0.12, glow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sector = 6.2831853 / max(p_arms, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;
  float rel = mod(ang + sector * 0.5, sector) - sector * 0.5;
  // Point in the frame of the nearest bar: x along the bar, y across it.
  vec2 q = vec2(r * cos(rel), r * sin(rel));
  float inner = p_hub * 0.6;
  float mid = (inner + p_length) * 0.5;
  float hl = max((p_length - inner) * 0.5 - p_thick, 0.0);
  vec2 b = abs(q - vec2(mid, 0.0)) - vec2(hl, 0.0);
  float dArm = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - p_thick;
  float tipX = p_length - p_tip * 0.5 - 0.01;
  vec2 tb = abs(q - vec2(tipX, 0.0)) - vec2(p_tip * 0.5, p_thick * 1.6);
  float dTip = length(max(tb, vec2(0.0))) + min(max(tb.x, tb.y), 0.0) - p_thick * 0.35;
  float dHub = r - p_hub;
  float d = min(min(dArm, dHub), dTip);
  // Bar shading across its width: lit along the upper edge, shaded below.
  float across = clamp(q.y / max(p_thick, 1e-3), -1.0, 1.0);
  vec3 bar = c0 * (0.62 + 0.38 * (0.5 + 0.5 * across));
  bar = mix(bar, c2 * (0.72 + 0.28 * across), fillw(dTip, 0.18));
  // Hub: shaded face, bright collar and a darker centre bolt.
  float hr = r / max(p_hub, 1e-3);
  vec3 hubCol = c0 * (0.55 + 0.4 * clamp(uv.x / max(p_hub, 1e-3), -1.0, 1.0));
  hubCol = mix(hubCol, c2 * 0.86, smoothstep(0.62, 0.74, hr));
  hubCol = mix(hubCol, c0 * 0.38, 1.0 - smoothstep(0.16, 0.28, hr));
  vec3 col = mix(bar, hubCol, fillw(dHub, 0.3));
  // Lock flash: the bars catch the red warning light for a moment.
  col = mix(col, c2, p_glow * 0.45);
  // Thinner ink than the pedestal: the bars are slender, and a full outline would swallow them in inked themes.
  return vec4(inked(col, d * SIZE.y * 2.0), fillw(d, 0.14));
}`,
});

/** Beacon lens, front elevation: a glass dome on a collar with a hot centre that follows `hot`. */
export const beaconLens = defineShape({
  name: 'beacon-lens',
  about: 'A domed warning beacon lens with a collar band, glass highlight and a hot central glow.',
  params: { hot: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = max(r - 0.92, -0.62 - uv.y);
  vec3 glass = mix(c1, c0, 0.3 + 0.6 * (1.0 - smoothstep(0.12, 0.92, r)));
  float core = (1.0 - smoothstep(0.0, 0.42, r));
  glass = mix(glass, c2, clamp(0.32 + 0.6 * p_hot, 0.0, 1.0) * core);
  float hl = 1.0 - smoothstep(0.05, 0.15, length(uv - vec2(-0.36, 0.32)));
  glass = mix(glass, c2, hl * 0.9);
  glass = mix(glass, c1, 1.0 - smoothstep(-0.62, -0.48, uv.y));
  return vec4(inked(glass, d * SIZE.y), fillw(d, 0.3));
}`,
});
