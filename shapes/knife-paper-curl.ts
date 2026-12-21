import { defineShape } from '../core/define.ts';

export const knifePaperCurl = defineShape({
  name: 'knife-paper-curl',
  about: 'A scored sheet, one winding offcut viewed across its edge, and a sliding craft knife.',
  params: { pass: 0, tip: 0, start: -0.68, end: 0.5, breadth: 0.12, radius: 0.2, lead: 0.4,
    angle: 7, tool: 1, lean: 1.08, ruling: 8, bevel: 0.5 },
  glsl: `float paperBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x,d.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  float y = uv.y + 0.20;
  float x = uv.x + y * 0.36;
  float mid = (p_start + p_end) * 0.5;
  float span = (p_end - p_start) * 0.5;
  float dx = x - p_tip;
  if (p_pass < 0.5) {
    float d = paperBox(vec2(x-mid, y+0.114), vec2(span,0.114),0.008);
    float f = (x-p_start) / (2.0*span);
    float tick = abs(fract(f*p_ruling+0.5)-0.5);
    float grid = 1.0-smoothstep(0.016,0.029, tick);
    float rule = 1.0-smoothstep(0.004,0.009,abs(y+0.155));
    float margin = 1.0-smoothstep(0.009,0.014,abs(f-0.087));
    vec3 face = mix(c0,c2,0.22+0.32*f);
    face = mix(face,c1,0.38*grid + 0.40*rule);
    face = mix(face,c1,max(margin,1.0-smoothstep(-0.204,-0.198,y)));
    return vec4(inked(face,d*3.0),fillw(d,0.13));
  }
  if (p_pass < 1.5) {
    float d = max(abs(y+0.017)-0.017, max(p_start-x,dx));
    vec3 face = mix(c0,c1,smoothstep(-0.019,-0.011,y));
    return vec4(face,fillw(d,0.03));
  }
  if (p_pass < 2.5) {
    // Project the width along the paper's slant. Each x has one surface per
    // half turn; the exposed front edge traces the same curve as the back.
    float w = p_breadth;
    float r = p_radius;
    float z = dx + p_lead;
    float unrolled = max(max(-z,x-p_end),abs(y-0.5*w)-0.5*w);
    vec3 face = mix(c0,c2,0.12+0.54*smoothstep(-p_lead,0.08,dx));
    face = mix(face,c1,0.33*(1.0-smoothstep(0.0,0.035,abs(dx))));
    face = mix(face,c2,1.0-smoothstep(0.009,0.017,y));
    float dist = unrolled;
    float lip = max(0.010,0.09*w);
    float rim = max(max(-z,x-p_end),abs(y)-lip);
    float curlEdge = 1.0;
    // The first quadrant leaves the table tangentially. The following
    // semicircles meet at their vertical tangents and wind towards the eye.
    for (int stepIndex = 0; stepIndex < 4; stepIndex++) {
      int i = 3 - stepIndex;
      float j = float(i);
      float a = max(0.0,(j-0.5)*3.141593);
      float sweep = clamp(p_angle-a,0.0,i==0 ? 1.570796 : 3.141593);
      float side = (i==0 || i==2) ? -1.0 : 1.0;
      float rad = r*(1.0-0.205*j);
      float cx = (i==1 || i==3) ? -0.205*r : 0.0;
      float q = clamp((z-cx)/rad,-1.0,1.0);
      float h = sqrt(max(0.0,1.0-q*q));
      float base = r + side*rad*h;
      float t = y-base;
      float first = i==0 ? 0.0 : cx-side*rad;
      float last = i==0 ? -rad*sin(sweep) : cx-side*rad*cos(sweep);
      float cap = max(min(first,last)-z,z-max(first,last));
      float d = max(cap, max(-t,t-w)*max(0.14,h));
      if (sweep > 0.0001) {
        float arc = abs(length(vec2(z-cx,y-r))-rad)-max(lip,PIXEL*0.52);
        float limit = max(cap-lip,-side*(y-r)-lip);
        curlEdge = min(curlEdge,max(arc,limit));
      }
      if (sweep > 0.0001 && d < 0.004) {
        float lit = 0.5+0.5*q;
        vec3 body = mix(c1,c0,0.14+0.76*h);
        if (side>0.0) body = mix(c0,c2,0.15+0.78*h);
        body = mix(body,c1,0.18*lit+0.07*j);
        float fold = abs(length(vec2(z-cx,y-r))-rad);
        vec3 paint = mix(body,c2,1.0-smoothstep(lip,lip+0.006,fold));
        face = mix(face,paint,1.0-smoothstep(0.0,0.004,d));
        dist = min(dist,d);
      }
    }
    float outline = min(rim,curlEdge);
    face = mix(face,c2,1.0-smoothstep(-0.004,0.003,outline));
    dist = min(dist,outline);
    return vec4(mix(inked(face,dist*4.0),face,1.0-smoothstep(0.0,0.012,outline)),fillw(dist,0.08));
  }
  // In the knife's frame the origin is the very point of the cutting edge.
  vec2 axis = vec2(cos(p_lean),sin(p_lean));
  vec2 delta = vec2(uv.x-p_tip,y) / max(0.001,p_tool);
  vec2 p = vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)));
  float b = p.y+0.049;
  float blade = max(max(abs(b)-0.049,p.x-0.345),-p.y*0.88-(p.x+0.042)*0.47);
  vec3 metal = mix(c2,c0,smoothstep(-0.035,0.03,b));
  metal = mix(metal,c2,1.0-smoothstep(0.009,0.018,abs(p.y)));
  float shine = abs(p.x+0.48*p.y-p_bevel);
  metal = mix(metal,c2,1.0-smoothstep(0.01,0.032,shine));
  float body = paperBox(vec2(p.x-0.544,b),vec2(0.274,0.088),0.055);
  float hole = length(vec2(p.x-0.759,b))-0.023;
  body = max(body,-hole);
  float ribs = smoothstep(0.23,0.34,abs(fract(p.x*31.0+1.7*b)-0.5));
  vec3 grip = mix(c0,c1,0.24+0.68*smoothstep(0.03,0.08,abs(b)));
  if (p.x<0.455) grip = mix(grip,c1,0.75*ribs);
  if (p.x<0.317 || p.x>0.71) grip = mix(c1,c2,0.16);
  float rail = paperBox(vec2(p.x-0.579,b),vec2(0.108,0.032),0.02);
  grip = mix(grip,c1,1.0-smoothstep(0.0,0.005,rail));
  float slide = paperBox(vec2(p.x-0.529,b),vec2(0.045,0.026),0.01);
  grip = mix(grip,c2,1.0-smoothstep(0.0,0.005,slide));
  float edge = min(blade,body);
  vec3 paint = mix(metal,grip,1.0-smoothstep(0.0,0.004,body));
  return vec4(inked(paint,edge*4.0),fillw(edge,0.075));
}`,
});
