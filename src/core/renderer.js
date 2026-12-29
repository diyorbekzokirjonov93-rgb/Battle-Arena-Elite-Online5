import { M, norm } from './math.js';
import { STRIDE } from './geometry.js';

export const QUALITY = {
  low:    { scale: 0.7, shadow: 0,    lights: 2, clouds: 0, particles: 0.4 },
  medium: { scale: 1.0, shadow: 1024, lights: 5, clouds: 1, particles: 0.8 },
  high:   { scale: 1.5, shadow: 2048, lights: 8, clouds: 1, particles: 1 },
};

const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec4 aM;
uniform mat4 uVP, uModel, uLightVP;
out vec3 vP, vN, vC; out vec4 vM, vL;
void main(){
  vec4 w = uModel * vec4(aP,1.0);
  vP = w.xyz; vN = mat3(uModel) * aN; vC = aC; vM = aM; vL = uLightVP * w;
  gl_Position = uVP * w;
}`;

const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP, vN, vC; in vec4 vM, vL; out vec4 o;
uniform vec3 uCam, uSunDir, uSunCol, uSky, uGround, uFog, uTint;
uniform float uFogDen, uShadowOn, uAlpha, uTime, uTexel;
uniform sampler2DShadow uShadow;
uniform int uNL; uniform vec4 uLP[8]; uniform vec3 uLC[8];
float hash(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float seam(float v, float s){ float d = abs(fract(v/s-0.5)-0.5)*s; return smoothstep(0.0, 0.035, d); }
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  vec3 albedo = vC * uTint; float rough = vM.x, metal = vM.y; int pat = int(vM.w+0.5);
  vec3 an = abs(N);
  vec2 uv = an.y > 0.6 ? vP.xz : (an.x > an.z ? vP.zy : vP.xy);
  float n1 = noise(vP*1.7), n2 = noise(vP*9.0);
  if(pat==1){ albedo *= 0.78 + 0.3*n1 + 0.14*n2; albedo *= 0.65 + 0.35*seam(uv.x,3.0)*seam(uv.y,3.0); }
  else if(pat==2){ albedo *= 0.85 + 0.2*n1; albedo *= 0.55 + 0.45*seam(uv.x,1.2)*seam(uv.y,1.2); rough = clamp(rough + (n2-0.5)*0.25, 0.1, 1.0); }
  else if(pat==3){ albedo *= 0.82 + 0.22*noise(vP*0.25) + 0.1*n2 + 0.05*sin(vP.x*3.0+noise(vP*0.6)*7.0); }
  else if(pat==4){ float patch_ = noise(vP*0.18); albedo = mix(albedo, albedo*vec3(1.9,1.25,0.7), smoothstep(0.45,0.75,patch_)); albedo *= 0.65+0.4*n1+0.3*n2; }
  else if(pat==5){ float plank = floor(uv.y/0.22); albedo *= 0.75 + 0.35*hash(vec3(plank)) + 0.2*noise(vec3(uv.x*2.0, uv.y*30.0, 0.0)); albedo *= 0.6+0.4*seam(uv.y,0.22); }
  else if(pat==6){ albedo *= 0.85 + 0.3*noise(vP*38.0); }
  else if(pat==7){ float rib = sin(uv.x*22.0); albedo *= 0.82 + 0.18*rib + 0.15*n1; albedo = mix(albedo, vec3(0.16,0.055,0.02), smoothstep(0.68,0.9,n1*0.6+noise(vP*0.5)*0.5)*0.7); }
  else if(pat==8){ albedo *= 0.6 + 0.65*noise(vP*3.5) + 0.25*n2; }
  else albedo *= 0.95 + 0.1*n2;

  vec3 L = uSunDir, H = normalize(L+V);
  float ndl = max(dot(N,L),0.0), ndv = max(dot(N,V),0.001), ndh = max(dot(N,H),0.0), vdh = max(dot(V,H),0.0);
  float sh = 1.0;
  if(uShadowOn > 0.5){
    vec3 p = vL.xyz/vL.w*0.5+0.5;
    if(p.x>0.0 && p.x<1.0 && p.y>0.0 && p.y<1.0 && p.z<1.0){
      float bias = max(0.0022*(1.0-ndl), 0.0006); sh = 0.0;
      for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) sh += texture(uShadow, vec3(p.xy+vec2(x,y)*uTexel, p.z-bias));
      sh /= 9.0;
    }
  }
  // Cook-Torrance GGX
  float a = rough*rough, a2 = a*a, dd = ndh*ndh*(a2-1.0)+1.0, D = a2/(3.14159*dd*dd);
  float k = (rough+1.0)*(rough+1.0)/8.0, G = ndv/(ndv*(1.0-k)+k) * ndl/(ndl*(1.0-k)+k+1e-4);
  vec3 F0 = mix(vec3(0.04), albedo, metal), F = F0 + (1.0-F0)*pow(1.0-vdh,5.0);
  vec3 spec = D*G*F/(4.0*ndv*ndl+0.001);
  vec3 diff = (1.0-F)*(1.0-metal)*albedo/3.14159;
  vec3 col = (diff+spec) * uSunCol * ndl * sh * 3.14159;
  // hemisphere ambient plus a cheap contact occlusion near the floor
  float ao = mix(0.55, 1.0, clamp(vP.y*0.8 + N.y*0.6, 0.0, 1.0));
  vec3 amb = mix(uGround, uSky, N.y*0.5+0.5);
  col += amb * (albedo*(1.0-metal*0.6) + F0*0.5*(1.0-rough)) * ao;
  for(int i=0;i<uNL;i++){
    vec3 d = uLP[i].xyz - vP; float dist = length(d), r = uLP[i].w;
    float att = clamp(1.0-dist/r, 0.0, 1.0); att *= att;
    col += albedo * uLC[i] * max(dot(N,d/dist),0.0) * att;
  }
  col += vC * uTint * vM.z;
  float dist = length(uCam-vP), fog = 1.0 - exp(-pow(dist*uFogDen,2.0));
  col = mix(col, uFog, clamp(fog,0.0,1.0));
  col = (col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
  o = vec4(pow(clamp(col,0.0,1.0), vec3(1.0/2.2)), uAlpha);
}`;

const SKY_VS = `#version 300 es
out vec2 v; void main(){ v = vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.0-1.0; gl_Position = vec4(v,0.9999,1.0); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform vec3 uF, uR, uU, uSunDir, uTop, uHor; uniform float uClouds, uTime;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 d = normalize(uF + uR*v.x + uU*v.y);
  vec3 col = mix(uHor, uTop, pow(clamp(d.y,0.0,1.0),0.55));
  float s = max(dot(d,uSunDir),0.0);
  col += vec3(1.0,0.82,0.55)*(pow(s,900.0)*6.0 + pow(s,12.0)*0.22);
  if(uClouds>0.5 && d.y>0.02){
    vec2 p = d.xz/(d.y+0.18)*1.6 + uTime*0.004; float c=0.0, a=0.55;
    for(int i=0;i<4;i++){ c += a*n(p); p*=2.13; a*=0.5; }
    col = mix(col, uHor*1.25+vec3(0.08), smoothstep(0.52,0.82,c)*clamp(d.y*5.0,0.0,0.85));
  }
  col = (col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
  o = vec4(pow(clamp(col,0.0,1.0), vec3(1.0/2.2)),1.0);
}`;

const DEPTH_FS = `#version 300 es
precision mediump float; void main(){}`;

const PT_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aS;
uniform mat4 uVP; uniform float uH; out vec4 vC;
void main(){ vC=aC; gl_Position = uVP*vec4(aP,1.0); gl_PointSize = clamp(aS*uH/max(gl_Position.w,0.1), 1.0, 64.0); }`;
const PT_FS = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o;
void main(){ float d = length(gl_PointCoord-0.5)*2.0; o = vec4(vC.rgb, vC.a*smoothstep(1.0,0.2,d)); }`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 qo‘llab-quvvatlanmaydi');
    this.main = this.program(VS, FS); this.depth = this.program(VS, DEPTH_FS);
    this.sky = this.program(SKY_VS, SKY_FS); this.pts = this.program(PT_VS, PT_FS);
    this.ptVao = gl.createVertexArray(); this.ptBuf = gl.createBuffer();
    gl.bindVertexArray(this.ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ptBuf);
    [[0,3,0],[1,4,12],[2,1,28]].forEach(([i,n,off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,off); });
    this.emptyVao = gl.createVertexArray();
    this.setQuality('medium');
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  setQuality(name) {
    this.qualityName = name; this.q = QUALITY[name] || QUALITY.medium;
    const gl = this.gl;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFbo); }
    const size = Math.max(this.q.shadow, 1);
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * 0.85;
    const k = Math.min(this.q.scale, dpr);
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * k));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * k));
  }
  upload(mesh) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(), B = STRIDE * 4;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW);
    [[0,3,0],[1,3,12],[2,3,24],[3,4,36]].forEach(([i,n,off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,B,off); });
    gl.bindVertexArray(null);
    return { vao, buf, count: mesh.v.length / STRIDE };
  }
  free(g) { if (g) { this.gl.deleteVertexArray(g.vao); this.gl.deleteBuffer(g.buf); } }

  // scene: { env, camera:{pos,yaw,pitch,fov}, items:[{geo,model,tint,alpha,noShadow}], view:[], points:Float32Array, time }
  render(scene) {
    const gl = this.gl, { env, camera: c, items } = scene, q = this.q;
    const W = this.canvas.width, H = this.canvas.height, aspect = W / H;
    const view = M.mul(M.mul(M.rotX(-c.pitch), M.rotY(-c.yaw)), M.translate(-c.pos[0], -c.pos[1], -c.pos[2]));
    const vp = M.mul(M.perspective(c.fov, aspect, 0.08, 400), view);
    const sun = norm(env.sunDir);
    const R = 38, texel = (2*R) / Math.max(q.shadow, 1);
    const cx = Math.round(c.pos[0]/texel)*texel, cz = Math.round(c.pos[2]/texel)*texel;
    const lightVP = M.mul(M.ortho(-R, R, -R, R, 1, 160), M.lookAt([cx+sun[0]*70, sun[1]*70, cz+sun[2]*70], [cx, 0, cz]));
    this.stats = { draws: 0 };
    const draw = (prog, it) => {
      gl.uniformMatrix4fv(prog.u.uModel, false, it.model || IDENT);
      if (prog.u.uTint) gl.uniform3fv(prog.u.uTint, it.tint || ONE);
      if (prog.u.uAlpha) gl.uniform1f(prog.u.uAlpha, it.alpha ?? 1);
      gl.bindVertexArray(it.geo.vao); gl.drawArrays(gl.TRIANGLES, 0, it.geo.count); this.stats.draws++;
    };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    if (q.shadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, q.shadow, q.shadow); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.depth.p);
      gl.uniformMatrix4fv(this.depth.u.uVP, false, lightVP);
      for (const it of items) if (!it.noShadow && (it.alpha ?? 1) >= 1) draw(this.depth, it);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const t = Math.tan(c.fov/2);
    gl.useProgram(this.sky.p); gl.depthMask(false);
    const rot = M.mul(M.rotY(c.yaw), M.rotX(c.pitch));
    gl.uniform3fv(this.sky.u.uF, M.point(rot, 0, 0, -1));
    gl.uniform3fv(this.sky.u.uR, M.point(rot, t*aspect, 0, 0));
    gl.uniform3fv(this.sky.u.uU, M.point(rot, 0, t, 0));
    gl.uniform3fv(this.sky.u.uSunDir, sun);
    gl.uniform3fv(this.sky.u.uTop, env.skyTop); gl.uniform3fv(this.sky.u.uHor, env.fog);
    gl.uniform1f(this.sky.u.uClouds, q.clouds); gl.uniform1f(this.sky.u.uTime, scene.time);
    gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    const m = this.main, u = m.u;
    gl.useProgram(m.p);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
    gl.uniform3fv(u.uCam, c.pos); gl.uniform3fv(u.uSunDir, sun); gl.uniform3fv(u.uSunCol, env.sunColor);
    gl.uniform3fv(u.uSky, env.ambSky); gl.uniform3fv(u.uGround, env.ambGround); gl.uniform3fv(u.uFog, env.fog);
    gl.uniform1f(u.uFogDen, env.fogDensity); gl.uniform1f(u.uShadowOn, q.shadow ? 1 : 0);
    gl.uniform1f(u.uTime, scene.time); gl.uniform1f(u.uTexel, 1 / Math.max(q.shadow, 1));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 0);
    const lights = [...(env.lights || [])].sort((a, b) => dist2(a.p, c.pos) - dist2(b.p, c.pos)).slice(0, q.lights);
    gl.uniform1i(u.uNL, lights.length);
    if (lights.length) {
      gl.uniform4fv(u.uLP, new Float32Array(lights.flatMap(l => [...l.p, l.r])));
      gl.uniform3fv(u.uLC, new Float32Array(lights.flatMap(l => l.c)));
    }
    for (const it of items) if ((it.alpha ?? 1) >= 1) draw(m, it);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const it of items) if ((it.alpha ?? 1) < 1) draw(m, it);

    if (scene.points?.length) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this.pts.p);
      gl.uniformMatrix4fv(this.pts.u.uVP, false, vp); gl.uniform1f(this.pts.u.uH, H * 0.5 / t);
      gl.bindVertexArray(this.ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ptBuf);
      gl.bufferData(gl.ARRAY_BUFFER, scene.points, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, scene.points.length / 8);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (scene.view?.length) { // first-person arms, drawn over the world
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(m.p); gl.uniform1f(u.uShadowOn, 0);
      for (const it of scene.view) draw(m, it);
    }
    gl.bindVertexArray(null);
  }
}
const IDENT = M.identity();
const ONE = [1, 1, 1];
const dist2 = (a, b) => (a[0]-b[0])**2 + (a[2]-b[2])**2;
