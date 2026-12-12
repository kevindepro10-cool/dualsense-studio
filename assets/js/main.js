import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadController } from './model.js';

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const progress = document.querySelector('#loading-progress');
const errorMessage = document.querySelector('#error');
const liveStatus = document.querySelector('#live-status');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const palette = {
  white: { name: 'Glacier White', hex: '#f0f2f5' },
  black: { name: 'Midnight Black', hex: '#22252a' },
  red: { name: 'Cosmic Red', hex: '#9e1240' },
  blue: { name: 'Starlight Blue', hex: '#45a7c8' },
  purple: { name: 'Galactic Purple', hex: '#6f4ca9' },
  pink: { name: 'Nova Pink', hex: '#d32a81' },
};

const viewNames = {
  studio: 'Studio view', front: 'Front', back: 'Back',
  top: 'Top', bottom: 'Bottom', side: 'Side view', trigger: 'Trigger detail',
};

let renderer;
let controls;
let camera;
let model;
let modelRoot;
let activeColor = 'white';
let autoRotate = false;
let transition = null;
let disposed = false;
const fromTarget = new THREE.Vector3();
const toTarget = new THREE.Vector3();
const fromPosition = new THREE.Vector3();
const toPosition = new THREE.Vector3();
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function setShellColor(hex) {
  if (!model) return;
  model.setColor(hex);
}

function chooseColor(key, announce = true) {
  const color = palette[key];
  if (!color) return;
  activeColor = key;
  setShellColor(color.hex);
  document.querySelector('#color-name').textContent = color.name;
  document.querySelectorAll('.color-swatch').forEach((button) => {
    const selected = button.dataset.color === key;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  if (announce) liveStatus.textContent = `${color.name} selected`;
}

function getFit() {
  const height = Math.max(1, stage.clientHeight);
  const width = Math.max(1, stage.clientWidth);
  return { aspect: width / height, scale: Math.min(1, width / 760, height / 540) };
}

function fitDistance(width = 7.2) {
  const { aspect } = getFit();
  const horizontalFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * aspect);
  const widthFraction = aspect < 0.75 ? 0.78 : 0.6;
  return width / (2 * Math.tan(horizontalFov / 2) * widthFraction);
}

function resize() {
  if (!renderer || !camera) return;
  const { aspect } = getFit();
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  camera.aspect = aspect;
  camera.fov = aspect < 0.75 ? 52 : 34;
  camera.updateProjectionMatrix();
  if (controls) {
    const direction = camera.position.clone().sub(controls.target);
    if (direction.lengthSq() > 0) {
      camera.position.copy(controls.target).add(direction.setLength(fitDistance()));
      controls.update();
    }
  }
}

function clearTransition() {
  transition = null;
}

function animateTo(position, nextTarget = new THREE.Vector3(0, 0, 0), duration = 780) {
  clearTransition();
  fromPosition.copy(camera.position);
  toPosition.copy(position);
  fromTarget.copy(controls.target);
  toTarget.copy(nextTarget);
  transition = { started: performance.now(), duration };
}

function setView(view) {
  const { scale } = getFit();
  const distance = 9.8 / scale;
  const positions = {
    studio: new THREE.Vector3(3.2, 2.25, 12.1).setLength(fitDistance()),
    front: new THREE.Vector3(0, 0.25, distance),
    back: new THREE.Vector3(0, 0.25, -distance),
    top: new THREE.Vector3(0, distance, 0.35),
    bottom: new THREE.Vector3(0, -distance, -0.35),
    side: new THREE.Vector3(distance, 0.2, 0.04),
    trigger: new THREE.Vector3(0, 4.8 / scale, 9 / scale),
  };
  if (!positions[view]) return;
  controls.autoRotate = false;
  autoRotate = false;
  document.querySelector('#rotate-button').setAttribute('aria-pressed', 'false');
  document.querySelector('#rotate-button').setAttribute('aria-label', 'Enable auto-rotate');
  animateTo(positions[view], new THREE.Vector3(0, 0, 0), 850);
  document.querySelector('#view-label').textContent = viewNames[view];
  document.querySelectorAll('#view-menu [data-view]').forEach((button) => {
    const selected = button.dataset.view === view;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-checked', String(selected));
  });
  liveStatus.textContent = `${viewNames[view]} selected`;
}

function makeShadow(scene) {
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const context = shadowCanvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 124);
  gradient.addColorStop(0, 'rgba(38, 48, 60, .2)');
  gradient.addColorStop(0.46, 'rgba(56, 66, 78, .105)');
  gradient.addColorStop(1, 'rgba(74, 84, 94, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(shadowCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 3.25),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -2.52, -0.42);
  shadow.renderOrder = 0;
  scene.add(shadow);
}

function configureLighting(scene) {
  scene.background = new THREE.Color('#e9eef1');
  scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight('#ffffff', '#bbc2cc', 0.82));

  const key = new THREE.DirectionalLight('#fffaf3', 1.85);
  key.position.set(-4.5, 7.2, 8.5);
  scene.add(key);

  const fill = new THREE.DirectionalLight('#dce6f3', 0.52);
  fill.position.set(6, 2, 4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight('#ffffff', 0.92);
  rim.position.set(-1, 5, -6);
  scene.add(rim);
}

function bindControllerPresses() {
  let down = null;
  canvas.addEventListener('pointerdown', (event) => {
    down = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!down || down.id !== event.pointerId || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) {
      down = null;
      return;
    }
    down = null;
    if (!modelRoot || !model) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(modelRoot, true)[0];
    if (hit && model.press(hit.object)) liveStatus.textContent = 'Controller button pressed';
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
}

function attachModel(loaded) {
  const wrapper = new THREE.Group();
  wrapper.name = 'DualSense 3D Studio';
  wrapper.add(loaded.group);
  wrapper.rotation.x = -0.08;
  wrapper.rotation.y = -0.22;
  scene.add(wrapper);
  model = loaded;
  modelRoot = loaded.group;
  chooseColor(activeColor, false);
}

let scene;

async function loadModel() {
  try {
    const loaded = await loadController(renderer, (fraction) => {
      progress.style.width = `${Math.min(93, Math.round(fraction * 93))}%`;
    });
    attachModel(loaded);
    liveStatus.textContent = loaded.quality === 'high'
      ? 'High-detail controller model loaded'
      : 'Local fallback model loaded';
  } catch (error) {
    console.error('The 3D view could not be initialized.', error);
    loading.classList.add('is-hidden');
    errorMessage.hidden = false;
    return;
  }
  progress.style.width = '100%';
  loading.classList.add('is-hidden');
}

function updateTransition(now) {
  if (!transition) return;
  const raw = Math.min(1, (now - transition.started) / transition.duration);
  const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
  camera.position.lerpVectors(fromPosition, toPosition, eased);
  controls.target.lerpVectors(fromTarget, toTarget, eased);
  if (raw >= 1) clearTransition();
}

function render() {
  if (disposed) return;
  const delta = Math.min(clock.getDelta(), 0.05);
  if (transition) updateTransition(performance.now());
  model?.update(delta);
  controls.update(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

function toggleRotation(force) {
  autoRotate = typeof force === 'boolean' ? force : !autoRotate;
  controls.autoRotate = autoRotate;
  document.querySelector('#rotate-button').setAttribute('aria-pressed', String(autoRotate));
  document.querySelector('#rotate-button').setAttribute('aria-label', autoRotate ? 'Disable auto-rotate' : 'Enable auto-rotate');
  liveStatus.textContent = autoRotate ? 'Auto-rotate enabled' : 'Auto-rotate disabled';
}

function resetStudio() {
  chooseColor('white');
  toggleRotation(false);
  document.querySelector('#view-button').setAttribute('aria-expanded', 'false');
  document.querySelector('#view-menu').hidden = true;
  setView('studio');
}

function setFullscreen() {
  if (!document.fullscreenElement) stage.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}

function bindControls() {
  document.querySelectorAll('.color-swatch').forEach((button, index) => {
    button.addEventListener('click', () => chooseColor(button.dataset.color));
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const options = [...document.querySelectorAll('.color-swatch')];
      const step = event.key === 'ArrowRight' ? 1 : -1;
      options[(index + step + options.length) % options.length].focus();
    });
  });

  const viewButton = document.querySelector('#view-button');
  const viewMenu = document.querySelector('#view-menu');
  viewButton.addEventListener('click', () => {
    const open = viewButton.getAttribute('aria-expanded') !== 'true';
    viewButton.setAttribute('aria-expanded', String(open));
    viewMenu.hidden = !open;
    if (open) viewMenu.querySelector('[aria-checked="true"]')?.focus();
  });
  viewMenu.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
    setView(button.dataset.view);
    viewButton.setAttribute('aria-expanded', 'false');
    viewMenu.hidden = true;
    viewButton.focus();
  }));
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('#view-picker')) {
      viewButton.setAttribute('aria-expanded', 'false');
      viewMenu.hidden = true;
    }
  });

  document.querySelector('#rotate-button').addEventListener('click', () => toggleRotation());
  document.querySelector('#reset-button').addEventListener('click', resetStudio);
  document.querySelector('#fullscreen-button').addEventListener('click', setFullscreen);
  document.addEventListener('fullscreenchange', () => {
    document.querySelector('#fullscreen-button').setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
    document.querySelector('#fullscreen-button').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
  });

  const dialog = document.querySelector('#help-dialog');
  document.querySelector('#help-button').addEventListener('click', () => dialog.showModal());
  document.querySelector('#help-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      viewButton.setAttribute('aria-expanded', 'false');
      viewMenu.hidden = true;
      return;
    }
    if (dialog.open || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement?.tagName ?? '')) return;
    if (event.code === 'Space') {
      event.preventDefault();
      toggleRotation();
    } else if (event.key.toLowerCase() === 'r') resetStudio();
    else if (event.key.toLowerCase() === 'f') setFullscreen();
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      clearTransition();
      controls.rotateLeft(event.key === 'ArrowLeft' ? 0.14 : -0.14);
      controls.update();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      clearTransition();
      controls.rotateUp(event.key === 'ArrowUp' ? 0.12 : -0.12);
      controls.update();
    } else if (event.key === '+' || event.key === '=') {
      controls.dollyIn(1.12);
      controls.update();
    } else if (event.key === '-') {
      controls.dollyOut(1.12);
      controls.update();
    } else if (/^[1-6]$/.test(event.key)) {
      const key = Object.keys(palette)[Number(event.key) - 1];
      chooseColor(key);
    }
  });
}

try {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, getFit().aspect, 0.1, 100);
  camera.position.copy(new THREE.Vector3(3.2, 2.25, 12.1).setLength(fitDistance()));

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor('#e9eef1');

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  configureLighting(scene);
  makeShadow(scene);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.72;
  controls.minDistance = 4.7;
  controls.maxDistance = 23;
  controls.maxPolarAngle = Math.PI * 0.91;
  controls.minPolarAngle = Math.PI * 0.09;
  controls.target.set(0, 0, 0);
  controls.autoRotateSpeed = reducedMotion ? 0.35 : 0.58;
  bindControls();
  bindControllerPresses();
  window.addEventListener('resize', resize, { passive: true });
  resize();

  const loadStarted = performance.now();
  const progressTimer = window.setInterval(() => {
    const percent = Math.min(90, 24 + (performance.now() - loadStarted) / 30);
    progress.style.width = `${percent}%`;
  }, 120);
  loadModel().finally(() => window.clearInterval(progressTimer));
  render();
} catch (error) {
  console.error('The 3D view could not be initialized.', error);
  loading.classList.add('is-hidden');
  errorMessage.hidden = false;
}
