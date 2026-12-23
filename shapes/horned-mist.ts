import { defineShape } from '../core/define.ts';

// The two edges of a horn travel along the same bent spine. Its root starts
// inside the temple so a narrow crown still joins the face without a seam.
export const hornedShade = defineShape({
  name: 'horned-shade',
  about: 'A pair of hooked horns, a narrow gaze and a tattered mantle cut out of backlit mist.',
  params: { horns: 0.5, span: 0.46, shoulders: 0.6, gaze: 1, flutter: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y;
    float x = abs(uv.x);
    float t = clamp((y - 0.20) / p_horns, 0.0, 1.0);
    float bend = 1.0 - pow(1.0-t, 3.0) - 0.22*t*t*t;
    float spine = 0.122 + (p_span - 0.122) * bend;
    float base = 0.116 * (1.0 - t) * (1.0 + 0.3*t);
    float horn = max(abs(x-spine) - base, max(0.20-y, y-0.20-p_horns));
    float head = (length(vec2(x * 1.22, y-0.114)) - 0.252) / 1.22;
    float ear = max(abs(y - 0.02 - 0.4*x) - 0.068 + 0.18*(x-0.14), max(0.125-x,x-0.338));
    float neck = max(x-0.142, abs(y+0.107)-0.154);
    float s = x / p_shoulders;
    float mantle = max(y + 0.07 + 0.24*s + 0.44*pow(abs(s), 6.0), x-p_shoulders);
    float hem = -0.47 + 0.038*sin(16.0*uv.x+p_flutter) + 0.025*sin(31.0*uv.x-p_flutter);
    mantle = max(mantle, hem-y);
    float d = min(min(head, ear), min(horn, min(neck, mantle)));
    float rim = 1.0 - smoothstep(0.0, 0.031, -d);
    float light = smoothstep(-0.6, 0.1, y);
    vec3 shadow = c0 * (0.095 + 0.16*(1.0-light));
    vec3 col = mix(shadow, c1, rim * (0.22 + 0.46*light));
    float eye = length(vec2((x-0.086)*0.38, y-0.101-0.30*(x-0.086))) - 0.022*p_gaze;
    col = mix(col, c2, max(fillw(eye,0.04), EDGE*0.44*halo(max(eye,0.0),0.037)));
    return vec4(inked(col, d*3.0), fillw(d,0.16));
  }`,
});

export const circlingMist = defineShape({
  name: 'circling-mist',
  about: 'Scalloped banks of vapour with curling lit ridges and a drifting, torn edge.',
  params: { phase: 0, roll: 0.2, billows: 5, drift: 0, seed: 0, veil: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv;
    float a = p_phase;
    float wave = sin(4.1*q.x + a + p_seed);
    q.y -= p_roll * (0.55*wave + 0.28*sin(6.9*q.x-a));
    vec2 field = vec2(q.x * p_billows * mix(1.0,0.68,p_veil), q.y * mix(2.5,5.4,p_veil)) + vec2(p_seed + p_drift, 0.58*sin(a));
    float roll = vnoise(field + vec2(0.8*sin(field.y+a),0.76*cos(field.x-a)));
    float grain = fbm(field*1.78 + roll + 1.2);
    float knots = 0.16*wave + 0.62*(roll-0.5) + 0.29*(grain-0.5);
    float cloud = length(q*vec2(1.11,1.15)) - 0.69 - knots*0.40;
    float rift = q.y + 0.13*sin(field.x+a) - 0.38*(grain-0.5);
    float ridge = 1.0 - smoothstep(0.0, 0.24, abs(rift+0.27*roll));
    float w = smoothstep(0.05,0.85,0.35*roll+0.59*grain+0.2*q.y);
    vec3 col = mix(c0,c1,w);
    col = mix(col,c2,clamp(0.12 + 0.45*ridge + knots*0.54,0.0,0.86));
    float cover = fill(cloud);
    if (EDGE > 0.2) {
      cover = (1.0-smoothstep(-0.44,0.13,cloud)) * (0.46+0.48*w+0.14*ridge);
    } else {
      col = mix(c0,c1,step(0.46,w));
      col = mix(col,c2,step(0.75,ridge+0.41*knots));
    }
    return vec4(inked(col,cloud*3.0),cover);
  }`,
});
