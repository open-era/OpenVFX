import { defineShape } from '../core/define.ts';

// A bell roof and a flared lower shoe hold three panes, with a wire bail above.
export const slottedLantern = defineShape({
  name: 'slotted-lantern',
  about: 'A hanging lamp with a brass hood, three glass panes and a pierced foot.',
  params: { gleam: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float bail = abs(length(uv - vec2(0.0, 0.68)) - 0.206) - max(0.052, PIXEL * 0.56);
    float roof = max(abs(y - 0.46) - 0.17, x - 0.515 + 1.22 * (y - 0.46));
    float lip = max(abs(y - 0.305) - 0.06, x - 0.755);
    float body = max(abs(y + 0.1) - 0.384, x - 0.494 - 0.155 * y);
    float base = max(abs(y + 0.54) - 0.099, x - 0.57);
    float foot = max(abs(y + 0.656) - 0.085, x - 0.365 - 0.95 * (y + 0.656));
    float d = min(min(bail, min(roof,lip)), min(body, min(base,foot)));
    float pane = max(abs(y + 0.094) - 0.307, x - 0.402 - 0.155 * y);
    pane = max(pane, 0.032 - abs(x - 0.216 - 0.072 * y));
    vec3 metal = mix(c0, c1, 0.4 * fillw(abs(y - 0.36) - 0.055, 0.1) + 0.55 * fillw(abs(y + 0.5) - 0.036, 0.1));
    vec3 glass = mix(c1, c2, 0.34 + 0.66 * halo(length(uv + vec2(p_gleam, 0.17)), 0.44));
    vec3 rgb = mix(metal, glass, fillw(pane, 0.15));
    return vec4(inked(rgb, d), fillw(d, 0.27));
  }`,
});

// A horizontal slice through a shaft stays parallel to its elliptical footprint.
export const lanternShaft = defineShape({
  name: 'lantern-shaft',
  about: 'A sloping fan of light with a sharp inner seam and a feathered outer penumbra.',
  params: { lean: 0, aperture: 0.3, slot: 0.08, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = 0.5 - uv.y * 0.54;
    float axis = (2.0 * t - 1.0) * p_lean;
    float w = mix(p_slot, p_aperture, clamp(t, 0.0, 1.0));
    float r = abs(uv.x - axis) / max(0.0001, w);
    float ends = max(-t, t - 1.0);
    float edge = max((r - 0.82) * w, ends);
    float bright = 1.0 - smoothstep(0.05, 0.94, t);
    vec3 body = mix(c1, c0, 0.18 + 0.82 * bright);
    float line = abs((uv.x - axis) / max(0.0001, w) + 0.38);
    body = mix(body, c2, 0.56 * (1.0 - smoothstep(0.06, 0.24, line)) + 0.35 * bright);
    float a = (0.27 + 0.54 * bright + 0.16 * (1.0 - smoothstep(0.0, 0.85, r))) * (1.0 - smoothstep(0.55, 1.0, r));
    return vec4(body, mix(a * fillw(ends, 0.16), fillw(edge, 0.11), p_flat));
  }`,
});
