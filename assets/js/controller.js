import * as THREE from 'three';

/** An entirely local, procedural DualSense-inspired display model. Front faces +Z. */
export function createController() {
  const group = new THREE.Group();
  group.name = 'DualSense procedural controller';
  const resources = new Set();
  const remember = (value) => (resources.add(value), value);
  const shell = remember(new THREE.MeshPhysicalMaterial({ color: 0xe7e9ef, roughness: 0.39, metalness: 0.02, clearcoat: 0.2, clearcoatRoughness: 0.5 }));
  const padMaterial = remember(new THREE.MeshPhysicalMaterial({ color: 0xc9cdd7, roughness: 0.61, metalness: 0.01, clearcoat: 0.05 }));
  const dark = remember(new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.67, metalness: 0.025 }));
  const rubber = remember(new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.9 }));
  const satin = remember(new THREE.MeshPhysicalMaterial({ color: 0x252a30, roughness: 0.43, metalness: 0.05, clearcoat: 0.13 }));
  const buttons = remember(new THREE.MeshPhysicalMaterial({ color: 0x8e939e, roughness: 0.32, metalness: 0.04, clearcoat: 0.4 }));
  const symbols = remember(new THREE.MeshStandardMaterial({ color: 0x343a46, roughness: 0.54, metalness: 0.1 }));
  const silver = remember(new THREE.MeshStandardMaterial({ color: 0x737b87, roughness: 0.43, metalness: 0.55 }));
  const holeMaterial = remember(new THREE.MeshStandardMaterial({ color: 0x030405, roughness: 1 }));
  const led = remember(new THREE.MeshStandardMaterial({ color: 0x1377ff, emissive: 0x0864ff, emissiveIntensity: 2.6, roughness: 0.25 }));

  // Fine material grain keeps the plastic from reading as polished metal.
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(128, 128);
    let seed = 631;
    for (let index = 0; index < pixels.data.length; index += 4) {
      seed = (seed * 16807) % 2147483647;
      const value = 100 + seed % 120;
      pixels.data.set([value, value, value, 255], index);
    }
    context.putImageData(pixels, 0, 0);
    const grain = remember(new THREE.CanvasTexture(canvas));
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(7, 7);
    shell.bumpMap = grain;
    shell.bumpScale = 0.008;
    padMaterial.bumpMap = grain;
    padMaterial.bumpScale = 0.012;
    dark.bumpMap = grain;
    dark.bumpScale = 0.008;
  }

  function mesh(geometry, material, x = 0, y = 0, z = 0, parent = group) {
    remember(geometry);
    const result = new THREE.Mesh(geometry, material);
    result.position.set(x, y, z);
    result.castShadow = true;
    result.receiveShadow = true;
    parent.add(result);
    return result;
  }

  function extrude(shape, material, depth, bevel, x = 0, y = 0, z = 0) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelSegments: 8,
      steps: 1, bevelSize: bevel, bevelThickness: bevel, curveSegments: 32,
    });
    geometry.computeVertexNormals();
    return mesh(geometry, material, x, y, z);
  }

  function roundedRect(width, height, radius) {
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);
    const path = new THREE.Shape();
    path.moveTo(x + r, y);
    path.lineTo(x + width - r, y);
    path.quadraticCurveTo(x + width, y, x + width, y + r);
    path.lineTo(x + width, y + height - r);
    path.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    path.lineTo(x + r, y + height);
    path.quadraticCurveTo(x, y + height, x, y + height - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    return path;
  }

  function line(points, material, radius = 0.012, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)), closed);
    return mesh(new THREE.TubeGeometry(curve, Math.max(20, points.length * 8), radius, 6, closed), material);
  }

  function disc(radius, depth, material, x, y, z, segments = 64) {
    const item = mesh(new THREE.CylinderGeometry(radius, radius, depth, segments), material, x, y, z);
    item.rotation.x = Math.PI / 2;
    return item;
  }

  function ring(radius, tube, material, x, y, z) {
    return mesh(new THREE.TorusGeometry(radius, tube, 8, 64), material, x, y, z);
  }

  const outline = new THREE.Shape();
  outline.moveTo(-2.85, 1.58);
  outline.bezierCurveTo(-2.32, 1.8, -1.8, 1.69, -1.15, 1.65);
  outline.bezierCurveTo(-0.5, 1.62, 0.5, 1.62, 1.15, 1.65);
  outline.bezierCurveTo(1.8, 1.69, 2.32, 1.8, 2.85, 1.58);
  outline.bezierCurveTo(3.23, 1.38, 3.39, 0.82, 3.48, 0.18);
  outline.bezierCurveTo(3.59, -0.6, 3.6, -1.67, 3.17, -2.14);
  outline.bezierCurveTo(2.99, -2.35, 2.76, -2.36, 2.59, -2.12);
  outline.bezierCurveTo(2.23, -1.68, 1.91, -0.85, 1.48, -0.72);
  outline.bezierCurveTo(0.84, -0.6, -0.84, -0.6, -1.48, -0.72);
  outline.bezierCurveTo(-1.91, -0.85, -2.23, -1.68, -2.59, -2.12);
  outline.bezierCurveTo(-2.76, -2.36, -2.99, -2.35, -3.17, -2.14);
  outline.bezierCurveTo(-3.6, -1.67, -3.59, -0.6, -3.48, 0.18);
  outline.bezierCurveTo(-3.39, 0.82, -3.23, 1.38, -2.85, 1.58);
  outline.closePath();
  const rear = extrude(outline, shell, 0.39, 0.25, 0, 0, -0.69);
  rear.name = 'Rear shell';
  const face = extrude(outline, shell, 0.63, 0.26, 0, 0, -0.18);
  face.name = 'Front shell';

  // The narrow assembly line runs around both handles and the controller sides.
  const seamPoints = outline.getPoints(160).map(p => [p.x * 1.015, p.y * 1.015, -0.255]);
  line(seamPoints, satin, 0.011, true);

  const inset = new THREE.Shape();
  inset.moveTo(-1.72, 1.52);
  inset.bezierCurveTo(-1.1, 1.59, 1.1, 1.59, 1.72, 1.52);
  inset.bezierCurveTo(1.86, 1.1, 1.72, 0.58, 1.87, 0.2);
  inset.bezierCurveTo(2.03, -0.24, 2.36, -1.09, 2.7, -2.04);
  inset.bezierCurveTo(2.56, -1.88, 2.14, -1.08, 1.53, -0.77);
  inset.bezierCurveTo(0.79, -0.62, -0.79, -0.62, -1.53, -0.77);
  inset.bezierCurveTo(-2.14, -1.08, -2.56, -1.88, -2.7, -2.04);
  inset.bezierCurveTo(-2.36, -1.09, -2.03, -0.24, -1.87, 0.2);
  inset.bezierCurveTo(-1.72, 0.58, -1.86, 1.1, -1.72, 1.52);
  inset.closePath();
  extrude(inset, dark, 0.045, 0.075, 0, 0, 0.655).name = 'Black front fascia';

  const touchpadShape = new THREE.Shape();
  touchpadShape.moveTo(-1.51, 1.51);
  touchpadShape.bezierCurveTo(-0.75, 1.57, 0.75, 1.57, 1.51, 1.51);
  touchpadShape.quadraticCurveTo(1.63, 1.49, 1.59, 1.31);
  touchpadShape.lineTo(1.35, 0.4);
  touchpadShape.quadraticCurveTo(1.31, 0.28, 1.14, 0.27);
  touchpadShape.lineTo(-1.14, 0.27);
  touchpadShape.quadraticCurveTo(-1.31, 0.28, -1.35, 0.4);
  touchpadShape.lineTo(-1.59, 1.31);
  touchpadShape.quadraticCurveTo(-1.63, 1.49, -1.51, 1.51);
  extrude(touchpadShape, padMaterial, 0.055, 0.05, 0, 0, 0.795).name = 'Touchpad';
  for (const side of [-1, 1]) {
    line([[side * 1.67, 1.54, 0.79], [side * 1.67, 1.29, 0.825], [side * 1.55, 0.77, 0.83], [side * 1.43, 0.35, 0.82], [side * 1.29, 0.21, 0.8]], led, 0.025);
  }

  // Individual rubber sticks with slightly dished caps and two moulded rings.
  for (const x of [-1.18, 1.18]) {
    disc(0.59, 0.045, satin, x, -0.32, 0.795);
    ring(0.52, 0.023, dark, x, -0.32, 0.83);
    disc(0.295, 0.28, rubber, x, -0.32, 0.97);
    const profile = [[0.0, 0], [0.28, 0], [0.42, 0.04], [0.465, 0.12], [0.458, 0.2], [0.4, 0.225], [0.32, 0.19], [0.0, 0.16]].map(([r, h]) => new THREE.Vector2(r, h));
    const stick = mesh(new THREE.LatheGeometry(profile, 80), rubber, x, -0.32, 1.07);
    stick.rotation.x = Math.PI / 2;
    ring(0.428, 0.016, satin, x, -0.32, 1.278);
    ring(0.355, 0.008, dark, x, -0.32, 1.275);
    for (let index = 0; index < 36; index++) {
      const angle = index / 36 * Math.PI * 2;
      mesh(new THREE.SphereGeometry(0.012, 5, 4), satin, x + Math.cos(angle) * 0.438, -0.32 + Math.sin(angle) * 0.438, 1.265);
    }
  }

  // D-pad buttons are separate soft-edged mouldings, including their arrow marks.
  const dpadShape = new THREE.Shape();
  dpadShape.moveTo(-0.17, -0.12);
  dpadShape.lineTo(0, -0.245);
  dpadShape.lineTo(0.17, -0.12);
  dpadShape.lineTo(0.17, 0.17);
  dpadShape.quadraticCurveTo(0, 0.26, -0.17, 0.17);
  dpadShape.closePath();
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI / 2;
    const x = -2.48 - Math.sin(angle) * 0.365;
    const y = 0.66 + Math.cos(angle) * 0.365;
    const button = extrude(dpadShape, buttons, 0.075, 0.035, x, y, 0.735);
    button.rotation.z = angle;
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.055, -0.005);
    arrow.lineTo(0.055, -0.005);
    arrow.lineTo(0, 0.07);
    arrow.closePath();
    const mark = mesh(new THREE.ShapeGeometry(arrow), symbols, x, y + 0.035 * Math.cos(angle), 0.848);
    mark.rotation.z = angle;
  }

  // Face symbols are geometry, so they remain sharp at very close camera views.
  for (const [name, x, y] of [['triangle', 2.48, 1.08], ['circle', 2.9, 0.66], ['cross', 2.48, 0.24], ['square', 2.06, 0.66]]) {
    disc(0.255, 0.035, satin, x, y, 0.727);
    disc(0.224, 0.105, buttons, x, y, 0.8);
    ring(0.204, 0.009, silver, x, y, 0.86);
    const z = 0.86;
    if (name === 'circle') ring(0.122, 0.012, symbols, x, y, z);
    if (name === 'triangle') line([[x, y + 0.14, z], [x - 0.126, y - 0.09, z], [x + 0.126, y - 0.09, z]], symbols, 0.012, true);
    if (name === 'cross') {
      line([[x - 0.09, y - 0.09, z], [x + 0.09, y + 0.09, z]], symbols, 0.014);
      line([[x - 0.09, y + 0.09, z], [x + 0.09, y - 0.09, z]], symbols, 0.014);
    }
    if (name === 'square') line([[x - 0.1, y - 0.1, z], [x + 0.1, y - 0.1, z], [x + 0.1, y + 0.1, z], [x - 0.1, y + 0.1, z]], symbols, 0.012, true);
  }

  for (const side of [-1, 1]) {
    const option = extrude(roundedRect(0.095, 0.25, 0.045), satin, 0.045, 0.018, side * 1.84, 1.33, 0.755);
    option.rotation.z = -side * 0.12;
    for (let index = 0; index < 3; index++) {
      if (side > 0) line([[1.79, 1.55 + index * 0.035, 0.742], [1.9, 1.55 + index * 0.035, 0.742]], silver, 0.006);
    }
  }

  // Speaker grille, central system button, and the microphone mute pill.
  for (let row = 0; row < 3; row++) {
    const count = 7 - row * 2;
    for (let column = 0; column < count; column++) {
      disc(0.023, 0.012, holeMaterial, (column - (count - 1) / 2) * 0.105, 0.115 - row * 0.09, 0.777, 12);
    }
  }
  disc(0.18, 0.025, dark, 0, -0.4, 0.77);
  line([[-0.055, -0.49, 0.795], [-0.055, -0.3, 0.795], [0.045, -0.315, 0.795], [0.075, -0.36, 0.795], [0.03, -0.395, 0.795], [-0.02, -0.38, 0.795]], satin, 0.018);
  line([[-0.12, -0.43, 0.795], [-0.16, -0.46, 0.795], [-0.07, -0.49, 0.795], [0.1, -0.45, 0.795], [0.13, -0.415, 0.795], [0.05, -0.405, 0.795]], satin, 0.013);
  extrude(roundedRect(0.27, 0.06, 0.025), satin, 0.018, 0.009, 0, -0.65, 0.763);

  // The rear moulding and both sets of shoulder controls also hold up in orbit views.
  for (const side of [-1, 1]) {
    const shoulder = extrude(roundedRect(1.15, 0.26, 0.1), dark, 0.3, 0.09, side * 2.47, 1.69, -0.05);
    shoulder.rotation.z = -side * 0.06;
    const trigger = extrude(roundedRect(1.2, 0.48, 0.17), satin, 0.35, 0.12, side * 2.51, 1.58, -0.75);
    trigger.rotation.x = -0.18;
    trigger.rotation.z = -side * 0.07;
    for (let index = 0; index < 4; index++) {
      line([[side * 2.51 - 0.27, 1.87, -0.58 - index * 0.055], [side * 2.51 + 0.27, 1.87, -0.58 - index * 0.055]], dark, 0.007);
    }
  }

  // USB-C, headphone socket, contact pins, and screws.
  const usbOuter = extrude(roundedRect(0.46, 0.18, 0.08), silver, 0.018, 0.01, 0, 1.906, -0.13);
  usbOuter.rotation.x = -Math.PI / 2;
  const usbInner = extrude(roundedRect(0.38, 0.11, 0.05), holeMaterial, 0.02, 0, 0, 1.921, -0.13);
  usbInner.rotation.x = -Math.PI / 2;
  const usbTongue = mesh(new THREE.BoxGeometry(0.24, 0.012, 0.025), dark, 0, 1.945, -0.13);
  usbTongue.rotation.x = -Math.PI / 2;
  const headphone = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 32), holeMaterial, -0.3, -0.96, -0.05);
  headphone.rotation.x = Math.PI;
  for (let index = 0; index < 3; index++) {
    const contact = mesh(new THREE.SphereGeometry(0.025, 10, 8), silver, 0.08 + index * 0.09, -0.955, -0.05);
    contact.scale.y = 0.25;
  }
  for (const [x, y] of [[-2.7, -0.75], [2.7, -0.75], [-1.45, 1.21], [1.45, 1.21]]) {
    const screw = disc(0.059, 0.009, dark, x, y, -0.95, 24);
    line([[x - 0.026, y, -0.96], [x + 0.026, y, -0.96]], silver, 0.005);
    screw.rotation.x = -Math.PI / 2;
  }

  function textTexture(text, size = 42) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    context.font = `${size}px Arial, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#747982';
    context.fillText(text, 256, 64);
    const texture = remember(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const branding = textTexture('SONY', 52);
  if (branding) {
    const brandMaterial = remember(new THREE.MeshStandardMaterial({ map: branding, transparent: true, roughness: 0.8, depthWrite: false }));
    const brand = mesh(new THREE.PlaneGeometry(1.38, 0.345), brandMaterial, 0, 0.7, -0.953);
    brand.rotation.y = Math.PI;
    const regulatory = textTexture('Wireless Controller · CFI-ZCT1W', 22);
    const regulatoryMaterial = remember(new THREE.MeshStandardMaterial({ map: regulatory, transparent: true, roughness: 0.8, depthWrite: false }));
    const label = mesh(new THREE.PlaneGeometry(2.6, 0.65), regulatoryMaterial, 0, 0.24, -0.953);
    label.rotation.y = Math.PI;
  }

  return {
    group,
    setColor(hex) {
      shell.color.set(hex);
      padMaterial.color.set(hex).multiplyScalar(0.88);
      const color = new THREE.Color(hex);
      const luminance = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
      if (luminance < 0.08) {
        buttons.color.set(0x31353c);
        symbols.color.set(0x949aa6);
      } else {
        buttons.color.copy(color).lerp(new THREE.Color(0x808796), 0.3);
        symbols.color.set(0x343a46);
      }
    },
    dispose() {
      resources.forEach(resource => resource.dispose?.());
      group.clear();
    },
  };
}
