import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createController } from './controller.js';

const HIGH_DETAIL_MODEL = new URL('../models/dualsense-hq.glb', import.meta.url).href;
const COLOR_PARTS = new Set([
  'shell_left__front_body', 'shell_right__front_body',
  'shell_back__VRayMtl55', 'button_touchpad__front_body',
]);

function grainTexture(anisotropy) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 7729;
  for (let i = 0; i < data.length; i += 4) {
    seed = seed * 16807 % 2147483647;
    const value = 118 + seed % 21;
    data.set([value, value, value, 255], i);
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function finishMaterial(source, grain) {
  const material = new THREE.MeshPhysicalMaterial();
  // Copy the standard PBR fields while preserving physical-material defaults.
  THREE.MeshStandardMaterial.prototype.copy.call(material, source);
  material.envMapIntensity = 0.62;
  material.metalness = Math.min(source.metalness, 0.12);

  if (COLOR_PARTS.has(source.name)) {
    material.metalness = 0;
    material.roughness = source.name.includes('back') ? 0.56 : 0.38;
    material.clearcoat = 0.16;
    material.clearcoatRoughness = 0.45;
    if (!material.normalMap) {
      material.bumpMap = grain;
      material.bumpScale = 0.0025;
    }
  } else if (/shell_front/.test(source.name)) {
    material.color.set('#181b20');
    material.roughness = 0.48;
    material.clearcoat = 0.08;
    material.bumpMap = grain;
    material.bumpScale = 0.002;
  } else if (/stick_/.test(source.name)) {
    material.color.set('#15171b');
    material.roughness = 0.78;
    material.envMapIntensity = 0.3;
    material.normalScale.multiplyScalar(0.42);
  } else if (/VRayMtl37/.test(source.name)) {
    material.color.set('#111318');
    material.roughness = 0.44;
    material.clearcoat = 0.12;
  } else if (/Material\.002$/.test(source.name)) {
    material.color.set('#b7bdc8');
    material.roughness = 0.24;
    material.clearcoat = 0.5;
    material.clearcoatRoughness = 0.18;
  } else if (/lightbar_/.test(source.name)) {
    material.color.set('#207bff');
    material.emissive.set('#1264ff');
    material.emissiveIntensity = 2.1;
    material.roughness = 0.2;
    material.toneMapped = false;
  }
  return material;
}

export async function loadController(renderer, onProgress) {
  let loaded;
  try {
    loaded = await new GLTFLoader().loadAsync(HIGH_DETAIL_MODEL, (event) => {
      if (event.total) onProgress?.(event.loaded / event.total);
    });
  } catch (error) {
    console.warn('High-detail model unavailable; loading local fallback geometry.', error);
    const fallback = createController();
    return {
      group: fallback.group, setColor: fallback.setColor,
      update() {}, press() { return false; }, quality: 'fallback',
      stats: { meshes: 0, triangles: 0, finishParts: 0 },
    };
  }

  const source = loaded.scene;
  const grain = grainTexture(Math.min(renderer.capabilities.getMaxAnisotropy(), 8));
  const materialCache = new Map();
  const colorMaterials = [];
  const pressable = [];
  const stats = { meshes: 0, triangles: 0, finishParts: 0 };

  source.traverse((object) => {
    if (/^(button_|trigger_|stick_)/.test(object.name) && !object.isMesh) {
      pressable.push({ object, initial: object.position.clone(), rotation: object.rotation.clone(), pressed: 0 });
    }
    if (!object.isMesh) return;
    stats.meshes++;
    stats.triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
    object.castShadow = true;
    object.receiveShadow = true;
    object.material = (Array.isArray(object.material) ? object.material : [object.material]).map((material) => {
      if (!materialCache.has(material)) {
        const next = finishMaterial(material, grain);
        materialCache.set(material, next);
        if (COLOR_PARTS.has(material.name)) colorMaterials.push(next);
      }
      return materialCache.get(material);
    });
    if (object.material.length === 1) object.material = object.material[0];
  });
  stats.finishParts = colorMaterials.length;

  // Authoring coordinates: face +Y and shoulders -Z. Viewer coordinates: face +Z.
  source.rotation.x = Math.PI / 2;
  source.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(source);
  const center = box.getCenter(new THREE.Vector3());
  const scale = 7.2 / box.getSize(new THREE.Vector3()).x;
  const normalized = new THREE.Group();
  normalized.add(source);
  source.position.sub(center);
  normalized.scale.setScalar(scale);

  const color = new THREE.Color('#eef0f3');
  const destination = color.clone();
  const targetColor = new THREE.Color();
  function applyColor() {
    for (const material of colorMaterials) {
      material.color.copy(color);
      if (material.name.includes('back')) material.color.multiplyScalar(0.92);
      if (material.name.includes('touchpad')) material.color.multiplyScalar(0.96);
    }
  }
  applyColor();

  return {
    group: normalized,
    quality: 'high',
    stats,
    setColor(hex, immediate = false) {
      destination.set(hex);
      if (immediate) { color.copy(destination); applyColor(); }
    },
    update(delta) {
      color.lerp(destination, 1 - Math.exp(-delta * 11));
      applyColor();
      for (const item of pressable) {
        item.pressed *= Math.exp(-delta * 8);
        item.object.position.copy(item.initial);
        item.object.rotation.copy(item.rotation);
        if (item.object.name.startsWith('trigger')) item.object.rotation.x -= item.pressed * 0.3;
        else if (item.object.name.startsWith('stick')) item.object.rotation.z += item.pressed * 0.17;
        else item.object.position.y -= item.pressed * 0.045;
      }
    },
    press(mesh) {
      const item = pressable.find((item) => {
        let node = mesh;
        while (node) { if (node === item.object) return true; node = node.parent; }
        return false;
      });
      if (!item) return false;
      item.pressed = 1;
      return true;
    },
  };
}
