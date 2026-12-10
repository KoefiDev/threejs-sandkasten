/* ============================================================
   Examples for the three.js sandbox
   ------------------------------------------------------------
   Each example is a standalone ES module (stored as text).
   title / description / level / tags are shown in the (German)
   gallery UI; the code itself is English.

   Editing note: don't use backticks (`) or the dollar-brace
   pattern inside the example code, because the code lives in
   String.raw template literals.
   ============================================================ */
window.SANDBOX_EXAMPLES = [

/* ------------------------------------------------------------ */
{
  id: 'hallo-wuerfel',
  title: 'Hallo Würfel',
  description: 'Die kleinste three.js-Szene: Szene, Kamera, Renderer und ein drehender Würfel.',
  level: 'Einstieg',
  tags: ['Grundlagen'],
  colors: ['#ff7a45', '#e8366b'],
  code: String.raw`import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1c1b29');

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const material = new THREE.MeshStandardMaterial({ color: '#ff7a45' });
const cube = new THREE.Mesh(geometry, material);
scene.add(cube);

const light = new THREE.DirectionalLight('#ffffff', 3);
light.position.set(3, 4, 5);
scene.add(light);
scene.add(new THREE.AmbientLight('#ffffff', 0.3));

renderer.setAnimationLoop((time) => {
  const t = time / 1000;

  cube.rotation.x = t * 0.5;
  cube.rotation.y = t * 0.8;

  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'licht-schatten',
  title: 'Licht & Schatten',
  description: 'Drei Lichttypen, weiche Schatten und eine Kamera, die du mit der Maus drehen kannst.',
  level: 'Einstieg',
  tags: ['Licht', 'Kamera'],
  colors: ['#f1c453', '#e07a2d'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1f2026');

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(6, 5, 9);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 1, 0);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const shapes = [
  new THREE.BoxGeometry(1.2, 1.2, 1.2),
  new THREE.SphereGeometry(0.8, 48, 24),
  new THREE.ConeGeometry(0.7, 1.6, 48),
  new THREE.TorusKnotGeometry(0.5, 0.18, 160, 20)
];
const colors = ['#e63946', '#f1c453', '#2a9d8f', '#5a8dd6'];

const meshes = shapes.map((geometry, i) => {
  const material = new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.4 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set((i - 1.5) * 2.2, 1, 0);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
});

const hemi = new THREE.HemisphereLight('#bcd7ff', '#3a2e25', 0.8);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff1dc', 2.5);
sun.position.set(5, 8, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -8;
sun.shadow.camera.right = 8;
sun.shadow.camera.top = 8;
sun.shadow.camera.bottom = -8;
sun.shadow.radius = 4;
scene.add(sun);

const bulb = new THREE.PointLight('#ff4fd8', 25, 12);
bulb.castShadow = true;
bulb.add(new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 16, 8),
  new THREE.MeshBasicMaterial({ color: '#ff4fd8' })
));
scene.add(bulb);

const showHelpers = false;
if (showHelpers) {
  scene.add(new THREE.DirectionalLightHelper(sun, 1));
  scene.add(new THREE.CameraHelper(sun.shadow.camera));
}

renderer.setAnimationLoop((time) => {
  const t = time / 1000;

  bulb.position.set(Math.sin(t) * 5, 2.2, Math.cos(t) * 3);

  meshes.forEach((mesh, i) => {
    mesh.rotation.y = t * 0.5 + i;
  });

  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'pbr-materialien',
  title: 'PBR-Materialien',
  description: 'Roughness und Metalness im Raster – wie der Principled BSDF in Blender. Mit Reglern.',
  level: 'Einstieg',
  tags: ['Material', 'PBR', 'GUI'],
  colors: ['#5a8dd6', '#2a3f73'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import GUI from 'lil-gui';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#15161a');

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 9);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envMap;

const params = {
  color: '#d9a066',
  envIntensity: 1,
  exposure: 1,
  environmentOn: true,
  showAsBackground: false
};

const spheres = [];
const geometry = new THREE.SphereGeometry(0.42, 64, 32);

for (let row = 0; row < 5; row++) {
  for (let col = 0; col < 5; col++) {
    const material = new THREE.MeshStandardMaterial({
      color: params.color,
      roughness: col / 4,
      metalness: row / 4
    });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set((col - 2) * 1.05, (row - 2) * 1.05, 0);
    scene.add(sphere);
    spheres.push(sphere);
  }
}

const label = document.createElement('div');
label.innerHTML = 'Roughness &rarr; (left smooth, right matte)<br>Metalness &uarr; (bottom plastic, top metal)';
label.style.cssText = 'position:fixed;left:16px;bottom:16px;color:#cfcac0;font:13px/1.6 system-ui;pointer-events:none';
document.body.appendChild(label);

const gui = new GUI({ title: 'Material' });
gui.addColor(params, 'color').name('Base color').onChange((value) => {
  spheres.forEach((s) => s.material.color.set(value));
});
gui.add(params, 'envIntensity', 0, 3, 0.01).name('Env intensity').onChange((value) => {
  spheres.forEach((s) => (s.material.envMapIntensity = value));
});
gui.add(params, 'exposure', 0.1, 3, 0.01).name('Exposure').onChange((value) => {
  renderer.toneMappingExposure = value;
});
gui.add(params, 'environmentOn').name('Environment').onChange((value) => {
  scene.environment = value ? envMap : null;
});
gui.add(params, 'showAsBackground').name('As background').onChange((value) => {
  scene.background = value ? envMap : new THREE.Color('#15161a');
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'fotorealistisch',
  title: 'Fotorealistisch: HDRI & Tone Mapping',
  description: 'Ein PBR-Modell, beleuchtet von einem echten HDRI. Tone Mapping live umschalten – wie in Blender.',
  level: 'Mittel',
  tags: ['HDRI', 'glTF', 'Rendering'],
  colors: ['#c9773a', '#3d2a4f'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import GUI from 'lil-gui';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 100);
camera.position.set(-1.8, 0.6, 2.7);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 1.5;
controls.maxDistance = 8;

const loading = document.createElement('div');
loading.textContent = 'Loading HDRI and model …';
loading.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;color:#aaa;font:15px system-ui';
document.body.appendChild(loading);

const hdr = await new RGBELoader().loadAsync(sandbox.asset('textures/equirectangular/venice_sunset_1k.hdr'));
hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr;
scene.background = hdr;
scene.backgroundBlurriness = 0.35;

const gltf = await new GLTFLoader().loadAsync(sandbox.asset('models/gltf/DamagedHelmet/glTF/DamagedHelmet.gltf'));
const helmet = gltf.scene;
scene.add(helmet);
loading.remove();

const toneMappings = {
  'None': THREE.NoToneMapping,
  'Linear': THREE.LinearToneMapping,
  'Reinhard': THREE.ReinhardToneMapping,
  'ACES Filmic': THREE.ACESFilmicToneMapping,
  'AgX (Blender 4)': THREE.AgXToneMapping,
  'Neutral': THREE.NeutralToneMapping
};
const params = {
  toneMapping: THREE.AgXToneMapping,
  exposure: 1,
  blur: 0.35,
  rotation: 0,
  showBackground: true,
  spin: true
};

const gui = new GUI({ title: 'Rendering' });
gui.add(params, 'toneMapping', toneMappings).name('Tone mapping').onChange((value) => {
  renderer.toneMapping = Number(value);
});
gui.add(params, 'exposure', 0, 3, 0.01).name('Exposure').onChange((value) => {
  renderer.toneMappingExposure = value;
});
gui.add(params, 'blur', 0, 1, 0.01).name('Background blur').onChange((value) => {
  scene.backgroundBlurriness = value;
});
gui.add(params, 'rotation', 0, 360, 1).name('Rotate HDRI (°)').onChange((value) => {
  const rad = THREE.MathUtils.degToRad(value);
  scene.environmentRotation.y = rad;
  scene.backgroundRotation.y = rad;
});
gui.add(params, 'showBackground').name('HDRI visible').onChange((value) => {
  scene.background = value ? hdr : new THREE.Color('#202020');
});
gui.add(params, 'spin').name('Spin model');

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (params.spin) helmet.rotation.y += dt * 0.25;
  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'eigenes-modell',
  title: 'Eigenes Modell aus Blender',
  description: 'Zieh deine .glb-Datei in die Vorschau: Kamera richtet sich automatisch aus, Animationen laufen.',
  level: 'Einstieg',
  tags: ['Blender', 'glTF', 'Animation'],
  colors: ['#e87d2c', '#265c8a'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const url = await sandbox.getModel();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a2b30');

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.01, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const sun = new THREE.DirectionalLight('#ffffff', 1.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath(import.meta.resolve('three/addons/libs/draco/gltf/'));
loader.setDRACOLoader(draco);

const gltf = await loader.loadAsync(url);
const model = gltf.scene;
scene.add(model);

model.traverse((obj) => {
  if (obj.isMesh) {
    obj.castShadow = true;
    obj.receiveShadow = true;
  }
});

const box = new THREE.Box3().setFromObject(model);
const size = box.getSize(new THREE.Vector3()).length();
const center = box.getCenter(new THREE.Vector3());

controls.target.copy(center);
camera.position.copy(center).add(new THREE.Vector3(0.6, 0.35, 1).normalize().multiplyScalar(size * 1.1));
camera.near = size / 100;
camera.far = size * 100;
camera.updateProjectionMatrix();

sun.position.copy(center).add(new THREE.Vector3(1, 2, 1.5).multiplyScalar(size));
sun.target.position.copy(center);
scene.add(sun.target);
const shadowCam = sun.shadow.camera;
shadowCam.left = shadowCam.bottom = -size;
shadowCam.right = shadowCam.top = size;
shadowCam.far = size * 6;
shadowCam.updateProjectionMatrix();

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(size * 4, size * 4),
  new THREE.ShadowMaterial({ opacity: 0.35 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = box.min.y;
ground.receiveShadow = true;
scene.add(ground);

console.log('File:', sandbox.files.at(-1));
model.traverse((obj) => {
  if (obj.isMesh) console.log('Mesh:', obj.name, '| Material:', obj.material.name);
});
console.log('Animations:', gltf.animations.map((clip) => clip.name));

const mixer = new THREE.AnimationMixer(model);
gltf.animations.forEach((clip) => mixer.clipAction(clip).play());

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  mixer.update(clock.getDelta());
  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'interaktion',
  title: 'Interaktion: Hover & Klick',
  description: 'Objekte mit der Maus anwählen (Raycasting) und Infos als HTML-Karte darüber anzeigen.',
  level: 'Mittel',
  tags: ['Interaktion', 'HTML/CSS'],
  colors: ['#2a9d8f', '#1d4e5c'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae6df');

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
camera.position.set(7, 7, 9);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight('#ffffff', '#b5a998', 1.5));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(4, 10, 6);
sun.castShadow = true;
sun.shadow.camera.left = sun.shadow.camera.bottom = -8;
sun.shadow.camera.right = sun.shadow.camera.top = 8;
scene.add(sun);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.15 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const pillars = new THREE.Group();
const palette = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'];

for (let x = 0; x < 5; x++) {
  for (let z = 0; z < 5; z++) {
    const height = 0.5 + Math.random() * 2;
    const geometry = new THREE.BoxGeometry(0.8, height, 0.8);
    geometry.translate(0, height / 2, 0);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: palette[(x + z) % 5], roughness: 0.5 })
    );
    mesh.position.set((x - 2) * 1.2, 0, (z - 2) * 1.2);
    mesh.castShadow = true;
    mesh.name = 'Pillar ' + (x * 5 + z + 1);
    mesh.userData.height = height;
    pillars.add(mesh);
  }
}
scene.add(pillars);

const style = document.createElement('style');
style.textContent = [
  '.info { position: fixed; left: 20px; top: 20px; padding: 14px 18px; border-radius: 12px;',
  '  background: rgba(255,255,255,.85); backdrop-filter: blur(8px); font: 14px/1.5 system-ui;',
  '  color: #222; box-shadow: 0 6px 24px rgba(0,0,0,.12); min-width: 180px; transition: opacity .2s; }',
  '.info strong { display: block; font-size: 17px; }',
  '.swatch { display: inline-block; width: 12px; height: 12px; border-radius: 3px; vertical-align: -1px; margin-right: 6px; }'
].join('\n');
document.head.appendChild(style);

const info = document.createElement('div');
info.className = 'info';
info.innerHTML = '<strong>Click a pillar</strong>Hovering highlights it.';
document.body.appendChild(info);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-10, -10);
let hovered = null;

addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
});

addEventListener('click', () => {
  if (!hovered) return;
  hovered.material.color.setHSL(Math.random(), 0.6, 0.55);
  const hex = '#' + hovered.material.color.getHexString();
  info.innerHTML =
    '<strong>' + hovered.name + '</strong>' +
    'Height: ' + hovered.userData.height.toFixed(2) + ' m<br>' +
    '<span class="swatch" style="background:' + hex + '"></span>' + hex;
});

const bigScale = new THREE.Vector3(1.15, 1.15, 1.15);
const normalScale = new THREE.Vector3(1, 1, 1);

renderer.setAnimationLoop(() => {
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pillars.children)[0];
  const obj = hit ? hit.object : null;

  if (obj !== hovered) {
    if (hovered) hovered.material.emissive.set('#000000');
    hovered = obj;
    if (hovered) hovered.material.emissive.set('#333333');
    document.body.style.cursor = hovered ? 'pointer' : '';
  }

  pillars.children.forEach((m) => m.scale.lerp(m === hovered ? bigScale : normalScale, 0.15));

  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'generativ',
  title: 'Generatives Wellenfeld',
  description: '3.600 Würfel mit einer einzigen InstancedMesh, animiert mit Sinus-Wellen. Mit Reglern.',
  level: 'Mittel',
  tags: ['Generativ', 'Performance', 'GUI'],
  colors: ['#7b5cff', '#ff4fa3'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'lil-gui';

const scene = new THREE.Scene();
const bg = new THREE.Color('#0d0b1a');
scene.background = bg;
scene.fog = new THREE.Fog(bg, 40, 95);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.set(38, 30, 38);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.4;

scene.add(new THREE.HemisphereLight('#9fb4ff', '#2b1033', 1.2));
const keyLight = new THREE.DirectionalLight('#ffffff', 2);
keyLight.position.set(10, 20, 5);
scene.add(keyLight);

const N = 60;
const mesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.9, 1, 0.9),
  new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 }),
  N * N
);
scene.add(mesh);

const params = {
  amplitude: 3,
  frequency: 0.35,
  speed: 2,
  hue: 0.72,
  hueRange: 0.25,
  pattern: 'Circle'
};

const gui = new GUI({ title: 'Wave' });
gui.add(params, 'amplitude', 0, 8, 0.1).name('Height');
gui.add(params, 'frequency', 0.05, 1, 0.01).name('Frequency');
gui.add(params, 'speed', 0, 6, 0.1).name('Speed');
gui.add(params, 'hue', 0, 1, 0.01).name('Hue');
gui.add(params, 'hueRange', 0, 1, 0.01).name('Hue range');
gui.add(params, 'pattern', ['Circle', 'Diagonal', 'Interference']).name('Pattern');

const dummy = new THREE.Object3D();
const color = new THREE.Color();

function wave(x, z, t) {
  const p = params;
  if (p.pattern === 'Diagonal') return Math.sin((x + z) * p.frequency - t * p.speed);
  if (p.pattern === 'Interference') {
    return (Math.sin(Math.hypot(x - 12, z) * p.frequency - t * p.speed) +
            Math.sin(Math.hypot(x + 12, z) * p.frequency - t * p.speed)) / 2;
  }
  return Math.sin(Math.hypot(x, z) * p.frequency - t * p.speed);
}

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  let i = 0;

  for (let ix = 0; ix < N; ix++) {
    for (let iz = 0; iz < N; iz++) {
      const x = ix - N / 2;
      const z = iz - N / 2;
      const w = wave(x, z, t);

      dummy.position.set(x, w * params.amplitude * 0.5, z);
      dummy.scale.y = 1 + (w + 1) * params.amplitude * 0.5;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.setHSL(params.hue + w * params.hueRange * 0.5, 0.75, 0.45 + w * 0.15);
      mesh.setColorAt(i, color);
      i++;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;

  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
`
},

/* ------------------------------------------------------------ */
{
  id: 'bloom',
  title: 'Neon-Glow: Post-Processing',
  description: 'Bloom-Effekt wie der Glare-Node in Blender: leuchtende Objekte strahlen über ihre Kanten hinaus.',
  level: 'Fortgeschritten',
  tags: ['Post-Processing', 'Effekte'],
  colors: ['#00d5ff', '#8a2be2'],
  code: String.raw`import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import GUI from 'lil-gui';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05050a');

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 2.5, 9);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

function neon(geometry, color, strength) {
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#000000',
    emissive: color,
    emissiveIntensity: strength
  }));
}

const ring = neon(new THREE.TorusGeometry(2.2, 0.06, 16, 160), '#00d5ff', 2.5);
scene.add(ring);

const knot = neon(new THREE.TorusKnotGeometry(0.9, 0.08, 220, 16, 2, 3), '#ff3dbb', 2);
scene.add(knot);

const orbs = [];
for (let i = 0; i < 6; i++) {
  const orb = neon(new THREE.SphereGeometry(0.12, 24, 12), new THREE.Color().setHSL(i / 6, 1, 0.6), 4);
  scene.add(orb);
  orbs.push(orb);
}

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.25, metalness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2;
scene.add(floor);

const glow = new THREE.PointLight('#7a5cff', 8, 15);
scene.add(glow);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0.4, 0.4);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const params = { bloomOn: true };
const gui = new GUI({ title: 'Bloom' });
gui.add(params, 'bloomOn').name('Bloom on').onChange((value) => (bloom.enabled = value));
gui.add(bloom, 'strength', 0, 3, 0.01).name('Strength');
gui.add(bloom, 'radius', 0, 1, 0.01).name('Radius');
gui.add(bloom, 'threshold', 0, 1, 0.01).name('Threshold');

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  ring.rotation.x = Math.sin(t * 0.4) * 0.6;
  ring.rotation.y = t * 0.3;
  knot.rotation.y = -t * 0.5;
  knot.rotation.z = t * 0.2;

  orbs.forEach((orb, i) => {
    const angle = t * 0.8 + (i / orbs.length) * Math.PI * 2;
    orb.position.set(Math.cos(angle) * 3.2, Math.sin(angle * 2) * 0.6, Math.sin(angle) * 3.2);
  });

  controls.update();
  composer.render();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
`
}

];
