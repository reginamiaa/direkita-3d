/* Ultra-lightweight pure WebGL 3D yoga sculpture engine with 2D fallback */
(function (root) {
  'use strict';

  const M = root.PranaMath;
  const P = root.PranaPoses;

  const VERT_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uMVP;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNorm = normalize(uNormalMat * aNorm);
      gl_Position = uMVP * vec4(aPos, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;

    uniform vec3 uCamPos;
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform float uSpec;
    uniform float uRough;
    uniform float uMode;      // 0 = body, 1 = mat, 2 = aura ring
    uniform float uDark;      // 0 = daylight, 1 = evening dusk
    uniform float uBreath;    // 0..1 breath phase
    uniform vec4 uContacts[6];

    float contactShadow(vec3 p) {
      float occ = 1.0;
      for (int i = 0; i < 6; i++) {
        vec4 c = uContacts[i];
        float h = max(c.y, 0.0);
        float d = length(p.xz - c.xz);
        float spread = c.w + h * 0.65;
        float falloff = exp(-(d * d) / max(spread * spread * 1.45, 0.005));
        float heightFade = 1.0 / (1.0 + h * 2.6);
        occ -= falloff * heightFade * 0.24;
      }
      return clamp(occ, 0.42, 1.0);
    }

    void main() {
      vec3 N = normalize(vWorldNorm);
      vec3 V = normalize(uCamPos - vWorldPos);

      if (uMode > 1.5) {
        // Translucent prana breath ring
        float fres = pow(1.0 - max(dot(N, V), 0.0), 1.4);
        float alpha = (0.28 + 0.34 * uBreath) * (0.55 + 0.45 * fres);
        gl_FragColor = vec4(uBaseColor, alpha);
        return;
      }

      vec3 keyDir = normalize(vec3(0.55, 0.85, 0.65));
      vec3 fillDir = normalize(vec3(-0.7, 0.35, -0.5));

      float ndl = dot(N, keyDir);
      // Soft subsurface-style wrap diffuse
      float wrapDiff = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
      float fillDiff = clamp(dot(N, fillDir) * 0.5 + 0.5, 0.0, 1.0);

      vec3 skyCol = mix(vec3(0.98, 0.96, 0.92), vec3(0.24, 0.28, 0.34), uDark);
      vec3 gndCol = mix(vec3(0.84, 0.77, 0.70), vec3(0.14, 0.16, 0.18), uDark);
      vec3 hemi = mix(gndCol, skyCol, N.y * 0.5 + 0.5);

      vec3 col = uBaseColor;

      if (uMode > 0.5) {
        // Circular woven sanctuary mat
        float r = length(vWorldPos.xz);
        float ring = sin(r * 58.0) * 0.5 + 0.5;
        float weave = sin(vWorldPos.x * 95.0) * sin(vWorldPos.z * 95.0) * 0.014;
        float border = smoothstep(0.97, 1.01, r) * (1.0 - smoothstep(1.03, 1.07, r));
        col += weave + (ring - 0.5) * 0.012;
        col = mix(col, uRimColor, border * 0.55);
        float sh = contactShadow(vWorldPos);
        vec3 lit = col * (hemi * 0.52 + wrapDiff * 0.56 + fillDiff * 0.12) * sh;
        // Soft radial vignette to blend outer floor edge
        float edgeGlow = smoothstep(1.08, 0.92, r);
        lit = mix(lit * 0.92, lit, edgeGlow);
        lit = pow(clamp(lit, 0.0, 1.0), vec3(0.95));
        gl_FragColor = vec4(lit, 1.0);
        return;
      }

      // Sculpted body shading
      vec3 H = normalize(keyDir + V);
      float shininess = mix(48.0, 10.0, uRough);
      float spec = pow(max(dot(N, H), 0.0), shininess) * uSpec;
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

      // Subtle vertical ambient grounding
      float ao = clamp(0.72 + vWorldPos.y * 0.22, 0.72, 1.0);
      vec3 lightSum = hemi * (0.44 + 0.08 * (1.0 - uDark)) + vec3(1.0, 0.96, 0.90) * wrapDiff * 0.64 + vec3(0.76, 0.84, 0.90) * fillDiff * 0.16;
      vec3 finalCol = col * lightSum * ao + vec3(1.0, 0.97, 0.93) * spec + uRimColor * fresnel * (0.28 + 0.18 * uDark);

      // Gentle filmic tone curve
      finalCol = finalCol / (finalCol + vec3(0.45)) * 1.42;
      gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
    }
  `;

  const LINE_VERT_SRC = `
    attribute vec3 aPos;
    uniform mat4 uVP;
    void main() {
      gl_Position = uVP * vec4(aPos, 1.0);
    }
  `;

  const LINE_FRAG_SRC = `
    precision mediump float;
    uniform vec4 uColor;
    void main() {
      gl_FragColor = uColor;
    }
  `;

  /* Procedural smooth geometry generators (zero external assets) */
  function buildLathe(profile, radialSegs, yOffset, zScale) {
    // profile: array of [y, radiusX, radiusZ]
    const positions = [];
    const normals = [];
    const indices = [];
    const rings = profile.length;
    const zMul = zScale || 1;

    for (let i = 0; i < rings; i++) {
      const py = profile[i][0] + (yOffset || 0);
      const rx = profile[i][1];
      const rz = (profile[i][2] !== undefined ? profile[i][2] : rx) * zMul;

      const prev = profile[Math.max(0, i - 1)];
      const next = profile[Math.min(rings - 1, i + 1)];
      const dy = next[0] - prev[0];
      const dr = next[1] - prev[1];

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);

        positions.push(ct * rx, py, st * rz);

        let nx = ct * dy;
        let ny = -dr;
        let nz = st * dy;
        if (rx < 0.0005 && rz < 0.0005) {
          nx = 0; nz = 0;
          ny = i === 0 ? -1 : 1;
        }
        const len = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / len, ny / len, nz / len);
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < rings - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * stride + j;
        const b = a + stride;
        indices.push(a, b, a + 1);
        indices.push(b, b + 1, a + 1);
      }
    }

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint16Array(indices)
    };
  }

  function makeCapsuleProfile(length, rStart, rMid, rEnd, dirSign, depthRatio) {
    // dirSign: +1 grows along +Y, -1 grows along -Y
    const s = dirSign;
    const d = depthRatio || 1;
    const capS = Math.min(rStart, length * 0.22);
    const capE = Math.min(rEnd, length * 0.22);
    const pts = [];
    // Start cap
    pts.push([0, 0.0001, 0.0001]);
    pts.push([s * capS * 0.25, rStart * 0.65, rStart * 0.65 * d]);
    pts.push([s * capS * 0.72, rStart * 0.95, rStart * 0.95 * d]);
    // Body stations
    pts.push([s * length * 0.28, (rStart * 0.45 + rMid * 0.55), (rStart * 0.45 + rMid * 0.55) * d]);
    pts.push([s * length * 0.56, rMid, rMid * d]);
    pts.push([s * length * 0.80, (rMid * 0.35 + rEnd * 0.65), (rMid * 0.35 + rEnd * 0.65) * d]);
    // End cap
    pts.push([s * (length - capE * 0.55), rEnd * 0.92, rEnd * 0.92 * d]);
    pts.push([s * (length - capE * 0.15), rEnd * 0.55, rEnd * 0.55 * d]);
    pts.push([s * length, 0.0001, 0.0001]);
    if (s < 0) pts.reverse();
    return pts;
  }

  function makeSphereData(rx, ry, rz, latSegs, lonSegs) {
    const profile = [];
    for (let i = 0; i <= latSegs; i++) {
      const a = -Math.PI * 0.5 + (i / latSegs) * Math.PI;
      const y = Math.sin(a) * ry;
      const c = Math.max(Math.cos(a), 0.0002);
      profile.push([y, c * rx, c * rz]);
    }
    return buildLathe(profile, lonSegs, 0, 1);
  }

  function makeMatDiscData(radius, height, segs) {
    const profile = [
      [-height, 0.0001, 0.0001],
      [-height, radius * 0.985, radius * 0.985],
      [-height * 0.5, radius, radius],
      [-height * 0.12, radius * 0.996, radius * 0.996],
      [0, radius * 0.98, radius * 0.98],
      [0, radius * 0.55, radius * 0.55],
      [0, 0.0001, 0.0001]
    ];
    return buildLathe(profile, segs, 0, 1);
  }

  function makeTorusData(majorR, minorR, majorSegs, minorSegs) {
    const positions = [];
    const normals = [];
    const indices = [];
    for (let i = 0; i <= majorSegs; i++) {
      const u = (i / majorSegs) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= minorSegs; j++) {
        const v = (j / minorSegs) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const r = majorR + minorR * cv;
        positions.push(cu * r, minorR * sv, su * r);
        normals.push(cu * cv, sv, su * cv);
      }
    }
    const stride = minorSegs + 1;
    for (let i = 0; i < majorSegs; i++) {
      for (let j = 0; j < minorSegs; j++) {
        const a = i * stride + j;
        const b = a + stride;
        indices.push(a, b, a + 1);
        indices.push(b, b + 1, a + 1);
      }
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint16Array(indices)
    };
  }

  /* Anatomical skeleton hierarchy */
  const BONES = [
    { name: 'pelvis',     parent: null,         offset: [0, 0, 0] },
    { name: 'spineLower', parent: 'pelvis',     offset: [0, 0.06, 0] },
    { name: 'spineUpper', parent: 'spineLower', offset: [0, 0.20, 0] },
    { name: 'neck',       parent: 'spineUpper', offset: [0, 0.25, 0] },
    { name: 'head',       parent: 'neck',       offset: [0, 0.095, 0] },

    { name: 'shoulderL',  parent: 'spineUpper', offset: [0.165, 0.22, 0] },
    { name: 'upperArmL',  parent: 'shoulderL',  offset: [0, 0, 0] },
    { name: 'forearmL',   parent: 'upperArmL',  offset: [0, -0.275, 0] },
    { name: 'handL',      parent: 'forearmL',   offset: [0, -0.245, 0] },

    { name: 'shoulderR',  parent: 'spineUpper', offset: [-0.165, 0.22, 0] },
    { name: 'upperArmR',  parent: 'shoulderR',  offset: [0, 0, 0] },
    { name: 'forearmR',   parent: 'upperArmR',  offset: [0, -0.275, 0] },
    { name: 'handR',      parent: 'forearmR',   offset: [0, -0.245, 0] },

    { name: 'thighL',     parent: 'pelvis',     offset: [0.092, -0.025, 0] },
    { name: 'shinL',      parent: 'thighL',     offset: [0, -0.41, 0] },
    { name: 'footL',      parent: 'shinL',      offset: [0, -0.39, 0] },

    { name: 'thighR',     parent: 'pelvis',     offset: [-0.092, -0.025, 0] },
    { name: 'shinR',      parent: 'thighR',     offset: [0, -0.41, 0] },
    { name: 'footR',      parent: 'shinR',      offset: [0, -0.39, 0] }
  ];

  const ALIGNMENT_PAIRS = [
    ['pelvis', 'spineLower'],
    ['spineLower', 'spineUpper'],
    ['spineUpper', 'neck'],
    ['neck', 'head'],
    ['shoulderL', 'shoulderR'],
    ['shoulderL', 'forearmL'],
    ['forearmL', 'handL'],
    ['shoulderR', 'forearmR'],
    ['forearmR', 'handR'],
    ['thighL', 'thighR'],
    ['thighL', 'shinL'],
    ['shinL', 'footL'],
    ['thighR', 'shinR'],
    ['shinR', 'footR']
  ];

  class YogaStage3D {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = opts || {};
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isMobile = window.innerWidth < 768;

      this.currentPoseIndex = 0;
      this.targetPose = P.POSES[0];
      this.materialKey = 'alabaster';
      this.darkMode = false;
      this.showAlignment = false;
      this.autoRotate = false;

      // Interpolated joint angles (deg)
      this.curAngles = {};
      for (let i = 0; i < P.JOINT_NAMES.length; i++) {
        const name = P.JOINT_NAMES[i];
        const src = this.targetPose.joints[name];
        this.curAngles[name] = [src[0], src[1], src[2]];
      }

      // Camera orbit state (spherical around target)
      const preset = this.targetPose.cameraPreset;
      this.cam = {
        yaw: preset.yaw,
        pitch: preset.pitch,
        dist: preset.dist,
        targetY: preset.targetY,
        targetYaw: preset.yaw,
        targetPitch: preset.pitch,
        targetDist: preset.dist,
        targetTargetY: preset.targetY
      };

      this.curAuraColor = this.targetPose.chakraColor.slice();
      this.curAuraY = this.targetPose.auraHeight;
      this.breathPhase = 0; // 0..1 smooth chest expansion

      // Reusable matrices
      this.worldMats = {};
      this.localMat = new Float32Array(16);
      this.tempMat = new Float32Array(16);
      this.mvpMat = new Float32Array(16);
      this.vpMat = new Float32Array(16);
      this.viewMat = new Float32Array(16);
      this.projMat = new Float32Array(16);
      this.normMat = new Float32Array(9);
      this.contacts = new Float32Array(24);
      this.jointPos = {};
      for (let i = 0; i < BONES.length; i++) {
        this.worldMats[BONES[i].name] = new Float32Array(16);
        this.jointPos[BONES[i].name] = [0, 0, 0];
      }

      this.dprCap = this.isMobile ? 1.6 : 2.0;
      this.running = true;
      this.inViewport = true;
      this.lastTime = 0;
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this.fps = 60;
      this.totalTriangles = 0;

      this.gl = this._initWebGL();
      this.use2D = !this.gl;
      if (this.use2D) {
        this.ctx2d = this.canvas.getContext('2d');
      } else {
        this._initResources();
      }

      this._bindInteraction();
      this._observeVisibility();
      this.resize();
      this._raf = requestAnimationFrame(this._loop.bind(this));
    }

    _initWebGL() {
      const attrs = { alpha: true, antialias: true, powerPreference: 'default', depth: true };
      const gl = this.canvas.getContext('webgl', attrs) || this.canvas.getContext('experimental-webgl', attrs);
      if (!gl) return null;
      return gl;
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Shader compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    _createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('Program link error:', gl.getProgramInfoLog(prog));
        return null;
      }
      return prog;
    }

    _uploadMesh(data) {
      const gl = this.gl;
      const vboPos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
      gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);

      const vboNorm = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vboNorm);
      gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

      this.totalTriangles += data.indices.length / 3;
      return { vboPos, vboNorm, ibo, count: data.indices.length };
    }

    _initResources() {
      const gl = this.gl;
      this.prog = this._createProgram(VERT_SRC, FRAG_SRC);
      this.lineProg = this._createProgram(LINE_VERT_SRC, LINE_FRAG_SRC);

      this.loc = {
        aPos: gl.getAttribLocation(this.prog, 'aPos'),
        aNorm: gl.getAttribLocation(this.prog, 'aNorm'),
        uMVP: gl.getUniformLocation(this.prog, 'uMVP'),
        uModel: gl.getUniformLocation(this.prog, 'uModel'),
        uNormalMat: gl.getUniformLocation(this.prog, 'uNormalMat'),
        uCamPos: gl.getUniformLocation(this.prog, 'uCamPos'),
        uBaseColor: gl.getUniformLocation(this.prog, 'uBaseColor'),
        uRimColor: gl.getUniformLocation(this.prog, 'uRimColor'),
        uSpec: gl.getUniformLocation(this.prog, 'uSpec'),
        uRough: gl.getUniformLocation(this.prog, 'uRough'),
        uMode: gl.getUniformLocation(this.prog, 'uMode'),
        uDark: gl.getUniformLocation(this.prog, 'uDark'),
        uBreath: gl.getUniformLocation(this.prog, 'uBreath'),
        uContacts: gl.getUniformLocation(this.prog, 'uContacts')
      };

      this.lineLoc = {
        aPos: gl.getAttribLocation(this.lineProg, 'aPos'),
        uVP: gl.getUniformLocation(this.lineProg, 'uVP'),
        uColor: gl.getUniformLocation(this.lineProg, 'uColor')
      };
      this.lineBuffer = gl.createBuffer();
      this.lineVerts = new Float32Array(ALIGNMENT_PAIRS.length * 6);

      const seg = this.isMobile ? 12 : 16;
      // Sculpted body parts (lightweight ~3,200 triangles total)
      this.meshes = {
        pelvis: this._uploadMesh(makeSphereData(0.132, 0.088, 0.095, 10, seg)),
        spineLower: this._uploadMesh(buildLathe(makeCapsuleProfile(0.21, 0.112, 0.098, 0.118, 1, 0.78), seg)),
        spineUpper: this._uploadMesh(buildLathe(makeCapsuleProfile(0.26, 0.116, 0.148, 0.132, 1, 0.72), seg)),
        neck: this._uploadMesh(buildLathe(makeCapsuleProfile(0.105, 0.044, 0.040, 0.042, 1, 0.95), 10)),
        head: this._uploadMesh(makeSphereData(0.092, 0.114, 0.104, 12, seg)),
        bun: this._uploadMesh(makeSphereData(0.046, 0.044, 0.048, 8, 12)),
        upperArm: this._uploadMesh(buildLathe(makeCapsuleProfile(0.275, 0.044, 0.041, 0.035, -1, 0.95), 12)),
        forearm: this._uploadMesh(buildLathe(makeCapsuleProfile(0.245, 0.035, 0.032, 0.023, -1, 0.92), 12)),
        hand: this._uploadMesh(buildLathe(makeCapsuleProfile(0.125, 0.024, 0.029, 0.015, -1, 0.48), 10)),
        thigh: this._uploadMesh(buildLathe(makeCapsuleProfile(0.41, 0.072, 0.064, 0.047, -1, 0.96), seg)),
        shin: this._uploadMesh(buildLathe(makeCapsuleProfile(0.39, 0.047, 0.050, 0.032, -1, 0.96), seg)),
        foot: this._uploadMesh(makeSphereData(0.038, 0.026, 0.092, 8, 12)),
        jointSm: this._uploadMesh(makeSphereData(0.036, 0.036, 0.036, 8, 10)),
        jointMd: this._uploadMesh(makeSphereData(0.050, 0.050, 0.050, 8, 12)),
        mat: this._uploadMesh(makeMatDiscData(1.06, 0.022, 44)),
        auraRing: this._uploadMesh(makeTorusData(0.56, 0.0085, 44, 8))
      };

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    setPose(index, animateCamera) {
      const safe = ((index % P.POSES.length) + P.POSES.length) % P.POSES.length;
      this.currentPoseIndex = safe;
      this.targetPose = P.POSES[safe];
      if (animateCamera !== false) {
        const c = this.targetPose.cameraPreset;
        this.cam.targetYaw = c.yaw;
        this.cam.targetPitch = c.pitch;
        this.cam.targetDist = c.dist;
        this.cam.targetTargetY = c.targetY;
      }
    }

    setCameraView(viewName) {
      const base = this.targetPose.cameraPreset;
      if (viewName === 'front') {
        this.cam.targetYaw = 0.06;
        this.cam.targetPitch = 0.12;
      } else if (viewName === 'side') {
        this.cam.targetYaw = 1.48;
        this.cam.targetPitch = 0.12;
      } else if (viewName === 'top') {
        this.cam.targetYaw = 0.25;
        this.cam.targetPitch = 1.08;
      } else {
        this.cam.targetYaw = base.yaw;
        this.cam.targetPitch = base.pitch;
        this.cam.targetDist = base.dist;
        this.cam.targetTargetY = base.targetY;
      }
    }

    zoomBy(delta) {
      this.cam.targetDist = M.clamp(this.cam.targetDist + delta, 1.85, 4.6);
    }

    setMaterial(key) {
      if (P.MATERIALS[key]) this.materialKey = key;
    }

    setDarkMode(isDark) {
      this.darkMode = !!isDark;
    }

    setAlignment(visible) {
      this.showAlignment = !!visible;
    }

    setAutoRotate(enabled) {
      this.autoRotate = !!enabled;
    }

    setBreathPhase(val) {
      this.breathPhase = val;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      if (this.gl) {
        this.gl.viewport(0, 0, w, h);
      }
    }

    _bindInteraction() {
      const el = this.canvas;
      const pointers = new Map();
      let lastPinchDist = 0;

      const onDown = (e) => {
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) {
          const pts = Array.from(pointers.values());
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
      };

      const onMove = (e) => {
        if (!pointers.has(e.pointerId)) return;
        const prev = pointers.get(e.pointerId);
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 1) {
          this.cam.targetYaw -= dx * 0.0085;
          this.cam.targetPitch = M.clamp(this.cam.targetPitch + dy * 0.007, -0.12, 1.32);
        } else if (pointers.size === 2) {
          const pts = Array.from(pointers.values());
          const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (lastPinchDist > 0) {
            this.zoomBy((lastPinchDist - d) * 0.007);
          }
          lastPinchDist = d;
        }
      };

      const onUp = (e) => {
        pointers.delete(e.pointerId);
        if (pointers.size < 2) lastPinchDist = 0;
      };

      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('dblclick', () => this.setCameraView('studio'));

      // Opt-in wheel zoom (ctrl/meta/shift) so page scroll is never hijacked
      el.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.shiftKey || e.metaKey) {
          e.preventDefault();
          this.zoomBy(e.deltaY * 0.0022);
        }
      }, { passive: false });

      window.addEventListener('resize', () => this.resize(), { passive: true });
    }

    _observeVisibility() {
      document.addEventListener('visibilitychange', () => {
        this.running = !document.hidden;
        if (this.running) this.lastTime = performance.now();
      });

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          this.inViewport = entries[0].isIntersecting;
          if (this.inViewport) this.lastTime = performance.now();
        }, { threshold: 0.05 });
        io.observe(this.canvas);
      }
    }

    _updateSkeleton(dt, nowSec) {
      const speed = this.reducedMotion ? 16 : 6.2;
      const breath = this.breathPhase; // 0..1
      const microSway = this.reducedMotion ? 0 : Math.sin(nowSec * 1.1) * 0.65;

      // Smoothly interpolate all joint angles
      for (let i = 0; i < P.JOINT_NAMES.length; i++) {
        const name = P.JOINT_NAMES[i];
        const cur = this.curAngles[name];
        const tgt = this.targetPose.joints[name];
        cur[0] = M.damp(cur[0], tgt[0], speed, dt);
        cur[1] = M.damp(cur[1], tgt[1], speed, dt);
        cur[2] = M.damp(cur[2], tgt[2], speed, dt);
      }

      // Compute forward kinematics relative to origin pelvis
      for (let i = 0; i < BONES.length; i++) {
        const b = BONES[i];
        const ang = this.curAngles[b.name];
        let rx = ang[0], ry = ang[1], rz = ang[2];

        // Subtle organic living breath motion
        if (b.name === 'spineUpper') {
          rx -= breath * 2.2;
          rz += microSway * 0.5;
        } else if (b.name === 'shoulderL') {
          rz += breath * 1.6;
        } else if (b.name === 'shoulderR') {
          rz -= breath * 1.6;
        } else if (b.name === 'head') {
          rx += breath * 1.0;
        }

        M.mat4FromTRS(b.offset[0], b.offset[1], b.offset[2], rx, ry, rz, 1, 1, 1, this.localMat);
        if (b.parent) {
          M.mat4Multiply(this.worldMats[b.parent], this.localMat, this.worldMats[b.name]);
        } else {
          this.worldMats[b.name].set(this.localMat);
        }
      }

      // Compute grounding offset so lowest body contact rests cleanly on y = 0 (mat top)
      const probePoints = [
        ['footL', 0, -0.025, 0.05],
        ['footL', 0, -0.025, -0.04],
        ['footR', 0, -0.025, 0.05],
        ['footR', 0, -0.025, -0.04],
        ['handL', 0, -0.12, 0],
        ['handR', 0, -0.12, 0],
        ['shinL', 0, -0.04, 0],
        ['shinR', 0, -0.04, 0],
        ['pelvis', 0, -0.085, 0]
      ];
      let minY = Infinity;
      const p = [0, 0, 0];
      for (let i = 0; i < probePoints.length; i++) {
        const pr = probePoints[i];
        M.transformPoint(this.worldMats[pr[0]], pr[1], pr[2], pr[3], p);
        if (p[1] < minY) minY = p[1];
      }

      const liftY = -minY + 0.002;
      for (let i = 0; i < BONES.length; i++) {
        const m = this.worldMats[BONES[i].name];
        m[13] += liftY;
        const jp = this.jointPos[BONES[i].name];
        jp[0] = m[12];
        jp[1] = m[13];
        jp[2] = m[14];
      }

      // Populate analytical contact shadow sources (feet, hands, knees, pelvis)
      const shadowProbes = [
        ['footL', 0, -0.02, 0.02, 0.16],
        ['footR', 0, -0.02, 0.02, 0.16],
        ['handL', 0, -0.10, 0, 0.13],
        ['handR', 0, -0.10, 0, 0.13],
        ['shinL', 0, -0.02, 0, 0.18],
        ['pelvis', 0, -0.04, 0, 0.24]
      ];
      for (let i = 0; i < 6; i++) {
        const sp = shadowProbes[i];
        M.transformPoint(this.worldMats[sp[0]], sp[1], sp[2], sp[3], p);
        this.contacts[i * 4 + 0] = p[0];
        this.contacts[i * 4 + 1] = Math.max(p[1], 0);
        this.contacts[i * 4 + 2] = p[2];
        this.contacts[i * 4 + 3] = sp[4];
      }
    }

    _drawMesh(mesh, modelMat, baseCol, rimCol, spec, rough, mode) {
      const gl = this.gl;
      M.mat4Multiply(this.vpMat, modelMat, this.mvpMat);
      M.mat4NormalMat3(modelMat, this.normMat);

      gl.uniformMatrix4fv(this.loc.uMVP, false, this.mvpMat);
      gl.uniformMatrix4fv(this.loc.uModel, false, modelMat);
      gl.uniformMatrix3fv(this.loc.uNormalMat, false, this.normMat);
      gl.uniform3fv(this.loc.uBaseColor, baseCol);
      gl.uniform3fv(this.loc.uRimColor, rimCol);
      gl.uniform1f(this.loc.uSpec, spec);
      gl.uniform1f(this.loc.uRough, rough);
      gl.uniform1f(this.loc.uMode, mode);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboPos);
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboNorm);
      gl.enableVertexAttribArray(this.loc.aNorm);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    _drawBoneOffset(boneName, tx, ty, tz, sx, sy, sz, mesh, col, rim, spec, rough) {
      M.mat4FromTRS(tx, ty, tz, 0, 0, 0, sx, sy, sz, this.localMat);
      M.mat4Multiply(this.worldMats[boneName], this.localMat, this.tempMat);
      this._drawMesh(mesh, this.tempMat, col, rim, spec, rough, 0.0);
    }

    _renderWebGL(nowSec) {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (!w || !h) return;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const cam = this.cam;
      const cosP = Math.cos(cam.pitch);
      const eye = [
        Math.sin(cam.yaw) * cosP * cam.dist,
        cam.targetY + Math.sin(cam.pitch) * cam.dist,
        Math.cos(cam.yaw) * cosP * cam.dist
      ];

      M.mat4Perspective(36 * M.DEG, w / h, 0.1, 25, this.projMat);
      M.mat4LookAt(eye, [0, cam.targetY, 0], [0, 1, 0], this.viewMat);
      M.mat4Multiply(this.projMat, this.viewMat, this.vpMat);

      gl.useProgram(this.prog);
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform1f(this.loc.uDark, this.darkMode ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uBreath, this.breathPhase);
      gl.uniform4fv(this.loc.uContacts, this.contacts);

      // 1. Sanctuary circular woven yoga mat
      const matColor = this.darkMode ? [0.22, 0.25, 0.24] : [0.85, 0.81, 0.75];
      const matTrim = this.darkMode ? [0.46, 0.56, 0.50] : [0.68, 0.58, 0.48];
      M.mat4Identity(this.tempMat);
      this._drawMesh(this.meshes.mat, this.tempMat, matColor, matTrim, 0.05, 0.9, 1.0);

      // 2. Sculpted human yoga figure
      const matDef = P.MATERIALS[this.materialKey] || P.MATERIALS.alabaster;
      const base = matDef.base;
      const accent = matDef.accent;
      const rim = matDef.rim;
      const spec = matDef.spec;
      const rough = matDef.rough;
      const chestScale = 1 + this.breathPhase * 0.032;

      this._drawMesh(this.meshes.pelvis, this.worldMats.pelvis, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.spineLower, this.worldMats.spineLower, base, rim, spec, rough, 0.0);
      this._drawBoneOffset('spineUpper', 0, 0, 0, chestScale, 1, chestScale, this.meshes.spineUpper, base, rim, spec, rough);
      this._drawMesh(this.meshes.neck, this.worldMats.neck, base, rim, spec, rough, 0.0);
      this._drawBoneOffset('head', 0, 0.095, 0.008, 1, 1, 1, this.meshes.head, base, rim, spec, rough);
      // Graceful sculptural topknot bun (aids 360-degree facing readability)
      this._drawBoneOffset('head', 0, 0.195, -0.052, 1, 1, 1, this.meshes.bun, accent, rim, spec, rough);

      // Arms
      this._drawMesh(this.meshes.upperArm, this.worldMats.upperArmL, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.forearm, this.worldMats.forearmL, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.hand, this.worldMats.handL, accent, rim, spec, rough, 0.0);

      this._drawMesh(this.meshes.upperArm, this.worldMats.upperArmR, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.forearm, this.worldMats.forearmR, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.hand, this.worldMats.handR, accent, rim, spec, rough, 0.0);

      // Legs
      this._drawMesh(this.meshes.thigh, this.worldMats.thighL, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.shin, this.worldMats.shinL, base, rim, spec, rough, 0.0);
      this._drawBoneOffset('footL', 0, -0.014, 0.046, 1, 1, 1, this.meshes.foot, accent, rim, spec, rough);

      this._drawMesh(this.meshes.thigh, this.worldMats.thighR, base, rim, spec, rough, 0.0);
      this._drawMesh(this.meshes.shin, this.worldMats.shinR, base, rim, spec, rough, 0.0);
      this._drawBoneOffset('footR', 0, -0.014, 0.046, 1, 1, 1, this.meshes.foot, accent, rim, spec, rough);

      // Subtle architectural joint spheres (seamless articulation)
      this._drawMesh(this.meshes.jointMd, this.worldMats.shoulderL, accent, rim, spec * 1.1, rough * 0.8, 0.0);
      this._drawMesh(this.meshes.jointMd, this.worldMats.shoulderR, accent, rim, spec * 1.1, rough * 0.8, 0.0);
      this._drawMesh(this.meshes.jointSm, this.worldMats.forearmL, accent, rim, spec * 1.1, rough * 0.8, 0.0);
      this._drawMesh(this.meshes.jointSm, this.worldMats.forearmR, accent, rim, spec * 1.1, rough * 0.8, 0.0);
      this._drawMesh(this.meshes.jointMd, this.worldMats.shinL, accent, rim, spec * 1.1, rough * 0.8, 0.0);
      this._drawMesh(this.meshes.jointMd, this.worldMats.shinR, accent, rim, spec * 1.1, rough * 0.8, 0.0);

      // 3. Translucent Prana breathing aura ring
      gl.depthMask(false);
      const ringScale = 0.88 + this.breathPhase * 0.22;
      const ringTilt = Math.sin(nowSec * 0.7) * 5;
      M.mat4FromTRS(0, this.curAuraY, 0, ringTilt, nowSec * 14, 0, ringScale, 1, ringScale, this.tempMat);
      this._drawMesh(this.meshes.auraRing, this.tempMat, this.curAuraColor, this.curAuraColor, 0, 1, 2.0);
      gl.depthMask(true);

      // 4. Optional 3D alignment skeleton overlay
      if (this.showAlignment && this.lineProg) {
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(this.lineLoc.uVP, false, this.vpMat);
        const lineCol = this.darkMode ? [0.64, 0.88, 0.76, 0.88] : [0.76, 0.42, 0.28, 0.90];
        gl.uniform4fv(this.lineLoc.uColor, lineCol);

        let idx = 0;
        for (let i = 0; i < ALIGNMENT_PAIRS.length; i++) {
          const a = this.jointPos[ALIGNMENT_PAIRS[i][0]];
          const b = this.jointPos[ALIGNMENT_PAIRS[i][1]];
          this.lineVerts[idx++] = a[0]; this.lineVerts[idx++] = a[1]; this.lineVerts[idx++] = a[2];
          this.lineVerts[idx++] = b[0]; this.lineVerts[idx++] = b[1]; this.lineVerts[idx++] = b[2];
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.lineVerts, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.lineLoc.aPos);
        gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINES, 0, ALIGNMENT_PAIRS.length * 2);
        gl.enable(gl.DEPTH_TEST);
      }
    }

    _renderFallback2D() {
      const ctx = this.ctx2d;
      if (!ctx) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cam = this.cam;
      const cosP = Math.cos(cam.pitch);
      const eye = [
        Math.sin(cam.yaw) * cosP * cam.dist,
        cam.targetY + Math.sin(cam.pitch) * cam.dist,
        Math.cos(cam.yaw) * cosP * cam.dist
      ];
      M.mat4Perspective(36 * M.DEG, w / h, 0.1, 25, this.projMat);
      M.mat4LookAt(eye, [0, cam.targetY, 0], [0, 1, 0], this.viewMat);
      M.mat4Multiply(this.projMat, this.viewMat, this.vpMat);

      const proj = (pt) => {
        const m = this.vpMat;
        const x = m[0] * pt[0] + m[4] * pt[1] + m[8] * pt[2] + m[12];
        const y = m[1] * pt[0] + m[5] * pt[1] + m[9] * pt[2] + m[13];
        const ww = m[3] * pt[0] + m[7] * pt[1] + m[11] * pt[2] + m[15];
        return [(x / ww * 0.5 + 0.5) * w, (0.5 - y / ww * 0.5) * h];
      };

      ctx.strokeStyle = this.darkMode ? '#d8d2c6' : '#3a4a42';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(8, w * 0.018);
      for (let i = 0; i < ALIGNMENT_PAIRS.length; i++) {
        const a = proj(this.jointPos[ALIGNMENT_PAIRS[i][0]]);
        const b = proj(this.jointPos[ALIGNMENT_PAIRS[i][1]]);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      const headPt = proj(this.jointPos.head);
      ctx.fillStyle = this.darkMode ? '#e5dfd3' : '#3a4a42';
      ctx.beginPath();
      ctx.arc(headPt[0], headPt[1] - w * 0.02, Math.max(14, w * 0.032), 0, Math.PI * 2);
      ctx.fill();
    }

    _loop(now) {
      this._raf = requestAnimationFrame(this._loop.bind(this));
      if (!this.running || !this.inViewport) return;

      if (!this.lastTime) this.lastTime = now;
      const dt = Math.min((now - this.lastTime) * 0.001, 0.05);
      this.lastTime = now;
      const nowSec = now * 0.001;

      // Adaptive performance monitor
      this.fpsFrames++;
      this.fpsAccum += dt;
      if (this.fpsAccum >= 0.75) {
        this.fps = Math.round(this.fpsFrames / this.fpsAccum);
        if (this.fps < 42 && this.dprCap > 1.0) {
          this.dprCap = Math.max(1.0, this.dprCap - 0.25);
          this.resize();
        }
        if (this.opts.onStats) {
          this.opts.onStats({ fps: this.fps, tris: Math.round(this.totalTriangles), webgl: !this.use2D });
        }
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      if (this.autoRotate && !this.reducedMotion) {
        this.cam.targetYaw += dt * 0.36;
      }

      this.cam.yaw = M.damp(this.cam.yaw, this.cam.targetYaw, 7.5, dt);
      this.cam.pitch = M.damp(this.cam.pitch, this.cam.targetPitch, 7.5, dt);
      this.cam.dist = M.damp(this.cam.dist, this.cam.targetDist, 6.5, dt);
      this.cam.targetY = M.damp(this.cam.targetY, this.cam.targetTargetY, 6.0, dt);

      const tc = this.targetPose.chakraColor;
      this.curAuraColor[0] = M.damp(this.curAuraColor[0], tc[0], 4.5, dt);
      this.curAuraColor[1] = M.damp(this.curAuraColor[1], tc[1], 4.5, dt);
      this.curAuraColor[2] = M.damp(this.curAuraColor[2], tc[2], 4.5, dt);
      this.curAuraY = M.damp(this.curAuraY, this.targetPose.auraHeight, 5.0, dt);

      this._updateSkeleton(dt, nowSec);
      if (this.use2D) {
        this._renderFallback2D();
      } else {
        this._renderWebGL(nowSec);
      }
    }
  }

  root.PranaEngine = { YogaStage3D };
})(window);
