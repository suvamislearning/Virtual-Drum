/*************************************************************************
 * 2. THREE.JS 3D STUDIO & DRUM KIT CONSTRUCTION
 *************************************************************************/
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09090b);
scene.fog = new THREE.FogExp2(0x09090b, 0.058);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
const drummerViews = {
  desktop: { pos: new THREE.Vector3(0, 6.25, 7.9), target: new THREE.Vector3(0, 1, 0) },
  compact: { pos: new THREE.Vector3(0, 6.1, 7.55), target: new THREE.Vector3(0, 1.2, 0) }
};
let compactLandscapeActive = window.innerWidth > window.innerHeight && window.innerHeight <= 500;
const camPresets = {
  drummer: compactLandscapeActive ? drummerViews.compact : drummerViews.desktop,
  front:   { pos: new THREE.Vector3(0, 3.8, 7.6), target: new THREE.Vector3(0, 1.5, 0) },
  overhead:{ pos: new THREE.Vector3(0, 9.2, 0.4), target: new THREE.Vector3(0, 1.0, 0) }
};
let activeCameraPreset = 'drummer';
camera.position.copy(camPresets.drummer.pos);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
container.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 2.6;
controls.maxDistance = 12;
controls.target.copy(camPresets.drummer.target);
controls.enabled = false;

// Camera transition state
let camTargetPos = null;
let camTargetLook = null;

// Studio Lighting (Warm key + subtle orange rim + cool fill)
const hemiLight = new THREE.HemisphereLight(0x596275, 0x211710, 1.2);
scene.add(hemiLight);

const keyLight = new THREE.SpotLight(0xfff0dc, 2.4, 22, Math.PI / 4, 0.55, 1.2);
keyLight.position.set(2.5, 7.5, 4.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
scene.add(keyLight);

const frontFill = new THREE.DirectionalLight(0xffe5c4, 1.6);
frontFill.position.set(0.5, 5, 7);
scene.add(frontFill);

const orangeRim = new THREE.PointLight(0xff6b2b, 1.6, 12);
orangeRim.position.set(-4.2, 3.0, -3.0);
scene.add(orangeRim);

const warmRight = new THREE.PointLight(0xffc079, 1.9, 12);
warmRight.position.set(4.2, 2.6, -2.5);
scene.add(warmRight);

// Dark satin wood floorboards beneath the drum rug.
const floorCanvas = document.createElement('canvas');
floorCanvas.width = 1024;
floorCanvas.height = 512;
const floorContext = floorCanvas.getContext('2d');
const plankHeight = 64;
const plankWidth = 512;
const plankColors = ['#382d25', '#302720', '#342a22', '#2d251e'];

for (let row = 0; row < floorCanvas.height / plankHeight; row++) {
  const y = row * plankHeight;
  const offset = row % 2 ? plankWidth / 2 : 0;
  for (let x = offset - plankWidth; x < floorCanvas.width; x += plankWidth) {
    const left = Math.max(0, x);
    const right = Math.min(floorCanvas.width, x + plankWidth);
    const gradient = floorContext.createLinearGradient(0, y, 0, y + plankHeight);
    gradient.addColorStop(0, plankColors[Math.floor(Math.random() * plankColors.length)]);
    gradient.addColorStop(0.5, '#302720');
    gradient.addColorStop(1, '#251e18');
    floorContext.fillStyle = gradient;
    floorContext.fillRect(left, y, right - left, plankHeight);

    floorContext.save();
    floorContext.beginPath();
    floorContext.rect(left, y, right - left, plankHeight);
    floorContext.clip();
    for (let grain = 0; grain < 18; grain++) {
      const grainY = y + Math.random() * plankHeight;
      floorContext.strokeStyle = grain % 3 === 0
        ? 'rgba(183,145,111,0.075)'
        : 'rgba(0,0,0,0.11)';
      floorContext.lineWidth = Math.random() * 1.2 + 0.35;
      floorContext.beginPath();
      floorContext.moveTo(left, grainY);
      floorContext.bezierCurveTo(
        left + (right - left) * 0.3, grainY + Math.random() * 4 - 2,
        left + (right - left) * 0.7, grainY + Math.random() * 4 - 2,
        right, grainY
      );
      floorContext.stroke();
    }
    floorContext.restore();

    floorContext.fillStyle = 'rgba(0,0,0,0.36)';
    floorContext.fillRect(left, y, right - left, 2);
    floorContext.fillRect(left, y, 2, plankHeight);
  }
}

const floorTexture = new THREE.CanvasTexture(floorCanvas);
floorTexture.wrapS = THREE.RepeatWrapping;
floorTexture.wrapT = THREE.RepeatWrapping;
floorTexture.repeat.set(16, 32);
floorTexture.encoding = THREE.sRGBEncoding;
floorTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.82, metalness: 0.02 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);

// Low-pile charcoal rug sized to sit beneath the kit and all its stands.
const rugWidth = 7.3;
const rugDepth = 5.9;
const rugCorner = 0.22;
const rugShape = new THREE.Shape();
const rugLeft = -rugWidth / 2;
const rugRight = rugWidth / 2;
const rugBack = -rugDepth / 2;
const rugFront = rugDepth / 2;
rugShape.moveTo(rugLeft + rugCorner, rugBack);
rugShape.lineTo(rugRight - rugCorner, rugBack);
rugShape.quadraticCurveTo(rugRight, rugBack, rugRight, rugBack + rugCorner);
rugShape.lineTo(rugRight, rugFront - rugCorner);
rugShape.quadraticCurveTo(rugRight, rugFront, rugRight - rugCorner, rugFront);
rugShape.lineTo(rugLeft + rugCorner, rugFront);
rugShape.quadraticCurveTo(rugLeft, rugFront, rugLeft, rugFront - rugCorner);
rugShape.lineTo(rugLeft, rugBack + rugCorner);
rugShape.quadraticCurveTo(rugLeft, rugBack, rugLeft + rugCorner, rugBack);

const rugCanvas = document.createElement('canvas');
rugCanvas.width = 512;
rugCanvas.height = 512;
const rugContext = rugCanvas.getContext('2d');
rugContext.fillStyle = '#30343a';
rugContext.fillRect(0, 0, rugCanvas.width, rugCanvas.height);
for (let y = 0; y < rugCanvas.height; y += 6) {
  rugContext.strokeStyle = y % 12 === 0 ? 'rgba(198,202,206,0.025)' : 'rgba(0,0,0,0.04)';
  rugContext.lineWidth = 0.8;
  rugContext.beginPath();
  rugContext.moveTo(0, y);
  rugContext.lineTo(rugCanvas.width, y);
  rugContext.stroke();
}
for (let x = 0; x < rugCanvas.width; x += 6) {
  rugContext.strokeStyle = x % 12 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(198,202,206,0.02)';
  rugContext.lineWidth = 0.8;
  rugContext.beginPath();
  rugContext.moveTo(x, 0);
  rugContext.lineTo(x, rugCanvas.height);
  rugContext.stroke();
}
rugContext.strokeStyle = 'rgba(173,157,133,0.08)';
rugContext.lineWidth = 2.5;
rugContext.strokeRect(14, 14, rugCanvas.width - 28, rugCanvas.height - 28);
rugContext.strokeStyle = 'rgba(0,0,0,0.22)';
rugContext.lineWidth = 1;
rugContext.strokeRect(23, 23, rugCanvas.width - 46, rugCanvas.height - 46);

const rugTexture = new THREE.CanvasTexture(rugCanvas);
rugTexture.encoding = THREE.sRGBEncoding;
const rugGeometry = new THREE.ShapeGeometry(rugShape);
const rugPositions = rugGeometry.attributes.position;
const rugUvs = rugGeometry.attributes.uv;
for (let i = 0; i < rugPositions.count; i++) {
  rugUvs.setXY(
    i,
    (rugPositions.getX(i) + rugWidth / 2) / rugWidth,
    (rugPositions.getY(i) + rugDepth / 2) / rugDepth
  );
}
rugUvs.needsUpdate = true;

const rug = new THREE.Mesh(
  rugGeometry,
  new THREE.MeshStandardMaterial({
    map: rugTexture,
    roughness: 0.98,
    metalness: 0,
    side: THREE.DoubleSide
  })
);
rug.rotation.x = -Math.PI / 2;
rug.position.set(0, 0.015, 0.45);
rug.receiveShadow = true;
scene.add(rug);

// Reusable Materials
const woodCanvas = document.createElement('canvas');
woodCanvas.width = 512;
woodCanvas.height = 256;
const woodContext = woodCanvas.getContext('2d');
const woodGradient = woodContext.createLinearGradient(0, 0, woodCanvas.width, 0);
woodGradient.addColorStop(0, '#24110d');
woodGradient.addColorStop(0.18, '#7b321c');
woodGradient.addColorStop(0.42, '#b85a2c');
woodGradient.addColorStop(0.58, '#8e3d21');
woodGradient.addColorStop(0.82, '#c06b36');
woodGradient.addColorStop(1, '#32170f');
woodContext.fillStyle = woodGradient;
woodContext.fillRect(0, 0, woodCanvas.width, woodCanvas.height);
for (let i = 0; i < 95; i++) {
  const x = Math.random() * woodCanvas.width;
  woodContext.strokeStyle = i % 3 === 0 ? 'rgba(255,195,120,0.12)' : 'rgba(28,9,5,0.13)';
  woodContext.lineWidth = Math.random() * 2 + 0.4;
  woodContext.beginPath();
  woodContext.moveTo(x, 0);
  woodContext.bezierCurveTo(x + 10, 70, x - 8, 170, x + 5, woodCanvas.height);
  woodContext.stroke();
}
const woodTexture = new THREE.CanvasTexture(woodCanvas);
woodTexture.wrapS = THREE.RepeatWrapping;
woodTexture.encoding = THREE.sRGBEncoding;
woodTexture.anisotropy = 4;

const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8dc, metalness: 0.94, roughness: 0.2 });
const shellMat = new THREE.MeshStandardMaterial({ map: woodTexture, metalness: 0.06, roughness: 0.4 });
const drumHeadMat = new THREE.MeshStandardMaterial({ color: 0xe9e5db, metalness: 0.02, roughness: 0.58, emissive: 0x000000 });
const blackHeadMat = new THREE.MeshStandardMaterial({ color: 0x171719, metalness: 0.08, roughness: 0.48, emissive: 0x000000 });
const cymbalMat = new THREE.MeshStandardMaterial({
  color: 0x8f571d,
  metalness: 0.52,
  roughness: 0.42,
  side: THREE.DoubleSide
});
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x171719, roughness: 0.82, metalness: 0.02 });

function addCylinderBetween(parent, start, end, radius, material, segments = 10) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.86, radius, direction.length(), segments),
    material
  );
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addDrumHead(parent, radius, material, position, rotation = null) {
  const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.026, 48), material);
  head.position.copy(position);
  if (rotation) head.rotation.copy(rotation);
  head.castShadow = true;
  head.receiveShadow = true;
  parent.add(head);
  return head;
}

// Interactive Drum Registry
const hitMeshes = [];
const drumObjects = {};
const ripples = [];

function spawnRipple(worldPos, radius, normal = new THREE.Vector3(0, 1, 0), colorHex = 0xff6b2b) {
  const geo = new THREE.RingGeometry(radius * 0.2, radius * 0.34, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const ring = new THREE.Mesh(geo, mat);
  const surfaceNormal = normal.clone().normalize();
  ring.position.copy(worldPos).addScaledVector(surfaceNormal, 0.025);
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), surfaceNormal);
  scene.add(ring);
  ripples.push({ mesh: ring, age: 0, maxAge: 0.34 });
}

function createDrumStand(x, z, height) {
  const stand = new THREE.Group();
  addCylinderBetween(stand, new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0, height, 0), 0.026, chromeMat, 12);
  addCylinderBetween(stand, new THREE.Vector3(0, height * 0.58, 0), new THREE.Vector3(0, height * 0.58 + 0.025, 0), 0.045, chromeMat, 12);
  addCylinderBetween(stand, new THREE.Vector3(0, height * 0.28, 0), new THREE.Vector3(0, height * 0.28 + 0.025, 0), 0.036, chromeMat, 12);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.4;
    const inner = new THREE.Vector3(Math.cos(angle) * 0.035, 0.39, Math.sin(angle) * 0.035);
    const outer = new THREE.Vector3(Math.cos(angle) * 0.48, 0.055, Math.sin(angle) * 0.48);
    addCylinderBetween(stand, inner, outer, 0.018, chromeMat, 8);
    addCylinderBetween(
      stand,
      new THREE.Vector3(Math.cos(angle) * 0.39, 0.08, Math.sin(angle) * 0.39),
      new THREE.Vector3(Math.cos(angle) * 0.54, 0.045, Math.sin(angle) * 0.54),
      0.026,
      rubberMat,
      8
    );
  }
  stand.position.set(x, 0, z);
  scene.add(stand);
  return stand;
}

function createDrum(id, label, x, y, z, radius, height, tiltX = 0, tiltZ = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.set(tiltX, 0, tiltZ);

  // Shell
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 48, 1, true), shellMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  const head = addDrumHead(group, radius * 0.94, drumHeadMat.clone(), new THREE.Vector3(0, height / 2, 0));
  head.userData = { drumId: id, label, radius };
  hitMeshes.push(head);

  for (const y of [-height / 2, height / 2]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.985, 0.024, 10, 48), chromeMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    hoop.castShadow = true;
    group.add(hoop);
  }

  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.006, 0.008, 6, 48),
    new THREE.MeshStandardMaterial({ color: 0xb87939, metalness: 0.78, roughness: 0.26 })
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = height / 2 - 0.07;
  group.add(trim);

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const x = Math.cos(angle) * (radius + 0.018);
    const z = Math.sin(angle) * (radius + 0.018);
    addCylinderBetween(
      group,
      new THREE.Vector3(x, -height * 0.42, z),
      new THREE.Vector3(x, height * 0.42, z),
      0.014,
      chromeMat,
      8
    );
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.04), chromeMat);
    lug.position.set(x * 1.015, 0, z * 1.015);
    lug.rotation.y = -angle;
    lug.castShadow = true;
    group.add(lug);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 6), chromeMat);
    nut.position.set(x, height / 2 + 0.018, z);
    group.add(nut);
  }

  if (id === 'highTom' || id === 'midTom') {
    for (const xOffset of [-0.16, 0.16]) {
      addCylinderBetween(
        group,
        new THREE.Vector3(xOffset, -height / 2, 0.08),
        new THREE.Vector3(xOffset, -height / 2 - 0.2, 0.16),
        0.025,
        chromeMat,
        8
      );
    }
  }

  if (id === 'snare') {
    for (let i = -3; i <= 3; i++) {
      const offset = i * radius * 0.17;
      addCylinderBetween(
        group,
        new THREE.Vector3(offset, -height / 2 - 0.03, -radius * 0.68),
        new THREE.Vector3(offset, -height / 2 - 0.03, radius * 0.68),
        0.004,
        chromeMat,
        5
      );
    }
    const strainer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.055), chromeMat);
    strainer.position.set(radius + 0.025, -0.02, 0);
    group.add(strainer);
    const strainerLever = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.025), chromeMat);
    strainerLever.position.set(radius + 0.075, 0.04, 0);
    strainerLever.rotation.z = -0.35;
    group.add(strainerLever);
  }

  scene.add(group);
  drumObjects[id] = {
    group,
    head,
    basePos: group.position.clone(),
    baseRot: group.rotation.clone(),
    headBasePos: head.position.clone(),
    vel: 0,
    anim: 0,
    elapsed: 0,
    radius,
    label,
    isCymbal: false
  };
  return group;
}

function createCymbal(id, label, x, y, z, radius, tiltX = 0, tiltZ = 0, hasStand = true) {
  const isHiHat = id === 'hihatClosed';
  if (hasStand) {
    const standX = isHiHat ? x : x - 0.34;
    const standZ = z + 0.12;
    const standHeight = isHiHat ? y + 0.18 : y * 0.82;
    createDrumStand(standX, standZ, standHeight);
    if (!isHiHat) {
      addCylinderBetween(
        scene,
        new THREE.Vector3(standX, standHeight - 0.12, standZ),
        new THREE.Vector3(x, y - 0.08, z),
        0.018,
        chromeMat,
        8
      );
      const boomClamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), chromeMat);
      boomClamp.position.set(standX, standHeight - 0.12, standZ);
      boomClamp.castShadow = true;
      scene.add(boomClamp);
    }
  }
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.set(tiltX, 0, tiltZ);

  const discGeometry = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0.075),
    new THREE.Vector2(radius * 0.12, 0.078),
    new THREE.Vector2(radius * 0.2, 0.035),
    new THREE.Vector2(radius * 0.34, 0.008),
    new THREE.Vector2(radius * 0.7, 0.012),
    new THREE.Vector2(radius * 0.93, -0.018),
    new THREE.Vector2(radius, -0.045),
    new THREE.Vector2(radius, -0.068),
    new THREE.Vector2(radius * 0.82, -0.04),
    new THREE.Vector2(radius * 0.52, 0.035),
    new THREE.Vector2(radius * 0.22, 0.065),
    new THREE.Vector2(0, 0.055)
  ], 64);
  const disc = new THREE.Mesh(discGeometry, cymbalMat.clone());
  disc.castShadow = true;
  disc.userData = { drumId: id, label, radius };
  group.add(disc);
  hitMeshes.push(disc);

  if (isHiHat) {
    const lowerHat = new THREE.Mesh(discGeometry, cymbalMat);
    lowerHat.scale.setScalar(0.96);
    lowerHat.position.y = -0.14;
    lowerHat.rotation.z = Math.PI;
    lowerHat.castShadow = true;
    group.add(lowerHat);
  }

  for (const grooveRadius of [radius * 0.55, radius * 0.77]) {
    const groove = new THREE.Mesh(
      new THREE.TorusGeometry(grooveRadius, 0.0035, 5, 64),
      new THREE.MeshStandardMaterial({ color: 0xa68043, metalness: 0.82, roughness: 0.36 })
    );
    groove.rotation.x = Math.PI / 2;
    groove.position.y = 0.018;
    group.add(groove);
  }

  const bell = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.14, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), cymbalMat);
  bell.position.y = 0.052;
  group.add(bell);

  const felt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), rubberMat);
  felt.position.y = 0.11;
  group.add(felt);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.07, 8), chromeMat);
  nut.position.y = 0.155;
  group.add(nut);

  scene.add(group);
  drumObjects[id] = {
    group,
    head: disc,
    basePos: group.position.clone(),
    baseRot: group.rotation.clone(),
    elapsed: 0,
    vibration: 0,
    anim: 0,
    radius,
    label,
    isCymbal: true
  };
  return group;
}

// 1. Kick Drum (Center Bottom)
const kickGroup = new THREE.Group();
kickGroup.position.set(0, 1.05, -0.35);
const kickShell = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.18, 40), shellMat);
kickShell.rotation.x = Math.PI / 2;
kickShell.castShadow = true;
kickShell.receiveShadow = true;
kickGroup.add(kickShell);

const kickFrontHead = addDrumHead(
  kickGroup,
  0.96,
  blackHeadMat.clone(),
  new THREE.Vector3(0, 0, -0.605),
  new THREE.Euler(Math.PI / 2, 0, 0)
);
const kickBatterHead = addDrumHead(
  kickGroup,
  0.96,
  blackHeadMat.clone(),
  new THREE.Vector3(0, 0, 0.605),
  new THREE.Euler(Math.PI / 2, 0, 0)
);
const kickLogoCanvas = document.createElement('canvas');
kickLogoCanvas.width = 1024;
kickLogoCanvas.height = 256;
const kickLogoContext = kickLogoCanvas.getContext('2d');
kickLogoContext.fillStyle = '#fffaf0';
kickLogoContext.font = '800 140px Inter, Arial, sans-serif';
kickLogoContext.textAlign = 'center';
kickLogoContext.textBaseline = 'middle';
kickLogoContext.shadowColor = 'rgba(255, 107, 43, 0.9)';
kickLogoContext.shadowBlur = 10;
kickLogoContext.fillText('AFTERSHOCK', 512, 128);
const kickLogoTexture = new THREE.CanvasTexture(kickLogoCanvas);
kickLogoTexture.encoding = THREE.sRGBEncoding;
const kickLogo = new THREE.Mesh(
  new THREE.PlaneGeometry(1.45, 0.36),
  new THREE.MeshBasicMaterial({ map: kickLogoTexture, transparent: true, depthWrite: false })
);
kickLogo.position.set(0, -0.5, 0.622);
kickGroup.add(kickLogo);
for (const head of [kickFrontHead, kickBatterHead]) {
  head.userData = { drumId: 'kick', label: 'KICK', radius: 0.96 };
  hitMeshes.push(head);
}

for (const z of [-0.59, 0.59]) {
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.035, 12, 48), chromeMat);
  hoop.position.z = z;
  hoop.castShadow = true;
  kickGroup.add(hoop);
}

for (let i = 0; i < 10; i++) {
  const angle = (i / 10) * Math.PI * 2;
  const x = Math.cos(angle) * 1.02;
  const y = Math.sin(angle) * 1.02;
  addCylinderBetween(
    kickGroup,
    new THREE.Vector3(x, y, -0.49),
    new THREE.Vector3(x, y, 0.49),
    0.016,
    chromeMat,
    8
  );
  for (const z of [-0.52, 0.52]) {
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, 0.07), chromeMat);
    lug.position.set(x * 1.015, y * 1.015, z);
    lug.lookAt(new THREE.Vector3(0, 0, z));
    kickGroup.add(lug);
  }
}
for (const side of [-1, 1]) {
  addCylinderBetween(
    kickGroup,
    new THREE.Vector3(side * 0.66, -0.74, 0.34),
    new THREE.Vector3(side * 0.9, -0.98, 0.66),
    0.025,
    chromeMat,
    8
  );
  const spurFoot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), rubberMat);
  spurFoot.position.set(side * 0.9, -0.98, 0.66);
  kickGroup.add(spurFoot);
}

scene.add(kickGroup);

drumObjects['kick'] = {
  group: kickGroup,
  head: kickBatterHead,
  basePos: kickGroup.position.clone(),
  baseRot: kickGroup.rotation.clone(),
  headBasePos: kickBatterHead.position.clone(),
  elapsed: 0,
  anim: 0,
  radius: 1.02,
  label: 'KICK',
  isKick: true
};

function createThrone() {
  const throne = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.34, 0.16, 40), rubberMat);
  seat.position.y = 0.88;
  seat.castShadow = true;
  throne.add(seat);
  const seatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 40), chromeMat);
  seatTrim.rotation.x = Math.PI / 2;
  seatTrim.position.y = 0.81;
  throne.add(seatTrim);
  addCylinderBetween(throne, new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0, 0.8, 0), 0.035, chromeMat, 10);
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    addCylinderBetween(
      throne,
      new THREE.Vector3(0, 0.28, 0),
      new THREE.Vector3(Math.cos(angle) * 0.48, 0.06, Math.sin(angle) * 0.48),
      0.022,
      chromeMat,
      8
    );
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), rubberMat);
    foot.position.set(Math.cos(angle) * 0.48, 0.055, Math.sin(angle) * 0.48);
    throne.add(foot);
  }
  throne.position.set(0, 0, 2.55);
  scene.add(throne);
  addCylinderBetween(
    scene,
    new THREE.Vector3(-0.2, 0.99, 2.42),
    new THREE.Vector3(0.18, 0.99, 2.67),
    0.012,
    drumHeadMat,
    8
  );
  addCylinderBetween(
    scene,
    new THREE.Vector3(0.15, 1.0, 2.4),
    new THREE.Vector3(-0.22, 1.0, 2.66),
    0.012,
    drumHeadMat,
    8
  );
}
createThrone();

// 2. Snare Drum (Center-Left)
createDrumStand(-1.05, 0.82, 1.38);
createDrum('snare', 'SNARE', -1.05, 1.55, 0.82, 0.62, 0.34, 0.14, 0.08);

// 3. High Tom & Mid Tom (Mounted above Kick)
createDrum('highTom', 'HIGH TOM', -0.56, 2.28, -0.18, 0.46, 0.42, 0.38, 0.08);
createDrum('midTom', 'MID TOM', 0.58, 2.22, -0.18, 0.54, 0.46, 0.36, -0.08);

// 4. Floor Tom (Right)
createDrumStand(1.42, 0.68, 1.0);
createDrum('floorTom', 'FLOOR TOM', 1.42, 1.22, 0.68, 0.68, 0.78, 0.08, -0.06);

// 5. Hi-Hat (Left)
createCymbal('hihatClosed', 'HI-HAT', -1.85, 2.1, 0.35, 0.62, 0.05, 0.05, true);
drumObjects['hihatOpen'] = drumObjects['hihatClosed'];

// Two crashes on each side, with the ride between the right-side crashes and the toms.
createCymbal('crash', 'CRASH L1', -2.05, 3.2, -0.78, 0.74, 0.25, 0.16, true);
createCymbal('crash3', 'CRASH L2', -2.55, 2.95, 0.08, 0.62, 0.18, 0.12, true);
createCymbal('crash2', 'CRASH R1', 2.05, 3.2, -0.78, 0.74, 0.22, -0.16, true);
createCymbal('crash4', 'CRASH R2', 2.55, 2.95, 0.08, 0.62, 0.18, -0.12, true);
createCymbal('ride', 'RIDE', 0.95, 3.0, -1.65, 0.68, 0.18, -0.08, true);

let selectedBackgroundMode = 'studio';
let audienceBackground = null;

function createAudienceBackground() {
  const group = new THREE.Group();
  const phoneStates = [];
  const randomRange = (min, max) => min + Math.random() * (max - min);
  const audienceTexture = new THREE.TextureLoader().load(
    'assets/images/audience-crowd.jpg',
    () => {
      audienceTexture.encoding = THREE.sRGBEncoding;
      audienceTexture.needsUpdate = true;
    },
    undefined,
    error => {
      console.error('Could not load the audience background:', error);
    }
  );
  audienceTexture.encoding = THREE.sRGBEncoding;
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 9.5),
    new THREE.MeshBasicMaterial({ map: audienceTexture, toneMapped: false, side: THREE.DoubleSide })
  );
  backdrop.position.set(0, 4.1, -7.2);
  backdrop.frustumCulled = false;
  group.add(backdrop);

  const lightCount = 40;
  for (let index = 0; index < lightCount; index++) {
    phoneStates.push({
      position: new THREE.Vector3(randomRange(-10.2, 10.2), randomRange(0.7, 4.9), -7.08),
      phase: randomRange(0, Math.PI * 2),
      speed: randomRange(0.35, 0.9),
      sway: randomRange(0.08, 0.24),
      size: randomRange(0.025, 0.045)
    });
  }

  const lightGeometry = new THREE.SphereGeometry(1, 6, 5);
  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const phoneLights = new THREE.InstancedMesh(lightGeometry, lightMaterial, lightCount);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe6ad,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending
  });
  const phoneGlows = new THREE.InstancedMesh(lightGeometry, glowMaterial, lightCount);
  const lightTransform = new THREE.Object3D();
  phoneStates.forEach((state, index) => {
    const color = new THREE.Color(index % 4 === 0 ? '#ffdca8' : '#eaf2ff');
    phoneLights.setColorAt(index, color);
    phoneGlows.setColorAt(index, color);
    lightTransform.position.copy(state.position);
    lightTransform.scale.setScalar(state.size);
    lightTransform.updateMatrix();
    phoneLights.setMatrixAt(index, lightTransform.matrix);
    lightTransform.scale.multiplyScalar(3);
    lightTransform.updateMatrix();
    phoneGlows.setMatrixAt(index, lightTransform.matrix);
  });
  phoneLights.instanceMatrix.needsUpdate = true;
  phoneLights.instanceColor.needsUpdate = true;
  phoneGlows.instanceMatrix.needsUpdate = true;
  phoneGlows.instanceColor.needsUpdate = true;
  phoneLights.visible = false;
  phoneGlows.visible = false;
  group.add(phoneGlows, phoneLights);

  group.visible = false;
  scene.add(group);
  return { group, phoneLights, phoneGlows, phoneStates, lightTransform };
}

function animateAudienceLights(time) {
  if (!audienceBackground?.phoneLights || selectedBackgroundMode !== 'audience-lights') return;

  audienceBackground.phoneStates.forEach((state, index) => {
    const wave = Math.sin(time * state.speed + state.phase);
    const shimmer = 0.5 + 0.5 * Math.sin(time * (state.speed * 2.6) + state.phase * 1.7);
    const transform = audienceBackground.lightTransform;
    transform.position.set(
      state.position.x + wave * state.sway,
      state.position.y + 0.1 + Math.sin(time * 0.8 + state.phase) * 0.08,
      state.position.z + Math.cos(time * 0.55 + state.phase) * state.sway * 0.35
    );
    transform.scale.setScalar(state.size * (0.55 + shimmer * 0.9));
    transform.updateMatrix();
    audienceBackground.phoneLights.setMatrixAt(index, transform.matrix);
    transform.scale.multiplyScalar(2.3);
    transform.updateMatrix();
    audienceBackground.phoneGlows.setMatrixAt(index, transform.matrix);
  });
  audienceBackground.phoneLights.instanceMatrix.needsUpdate = true;
  audienceBackground.phoneGlows.instanceMatrix.needsUpdate = true;
}

/*************************************************************************
 * 3. TRIGGER LOGIC, RAYCASTING & VISUAL FEEDBACK
 *************************************************************************/
const hitReadout = document.getElementById('hit-readout');
const hitNameEl = document.getElementById('hit-name');
const hitVelEl = document.getElementById('hit-vel');
const audioStatusEl = document.getElementById('audio-status');
let readoutTimer = null;

function updateAudioStatus(message, error = null) {
  audioStatusEl.textContent = message;
  audioStatusEl.title = error ? error.message : message;
  audioStatusEl.classList.toggle('text-red-300', Boolean(error));
}

const phonePortraitQuery = window.matchMedia('(max-width: 767px) and (orientation: portrait)');
const orientationOverlay = document.getElementById('orientation-overlay');

function updateOrientationGate() {
  const portraitPhone = phonePortraitQuery.matches;
  orientationOverlay.hidden = !portraitPhone;
  orientationOverlay.setAttribute('aria-hidden', String(!portraitPhone));
  if (portraitPhone) updateAudioStatus('Rotate phone to play');
}

function triggerDrum(id, velocity = 0.9, impactPoint = null, impactNormal = null) {
  if (phonePortraitQuery.matches) return;
  if (!audioEngine.samplesReady) return;

  let articulation = 'bow';
  if (id === 'ride' && impactPoint) {
    const ride = drumObjects.ride;
    const localHit = ride.group.worldToLocal(impactPoint.clone());
    if (Math.hypot(localHit.x, localHit.z) < ride.radius * 0.2) articulation = 'bell';
  }
  audioEngine.trigger(id, velocity, articulation).catch(error => {
    console.error('Drum sample playback failed:', error);
    updateAudioStatus('Audio playback failed', error);
  });

  const obj = drumObjects[id] || drumObjects['hihatClosed'];
  if (obj) {
    obj.anim = Math.min(1, obj.anim + velocity * 0.72);
    obj.elapsed = 0;
    if (obj.isCymbal) obj.vibration = Math.min(1.25, obj.vibration + velocity * 0.65);
    const normal = impactNormal
      ? impactNormal.clone().normalize()
      : new THREE.Vector3(0, obj.isKick ? 0 : 1, obj.isKick ? 1 : 0)
        .applyQuaternion(obj.group.quaternion)
        .normalize();
    const localHit = obj.headBasePos
      ? obj.headBasePos.clone()
      : new THREE.Vector3(0, obj.isCymbal ? 0.08 : 0, 0);
    const ripplePos = impactPoint
      ? impactPoint.clone()
      : obj.group.localToWorld(localHit);
    spawnRipple(ripplePos, obj.radius * 0.48, normal);
  }

  // Highlight key badge
  const badge = document.querySelector(`.key-badge[data-drum="${id}"]`);
  if (badge) {
    badge.classList.add('active');
    setTimeout(() => badge.classList.remove('active'), 110);
  }

  // Show sleek hit readout
  hitNameEl.textContent = (id === 'hihatOpen') ? 'HI-HAT OPEN' : (id === 'hihatClosed' ? 'HI-HAT CLOSED' : (obj ? obj.label : id.toUpperCase()));
  hitVelEl.textContent = `VEL ${Math.round(velocity * 100)}%`;
  hitReadout.style.opacity = '1';
  clearTimeout(readoutTimer);
  readoutTimer = setTimeout(() => { hitReadout.style.opacity = '0'; }, 900);
}

// Raycasting for direct 3D click/tap
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function handlePointerDown(e) {
  // Ignore clicks on UI controls
  if (e.target !== renderer.domElement) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const clientX = e.clientX;
  const clientY = e.clientY;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(hitMeshes, false);

  if (intersects.length > 0) {
    const hit = intersects[0];
    const { drumId, radius } = hit.object.userData;
    // Calculate velocity from distance to drum center (closer to center = harder hit)
    const objPos = hit.object.getWorldPosition(new THREE.Vector3());
    const dist = hit.point.distanceTo(objPos);
    const vel = Math.max(0.45, Math.min(1.0, 1.0 - (dist / (radius * 1.4)) * 0.45));
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    triggerDrum(drumId, vel, hit.point, normal);
  }
}
renderer.domElement.addEventListener('pointerdown', handlePointerDown);

// Keyboard Mapping
const keyMap = {
  ' ': 'kick',
  'f': 'snare',
  'j': 'snare',
  'a': 'hihatClosed',
  's': 'hihatOpen',
  'q': 'highTom',
  'w': 'midTom',
  'e': 'floorTom',
  'r': 'crash',
  'g': 'crash3',
  't': 'crash2',
  'y': 'crash4',
  'u': 'ride'
};

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (keyMap[k]) {
    e.preventDefault();
    triggerDrum(keyMap[k], 0.92);
  }
});

// Clickable bottom bar badges
document.querySelectorAll('.key-badge').forEach(btn => {
  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    triggerDrum(btn.dataset.drum, 0.9);
  });
});

/*************************************************************************
 * 4. UI CONTROLS (CAMERAS, KEY BAR)
 *************************************************************************/
document.getElementById('enter-studio-btn').addEventListener('click', async () => {
  if (phonePortraitQuery.matches) return;
  if (!audioEngine.samplesReady) return;

  try {
    audioEngine.init();
    if (audioEngine.ctx.state === 'suspended') await audioEngine.ctx.resume();
    document.getElementById('start-overlay').classList.add('hidden-overlay');
    triggerDrum('crash', 0.55);
  } catch (error) {
    console.error('Could not start drum audio:', error);
    updateAudioStatus('Could not start audio', error);
  }
});

document.querySelectorAll('.cam-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (activeCameraPreset === btn.dataset.cam) {
      activeCameraPreset = null;
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed', 'false');
      camTargetPos = null;
      camTargetLook = null;
      controls.enabled = true;
      return;
    }

    document.querySelectorAll('.cam-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeCameraPreset = btn.dataset.cam;
    btn.setAttribute('aria-pressed', 'true');
    document.querySelectorAll('.cam-btn').forEach(b => {
      if (b !== btn) b.setAttribute('aria-pressed', 'false');
    });
    const preset = camPresets[btn.dataset.cam];
    camTargetPos = preset.pos.clone();
    camTargetLook = preset.target.clone();
    controls.enabled = false;
  });
});

document.getElementById('background-mode').addEventListener('change', event => {
  const mode = event.target.value;
  selectedBackgroundMode = mode;
  if (mode === 'studio') {
    if (audienceBackground) {
      audienceBackground.group.visible = false;
      audienceBackground.phoneLights.visible = false;
      audienceBackground.phoneGlows.visible = false;
    }
    return;
  }

  if (!audienceBackground) audienceBackground = createAudienceBackground();
  audienceBackground.group.visible = true;
  if (audienceBackground.phoneLights) {
    audienceBackground.phoneLights.visible = mode === 'audience-lights';
    audienceBackground.phoneGlows.visible = mode === 'audience-lights';
  }
});

const keyBar = document.getElementById('key-bar');
document.getElementById('toggle-keys-btn').addEventListener('click', () => {
  keyBar.classList.toggle('translate-y-24');
});

const recordToggle = document.getElementById('record-toggle');
const recordLabel = document.getElementById('record-label');
const recordDuration = document.getElementById('record-duration');
const recordStatus = document.getElementById('record-status');
const recordingPlayer = document.getElementById('recording-player');
const playRecordingToggle = document.getElementById('play-recording-toggle');
const playRecordingLabel = document.getElementById('play-recording-label');
const playRecordingTime = document.getElementById('play-recording-time');
let stopAudioCapture = null;
let recordingStartedAt = 0;
let recordingTimer = null;
let recordingStartPending = false;
let recordStatusTimer = null;
let savedRecordingUrl = null;

function setRecordingStatus(message, isError = false, autoHide = false) {
  clearTimeout(recordStatusTimer);
  recordStatus.textContent = message;
  recordStatus.title = message;
  recordStatus.classList.toggle('hidden', !message);
  recordStatus.classList.toggle('text-red-300', isError);
  recordStatus.classList.toggle('text-zinc-300', !isError);
  if (message && autoHide) {
    recordStatusTimer = setTimeout(() => recordStatus.classList.add('hidden'), 4000);
  }
}

function setRecordingButtonState(isRecording) {
  recordToggle.classList.toggle('recording', isRecording);
  recordToggle.setAttribute('aria-pressed', String(isRecording));
  recordToggle.setAttribute('aria-label', isRecording ? 'Stop audio recording' : 'Start audio recording');
  recordToggle.title = isRecording
    ? 'Stop recording to play it here'
    : 'Record drum audio; click again to stop and listen';
  recordLabel.textContent = isRecording ? 'Stop' : 'Record';
  recordDuration.hidden = !isRecording;
}

function setPlaybackButtonState(isPlaying) {
  playRecordingToggle.classList.toggle('playing', isPlaying);
  playRecordingToggle.setAttribute('aria-label', isPlaying ? 'Pause recording' : 'Play recording');
  playRecordingToggle.title = isPlaying ? 'Pause the last recording' : 'Play the last recording';
  playRecordingLabel.textContent = isPlaying ? 'Pause' : 'Play';
}

function updatePlaybackTime() {
  const formatTime = time => {
    const seconds = Number.isFinite(time) ? Math.max(0, Math.floor(time)) : 0;
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  };
  playRecordingTime.textContent = `${formatTime(recordingPlayer.currentTime)} / ${formatTime(recordingPlayer.duration)}`;
}

recordingPlayer.addEventListener('timeupdate', updatePlaybackTime);
recordingPlayer.addEventListener('loadedmetadata', updatePlaybackTime);
recordingPlayer.addEventListener('play', () => setPlaybackButtonState(true));
recordingPlayer.addEventListener('pause', () => setPlaybackButtonState(false));
recordingPlayer.addEventListener('ended', () => setPlaybackButtonState(false));

playRecordingToggle.addEventListener('click', async () => {
  if (recordingPlayer.paused) {
    try {
      await recordingPlayer.play();
    } catch (error) {
      console.error('Could not play the recording:', error);
      setRecordingStatus('Could not play recording', true);
      recordStatus.title = error.message;
    }
  } else {
    recordingPlayer.pause();
  }
});

function discardSavedRecording() {
  recordingPlayer.pause();
  recordingPlayer.removeAttribute('src');
  recordingPlayer.load();
  playRecordingToggle.hidden = true;
  playRecordingTime.hidden = true;
  setPlaybackButtonState(false);
  updatePlaybackTime();
  if (savedRecordingUrl) {
    URL.revokeObjectURL(savedRecordingUrl);
    savedRecordingUrl = null;
  }
}

window.addEventListener('pagehide', () => {
  if (savedRecordingUrl) URL.revokeObjectURL(savedRecordingUrl);
});

recordToggle.addEventListener('click', async () => {
  if (recordingStartPending) return;

  if (stopAudioCapture) {
    recordToggle.disabled = true;
    setRecordingStatus('Preparing player…');
    try {
      const blob = stopAudioCapture();
      stopAudioCapture = null;
      clearInterval(recordingTimer);
      recordingTimer = null;
      if (blob.size <= 44) throw new Error('No audio was captured.');
      savedRecordingUrl = URL.createObjectURL(blob);
      recordingPlayer.src = savedRecordingUrl;
      playRecordingToggle.hidden = false;
      playRecordingTime.hidden = false;
      recordingPlayer.load();
      setPlaybackButtonState(false);
      updatePlaybackTime();
      setRecordingButtonState(false);
      recordToggle.disabled = false;
      setRecordingStatus('Recording ready', false, true);
    } catch (error) {
      console.error('Could not finish audio recording:', error);
      stopAudioCapture = null;
      discardSavedRecording();
      clearInterval(recordingTimer);
      recordingTimer = null;
      setRecordingButtonState(false);
      recordToggle.disabled = false;
      setRecordingStatus('Could not prepare recording', true);
      recordStatus.title = error.message;
    }
    return;
  }

  if (phonePortraitQuery.matches) {
    setRecordingStatus('Rotate phone to record', true);
    return;
  }

  recordingStartPending = true;
  recordToggle.disabled = true;
  setRecordingStatus('Starting recording…');
  try {
    audioEngine.init();
    if (audioEngine.ctx.state === 'suspended') await audioEngine.ctx.resume();
    document.getElementById('start-overlay').classList.add('hidden-overlay');
    stopAudioCapture = audioEngine.beginRecording();
    discardSavedRecording();
    recordingStartedAt = Date.now();
    recordingTimer = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - recordingStartedAt) / 1000);
      const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
      const seconds = String(elapsedSeconds % 60).padStart(2, '0');
      recordDuration.textContent = `${minutes}:${seconds}`;
    }, 250);
    recordDuration.textContent = '00:00';
    setRecordingButtonState(true);
    setRecordingStatus('');
  } catch (error) {
    console.error('Could not start audio recording:', error);
    stopAudioCapture = null;
    setRecordingButtonState(false);
    setRecordingStatus('Could not start recording', true);
    recordStatus.title = error.message;
  } finally {
    recordingStartPending = false;
    recordToggle.disabled = false;
  }
});

function preloadDrumSamples() {
  if (phonePortraitQuery.matches) {
    updateAudioStatus('Rotate phone to play');
    return;
  }

  updateAudioStatus('Loading samples…');
  audioEngine.preload().then(instrumentCount => {
    document.getElementById('enter-studio-btn').disabled = false;
    updateAudioStatus(`${instrumentCount} sample sets ready · stereo`);
  }).catch(error => {
    console.error('Could not preload drum samples:', error);
    updateAudioStatus('Sample loading failed', error);
  });
}

const handlePhoneOrientationChange = () => {
  updateOrientationGate();
  if (!phonePortraitQuery.matches) preloadDrumSamples();
};
if (phonePortraitQuery.addEventListener) {
  phonePortraitQuery.addEventListener('change', handlePhoneOrientationChange);
} else {
  phonePortraitQuery.addListener(handlePhoneOrientationChange);
}
updateOrientationGate();
preloadDrumSamples();

/*************************************************************************
 * 5. LIVE AUDIO VISUALIZER & ANIMATION LOOP
 *************************************************************************/
const vizCanvas = document.getElementById('visualizer-canvas');
const vizCtx = vizCanvas.getContext('2d');
const vizData = new Uint8Array(32);

function drawVisualizer() {
  vizCtx.clearRect(0, 0, vizCanvas.width, vizCanvas.height);
  const bars = 18;
  const barW = 4;
  const gap = 2;

  if (audioEngine.analyser) {
    audioEngine.analyser.getByteFrequencyData(vizData);
  }

  for (let i = 0; i < bars; i++) {
    const val = audioEngine.analyser ? vizData[i] / 255 : 0.08;
    const h = Math.max(3, val * vizCanvas.height);
    const x = i * (barW + gap);
    const y = (vizCanvas.height - h) / 2;
    vizCtx.fillStyle = val > 0.45 ? '#ff6b2b' : 'rgba(255, 140, 66, 0.55)';
    vizCtx.beginPath();
    vizCtx.roundRect(x, y, barW, h, 2);
    vizCtx.fill();
  }
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  animateAudienceLights(clock.elapsedTime);

  // Smooth camera preset transition
  if (camTargetPos && camTargetLook) {
    camera.position.lerp(camTargetPos, 0.08);
    controls.target.lerp(camTargetLook, 0.08);
    if (camera.position.distanceTo(camTargetPos) < 0.03) {
      camTargetPos = null;
      camTargetLook = null;
    }
  }
  controls.update();

  // Simulate springy head motion and damped cymbal wobble without moving the stands.
  [...new Set(Object.values(drumObjects))].forEach(d => {
    d.elapsed += dt;
    if (d.isCymbal) {
      d.vibration *= Math.exp(-2.8 * dt);
      if (d.vibration > 0.001) {
        d.group.rotation.x = d.baseRot.x + Math.sin(d.elapsed * 24) * d.vibration * 0.16;
        d.group.rotation.z = d.baseRot.z + Math.cos(d.elapsed * 19) * d.vibration * 0.2;
        d.group.rotation.y = d.baseRot.y + Math.sin(d.elapsed * 11) * d.vibration * 0.025;
      } else {
        d.vibration = 0;
        d.group.rotation.copy(d.baseRot);
      }
      return;
    }

    d.anim *= Math.exp(-7.5 * dt);
    const pulse = Math.sin(d.elapsed * 42) * d.anim;
    if (d.isKick) {
      d.group.scale.set(1 + d.anim * 0.004, 1 - d.anim * 0.006, 1 + d.anim * 0.004);
      d.head.position.z = d.headBasePos.z + pulse * 0.035;
    } else {
      d.head.position.y = d.headBasePos.y - pulse * 0.035;
      d.head.scale.set(1 + Math.abs(pulse) * 0.008, 1, 1 + Math.abs(pulse) * 0.008);
    }
    if (d.head.material && d.head.material.emissive) {
      d.head.material.emissive.setHex(0xff6b2b);
      d.head.material.emissiveIntensity = Math.abs(pulse) * 0.26;
    }
  });

  // Animate impact ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.age += dt;
    const t = r.age / r.maxAge;
    if (t >= 1) {
      scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      ripples.splice(i, 1);
    } else {
      const s = 1 + t * 2.8;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = (1 - t) * 0.85;
    }
  }

  drawVisualizer();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  const compactLandscape = window.innerWidth > window.innerHeight && window.innerHeight <= 500;
  if (compactLandscape !== compactLandscapeActive) {
    compactLandscapeActive = compactLandscape;
    camPresets.drummer = compactLandscape ? drummerViews.compact : drummerViews.desktop;
    if (activeCameraPreset === 'drummer') {
      camTargetPos = camPresets.drummer.pos.clone();
      camTargetLook = camPresets.drummer.target.clone();
    }
  }

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.onload = function () {
  animate();
};
