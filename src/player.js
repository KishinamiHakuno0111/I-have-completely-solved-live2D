'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $('#screen'),
  stage = $('main'),
  status = $('#mark'),
  photo = $('#original');
const clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x)),
  mix = (a, b, k) => a + (b - a) * k;
function smooth(a, b, x) {
  let v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
}
const pulse = (t, c, w) => Math.exp(-((t - c) ** 2) / (w * w));
const { sin, cos } = Math;
const lines = [
  '唔姆……老板，你嗓门太大啦，差点把我白米饭震掉。',
  '这叫流体力学优化体型！',
  '而且手里正好多了碗温热的白米饭。',
  '嗯……蓝蓝的，滑滑的，像海边大果冻……',
  '老板，我去再盛一碗，测完叫我。',
];
const seq = [
  [0, 2, 'eat', 0, 1.18],
  [6.85, 1, 'tilt', 1, 0.52],
  [10.05, 3, 'nod', 2, 0.5],
  [14.85, 0, 'think', 3, 0.84],
  [20.6, 1, 'wink', 4, 0.65],
];
const duration = 26;
function readLine(text) {
  const events = [];
  let elapsed = 0;
  for (const ch of Array.from(text)) {
    if (/[，、：；]/.test(ch)) {
      elapsed += 0.19;
      continue;
    }
    if (/[。！？…,.!?～]/.test(ch)) {
      elapsed += ch === '…' ? 0.28 : 0.36;
      continue;
    }
    if (/\s/.test(ch)) {
      elapsed += 0.09;
      continue;
    }
    const c = ch.charCodeAt(0),
      d = 0.146 + (c % 9) * 0.008;
    events.push({
      at: elapsed,
      d,
      amp: 0.42 + (0.38 * (c % 7)) / 6,
      round: /[唔姆哦么果我多去过不流口]/.test(ch),
      wide: /[大呀啦力一你米海]/.test(ch),
    });
    elapsed += d;
  }
  return { events, duration: elapsed };
}
const clips = lines.map(readLine);
function mouthAt(clip, t) {
  let jaw = 0,
    round = 0,
    spread = 0;
  if (!clip || t < 0 || t > clip.duration) return [0, 0, 0];
  for (const v of clip.events) {
    let k = (t - v.at) / v.d;
    if (k < -0.55) break;
    if (k > 1.42) continue;
    let p = smooth(-0.22, 0.43, k) * (1 - smooth(0.52, 1.27, k));
    jaw += v.amp * p;
    if (v.round) round += p;
    if (v.wide) spread += p;
  }
  return [clamp(jaw), clamp(round), clamp(spread)];
}
function blink(t) {
  return smooth(0, 0.083, t) * (1 - smooth(0.119, 0.269, t));
}
const opts = {
  cam: 'half',
  zoom: 1,
  pan: [0, 0],
  paused: false,
  auto: true,
  speed: 1,
  look: [0, 0],
  mouse: [0, 0],
  face: 0,
  action: 'rest',
  since: -9,
  blink: -9,
  speech: null,
  ref: false,
};
let time = 0,
  prev = 0,
  gl,
  drawScene,
  view = [1050, 925, 1, 1],
  lastLabel = '',
  expr = [0, 0, 0],
  frameState,
  ready = false;
let start = 0,
  lastFace = -1,
  drag = null;
function label(t) {
  if (t !== lastLabel) {
    lastLabel = t;
    $('#text').textContent = t;
    $('#cap').hidden = !t;
  }
}
function getView() {
  const w = canvas.width,
    h = canvas.height,
    ar = w / h;
  const [cx, cy, size, width] = {
    half: [1065, 949, 2030, 1450],
    face: [1020, 511, 1135, 995],
    full: [1118, 1920, 4045, 2240],
    lip: [1040, 634, 464, 560],
  }[opts.cam];
  const compact = stage.clientWidth < 690;
  const pad = compact && opts.cam !== 'lip' ? Math.min(0.135, 62 / stage.clientHeight) : 0;
  const height = Math.max(size / (1 - pad), width / ar) / opts.zoom;
  return [cx + opts.pan[0], cy + opts.pan[1] - pad * height * 0.5, 2 / (height * ar), -2 / height];
}
function positionStatic(v) {
  const [x, y, sx, sy] = v;
  photo.style.width = 2160 * sx * 50 + '%';
  photo.style.height = 3840 * -sy * 50 + '%';
  photo.style.left = (0.5 - x * sx * 0.5) * 100 + '%';
  photo.style.top = (0.5 + y * sy * 0.5) * 100 + '%';
}
function setFace(n) {
  opts.face = n;
  $$('#faces button').forEach((b, i) => b.setAttribute('aria-pressed', i === n ? 'true' : 'false'));
}
function sample(t, dt, preview = false) {
  let phase = (t - start) % duration,
    face = opts.face,
    action = opts.action,
    at = t - opts.since,
    voice = opts.speech?.clip,
    local = t - (opts.speech?.at ?? -10),
    text = opts.speech?.text || '';
  if (opts.auto) {
    const cue = seq.filter((c) => phase >= c[0]).at(-1) || seq[0];
    face = cue[1];
    action = cue[2];
    at = phase - cue[0];
    voice = clips[cue[3]];
    local = at - cue[4];
    text = lines[cue[3]];
  }
  let [jaw, round, wide] = mouthAt(voice, local);
  const speaking = voice && local >= 0 && local < voice.duration;
  if (!preview) {
    if (face !== lastFace) {
      setFace(face);
      lastFace = face;
    }
    label(
      voice && local > -0.34 && local < voice.duration + 0.44 && opts.cam === 'half' ? text : '',
    );
    if (opts.speech && local > voice.duration + 0.5) {
      opts.speech = null;
      $('#sayLabel').textContent = '试读口型';
    }
    $('#progress').style.transform = 'scaleX(' + (opts.auto ? phase / duration : 0) + ')';
    status.textContent = opts.ref
      ? '原画对照'
      : opts.paused
        ? '已暂停'
        : opts.auto
          ? '自动试演'
          : speaking
            ? '口型试读'
            : '自由预览';
  }
  for (let i = 0; i < 3; i++)
    expr[i] = mix(expr[i], +(face === i + 1), preview ? 1 : 1 - Math.exp(-dt * 13));
  const [smug, eat, happy] = expr;
  const clock = t * 0.98;
  const breath =
    0.76 * sin(1.57 * clock - 0.4) + 0.14 * sin(3.14 * clock - 0.8) + 0.1 * sin(1.17 * clock);
  let yaw = 0.028 * sin(0.93 * clock) + 0.014 * sin(0.43 * clock + 1.2);
  let pitch = 0.015 * cos(1.54 * clock) + 0.008 * sin(0.73 * clock);
  let roll = 0.019 * sin(0.82 * clock + 0.3) - 0.01 * sin(0.41 * clock);
  let lean = 6.6 * sin(0.93 * clock) + 2.4 * sin(1.51 * clock + 0.4),
    lift = 0,
    bowl = 0,
    chew = 0,
    flap = 0.025 * sin(t * 2.2),
    wag = 0,
    wl = 0,
    wr = 0;
  let gx = 2.55 * sin(0.97 * t + 0.67) + 2.3 * sin(1.67 * t) * smooth(0, 0.55, sin(0.85 * t)),
    gy = 1.5 * sin(0.74 * t);
  let close = 0;
  // Blinks are anchored to the shot. A manual blink never changes the active expression.
  for (const n of [1.86, 5.54, 9.3, 13.55, 17.8, 23.53])
    close = Math.max(close, blink(((t + 26) % 26) - n));
  close = Math.max(close, blink(t - opts.blink));
  const w1 = pulse(at, 0.46, 0.29),
    w2 = pulse(at, 0.95, 0.37),
    hold = smooth(0, 0.66, at) * (1 - smooth(1.27, 2.35, at));
  if (action === 'nod') {
    pitch += -0.112 * w1 + 0.056 * w2;
    lift += 10 * w1 - 4 * w2;
    flap += 0.11 * w1;
  }
  if (action === 'tilt') {
    roll += 0.105 * hold;
    yaw += 0.055 * hold;
    lean += 13 * hold;
    gx -= 5 * hold;
  }
  if (action === 'shake') {
    let q = sin(at * 7.6) * smooth(0, 0.18, at) * (1 - smooth(0.91, 1.88, at));
    yaw += 0.153 * q;
    lean += 11 * q;
    roll += 0.022 * q;
  }
  if (action === 'think') {
    gy -= 6 * hold;
    gx -= 7 * hold;
    roll -= 0.059 * hold;
    pitch += 0.07 * hold;
  }
  if (action === 'wink') {
    wl = smooth(0.15, 0.29, at) * (1 - smooth(0.66, 0.88, at));
    roll -= 0.077 * hold;
    lift -= 8 * w1;
    flap -= 0.16 * w1;
  }
  if (action === 'tail') {
    wag = 0.235 * sin(6.25 * at) * smooth(0, 0.36, at) * (1 - smooth(1.25, 2.75, at));
    flap += 0.1 * w1;
  }
  if (action === 'eat' || eat > 0.01) {
    let food = action === 'eat' ? 1 : eat;
    let bite = action === 'eat' ? smooth(0, 0.2, at) * (1 - smooth(1.02, 1.34, at)) : 0;
    chew = (0.5 - 0.5 * cos(t * 11.3)) * food * (speaking ? 0 : Math.max(0.45, bite));
    pitch -= 0.045 * bite;
    gy += 6 * bite;
    lift += 6 * bite + 3 * chew;
    bowl = -10 * bite - 1.6 * chew;
    if (!speaking) jaw = 0.1 * chew;
  }
  if (action === 'happy') {
    lift -= 17 * w1 - 4 * w2;
    flap += 0.18 * w1;
  }
  roll += smug * 0.042 - happy * 0.025;
  pitch += smug * 0.038 - eat * 0.018;
  lean += smug * 5;
  if (opts.auto) {
    wr = 0.7 * pulse(phase, 10.72, 0.26);
    wag += 0.097 * sin(4.5 * t) * pulse(phase, 8.1, 1.3);
  }
  for (let i = 0; i < 2; i++)
    opts.look[i] = mix(opts.look[i], opts.mouse[i], 1 - Math.exp(-dt * 5.3));
  let [mx, my] = opts.look;
  yaw += mx * 0.097;
  pitch -= my * 0.068;
  roll += mx * 0.025;
  gx += mx * 6;
  gy += my * 4;
  const eyeL = Math.max(close, wl, happy),
    eyeR = Math.max(close, wr, happy);
  jaw = Math.max(jaw, happy * (speaking ? 0.22 : 0.52));
  const spring = sin(at * 6.5) * Math.exp(-Math.max(0, at) * 1.8) * smooth(0, 0.22, at);
  return {
    pose: [yaw, pitch, roll, breath],
    dynamics: [lean, lift, bowl, flap],
    eye: [eyeL, eyeR, gx, gy],
    mood: [eat, smug, happy, 0],
    lip: [jaw, round, wide, chew],
    sway: [
      12 * sin(t * 1.4 - 0.5) + 5 * sin(t * 0.57) + 74 * roll + 10 * spring,
      3.45 * sin(1.91 * t - 0.82) + 2 * sin(0.86 * t) + 4 * spring,
      0.054 * sin(1.55 * t - 0.44) + 0.015 * sin(2.58 * t) + wag,
      0.115 * sin(2.48 * t - 0.82) + 0.052 * sin(3.53 * t) + 0.28 * spring - 0.64 * roll,
    ],
  };
}
async function decode(src) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}
async function init() {
  const gl = canvas.getContext('webgl2', {
    premultipliedAlpha: true,
    alpha: true,
    antialias: true,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error('请启用浏览器的 WebGL2 硬件加速');
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, rig.vert],
    [gl.FRAGMENT_SHADER, rig.frag],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const U = Object.fromEntries(
    'rect view pose dynamics eye mood lip sway part sheet original details'
      .split(' ')
      .map((k) => [k, gl.getUniformLocation(program, k)]),
  );
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  function tex(img) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }
  function build(part, img) {
    const { id, rect } = part;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const { pts, tri } = makeGrid(part);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW);
    return { vao, count: tri.length, id, rect, texture: tex(img) };
  }
  const imgs = await Promise.all(rig.layers.map(decode)),
    parts = rig.parts.map((p, i) => build(p, imgs[i]));
  const strip = [tex(await decode(rig.original)), tex(await decode(rig.alt))];
  for (let i = 0; i < 2; i++) {
    gl.activeTexture(gl.TEXTURE1 + i);
    gl.bindTexture(gl.TEXTURE_2D, strip[i]);
    gl.uniform1i(i ? U.details : U.original, i + 1);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(U.sheet, 0);
  drawScene = (data, v, only = -1) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4fv(U.view, v);
    for (const k of Object.keys(data)) gl.uniform4fv(U[k], data[k]);
    for (const p of parts) {
      if (only !== -1 && only !== p.id) continue;
      gl.uniform4fv(U.rect, p.rect);
      gl.uniform1i(U.part, p.id);
      gl.bindTexture(gl.TEXTURE_2D, p.texture);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
    }
  };
  return gl;
}
function size() {
  let r = stage.getBoundingClientRect(),
    scale = Math.min(Math.max(1, window.devicePixelRatio), 2560 / r.width, 2160 / r.height);
  canvas.width = Math.max(1, Math.round(r.width * scale));
  canvas.height = Math.max(1, Math.round(r.height * scale));
  view = getView();
  positionStatic(view);
}
function update() {
  const dt = 0;
  view = getView();
  positionStatic(view);
  if (ready) drawScene(frameState || sample(time, dt), view);
}
function frame(now) {
  const dt = prev ? clamp((now - prev) / 1000, 0, 0.08) : 0;
  prev = now;
  if (!opts.paused && !opts.ref && !document.hidden && ready) {
    time += dt * opts.speed;
    frameState = sample(time, dt * opts.speed);
    drawScene(frameState, view);
  }
  requestAnimationFrame(frame);
}
function flags() {
  $('#auto').setAttribute('aria-pressed', String(opts.auto));
  $('#autoText').textContent = opts.auto ? '结束试演' : '自动试演';
  $('#pause').setAttribute('aria-pressed', String(opts.paused));
  $('#pause').setAttribute('aria-label', opts.paused ? '继续播放' : '暂停');
  $('#playText').textContent = opts.paused ? '继续' : '暂停';
  $('#speed').setAttribute('aria-pressed', String(opts.speed === 0.5));
  status.textContent = opts.ref
    ? '原画对照'
    : opts.paused
      ? '已暂停'
      : opts.auto
        ? '自动试演'
        : '自由预览';
}
function free() {
  opts.auto = false;
  opts.paused = false;
  opts.speech = null;
  opts.action = 'rest';
  opts.since = time - 9;
  $('#sayLabel').textContent = '试读口型';
  label('');
  flags();
}
function chooseCam(k) {
  opts.cam = k;
  opts.pan = [0, 0];
  opts.zoom = 1;
  $$('#zoom button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cam === k)));
  if (k !== 'half') label('');
  update();
}
function controls() {
  $$('#zoom button').forEach((b) => (b.onclick = () => chooseCam(b.dataset.cam)));
  $$('#faces button').forEach(
    (b, i) =>
      (b.onclick = () => {
        const same = !opts.auto && opts.face === i;
        free();
        setFace(i);
        if (!same) {
          opts.action = ['rest', 'tilt', 'eat', 'happy'][i];
          opts.since = time;
        }
      }),
  );
  $$('#acts button').forEach(
    (b) =>
      (b.onclick = () => {
        free();
        if (opts.face === 3) setFace(0);
        opts.action = b.dataset.act;
        opts.since = time;
      }),
  );
  $('#blink').onclick = () => {
    free();
    if (opts.face === 3) setFace(0);
    opts.blink = time;
  };
  $('#auto').onclick = () => {
    let next = !opts.auto;
    free();
    opts.auto = next;
    start = time;
    flags();
  };
  $('#speed').onclick = () => {
    opts.speed = opts.speed === 1 ? 0.5 : 1;
    flags();
  };
  $('#pause').onclick = () => {
    opts.paused = !opts.paused;
    flags();
  };
  $('#say').onclick = () => {
    let stop = !!opts.speech;
    free();
    if (stop) return;
    let text = $('#line').value.trim();
    if (!text) text = lines[0];
    opts.speech = { at: time + 0.15, text, clip: readLine(text) };
    $('#sayLabel').textContent = '停止试读';
  };
  $$('#bg button').forEach(
    (b) =>
      (b.onclick = () => {
        stage.dataset.bg = b.dataset.bg;
        $$('#bg button').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      }),
  );
  function original(on) {
    opts.ref = on;
    stage.classList.toggle('compare', on);
    flags();
  }
  const cmp = $('#compare');
  cmp.onpointerdown = (e) => {
    cmp.setPointerCapture(e.pointerId);
    original(true);
  };
  cmp.onlostpointercapture = () => original(false);
  cmp.onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key)) original(true);
  };
  cmp.onkeyup = () => original(false);
  cmp.onblur = () => original(false);
  $('#expand').onclick = () => {
    document.body.classList.toggle('wide');
    requestAnimationFrame(() => {
      size();
      update();
    });
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      let r = canvas.getBoundingClientRect(),
        a = ((e.clientX - r.left) / r.width) * 2 - 1,
        b = ((e.clientY - r.top) / r.height) * 2 - 1,
        v = getView();
      opts.zoom = clamp(opts.zoom * Math.exp(-e.deltaY * 0.0013), 0.6, 4.5);
      let q = getView();
      opts.pan[0] += a * (1 / v[2] - 1 / q[2]);
      opts.pan[1] += b * (1 / q[3] - 1 / v[3]);
      update();
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, ...opts.pan];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onpointermove = (e) => {
    const r = canvas.getBoundingClientRect();
    if (drag) {
      opts.pan = [
        drag[2] - (2 * (e.clientX - drag[0])) / r.width / view[2],
        drag[3] + (2 * (e.clientY - drag[1])) / r.height / view[3],
      ];
      update();
      return;
    }
    if (!$('#follow').checked) return;
    opts.mouse = [
      clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
      clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1),
    ];
  };
  canvas.onpointerleave = () => (opts.mouse = [0, 0]);
  $('#follow').onchange = () => (opts.mouse = [0, 0]);
  canvas.ondblclick = () => chooseCam(opts.cam);
  window.onkeydown = (e) => {
    if (e.target.closest('button,textarea,input')) return;
    if (e.key === ' ') {
      e.preventDefault();
      $('#pause').click();
    }
    if (e.key === 'Escape' && document.body.classList.contains('wide')) $('#expand').click();
  };
  document.addEventListener('visibilitychange', () => {
    prev = 0;
  });
}
function fallback(err) {
  console.error(err);
  ready = false;
  stage.classList.add('compare');
  status.textContent = '静态回退';
  $('#fault').hidden = false;
  $('#fault').textContent = err.message + '。当前显示原画，请使用启用硬件加速的 Edge 或 Chrome。';
}
async function boot() {
  photo.src = rig.master;
  size();
  new ResizeObserver(() => {
    size();
    update();
  }).observe(stage);
  controls();
  flags();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fallback(new Error('绘图上下文已丢失'));
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  gl = await init();
  ready = true;
  stage.classList.remove('compare');
  frameState = sample(0, 0, true);
  update();
  requestAnimationFrame(frame);
}
boot().catch(fallback);
