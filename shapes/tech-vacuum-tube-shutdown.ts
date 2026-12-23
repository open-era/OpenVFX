import { defineShape } from '../core/define.ts';

export const valvePools = defineShape({
  name: 'valve-pools',
  about: 'Separate shrinking pools of light on the bench below a row of valves.',
  params: { span: 2.2, spacing: 1, spill: 0.6, last: 3, sweep: 1.4, cooling: 0.5, elapsed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float slot = uv.x*p_span/p_spacing + 0.5*p_last;
  float i = clamp(floor(slot + 0.5), 0.0, p_last);
  float r = length(vec2((slot-i)*p_spacing/p_spill, uv.y));
  float heat = 1.0 - smoothstep(0.0, p_cooling*0.82, p_elapsed - p_sweep*i/p_last);
  float d = r - 0.59*heat;
  float a = mix(fillw(d, 0.17), halo(r, 0.60*heat + 0.001), EDGE);
  return vec4(mix(c0, c1, 1.0 - smoothstep(0.0, 0.46, r)), a*smoothstep(0.0, 0.15, heat)*(1.0-smoothstep(0.66, 0.94, r)));
}`,
});

export const valveCase = defineShape({
  name: 'valve-case',
  about: 'Domed glass with a sealed tip, getter, anode cage and ribbed socket.',
  params: { heat: 1, glint: -0.53, daylight: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.16;
  float y = uv.y * 1.16;
  float ax = abs(x);
  float side = sqrt(max(0.0, 1.0 - x*x*1.13));
  float dome = length(vec2(x, max(0.0, y - 0.53)*2.5)) - 0.86;
  float glass = max(dome, -y - 0.64 + 0.05*x*x);
  float tip = length(vec2(x, (y - 0.86)*1.6)) - 0.13;
  float v = y + side*0.042;
  float socket = max(ax - 0.94, abs(v + 0.74)*2.4 - 0.40);
  float pins = max(abs(ax - 0.48) - 0.085, abs(y + 0.90)*2.4 - 0.23);
  float body = min(min(glass, tip), min(socket, pins));
  vec3 metal = mix(c0, c2, 0.14 + 0.37*side);
  vec3 col = c0;
  float rim = 1.0 - smoothstep(0.005, 0.115, abs(dome + 0.045));
  float streak = 1.0 - smoothstep(0.02, 0.13, abs(x - p_glint));
  float cap = smoothstep(0.55, 0.65, v + 0.09*x*x);
  col = mix(c0*(0.12 + 0.25*ax), metal*0.67, cap);
  col += c1 * p_heat * (0.7 - 0.44*ax) * (1.0 - smoothstep(0.32, 0.73, abs(y)));
  float plate = max(ax - 0.54, abs(v - 0.04)*2.4 - 1.13);
  float vents = smoothstep(0.22, 0.52, cos(v*38.0));
  vec3 plateCol = c0*(0.18 + 0.18*vents) + c1*p_heat*(0.24 + 0.46*vents);
  col = mix(col, plateCol + p_daylight*p_heat*(c1 + c2)*0.49, fillw(plate, 0.3));
  float bar = min(abs(ax - 0.45) - 0.052, (abs(abs(v - 0.04) - 0.47) - 0.03)*2.4);
  col = mix(col, metal*(0.52 + p_heat*0.38), fillw(max(bar, plate - 0.07), 0.14));
  col += c2 * (0.63*rim + streak*(0.27 + 0.46*smoothstep(0.22, 0.58, y)));
  if (v < -0.56) {
    float edge = max(stroke(v + 0.61, 0.055), stroke(v + 0.86, 0.033));
    float ribs = 0.5 + 0.5*cos(x*30.0);
    col = c0*(0.39 + 0.36*ribs) + metal*0.61*edge + c1*p_heat*edge*0.36;
    if (v < -0.905) col = metal*0.8;
  }
  return vec4(inked(col, body), fillw(body, 0.4));
}`,
});

export const valveHeater = defineShape({
  name: 'valve-heater',
  about: 'Hot helical wire with a cooling front from both ends towards its middle.',
  params: { heat: 1, turns: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = uv.y * p_turns * 3.14159 + p_phase;
  float coil = abs(uv.x - 0.5*sin(a)) / sqrt(1.0 + pow(abs(abs(cos(a))*p_turns*0.77), 2.0));
  float end = (abs(uv.y) - (0.25 + 0.49*p_heat))*1.9;
  float d = max(max(coil, end), abs(uv.x) - 0.51);
  float w = (0.09 + 0.115*p_heat) * smoothstep(0.0, 0.24, p_heat);
  float hot = fillw(d - w, 0.12);
  float aura = halo(max(d - w, 0.0), 0.24) * p_heat * (1.0 - smoothstep(0.75, 0.96, max(abs(uv.x), abs(uv.y))));
  vec3 col = mix(c0, c1, smoothstep(0.16, 0.84, p_heat));
  col = mix(col, c2, hot*p_heat*(0.67 + 0.29*cos(a)));
  return vec4(col, max(hot, EDGE*0.76*aura) * smoothstep(0.0, 0.11, p_heat));
}`,
});
