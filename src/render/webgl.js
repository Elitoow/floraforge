const VERTEX_SHADER = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
uniform mat4 uViewProjection;
uniform mat4 uModel;
out vec3 vNormal;
out vec3 vPosition;
void main(){ vec4 world=uModel*vec4(aPosition,1.0); vPosition=world.xyz; vNormal=mat3(uModel)*aNormal; gl_Position=uViewProjection*world; }`;
const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vPosition;
uniform vec3 uColor;
uniform vec3 uLight;
uniform float uUnlit;
out vec4 outColor;
void main(){ vec3 n=normalize(vNormal); float diffuse=max(dot(n,normalize(uLight)),0.0); float back=max(dot(-n,normalize(uLight)),0.0)*0.22; float light=mix(0.5+0.5*diffuse+back,1.0,uUnlit); float heightShade=clamp(0.94+vPosition.y*0.006,0.88,1.08); outColor=vec4(uColor*light*heightShade,1.0); }`;
const PALETTE = { bark: [0.34, 0.2, 0.11], branches: [0.43, 0.29, 0.16], leaves: [0.27, 0.48, 0.2], grass: [0.38, 0.56, 0.23] };

function shader(gl, type, source) {
  const value = gl.createShader(type);
  gl.shaderSource(value, source);
  gl.compileShader(value);
  if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(value) || 'WebGL shader compilation failed');
  return value;
}
function matMultiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(eye, target) {
  const normalize = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const z = normalize(sub(eye, target)), x = normalize(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -x.reduce((s, v, i) => s + v * eye[i], 0), -y.reduce((s, v, i) => s + v * eye[i], 0), -z.reduce((s, v, i) => s + v * eye[i], 0), 1]);
}
function modelRotation(yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

export function createFloraRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL 2 is unavailable in this browser');
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'WebGL program link failed');
  const loc = name => gl.getUniformLocation(program, name);
  const uniforms = { viewProjection: loc('uViewProjection'), model: loc('uModel'), color: loc('uColor'), light: loc('uLight'), unlit: loc('uUnlit') };
  const positionLoc = gl.getAttribLocation(program, 'aPosition'), normalLoc = gl.getAttribLocation(program, 'aNormal');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  gl.clearColor(0.055, 0.075, 0.071, 1);
  let buffers = [], ground = null, bounds = { height: 8, radius: 3 }, yaw = 0.55, pitch = 0.22, distanceScale = 1.85, wireframe = false, disposed = false;
  let pointer = null;

  function uploadMesh(mesh, color, mode = gl.TRIANGLES) {
    const position = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.positions), gl.STATIC_DRAW);
    const normal = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, normal); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.normals), gl.STATIC_DRAW);
    const index = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.indices), gl.STATIC_DRAW);
    const wireIndices = [];
    if (mode === gl.TRIANGLES) for (let i = 0; i < mesh.indices.length; i += 3) {
      const a = mesh.indices[i], b = mesh.indices[i + 1], c = mesh.indices[i + 2];
      wireIndices.push(a, b, b, c, c, a);
    }
    const wire = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wire); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(wireIndices), gl.STATIC_DRAW);
  return { position, normal, index, wire, wireCount: wireIndices.length, count: mesh.indices.length, color, mode, doubleSided: false };
  }
  function makeGround(radius) {
    const positions = [], normals = [], indices = [], extent = Math.ceil(radius * 2 / 2) * 2;
    for (let v = -extent; v <= extent; v += 2) {
      const base = positions.length / 3;
      positions.push(-extent, -0.015, v, extent, -0.015, v, v, -0.015, -extent, v, -0.015, extent);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      indices.push(base, base + 1, base + 2, base + 3);
    }
    return uploadMesh({ positions, normals, indices }, [0.15, 0.21, 0.19], gl.LINES);
  }
  function setGeometry(lod) {
    for (const buffer of buffers) { gl.deleteBuffer(buffer.position); gl.deleteBuffer(buffer.normal); gl.deleteBuffer(buffer.index); gl.deleteBuffer(buffer.wire); }
    buffers = Object.entries(lod.submeshes).filter(([, mesh]) => mesh.indices.length).map(([name, mesh]) => {
      const buffer = uploadMesh(mesh, lod.materialColors?.[name] ?? PALETTE[name]);
      buffer.doubleSided = name === 'leaves' || name === 'grass';
      return buffer;
    });
    bounds = { height: Math.max(0.5, lod.bounds.max.y - lod.bounds.min.y), radius: Math.max(Math.abs(lod.bounds.min.x), Math.abs(lod.bounds.max.x), Math.abs(lod.bounds.min.z), Math.abs(lod.bounds.max.z), 0.5) };
    if (ground) for (const key of ['position', 'normal', 'index', 'wire']) gl.deleteBuffer(ground[key]);
    ground = makeGround(bounds.radius * 2.8);
    distanceScale = Math.max(distanceScale, 1.1);
  }
  function draw() {
    if (disposed) return;
    const width = Math.max(1, Math.floor(canvas.clientWidth * devicePixelRatio));
    const height = Math.max(1, Math.floor(canvas.clientHeight * devicePixelRatio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    const center = [0, bounds.height * 0.46, 0];
    const radius = Math.max(bounds.height, bounds.radius * 2.1) * distanceScale;
    const eye = [center[0] + radius * Math.sin(yaw) * Math.cos(pitch), center[1] + radius * Math.sin(pitch), center[2] + radius * Math.cos(yaw) * Math.cos(pitch)];
    const projection = perspective(Math.PI / 4.1, width / height, 0.05, Math.max(1000, radius * 8));
    const vp = matMultiply(projection, lookAt(eye, center));
    gl.uniformMatrix4fv(uniforms.viewProjection, false, vp);
    gl.uniformMatrix4fv(uniforms.model, false, modelRotation(0));
    gl.uniform3f(uniforms.light, -0.45, 0.86, 0.38);
    const drawBuffer = (buffer, unlit = 0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer.position); gl.enableVertexAttribArray(positionLoc); gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer.normal); gl.enableVertexAttribArray(normalLoc); gl.vertexAttribPointer(normalLoc, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer.index);
      gl.uniform3fv(uniforms.color, buffer.color); gl.uniform1f(uniforms.unlit, unlit);
      gl.drawElements(buffer.mode, buffer.count, gl.UNSIGNED_INT, 0);
    };
    if (ground) drawBuffer(ground, 1);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    for (const buffer of buffers) {
      if (buffer.doubleSided) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
      drawBuffer(buffer);
    }
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (wireframe) for (const buffer of buffers) {
      if (buffer.mode !== gl.TRIANGLES || !buffer.wireCount) continue;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer.wire);
      gl.uniform3fv(uniforms.color, [0.035, 0.055, 0.047]); gl.uniform1f(uniforms.unlit, 1);
      gl.drawElements(gl.LINES, buffer.wireCount, gl.UNSIGNED_INT, 0);
    }
    requestAnimationFrame(draw);
  }
  const pointerDown = event => { pointer = [event.clientX, event.clientY]; canvas.setPointerCapture?.(event.pointerId); };
  const pointerMove = event => { if (!pointer) return; yaw += (event.clientX - pointer[0]) * 0.008; pitch = Math.max(-0.05, Math.min(1.05, pitch + (event.clientY - pointer[1]) * 0.006)); pointer = [event.clientX, event.clientY]; };
  const pointerUp = () => { pointer = null; };
  const wheel = event => { event.preventDefault(); distanceScale = Math.max(0.72, Math.min(4.5, distanceScale * (event.deltaY > 0 ? 1.08 : 0.92))); };
  canvas.addEventListener('pointerdown', pointerDown); canvas.addEventListener('pointermove', pointerMove); canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp); canvas.addEventListener('wheel', wheel, { passive: false });
  requestAnimationFrame(draw);
  return {
    setGeometry,
    setWireframe(value) { wireframe = Boolean(value); },
    setCamera(view) { if (view === 'top') pitch = 1.02; else if (view === 'side') { yaw = Math.PI / 2; pitch = 0.08; } else { yaw = 0.55; pitch = 0.22; } },
    dispose() { disposed = true; canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointermove', pointerMove); canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerUp); canvas.removeEventListener('wheel', wheel); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}
