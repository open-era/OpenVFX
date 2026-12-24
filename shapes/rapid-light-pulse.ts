import { defineShape } from '../core/define.ts';

// Shared channel geometry: the same formula lays the three boulders in the mesh and the foam collars on the water.
const channelHead = `
  vec2 q = vec2(uv.x * p_reach, uv.y * p_halfW);
  float span = 0.60 * p_halfW;
  vec2 cA = p_ringR * vec2(cos(p_turn), sin(p_turn));
  vec2 cB = p_ringR * vec2(cos(p_turn + 2.0943951), sin(p_turn + 2.0943951));
  vec2 cC = p_ringR * vec2(cos(p_turn + 4.1887902), sin(p_turn + 4.1887902));
  vec2 a = q - cA;
  vec2 b = q - cB;
  vec2 c = q - cC;
  float la = length(a) / p_rockGeo;
  float lb = length(b) / p_rockGeo;
  float lc = length(c) / p_rockGeo;
  float laneY = p_bend * cos(6.2831853 * (q.x - 0.08) / 1.92) + 0.06 * p_bend * sin(6.2831853 * (q.x * 0.6 + p_seed));
  float rockWin = 1.0 - smoothstep(0.58, 0.80, abs(q.y) / p_halfW);
  float channel = q.y - laneY - rockWin * (a.y / max(1.0, la * la) + b.y / max(1.0, lb * lb) + c.y / max(1.0, lc * lc));
  float nearRock = min(la, min(lb, lc));
  float flow = 6.2831853 * (q.x * 0.85 - T * p_flow + p_seed);
  float ripple = T * p_ripple;
  float bow = max(0.0, 1.0 - abs(nearRock - 1.12) * 1.4);
  float wave = (sin(flow + 6.0 * channel) + 0.45 * sin(2.0 * flow - 14.0 * channel + ripple)) * p_crest;
  float edge = abs(channel) / span + 0.05 * wave + 0.03 * sin(4.5 * q.x + p_seed * 5.0);
  float cut = sin(flow + channel * 1.8) + 0.5 * sin(flow * 2.0 - channel * 0.8 + ripple);
  float tip = abs(q.x) - 0.90 * p_reach + 0.20 * p_halfW * edge * edge + 0.10 * cut;
  float border = abs(q.y) - 0.96 * p_halfW;
  float dW = max(max((edge - 1.0) * span, tip), border);
  float duv = dW / (0.5 * (p_reach + p_halfW));
  float lane = channel * p_lanes / span + wave * (0.12 + 0.15 * bow) + p_seed * 3.0;
  float v = sin(6.2831853 * lane + 0.9 * sin(flow + lane));
  float behind = p_pulseX - q.x;
  float hw = 0.32 + 0.6 * p_flare;
  float head = exp(-behind * behind / (hw * hw));
  float tail = behind > 0.0 ? exp(-behind / max(p_wake, 0.05)) : exp(behind / 0.12);
  float pulse = p_lit * max(head, 0.78 * tail);
`;

export const rapidWater = defineShape({
  name: 'rapid-water',
  about: 'A rushing river channel bending around three boulders, lit from within by a fast pulse of light.',
  params: {
    seed: 0, flow: 1, ripple: 1.5, reach: 3.3, halfW: 1.75, ringR: 0.735, rockGeo: 0.46, turn: 0.62,
    lanes: 6, pulseX: -3.1, lit: 0, wake: 2.2, crest: 0.8, bend: 0.3, flare: 0.34,
  },
  glsl: `vec4 shape(vec2 uv) {
    ${channelHead}
    vec3 river = mix(c1, c0, 0.34 + 0.24 * sin(lane * 2.8 + wave * 0.8) + 0.20 * bow);
    float streak = smoothstep(0.5, 0.95, v + 0.3 * cut);
    river = mix(river, c2, 0.45 * streak);
    float surge = pulse * (0.55 + 0.45 * v + 0.35 * bow);
    river = mix(river, c2, clamp(0.55 * surge, 0.0, 0.85));
    river = mix(river, mix(c0, c2, 0.55), clamp(0.6 * pulse * (0.45 + 0.55 * v), 0.0, 0.9));
    return vec4(inked(river, 2.2 * duv), fillw(duv, 0.04));
  }`,
});

export const rapidFoam = defineShape({
  name: 'rapid-foam',
  about: 'Whitewater collars and broken crests racing between boulders, glowing white under the passing pulse.',
  params: {
    seed: 0, flow: 1, ripple: 1.5, reach: 3.3, halfW: 1.75, ringR: 0.735, rockGeo: 0.46, turn: 0.62,
    lanes: 6, pulseX: -3.1, lit: 0, wake: 2.2, crest: 0.8, bend: 0.3, flare: 0.34, foam: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
    ${channelHead}
    vec2 local = la <= min(lb, lc) ? a : (lb <= lc ? b : c);
    local = local / p_rockGeo;
    float fringe = abs(nearRock - 1.06 - 0.05 * wave) - p_foam * (0.24 - 0.21 * local.x);
    float wake = max(abs(abs(local.y) - 1.10 + 0.25 * local.x + 0.11 * wave) - 0.30 * p_foam, abs(local.x - 1.24) - 1.38);
    float froth = min(fringe, wake + 0.08 * (1.0 - cut));
    float thread = 1.42 - v - cut * 0.34 - 0.34 * p_foam - pulse * 0.5;
    float frontW = max(dW, min(froth * p_rockGeo, thread * 0.085));
    float cov = fillw(frontW / (0.5 * (p_reach + p_halfW)), 0.03);
    vec3 foam = mix(c1, c0, smoothstep(-0.65, 0.6, cut + 0.36 * wave));
    foam = mix(foam, c2, 0.3 * smoothstep(0.2, 0.9, v));
    foam = mix(foam, c0, clamp(0.65 * pulse + 0.35 * head * p_lit, 0.0, 0.95));
    return vec4(foam, cov);
  }`,
});
