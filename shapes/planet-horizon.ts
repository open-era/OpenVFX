import { defineShape } from '../core/index.ts';

// All four layers share the same circular limb. Coordinates are relative to the
// apex, so changing the curvature never moves the horizon off its anchor.
export const planetHorizon = defineShape({
  name: 'planet-horizon',
  about: 'A planet seen at grazing incidence, with a lit tangent and a trailing sunrise.',
  params: { layer: 0, bend: 0.42, line: 0.016, haze: 0.12, wake: 0.4, sun: 0.08, phase: 0, relief: 4, cap: 0, cscale: 1, cdy: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = (0.81 + p_bend * p_bend) / (2.0 * p_bend);
  vec2 q = uv + vec2(0.0, r);
  float d = length(q) - r;
  float x = uv.x / 0.9;
  float end = smoothstep(0.0, 0.35, 1.0 - abs(x));
  float w = max(p_line, PIXEL * 1.15);
  float cycle = fract(p_phase + 0.07 * PLAY);
  float head = -1.125 + 2.25 * cycle + p_wake * smoothstep(0.70, 1.0, cycle);
  float lag = head - x;
  float daylight = exp(-5.0 * lag * lag) * smoothstep(-1.12, -0.69, head);
  float trail = smoothstep(-0.06, 0.025, lag) * (1.0 - smoothstep(0.0, p_wake, lag));
  float light = max(daylight, trail);
  float section = sqrt(max(0.0, 1.0 - x*x));
  if (p_layer < 0.5) {
    vec2 wuv = p_cap > 0.5 ? uv * p_cscale + vec2(0.0, p_cdy) : uv;
    float wd = p_cap > 0.5 ? length(wuv + vec2(0.0, r)) - r : d;
    float wx = p_cap > 0.5 ? wuv.x / 0.9 : x;
    float wend = p_cap > 0.5 ? smoothstep(0.0, 0.35, 1.0 - abs(wx)) : end;
    float wsection = p_cap > 0.5 ? sqrt(max(0.0, 1.0 - wx * wx)) : section;
    float wlag = head - wx;
    float wday = exp(-5.0 * wlag * wlag) * smoothstep(-1.12, -0.69, head);
    float wtrail = smoothstep(-0.06, 0.025, wlag) * (1.0 - smoothstep(0.0, p_wake, wlag));
    float wlight = p_cap > 0.5 ? max(wday, wtrail) : light;
    // Foreshortened clouds catch light just below the terminator.
    float depth = sqrt(max(0.0, -wd));
    vec2 sea = vec2(wx, depth * 2.3) * p_relief + vec2(PLAY * 13.0, 1.0);
    float land = fbm(sea + vnoise(sea * 1.7));
    float cloud = smoothstep(0.47, 0.65, land);
    float floorY = -p_bend - 0.19 * wsection;
    float rimD = p_cap > 0.5 ? length(wuv + vec2(0.0, r)) - r * p_cscale : wd;
    float edge = max(max(rimD, floorY - wuv.y), abs(wx) - 1.0);
    float scatter = exp(5.4 * min(wd, 0.0));
    vec3 base = mix(c0, c1, cloud * 0.66) * (0.19 + scatter * (0.29 + 0.31 * wlight));
    base += c2 * cloud * scatter * (0.21 + 0.33 * wlight);
    // Flat paint needs distinct sunlit and shadow colours, not a near-black wash.
    if (EDGE <= 0.2) {
      float banks = smoothstep(0.46, 0.53, land);
      vec3 ocean = mix(c0, c1, 0.12 + 0.52 * scatter);
      vec3 tops = mix(c1, c2, 0.64 + 0.34 * wlight);
      base = mix(ocean, tops, banks) * (0.62 + 0.34 * scatter);
    }
    if (p_cap > 0.5) {
      float inner = EDGE <= 0.2
        ? fillw(edge, 0.04)
        : smoothstep(0.0, 0.14, -rimD) * smoothstep(0.0, 0.36, wuv.y - floorY) * wend;
      return vec4(base, inner);
    }
    float visible = fillw(edge, 0.08);
    if (EDGE > 0.2) visible *= smoothstep(0.0, 0.36, wuv.y - floorY) * wend;
    return vec4(inked(base, edge), visible);
  }
  if (p_layer < 1.5) {
    float span = p_haze * (0.66 + 0.44 * light) * end;
    float dist = abs(d - span * 0.12);
    vec3 air = mix(c0, c1, smoothstep(0.0, 0.85, dist / max(span, 0.001)));
    air = mix(air, c2, light * 0.46);
    if (EDGE <= 0.2) return vec4(air, fillw(max(dist - span * 0.44, abs(x) - 0.99), 0.04));
    return vec4(air, halo(dist, max(span, 0.001)) * end * (0.67 + 0.33 * light));
  }
  if (p_layer < 2.5) {
    float line = stroke(d, w * (1.0 + 0.65 * light) * (0.18 + 0.82 * end));
    vec3 rim = mix(mix(c1, c0, end), c2, 0.28 + 0.72 * light);
    return vec4(rim, line * smoothstep(0.0, 0.12, 1.0 - abs(x)));
  }
  float size = max(p_sun, PIXEL * 1.4);
  vec2 delta = vec2(lag * 0.9, d) / size;
  float beam = abs(delta.x) * 0.34 + abs(delta.y) * 3.7;
  float ray = abs(delta.x) * 6.0 + abs(delta.y) * 0.75;
  float star = min(min(beam, ray), length(delta) * 2.1);
  float hot = fillw((star - 1.0) * size, 0.06);
  float path = stroke(d, w * (1.3 + trail * 1.6)) * trail;
  float aura = halo(length(delta), 2.4);
  float shine = max(hot, path);
  if (EDGE > 0.2) shine = max(shine, aura * 0.88);
  else shine = max(hot, fillw(max(abs(d) - w * trail, 0.19 - trail), 0.02));
  return vec4(mix(mix(c1, c2, trail), c0, hot), shine * end);
}`,
});
