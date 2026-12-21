import { defineShape } from '../core/define.ts';

// The two materials and their specular film share one meniscus. Distance to a
// displaced nucleation point tells each fragment when the cold reaches it.
export const quenchPool = defineShape({
  name: 'quench-pool',
  about: 'A rolling metal pool with a travelling chill boundary and reflected ridges.',
  params: { phase: 0, flow: 0, front: 0, swell: 1, polish: 1, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float phase = p_phase;
    float t = p_flow;
    vec2 q = uv;
    q.x += p_swell * (0.071*sin(6.4*uv.y + phase + t) + 0.034*cos(11.0*uv.y - t));
    q.y += p_swell * (0.084*sin(5.2*uv.x - t) + 0.032*cos(12.4*uv.x + phase + t));
    float r = length(q);
    float d = r - 0.746 - 0.038*sin(7.0*q.x + 3.0*q.y + phase);
    float wave = length(q + vec2(0.32, -0.13)) + 0.055*sin(9.0*q.y + phase + t) + 0.032*sin(14.0*q.x - 6.0*q.y);
    float seam = wave - p_front;
    float cold = 1.0 - smoothstep(-0.04, 0.04, seam);
    float rim = 1.0 - smoothstep(0.012, 0.09, abs(d + 0.064));
    float roll = sin(15.0*r - 3.4*t + 1.7*sin(4.0*q.x + t));
    float slope = 0.5 + 0.5*sin(8.0*q.y + roll + 1.4*sin(4.0*q.x - t) + 0.68*t);
    float shade = 0.12 + 0.7*slope + 0.18*rim;
    vec3 metal = mix(c1, c0, shade);
    metal *= 0.46 + 0.49*shade + 0.17*rim;
    float mirror = smoothstep(0.7, 0.98, slope)*smoothstep(-0.6, 0.85, roll - q.x);
    metal = mix(metal, c2, clamp(p_polish*(0.42*mirror + 0.28*rim), 0.0, 0.85));
    float cover = fillw(d, 0.36);
    if (p_pass < 0.5) {
      return vec4(inked(metal, d), cover);
    }
    if (p_pass < 1.5) {
      float ice = mix(step(seam, 0.0), cold, step(0.2, EDGE));
      return vec4(inked(metal, d), cover*ice);
    }
    float crest = stroke(seam, 0.042*p_polish);
    float streak = stroke(slope - 0.9, 0.078*p_polish)*smoothstep(0.08, 0.5, roll);
    float lip = stroke(d + 0.079, 0.033*p_polish)*smoothstep(0.04, 0.42, q.y - 0.38*q.x);
    float shine = max(crest, max(lip, streak));
    return vec4(mix(c0, c2, max(lip, crest)), fillw(d + 0.032, 0.12)*shine);
  }`,
});
