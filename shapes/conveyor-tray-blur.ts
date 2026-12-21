import { defineShape } from '../core/define.ts';

export const conveyorBed = defineShape({
  name: 'conveyor-tray-bed', about: 'Paired guide rails and a moving slatted belt with exposed end rollers.',
  params: { pitch: 0.336, phase: 0, depth: 0.138 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x, uv.y * 0.45 + 0.045);
    float h = p_depth + 0.086;
    float x = q.x - 0.34 * (q.y - 0.069);
    float endCap = abs(x) - 0.81;
    float shell = length(max(vec2(endCap, abs(q.y) - h + 0.052), 0.0)) - 0.052;
    float slat = abs(fract(x * 3.0 / p_pitch - p_phase * 3.0) - 0.5);
    float steel = 0.12 + 0.23 * slat + 0.24 * fillw(slat - 0.07, 0.1);
    vec3 paint = mix(c0 * 0.38, c1, steel);
    float rail = abs(q.y) - h + 0.036;
    paint = mix(paint, c0 * 0.75, fillw(-rail, 0.14));
    paint = mix(paint, c1, fillw(abs(rail - 0.007) - 0.006, 0.08));
    float hub = length(vec2((fract(x * 8.0 + 0.5) - 0.5) * 0.125, q.y + h - 0.032));
    paint = mix(paint, c0 * 0.28, fillw(hub - 0.03, 0.08));
    paint = mix(paint, c2, fillw(hub - 0.017, 0.065));
    return vec4(inked(paint, shell * 3.0), fillw(shell, 0.16));
  }`,
});

export const conveyorBins = defineShape({
  name: 'conveyor-tray-exposures', about: 'Open totes with a rolled lip, a sloping wall and a series of trailing rim exposures.',
  params: { pitch: 0.336, phase: 0, depth: 0.138, breadth: 0.88, lip: 0.023, smear: 0.42, echo: 0 },
  glsl: `float toteDistance(vec2 point, vec2 halfSize, float radius) {
    vec2 d = abs(point) - halfSize + radius;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
  }
  vec4 shape(vec2 uv) {
    float y = uv.y * 0.45 - 0.024;
    float x = uv.x - 0.34 * y;
    float cut = abs(x) - 0.84;
    vec2 halfSize = vec2(p_pitch * p_breadth * 0.5, p_depth);
    float r = min(halfSize.x, halfSize.y) * 0.29;
    float stepX = x / p_pitch - p_phase;
    float local = (fract(stepX + 0.5) - 0.5) * p_pitch;
    float top = toteDistance(vec2(local,y), halfSize, r);
    if (p_echo > 0.5) {
      float exposure = 0.0;
      float streak = 0.0;
      for (int i = 1; i <= 6; i++) {
        float lag = float(i) / 6.0;
        float back = (fract(stepX + lag * p_smear + 0.5) - 0.5) * p_pitch;
        float edge = toteDistance(vec2(back, y + 0.048 * lag), halfSize, r);
        float width = p_lip * (0.85 - 0.38 * lag);
        float band = fillw(abs(edge + p_lip * 0.45) - max(width, min(PIXEL * 0.42, p_lip)), 0.12);
        exposure += band * (1.0 - lag * 0.72);
        if (i == 2 || i == 5) streak = max(streak, band * (1.0 - 0.34 * lag));
      }
      float light = min(1.0, exposure * 0.46 + 0.48 * streak);
      float a = EDGE > 0.2 ? light * 0.87 : step(0.46, streak);
      vec3 tint = mix(c1, c0, min(1.0, exposure * 0.6));
      return vec4(mix(tint, c2, 0.46 * streak), a * fillw(cut, 0.2));
    }
    float face = toteDistance(vec2(local, y + 0.086), halfSize - vec2(0.012, 0.0), r);
    float hull = max(cut, min(top, face));
    float inner = top + p_lip;
    float base = toteDistance(vec2(local, y + 0.015), halfSize - vec2(p_lip + 0.014, p_lip + 0.024), r * 0.65);
    vec3 paint = mix(c1 * 0.48, c2, 0.82);
    float grip = max(abs(local) - halfSize.x * 0.38, abs(y + p_depth + 0.058) - 0.012);
    paint = mix(paint, c1 * 0.25, fillw(grip, 0.08));
    paint = mix(paint, c0, fillw(top, 0.15));
    paint = mix(paint, c1 * 0.24, fillw(inner, 0.09));
    paint = mix(paint, mix(c0 * 0.42, c1 * 0.66, 0.62), fillw(base, 0.16));
    float roll = fillw(abs(top + 0.36 * p_lip) - 0.42 * p_lip, 0.07);
    paint = mix(paint, c2, roll);
    return vec4(inked(paint, hull * 4.0), fillw(hull, 0.13));
  }`,
});
