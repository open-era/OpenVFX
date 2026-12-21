import { defineShape } from '../core/define.ts';

export const portraitLeaf = defineShape({
  name: 'portrait-leaf',
  about: 'A sheet of laid paper with a corner turned down and a narrow shaded edge.',
  params: { span: 0.67, fold: 0.19, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 corner = vec2(p_span, 0.91) - uv;
    float fibre = vnoise(uv * vec2(26.0, 89.0) + p_salt);
    float d = max(abs(uv.x) - p_span, abs(uv.y) - 0.91);
    d = max(d, (p_fold - corner.x - corner.y) * 0.707) + 0.005 * (fibre - 0.5);
    float edge = 1.0 - smoothstep(0.0, 0.105, -d);
    float lightness = max(c1.r, max(c1.g, c1.b));
    vec3 stock = mix(c1, vec3(lightness), 0.38) / max(0.24, 0.82 * lightness + 0.18);
    vec3 paper = mix(stock, c0, 0.1 + 0.08 * fibre + 0.22 * edge);
    float shadow = 0.13 + 0.35 * smoothstep(-0.65, 0.97, uv.x - uv.y * 0.72);
    paper = mix(paper, c2, shadow);
    float flap = max(corner.x, corner.y) - p_fold;
    paper = mix(paper, c2 * 0.43, 0.52 * fillw(flap - 0.025, 0.05));
    paper = mix(paper, mix(c0, c1, 0.54), fillw(flap, 0.05));
    paper = mix(paper, c2 * 0.38, 1.0 - fillw(d + max(0.018, PIXEL * 1.12), 0.04));
    return vec4(inked(paper, d * 2.2), fillw(d, 0.09));
  }`,
});

export const portraitPrint = defineShape({
  name: 'portrait-print',
  about: 'Two passes of a woodcut portrait: masses of colour, then the fine engraved features.',
  params: { zoom: 1, detail: 0, salt: 1, grain: 13, fade: 0 },
  glsl: `float oval(vec2 p, vec2 r) {
    return (length(p / r) - 1.0) * min(r.x, r.y);
  }
  float nib(vec2 p, vec2 a, vec2 b) {
    vec2 v = b - a;
    return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv / p_zoom;
    vec2 f = q - vec2(0.0, 0.135);
    float x = abs(f.x);
    vec2 s = vec2(x, f.y);
    float jaw = oval(f, vec2(0.294 + 0.145 * min(f.y, 0.0), 0.394));
    float fringe = f.y - 0.212 + 1.08 * abs(f.x + 0.075) * abs(f.x + 0.075) + 0.21 * max(-f.x, 0.0);
    float face = max(jaw, fringe);
    float hair = oval(f - vec2(0.0, 0.012), vec2(0.38, 0.502));
    hair = min(hair, oval(q - vec2(-0.195, 0.49), vec2(0.194, 0.208)));
    float neck = max(x - 0.118 + (q.y + 0.26) * 0.12, abs(q.y + 0.29) - 0.17);
    float coat = max(oval(q + vec2(0.0, 0.672), vec2(0.498, 0.306)), -0.655 - q.y + x * x * 0.32);
    float collar = abs(q.y + 0.55 - x * 1.28) - 0.039;
    float d;
    vec3 pigment = c0 * 0.68;
    if (p_detail < 0.5) {
      d = min(hair, min(neck, coat));
      float strand = sin(67.0 * (x + 0.62 * f.y * f.y) + 4.0 * f.y);
      pigment = mix(pigment, c1, 0.22 * smoothstep(0.1, 1.0, strand) + 0.13 * (0.5 - q.x));
      pigment = mix(pigment, mix(c2, c1, 0.65), fillw(neck, 0.08));
      pigment = mix(pigment, mix(c0, c1, 0.55 + 0.28 * smoothstep(-0.3, 0.3, q.x)), fillw(coat, 0.09));
      pigment = mix(pigment, c0 * 0.42, fillw(max(coat, collar), 0.05));
      float shade = smoothstep(-0.1, 0.17, f.x - 0.43 * f.y);
      vec3 wash = mix(c2, c1, 0.15 + 0.38 * shade);
      wash /= max(0.26, max(wash.r, max(wash.g, wash.b)));
      pigment = mix(pigment, wash, fillw(face, 0.052));
      float cheek = oval(s - vec2(0.174, -0.124), vec2(0.062, 0.026));
      pigment = mix(pigment, c1, 0.6 * fillw(cheek, 0.05));
      float earring = length(s - vec2(0.289, -0.205)) - 0.034;
      pigment = mix(pigment, c2, fillw(earring, 0.04));
    } else {
      vec2 e = s - vec2(0.126, -0.025);
      float lid = max(abs(e.x) - 0.081, abs(e.y - 0.018 + e.x * e.x * 4.0 - 0.1 * e.x) - 0.013);
      float pupil = length(e - vec2(0.0, -0.005)) - 0.035;
      float brow = max(abs(e.x) - 0.091, abs(e.y - 0.096 + 2.55 * e.x * e.x) - 0.014);
      float nose = min(nib(f, vec2(-0.008,-0.065), vec2(-0.036,-0.15)), nib(f, vec2(-0.036,-0.15), vec2(0.008,-0.159))) - 0.01;
      float mouth = max(x - 0.082, abs(f.y + 0.239 - 2.45 * x * x) - 0.017 + 0.1 * x);
      d = min(min(lid, pupil), min(brow, min(nose, mouth)));
      d = min(d, abs(face) - 0.011);
      pigment = mix(c0, c1, 0.24) * 0.22;
      pigment = mix(pigment, c2, fillw(length(e - vec2(-0.01, 0.006)) - 0.01, 0.014));
    }
    // Stationary knots in the paper keep the bleaching front from boiling as it passes.
    float fleck = vnoise(q * p_grain + p_salt);
    float stain = vnoise(q * (p_grain * 0.32) - p_salt);
    float delay = 0.26 * fleck + 0.19 * stain + 0.55 * (0.5 + q.y * 0.67);
    float loss = smoothstep(0.0, 0.62, p_fade * 1.62 - delay);
    float coverage = EDGE < 0.2 ? 1.0 - step(delay, p_fade) : 1.0 - loss;
    return vec4(pigment, fillw(d, 0.048) * coverage);
  }`,
});
