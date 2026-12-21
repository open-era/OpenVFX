import { defineShape } from '../core/define.ts';

export const prismQuill = defineShape({
  name: 'prism-quill',
  about: 'A bowed shaft with split vanes and a shifting oblique band of reflected colour.',
  params: { roll: 1, sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = clamp((uv.y + 0.59) / 1.5, 0.0, 1.0);
    float x = uv.x - 0.22 * (uv.y * uv.y - 0.34);
    float wing = (x > 0.0 ? 0.28 : 0.38) * p_roll;
    float width = wing * pow(max(0.0, sin(3.141593*t)), 0.69) * (1.24-0.58*t);
    float ribs = (uv.y - abs(x)*1.12 + x*0.24) * 4.8;
    float cut = abs(fract(ribs + 0.12) - 0.5);
    float split = max(0.0, 1.0 - cut * 9.5) * (0.37 + 0.41 * sin(ribs*2.6)*sin(ribs*2.6));
    float edge = max(abs(x) - width*(1.0 - split), max(-0.59-uv.y,uv.y-0.91));
    float stem = max(abs(x) - max(0.041-0.026*t, 0.42*PIXEL), abs(uv.y+0.055)-0.845);
    float d = min(edge,stem);
    float tilt = t - 0.48*x + p_sheen;
    float band = 0.5 + 0.5*cos(8.1*tilt);
    vec3 vane = mix(c1,c0,smoothstep(0.09,0.87,band));
    vane = mix(vane,c2,smoothstep(0.28,0.92,sin(8.1*tilt)));
    vane *= 0.88 + 0.1*sin(37.7*ribs/4.8) + 0.12*step(0.0,x);
    vec3 paint = mix(vane,c2,fillw(stem,0.055));
    return vec4(inked(paint, d*2.8),fillw(d,0.24));
  }`,
});

export const foamPocket = defineShape({
  name: 'prism-foam-pocket',
  about: 'An interlocking raft of round suds, with a bright cap and a hollow bubble rising from its crest.',
  params: { churn: 0, span: 1, radius: 1, cells: 5 },
  glsl: `vec4 pocket(vec2 q, float turn) {
    q.y += 0.05 * sin(turn + q.x*4.0);
    float d = length(q-vec2(-0.52,-0.09))-0.39;
    d = min(d,length(q-vec2(-0.08,0.13))-0.51);
    d = min(d,length(q-vec2(0.46,-0.02))-0.41);
    d = min(d,length(q-vec2(0.07,-0.26))-0.36);
    float cell = min(length(q-vec2(-0.31,-0.18))-0.24, length(q-vec2(0.31,0.02))-0.28);
    float bead = length(q-vec2(-0.56,0.51 + 0.11*sin(turn)))-0.19;
    float rim = min(abs(bead)-0.055,abs(cell)-0.04);
    float glint = min(length(q-vec2(-0.21,0.37))-0.12,length(q-vec2(0.49,0.18))-0.067);
    vec3 suds = mix(c1,c0,smoothstep(-0.55,0.19,q.y));
    suds = mix(suds,c2,max(fillw(min(rim,glint),0.12),smoothstep(-0.18,-0.04,d)));
    float edge = min(d,rim);
    return vec4(inked(suds,edge*1.8),fillw(edge,0.32));
  }
  vec4 shape(vec2 uv) {
    vec4 result = vec4(0.0);
    vec2 pt = uv * vec2(p_span + 1.5, 1.65);
    for (int i=0; i<6; i++) {
      float j = float(i);
      float phase = j*2.8 + p_churn;
      float x = (2.0*j/(p_cells-1.0)-1.0)*p_span;
      vec2 center = vec2(x + 0.13*sin(phase), 0.15*cos(phase*1.3) - x*0.09);
      float r = p_radius*(0.97 + 0.14*cos(j*4.2+SEED*6.28) + 0.09*sin(phase));
      float angle = 0.32*sin(phase*0.6);
      float ca = cos(angle), sa = sin(angle);
      vec2 q = mat2(ca,sa,-sa,ca) * (pt-center) / max(0.005,r);
      vec4 bubble = pocket(q,phase);
      float a = bubble.a * step(j+0.5,p_cells);
      result.rgb = mix(result.rgb,bubble.rgb,a);
      result.a = max(result.a,a);
    }
    return result;
  }`,
});
