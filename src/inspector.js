'use strict';

// The fragment shader visualizes coverage and actual triangle edges.
// All spatial deformation is handled by the unmodified R1 vertex shader.
const debugFragment = `#version 300 es
precision highp float;
uniform sampler2D mask;
uniform vec2 cells;
uniform vec3 tint;
uniform float opacity;
uniform bool wire;
in vec2 uv;
out vec4 color;
void main() {
  float a = texture(mask,uv).r * opacity;
  vec2 p = uv*cells;
  vec3 bary = vec3(p, p.x-p.y);
  vec3 width = max(fwidth(bary),vec3(.001));
  vec3 px = abs(fract(bary + .5) - .5) / width;
  vec3 lines = (1.0-smoothstep(vec3(.08),vec3(.92),px)) *
               (1.0-smoothstep(vec3(.13),vec3(.40),width));
  float ink = wire ? max(max(lines.x,lines.y),.46*lines.z) : 0.0;
  color = vec4(tint*(1.-.35*ink),a);
}`;
const colors = [
  '#4b9df9',
  '#3878ce',
  '#4792df',
  '#eb9768',
  '#7ebfd7',
  '#98caff',
  '#9cded8',
  '#ffd0a1',
  '#6574ed',
  '#889af7',
  '#9cb3ff',
  '#b7e8ff',
  '#4ee3df',
  '#62dfbd',
  '#fffdeb',
];
const shortNames = [
  '鲸尾',
  '左后发',
  '右后发',
  '颈部',
  '衣装',
  '左鳍',
  '右鳍',
  '脸',
  '前发',
  '左鬓发',
  '右鬓发',
  '发箍',
  '呆毛',
  '双手和碗',
  '米粒',
];
const englishParts = [
  'Whale tail', 'Back hair L', 'Back hair R', 'Neck', 'Outfit',
  'Left fin', 'Right fin', 'Face', 'Fringe', 'Left lock', 'Right lock',
  'Headband', 'Cowlick', 'Hands & bowl', 'Rice grain',
];
const axes = [
  ['yaw', '转头', 9, '°', 'Turn'],
  ['pitch', '点头', 6, '°', 'Nod'],
  ['roll', '侧倾', 6, '°', 'Tilt'],
  ['breath', '呼吸', 100, '%', 'Breath'],
  ['tail', '摆尾', 13, '°', 'Tail'],
];
const $ = (selector) => document.querySelector(selector);
const canvas = $('canvas');
const params = {};
const requested = new URLSearchParams(location.search).get('lang');
let english = requested === 'en' || (requested !== 'zh' && !/^zh/i.test(navigator.language));
let errorKey = '';
const messages = {
  webgl: ['此预览需要 WebGL2。可点击上方链接观看动图。', 'This inspector needs WebGL2. Use the link above to watch the GIF.'],
  lost: ['绘图上下文已丢失，请重新加载，或点击上方链接查看动图。', 'The graphics context was lost. Reload this page or watch the GIF above.'],
  setup: ['网格载入失败。请重新加载，或点击上方链接查看动图。', 'The meshes could not load. Reload this page or watch the GIF above.'],
};
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected = -1,
  camera = 'half',
  time = 0,
  last = 0;
const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false });
const vertices = exampleRig.parts.map(makeGrid);
const counts = vertices.map((g) => g.tri.length / 3);
const angles = Math.PI / 180;

function localize() {
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  document.title = english ? 'Da Fei Yu · Mesh inspector' : '大肥鱼 · 网格拆解';
  $('#language').lang = english ? 'zh-CN' : 'en';
  $('#language').textContent = english ? '中文' : 'English';
  for (const el of document.querySelectorAll('[data-en]')) {
    el.dataset.zh ??= el.textContent.trim();
    el.textContent = english ? el.dataset.en : el.dataset.zh;
  }
  for (const el of document.querySelectorAll('[data-aria-en]')) {
    el.dataset.ariaZh ??= el.getAttribute('aria-label');
    el.setAttribute('aria-label', english ? el.dataset.ariaEn : el.dataset.ariaZh);
  }
  if (errorKey) $('#fault').textContent = messages[errorKey][Number(english)];
  setPlaying(playing);
  if ($('#parts').childElementCount) describe();
}
$('#language').onclick = () => {
  english = !english;
  localize();
  // Preserve camera, animation and manual pose while updating the shareable URL.
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.set('lang', english ? 'en' : 'zh');
    history.replaceState(null, '', url);
  }
};

function compile() {
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, headVertex],
    [gl.FRAGMENT_SHADER, debugFragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const names = 'rect part cells view pose sway dynamics mask tint opacity wire';
  return Object.fromEntries(names.split(' ').map((k) => [k, gl.getUniformLocation(program, k)]));
}

async function upload({ id, rect }) {
  const image = new Image();
  image.src = coverageMaps[id];
  await image.decode();
  const { nx, ny, pts, tri } = vertices[id];
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  const tint = colors[id]
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255);
  return { id, rect, nx, ny, vao, texture, tint, count: tri.length };
}

function view() {
  const ar = canvas.width / canvas.height;
  const [x, y, w, h] = {
    full: [1080, 1920, 2320, 3990],
    half: [1070, 895, 1750, 1850],
    face: [1042, 536, 1090, 1130],
  }[camera];
  const height = Math.max(h, w / ar);
  return [x, y, 2 / (ar * height), -2 / height];
}
function describe() {
  const p = exampleRig.parts[selected];
  $('#all').setAttribute('aria-pressed', String(!p));
  [...$('#parts').children].forEach((btn, i) =>
    btn.setAttribute('aria-pressed', String(i === selected)),
  );
  if (p) {
    $('#label').textContent = (english ? englishParts[p.id] : p.label) + ' · ' + p.name;
    $('#stats').textContent = english
      ? 'Grid step ' + gridSteps[p.id] + ' px  /  Max overlap ' + p.extend + ' px'
      : '网格步长 ' + gridSteps[p.id] + ' px  /  补边上限 ' + p.extend + ' px';
  } else {
    $('#label').textContent = english ? 'All 15 parts' : '全部 15 个部件';
    $('#stats').textContent = counts.reduce((a, b) => a + b, 0).toLocaleString('en-US')
      + (english ? ' triangles' : ' 个三角形');
  }
}
function setPlaying(value) {
  playing = value;
  $('#play').textContent = english ? (playing ? 'Pause' : 'Play') : (playing ? '暂停' : '自动演示');
}
function setAxis(key, value) {
  const node = params[key];
  node.slider.value = String(value);
  node.output.value = Number(node.slider.value).toFixed(node.unit === '°' ? 1 : 0) + node.unit;
}
function controls(render) {
  for (const [key, label, limit, unit, en] of axes) {
    const row = document.createElement('label');
    const slider = document.createElement('input');
    Object.assign(slider, {
      type: 'range',
      min: -limit,
      max: limit,
      step: unit === '°' ? 0.1 : 1,
      value: 0,
    });
    const output = document.createElement('output');
    const caption = document.createElement('span');
    caption.textContent = label;
    caption.dataset.en = en;
    slider.setAttribute('aria-label', label);
    slider.dataset.ariaEn = en;
    row.append(caption, slider, output);
    $('#axes').append(row);
    params[key] = { slider, output, unit };
    setAxis(key, 0);
    slider.oninput = () => {
      setPlaying(false);
      setAxis(key, slider.value);
      render();
    };
  }
  for (const { id } of exampleRig.parts) {
    const btn = document.createElement('button');
    const icon = document.createElement('i');
    icon.style.backgroundColor = colors[id];
    const number = document.createElement('small');
    number.textContent = String(id).padStart(2, '0');
    const name = document.createElement('span');
    name.textContent = shortNames[id];
    name.dataset.en = englishParts[id];
    btn.append(icon, number, name);
    btn.onclick = () => {
      selected = selected === id ? -1 : id;
      if (selected === 0) $('[data-cam="full"]').click();
      if (selected === 13 && camera === 'face') $('[data-cam="half"]').click();
      if (selected === 14) $('[data-cam="face"]').click();
      describe();
      render();
    };
    $('#parts').append(btn);
  }
  $('#all').onclick = () => {
    selected = -1;
    describe();
    render();
  };
  const cams = document.querySelectorAll('[data-cam]');
  for (const btn of cams)
    btn.onclick = () => {
      camera = btn.dataset.cam;
      cams.forEach((b) => b.setAttribute('aria-pressed', String(btn === b)));
      render();
    };
  $('#wire').onchange = render;
  $('#play').onclick = () => setPlaying(!playing);
  $('#reset').onclick = () => {
    setPlaying(false);
    time = 0;
    for (const [key] of axes) setAxis(key, 0);
    render();
  };
  localize();
}

async function start() {
  const u = compile();
  const layers = await Promise.all(exampleRig.parts.map(upload));
  function render() {
    const [yaw, pitch, roll, breath, tail] = axes.map(([key]) => Number(params[key].slider.value));
    const b = breath / 100;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4fv(u.view, view());
    gl.uniform1i(u.mask, 0);
    gl.uniform1i(u.wire, Number($('#wire').checked));
    gl.uniform4f(u.pose, yaw * angles, pitch * angles, roll * angles, b);
    gl.uniform4f(u.sway, yaw * 1.7 + roll, roll * 0.85, tail * angles, -0.025 * roll);
    gl.uniform4f(u.dynamics, yaw * 0.8, 0, b * 1.6, tail * 0.006);
    for (const p of layers) {
      gl.uniform4fv(u.rect, p.rect);
      gl.uniform1i(u.part, p.id);
      gl.uniform2f(u.cells, p.nx, p.ny);
      gl.uniform3fv(u.tint, p.tint);
      gl.uniform1f(u.opacity, selected < 0 || p.id === selected ? 1 : 0.13);
      gl.bindTexture(gl.TEXTURE_2D, p.texture);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
    }
  }
  controls(render);
  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    render();
  }).observe(canvas);
  function tick(now) {
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (playing && !document.hidden) {
      time += dt;
      setAxis('yaw', 7 * Math.sin(time * 1.16));
      setAxis('pitch', 4.6 * Math.sin(time * 1.63));
      setAxis('roll', 5 * Math.sin(time * 0.97));
      setAxis('breath', 96 * Math.sin(time * 1.45));
      setAxis('tail', 11 * Math.sin(time * 2.35));
      render();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function fault(key) {
  errorKey = key;
  $('#fault').hidden = false;
  $('#fault').textContent = messages[key][Number(english)];
  for (const el of document.querySelectorAll('main button, main input')) el.disabled = true;
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  setPlaying(false);
  fault('lost');
});
canvas.addEventListener('webglcontextrestored', () => location.reload());
localize();
if (gl) {
  start().catch((e) => {
    console.error(e);
    fault('setup');
  });
} else {
  fault('webgl');
}
