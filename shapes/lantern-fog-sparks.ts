import { defineShape } from '../core/define.ts';

export const ventLantern = defineShape({
  name: 'vent-lantern',
  about: 'A ring handle and flared metal hood over a faceted glass chamber with a flickering wick.',
  params: { flicker: 0, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float handle = abs(length(uv - vec2(0.0, 0.72)) - 0.17) - max(0.038, PIXEL * 0.57);
    float cap = max(abs(y - 0.48) - 0.15, x - clamp(1.04 - 1.55*y, 0.12, 0.57));
    float brim = max(abs(y - 0.33) - 0.044, x - 0.59);
    float foot = max(abs(y + 0.52) - 0.066, x - 0.43 + 0.45*(y + 0.52));
    float vent = max(abs(y + 0.62) - 0.05, x - 0.23);
    float halfW = 0.45 + y*0.20;
    float chamber = max(abs(y + 0.07) - 0.41, x - halfW);
    float d = min(min(handle, min(cap, brim)), min(chamber, min(foot, vent)));
    float pane = max(abs(y + 0.08) - 0.36, x - halfW + 0.068);
    float rib = abs(x - halfW * 0.58) - 0.024;
    float gleam = max(abs(y + 0.50) - 0.018, x - 0.36);
    float seam = max(abs(y - 0.38) - 0.022, x - 0.46);
    vec3 metal = mix(c1 * 0.46, c1, smoothstep(-0.4, 0.38, uv.x));
    metal = mix(metal, c0, fillw(min(gleam, seam), 0.025));
    float h = clamp((y + 0.37) / 0.56, 0.0, 1.0);
    vec2 wick = vec2(uv.x - p_flicker*h*h, (y + 0.29)/p_heat);
    float flame = length(vec2(wick.x*(1.0 + 1.7*h), (wick.y - 0.11)*0.62)) - 0.153;
    vec3 glass = mix(c0, c2, 0.68*halo(length(wick), 0.40));
    glass = mix(glass, c2, fillw(flame, 0.14));
    glass *= 1.0 - 0.25*smoothstep(0.2, 0.38, x);
    vec3 paint = mix(metal, glass, fillw(max(pane, -rib), 0.09));
    return vec4(inked(paint, d), fillw(d, 0.18));
  }`,
});

export const lanternMist = defineShape({
  name: 'lantern-mist',
  about: 'Torn horizontal tongues of bank fog, lit from just above their centre.',
  params: { offset: 0, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * 3.8 + p_offset, uv.y * 1.6 + p_phase);
    float roll = vnoise(q) - 0.5;
    float rag = vnoise(q * 2.9 + vec2(2.6, -1.3)) - 0.5;
    float y = uv.y + 0.48*roll + 0.16*rag;
    float d = length(vec2(uv.x, y * 0.94)) - 0.72 + 0.32*roll + 0.17*rag;
    float shafts = abs(y + roll * 0.17) - 0.38 + 0.21*rag;
    float edge = max(d, shafts);
    float light = clamp(0.72 - abs(uv.x)*0.85 + y*0.52 + rag*0.44, 0.0, 1.0);
    vec3 tint = mix(c0, c1, light);
    tint = mix(tint, c2, 0.48*light*light);
    float mist = (1.0 - smoothstep(-0.37, 0.20, edge)) * (0.76 + 0.44*rag);
    float cut = max(d + 0.05, abs(y + 0.18*rag) - 0.34 + 0.29*roll);
    vec3 fog = mix(tint, mix(c0, c2, 0.46), 0.38 * p_flat);
    return vec4(fog, mix(mist, fillw(cut, 0.12), p_flat));
  }`,
});
