import { defineShape } from '../core/define.ts';

/** A curtain follows a folded lower edge. Sample along the field lines, so each ray
 * stays rooted in that edge even when the whole display leans across the sky. */
export const polarCurtain = defineShape({
  name: 'polar-curtain',
  about: 'A pleated bank of auroral rays or its narrow luminous lower hem.',
  params: { phase: 0, turn: 0, folds: 2, wave: 0.22, rays: 42, lean: 0.1, height: 1, depth: 0, hem: 0, flat: 0, reach: 1, x0: -1, x1: 1, fadeIn: 0, fadeOut: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = p_turn;
    float a = p_phase;
    float gx = mix(p_x0, p_x1, 0.5 * (uv.x + 1.0));
    float win = 1.0;
    if (p_fadeIn > 0.0) win *= smoothstep(0.0, p_fadeIn, gx - p_x0);
    if (p_fadeOut > 0.0) win *= smoothstep(0.0, p_fadeOut, p_x1 - gx);
    float x = gx - p_lean * (uv.y + 0.2);
    float side = 1.0 - smoothstep(0.63, 0.995, abs(gx));
    float bend = 3.141593 * p_folds * x + a + t;
    float fold = bend + 0.68 * sin(bend - 2.0*t + a) + 0.25 * sin(2.0*bend - t);
    float base = -0.39 + 0.32*p_depth + 0.13*x + p_wave * (0.78*sin(fold) + 0.22*sin(2.3*bend - 2.3*t - t));
    float h = uv.y - base;
    float flare = 0.5 + 0.5*cos(1.7* x * p_folds + a - t + 0.75*sin(fold));
    float at = x * p_rays + 1.5*sin(fold) + 1.2*sin(t + 4.0*x);
    float fine = vnoise(vec2(at, 4.0 + sin(t+a))) * 0.66 + 0.34*vnoise(vec2(2.4*at, a));
    float shaft = smoothstep(0.28, 0.84, fine);
    float strength = (0.5 + 0.5*flare) * (0.63 + 0.37*shaft);
    float lengthRay = p_reach * (0.04 + 0.96*side) * p_height * (0.43 + 0.39*flare + 0.32*shaft);
    float z = max(h, 0.0) / max(0.001, lengthRay);
    float tip = 1.0 - smoothstep(0.68, 0.99, uv.y);
    float rim = (0.016 + 0.043*strength)*p_reach;
    if (p_hem > 0.5) {
      float edge = abs(h) - rim * side;
      vec3 tint = mix(c0, c1, 0.12 + 0.56*shaft*flare);
      if (p_flat > 0.5) return vec4(tint, fillw(max(edge, abs(gx)-0.94), 0.04) * win);
      return vec4(tint, halo(abs(h), 2.7*rim) * side * (0.32 + 0.63*strength) * win);
    }
    vec3 light = mix(c0, c1, smoothstep(0.05, 0.6, z));
    light = mix(light, c2, smoothstep(0.38, 0.96, z));
    if (p_flat > 0.5) {
      float border = max(-h, h - lengthRay*(0.64 + 0.08*shaft));
      border = max(border, max(abs(gx)-0.965, uv.y-0.93));
      vec3 band = mix(c0, c1, smoothstep(0.12, 0.26, z + 0.12*(1.0-shaft)));
      band = mix(band, c2, smoothstep(0.35, 0.51, z + 0.1*p_depth));
      return vec4(band * (0.7 + 0.3*shaft), fillw(border, 0.06) * win);
    }
    float foot = smoothstep(-0.085, 0.033, h);
    float curtain = (1.0 - smoothstep(0.0, 1.0, z)) * foot;
    float aura = halo(abs(h), 0.21) * 0.22;
    return vec4(light, (curtain + aura) * side * tip * strength * win);
  }`,
});
