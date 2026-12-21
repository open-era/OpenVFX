import { defineShape } from '../core/define.ts';

export const forkedFlag = defineShape({
  name: 'forked-coin-flag',
  about: 'Folded sleeve on a sloping line, with a piped swallowtail hem and a bowed fold.',
  params: { lean: 0, slope: 0, notch: 0.2, fold: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = 0.43 - uv.y * 0.74;
    float x = uv.x * 1.66 - p_lean * (t - 0.43);
    float across = x + 0.08 * p_fold * sin(6.283185 * (t - 0.43));
    float top = t + p_slope * across * (1.0 - smoothstep(0.0, 0.48, t));
    float foot = 1.0 - t - p_notch * (1.0 - abs(across));
    float d = max(abs(across) - 0.96 + 0.08 * t, -min(foot, top) * 1.5);
    float crease = smoothstep(0.38, 0.68, across + p_fold * t * 0.3);
    vec3 dye = mix(c0, c1, 0.16 + 0.48 * crease);
    dye = mix(dye, c1, fillw(top - 0.105, 0.15));
    float piping = max(stroke(top - 0.067, 0.037), stroke(foot - 0.07, 0.032));
    return vec4(inked(mix(dye, c2, piping), d), fillw(d, 0.48));
  }`,
});

export const mintedCoin = defineShape({
  name: 'flag-minted-coin',
  about: 'A bevelled coin with a recessed rim, a struck numeral and a travelling reflection.',
  params: { shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv * 1.14;
    float face = length(p - vec2(-0.025, 0.055));
    float rim = length(p + vec2(0.015, 0.045)) - 1.0;
    float bevel = clamp(0.52 + 0.45 * (p.y - p.x), 0.0, 1.0);
    vec3 metal = mix(c1, c0, 0.32 + 0.68 * bevel);
    metal = mix(metal, mix(c0, c2, bevel * 0.54), fillw(face - 0.93, 0.3));
    metal = mix(metal, c1 * 0.45, stroke(face - 0.735, 0.12));
    metal = mix(metal, c0 * (0.81 + 0.19 * bevel), fillw(face - 0.645, 0.22));
    float shaft = max(abs(p.x - 0.05) - 0.098, abs(p.y - 0.045) - 0.415);
    float base = max(abs(p.x - 0.04) - 0.275, abs(p.y + 0.31) - 0.078);
    float serif = max(abs(p.y - p.x * 0.62 - 0.34) - 0.095, abs(p.x + 0.092) - 0.161);
    float stamp = min(min(shaft, base), serif);
    metal = mix(metal, c1 * 0.32, fillw(stamp - 0.028, 0.13));
    float gleam = 1.0 - smoothstep(0.03, 0.28, abs(p.x - 0.43 * p.y - p_shine));
    metal = mix(metal, c2, gleam * (0.25 + 0.54 * smoothstep(0.66, 0.85, face)));
    return vec4(inked(metal, rim), fill(rim));
  }`,
});
