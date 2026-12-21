import { defineShape } from '../core/define.ts';

export const joinery = defineShape({
  name: 'drawer-joinery', about: 'Raised wooden panels, a stepped cornice and pendant brass handles.',
  params: { rows: 4, grain: 0, hardware: 1, metal: 0, stained: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    float pitchY = 1.42 / p_rows;
    float row = clamp(floor((uv.y + 0.71) / pitchY), 0.0, p_rows - 1.0);
    float y = uv.y + 0.71 - pitchY * (row + 0.5);
    bool door = p_rows < 1.5;
    if (p_metal > 0.5) {
      vec2 q = vec2(a.x - 0.365, y - 0.01) / p_hardware;
      if (door) q = (uv - vec2(0.54, -0.015)) / p_hardware;
      float stud = length(vec2(abs(q.x) - 0.107, q.y - 0.021)) - 0.031;
      float loopD = max(abs(length(vec2(q.x, (q.y - 0.024) * 1.34)) - 0.107) - 0.021, q.y - 0.022);
      float knob = length(q * vec2(0.74, 1.28)) - 0.058;
      float d = door ? knob : min(stud, loopD);
      float glint = smoothstep(-0.04, 0.012, q.y) + 0.65 * smoothstep(0.084, 0.106, abs(q.x));
      vec3 brass = mix(c0 * 0.24, c1, 0.54 + 0.4 * min(glint, 1.0));
      brass = mix(brass, c2, 0.68 * fillw(length(q - (door ? vec2(-0.022,0.016) : vec2(-0.11,0.03))) - 0.014, 0.02));
      return vec4(brass, fillw(d, 0.034));
    }
    float body = max(a.x - 0.806, a.y - 0.805);
    float cap = max(a.x - 0.86, abs(uv.y - 0.81) - 0.043);
    float base = max(a.x - 0.837, abs(uv.y + 0.791) - 0.036);
    float foot = max(abs(a.x - 0.675) - 0.094 - 0.18 * (uv.y + 0.87), abs(uv.y + 0.85) - 0.07);
    float outline = min(body, min(cap, base));
    if (!door) outline = min(outline, foot);
    float seam = max(a.x - 0.715, abs(y) - pitchY * 0.5);
    float panel = seam + 0.058;
    if (door) panel = max(abs(a.x - 0.322) - 0.248, abs(uv.y - (uv.y > -0.09 ? 0.262 : -0.398)) - (uv.y > -0.09 ? 0.296 : 0.207));
    float woodY = (a.x > 0.72 || door) ? uv.x : uv.y;
    float woodX = (a.x > 0.72 || door) ? uv.y : uv.x;
    float grain = sin(woodY * 143.0 + 1.4 * sin(woodX * 5.0 + row * 3.0 + p_grain) + 4.0 * sin(woodY * 19.0));
    float tone = 0.19 + 0.04 * grain + 0.07 * (1.0 - a.x) + 0.045 * uv.y;
    tone += 0.14 * fillw(panel, 0.09) + 0.1 * fillw(cap, 0.05);
    tone -= 0.13 * stroke(panel, 0.018) + 0.13 * stroke(seam, 0.055);
    float lip = stroke(uv.y - 0.832, 0.015) + stroke(uv.y + 0.774, 0.012) + stroke(a.x - 0.769, 0.009);
    lip += stroke(panel + 0.017, 0.012) * (0.46 + 0.34 * sign(y));
    vec3 wood = mix(c0, c1, 0.24 + 0.09 * grain) * max(tone, 0.06);
    if (p_stained > 0.5) {
      float rails = max(fillw(cap, 0.05), max(fillw(base, 0.04), stroke(a.x - 0.762, 0.061)));
      wood = mix(c0, c2, rails * 0.84) * clamp(tone * 2.25, 0.1, 1.0);
      wood = mix(wood, c1, 0.72 * stroke(panel - 0.01, 0.025));
    }
    wood += mix(c1, c2, 0.28) * min(lip, 1.0) * 0.34;
    return vec4(inked(wood, outline), fillw(outline, 0.12));
  }`,
});

export const seamLight = defineShape({
  name: 'drawer-light', about: 'A steady slit with a soft skirt and a bright patch that moves behind the joinery.',
  params: { rows: 4, grain: 0, gap: 0.013, spill: 0.115, phase: 0, travel: 0.32, line: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float stepY = 1.42 / p_rows;
    float indexY = clamp(floor((uv.y + 0.71) / stepY + 0.5), 0.0, p_rows);
    float dy = uv.y + 0.71 - indexY * stepY;
    float dx = abs(uv.x) - 0.715;
    bool door = p_rows < 1.5;
    float d = max(abs(dy), dx);
    float along = uv.x;
    float lane = indexY;
    if (door) {
      vec2 edgeDist = vec2(dx, abs(uv.y) - 0.71);
      d = length(max(edgeDist, vec2(0.0))) + max(0.0, -max(edgeDist.x, edgeDist.y));
      if (dx > abs(uv.y) - 0.71) {
        along = uv.y;
        lane = 2.5 + sign(uv.x);
      }
    }
    float offset = lane * 2.32 + p_grain;
    float focus = p_travel * sin(p_phase + offset);
    float hot = 1.0 - smoothstep(0.02, 0.52, abs(along - focus));
    float openGap = 0.8 + 0.14 * sin(along * 6.0 + offset) + 0.06 * cos(along * 18.0 - offset);
    if (!door) openGap *= (1.0 - smoothstep(0.57, 0.73, abs(uv.x))) * ((indexY < 0.5 || indexY > p_rows - 0.5) ? 0.48 : 1.0);
    float width = p_gap * (0.88 + 0.58 * hot) * openGap;
    if (p_line > 0.5) {
      float thread = stroke(d, max(2.0 * width, PIXEL));
      vec3 light = mix(c0 * 1.16, c1, (0.24 + 0.68 * hot) * openGap);
      return vec4(light, thread * smoothstep(0.0, 0.15, openGap));
    }
    float reach = p_spill * (0.6 + 0.65 * hot) * (0.45 + 0.7 * openGap);
    float pool = halo(max(0.0, d - width), reach);
    vec3 tint = mix(c0, c2, 0.14 + 0.15 * hot);
    if (EDGE < 0.2) {
      float border = fillw(d - width - 0.44 * reach, 0.04);
      return vec4(mix(c1 * 0.23, tint, 0.28 + 0.48 * pool), border * step(0.05, openGap));
    }
    return vec4(tint, pool * (0.56 + 0.27 * hot) * openGap);
  }`,
});
