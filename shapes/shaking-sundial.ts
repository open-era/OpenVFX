import { defineShape } from '../core/index.ts';

// A round patch of worn flagstones around the foot of the sundial, with raking sunlight.
export const sunlitYard = defineShape({
  name: 'sunlit-yard',
  about: 'A round patch of worn flagstones with mossy joints and raking sunlight.',
  params: { seed: 1, stones: 5, sun: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv + vec2(p_seed * 5.7, p_seed * 2.9);
    float grain = vnoise(p * 26.0);
    float swell = vnoise(p * 3.2) - 0.5;
    float r = length(uv);
    float d = r - 0.85 + swell * 0.13 + (grain - 0.5) * 0.03;
    vec2 g = (uv + 0.035 * vec2(swell, vnoise(p * 4.7) - 0.5)) * p_stones;
    g.x += 0.5 * mod(floor(g.y) + floor(p_seed * 4.0), 2.0);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float tone = hash21(cell + p_seed * 11.0);
    float seam = 0.5 - max(abs(f.x), abs(f.y));
    float joint = smoothstep(0.02, 0.078, seam + (grain - 0.5) * 0.04);
    float sun = clamp(0.52 + 0.34 * dot(uv, vec2(0.92, 0.38)) * p_sun, 0.0, 1.0);
    float light = clamp(0.14 + 0.48 * sun + 0.26 * (tone - 0.5) + 0.14 * (grain - 0.5), 0.0, 1.0);
    vec3 stone = mix(c1, c0, light);
    float fleck = smoothstep(0.58, 0.82, vnoise(p * 13.0 + 4.0));
    stone = mix(stone, c2, 0.16 * fleck * (0.35 + 0.65 * sun));
    float moss = (1.0 - smoothstep(0.04, 0.22, seam)) * smoothstep(0.5, 0.74, vnoise(p * 8.0 + 1.3));
    stone = mix(stone, mix(c1, c2, 0.4) * 0.78, 0.4 * moss);
    stone *= mix(0.4, 1.0, joint) * 0.86;
    return vec4(inked(stone, d), fillw(d, 0.18));
  }`,
});

// The cast shadow on the ground: the wide shadow of the base and the long gnomon blade, both shaken by the gust.
export const dialShadow = defineShape({
  name: 'dial-shadow',
  about: 'The base and long gnomon shadow of a sundial rippling and shaking across the ground in a gust.',
  params: { foot: 0.62, reach: 1.5, bearing: 3.14, wobble: 0.075, softness: 0.06, shade: 0.9, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float S = max(SIZE.x, 0.001);
    vec2 q = uv * SIZE;
    vec2 axis = vec2(cos(p_bearing), sin(p_bearing));
    vec2 side = vec2(-axis.y, axis.x);
    float x = dot(q, axis);
    float y = dot(q, side);
    float reach = max(p_reach, 0.001);
    float t = clamp(x / reach, 0.0, 1.0);
    // Whole numbers of cycles per loop keep the gust seamless in a loop.
    float w1 = sin(6.2831853 * 2.0 * U - x * 4.4 + p_phase);
    float w2 = sin(6.2831853 * 3.0 * U - x * 7.9 + p_phase * 1.7 + 1.4);
    float gust = 0.68 * w1 + 0.32 * w2;
    float amp = p_wobble * (0.3 + 0.7 * t);
    float halfW = mix(p_foot * 0.46, 0.018, pow(t, 1.5));
    float bend = p_foot * 0.12 * sin(3.14159 * t) + amp * 1.15 * t * t;
    float flank = abs(y - bend) - halfW + amp * 0.55 * gust * t;
    float blade = max(max(flank, x - reach - amp * 0.5 * gust * t), -x - p_foot * 0.12);
    vec2 e = vec2(x - p_foot * 0.24, y) / vec2(p_foot * 1.04, p_foot * 0.84);
    float er = length(e);
    float base = (er - 1.0) * p_foot * 0.84;
    base += amp * 0.55 * gust * smoothstep(0.25, 1.0, er);
    float d = min(base, blade);
    float blur = p_softness * (0.3 + 0.7 * t) + 0.005;
    float du = d / S;
    float bu = blur / S;
    float edge = smoothstep(-bu, bu, du);
    float cover = EDGE > 0.2 ? (1.0 - edge) : fillw(du - bu * 0.4, 0.16);
    float alpha = clamp(cover * p_shade * (0.98 - 0.12 * t), 0.0, 1.0);
    vec3 rgb = mix(c0, c1, clamp(0.16 + 0.34 * t + 0.22 * edge, 0.0, 1.0));
    rgb = mix(rgb, c2, 0.12 * edge * edge);
    rgb *= 0.97 - 0.1 * t;
    return vec4(rgb, alpha);
  }`,
});

// A carved ring of hour ticks and lozenges set into the paving around the dial's foot.
export const hourRing = defineShape({
  name: 'hour-ring',
  about: 'A carved ring of hour ticks and lozenges set into the paving round the dial.',
  params: { ring: 0.8, ticks: 12, weight: 0.6, turn: 0, grow: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float S = max(SIZE.x, 0.001);
    vec2 q = uv * SIZE;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float period = 6.2831853 / max(p_ticks, 1.0);
    float a = mod(ang + p_turn + 0.5 * period, period) - 0.5 * period;
    float arc = a * r;
    float w = (0.03 + 0.034 * p_weight) * p_grow;
    float span = (0.1 + 0.11 * p_weight) * p_grow;
    float line = abs(r - p_ring) - w;
    float tick = max(abs(arc) - w * 0.9, abs(r - p_ring) - span);
    float gemR = abs(r - p_ring * 0.8) * 0.82;
    float gem = abs(arc) + gemR - (0.07 + 0.04 * p_weight) * p_grow;
    float d = min(min(line, tick), gem);
    float du = d / S;
    float cover = fillw(du, 0.08);
    float lit = fillw(min(tick, gem) / S, 0.08);
    vec3 rgb = mix(c1, c0, 0.42 + 0.58 * lit);
    float cut = fillw((abs(arc) + gemR - (0.03 + 0.02 * p_weight) * p_grow) / S, 0.06);
    rgb = mix(rgb, c2, 0.55 * cut);
    return vec4(rgb, cover);
  }`,
});
