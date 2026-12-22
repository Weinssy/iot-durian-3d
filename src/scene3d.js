import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Lcd16x2Display } from './lcdTexture.js';

export const COMPONENT_INFO = {
  esp32: {
    nama: 'ESP32 DevKitC v4',
    pin: 'WiFi Wokwi-GUEST · MQTT 1883',
    peran: 'Otak sistem yang menjalankan Fuzzy Sugeno 3x3, mengontrol relay pompa, LCD I2C, alarm pH, dan mengirim JSON tiap 1 detik ke broker HiveMQ.',
    target: [2.15, 1.32, 0.14],
    cam: [1.32, 1.48, 2.38],
    openDoor: true,
  },
  lcd: {
    nama: 'LCD 16x2 I2C (Alamat 0x27)',
    pin: 'SDA GPIO21 (hijau) · SCL GPIO22 (biru)',
    peran: 'Menampilkan tanah %, suhu, pH di baris 0 serta status prioritas (OFFLINE-lokal OK, countdown siram fuzzy, peringatan pH, atau cukup lembap) di baris 1.',
    target: [2.18, 1.98, 0.25],
    cam: [1.45, 2.08, 2.25],
    openDoor: false,
  },
  relay: {
    nama: 'Modul Relay Pompa (Transistor PNP)',
    pin: 'IN GPIO26 (hijau) · COM 5V · NO ke LED/Pompa',
    peran: 'Saklar aktuator pompa air. Aktif HIGH saat keluaran fuzzy >= 3,5 detik pada mode otomatis atau saat perintah MANUAL_ON diterima.',
    target: [2.25, 1.25, 0.14],
    cam: [1.42, 1.44, 2.38],
    openDoor: true,
  },
  ledPompa: {
    nama: 'Indikator Pompa (LED Biru + 220 Ohm)',
    pin: 'Relay NO -> Anoda (biru) -> Resistor 220 Ohm -> GND',
    peran: 'Di prototipe Wokwi, LED biru ini merepresentasikan pompa air aktif. Menyala terang persis saat field JSON pompa bernilai true.',
    target: [2.12, 1.75, 0.25],
    cam: [1.42, 1.88, 2.25],
    openDoor: false,
  },
  alarmPh: {
    nama: 'Peringatan pH (LED Merah + Buzzer)',
    pin: 'LED Merah GPIO25 (merah) · Buzzer GPIO33 (ungu)',
    peran: 'Aktif saat pH tanah di luar rentang ideal durian 5,5-6,5. LED menyala tetap, sedangkan buzzer berbunyi putus-putus tiap 500 ms.',
    target: [2.22, 1.75, 0.25],
    cam: [1.5, 1.88, 2.25],
    openDoor: false,
  },
  dht22: {
    nama: 'Sensor DHT22 (Suhu & Kelembaban Udara)',
    pin: 'SDA GPIO4 (hijau) · VCC 3V3 · GND',
    peran: 'Mengukur suhu udara (ideal durian 25-32 C) dan kelembaban udara sebagai salah satu masukan utama Fuzzy Sugeno 3x3.',
    target: [1.22, 1.55, 0.05],
    cam: [0.35, 1.95, 2.05],
    openDoor: false,
  },
  probeTanah: {
    nama: 'Sensor Kelembaban Tanah',
    pin: 'ADC1 GPIO34 (oranye) · 0-100% (ideal 60-80%)',
    peran: 'Membaca kadar air zona perakaran durian. Di Wokwi disimulasikan dengan potensiometer pada ADC1 karena ADC2 tidak aktif saat WiFi berjalan.',
    target: [0.42, 0.15, 0.72],
    cam: [1.45, 1.25, 2.65],
    openDoor: false,
  },
  probePh: {
    nama: 'Sensor pH Tanah',
    pin: 'ADC1 GPIO35 (kuning) · 3,00-9,00 (ideal 5,5-6,5)',
    peran: 'Memantau keasaman tanah (rujukan ILUNG 2025 & Haifa). Tidak memengaruhi durasi siram, hanya memicu alarm pH agar petani melakukan pengapuran/cek lahan.',
    target: [-0.22, 0.15, 1.08],
    cam: [0.85, 1.25, 2.9],
    openDoor: false,
  },
  pompaTank: {
    nama: 'Tandon Air, Pompa & Pipa Drip Irigasi',
    pin: 'Aktuator lapangan dikendalikan Relay GPIO26',
    peran: 'Menyalurkan air dari tandon menuju cincin drip di sekitar akar durian selama durasi keluaran Fuzzy Sugeno (3,5-16 detik skala demo) lalu jeda resap 10 detik.',
    target: [-1.85, 0.55, -0.25],
    cam: [-3.9, 2.25, 2.95],
    openDoor: false,
  },
  pohonDurian: {
    nama: 'Tanaman Pohon Durian',
    pin: 'Target lingkungan: Tanah 60-80% · Suhu 25-32 C · pH 5,5-6,5',
    peran: 'Akar durian peka terhadap genangan/busuk akar (aturan Basah selalu 0 detik), namun butuh air lebih lama saat tanah kering dan cuaca panas.',
    target: [-0.65, 1.45, -0.15],
    cam: [-2.6, 2.55, 4.35],
    openDoor: false,
  },
};

export const CAMERA_PRESETS = {
  utama: {
    pos: [3.25, 3.25, 6.35],
    target: [0.65, 1.05, 0.05],
    openDoor: false,
  },
  panel: {
    pos: [1.32, 1.82, 2.75],
    target: [2.22, 1.56, 0.12],
    openDoor: false,
  },
  dalam: {
    pos: [1.38, 1.54, 2.52],
    target: [2.25, 1.38, 0.12],
    openDoor: true,
  },
  sensor: {
    pos: [0.95, 1.48, 3.25],
    target: [0.15, 0.18, 0.55],
    openDoor: false,
  },
  atas: {
    pos: [0.55, 6.85, 2.55],
    target: [0.55, 0.45, 0.0],
    openDoor: false,
  },
};

export class DurianIotScene {
  constructor(container, { onSelectComponent }) {
    this.container = container;
    this.onSelectComponent = onSelectComponent;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.interactables = [];
    this.labelAnchors = [];
    this.doorOpen = false;
    this.doorAngle = 0;
    this.labelsVisible = false;

    this.cameraTween = null;
    this.currentState = {
      tanah: 70,
      suhu: 29,
      lembab_udara: 70,
      ph: 6.0,
      fuzzy_detik: 2.72,
      pompa: false,
      mode: 'otomatis',
      ph_bermasalah: false,
      offline: false,
      sisaSiramDetik: 0,
    };

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initControls();

    this.lcdDisplay = new Lcd16x2Display();

    this._buildTerrain();
    this._buildDurianTree();
    this._buildWaterSystem();
    this._buildSoilProbes();
    this._buildPanelBox();
    this._buildGroundCables();
    this._initPointerEvents();

    this._lastFrameMs = performance.now();
    this._startMs = this._lastFrameMs;
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfe8e1');
    this.scene.fog = new THREE.Fog('#dfe8e1', 14, 28);

    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 54 : 40, aspect, 0.1, 60);
    const initPos = new THREE.Vector3(...CAMERA_PRESETS.utama.pos);
    const initTarget = new THREE.Vector3(...CAMERA_PRESETS.utama.target);
    if (aspect < 0.85) {
      initTarget.x = 0.1;
      initPos.set(3.8, 3.8, 8.2);
    }
    this.camera.position.copy(initPos);
    this._initTarget = initTarget;

    // Subtle soft studio backdrop floor to catch diorama contact shadow
    const floorGeo = new THREE.CircleGeometry(18, 48);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const shadowFloor = new THREE.Mesh(floorGeo, floorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -0.82;
    shadowFloor.receiveShadow = true;
    this.scene.add(shadowFloor);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight('#f5faf2', '#70634e', 0.92);
    hemi.position.set(0, 10, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff8e8', 1.75);
    sun.position.set(6.5, 9.5, 5.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 24;
    const d = 5.5;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#b7d8e8', 0.45);
    fill.position.set(-6, 4, -5);
    this.scene.add(fill);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.65;
    this.controls.maxDistance = 13.5;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.copy(this._initTarget || new THREE.Vector3(...CAMERA_PRESETS.utama.target));

    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
    });
  }

  _registerInteractable(object, key, anchorOffset = new THREE.Vector3()) {
    object.traverse((child) => {
      if (child.isMesh) {
        child.userData.componentKey = key;
        this.interactables.push(child);
      }
    });
    const anchor = new THREE.Object3D();
    anchor.position.copy(anchorOffset);
    object.add(anchor);
    this.labelAnchors.push({ key, object: anchor });
  }

  _makeNoiseTexture(baseHex, speckHex, size = 256) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = speckHex;
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = Math.random() * 2.2 + 0.5;
      ctx.globalAlpha = Math.random() * 0.35 + 0.08;
      ctx.fillRect(x, y, r, r);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  _buildTerrain() {
    const group = new THREE.Group();
    const w = 6.4;
    const d = 4.6;

    // Architectural slate-wood base frame
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.18, 0.22, d + 0.18),
      new THREE.MeshStandardMaterial({ color: '#27312c', roughness: 0.78, metalness: 0.08 })
    );
    plinth.position.y = -0.71;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Drainage gravel strata
    const gravelTex = this._makeNoiseTexture('#7e7a72', '#4c4943');
    const gravel = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.18, d),
      new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.95 })
    );
    gravel.position.y = -0.51;
    gravel.receiveShadow = true;
    group.add(gravel);

    // Subsoil clay strata
    const clayTex = this._makeNoiseTexture('#86593b', '#5d3a23');
    const subsoil = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.26, d),
      new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.92 })
    );
    subsoil.position.y = -0.29;
    subsoil.receiveShadow = true;
    group.add(subsoil);

    // Topsoil moisture-reactive slab
    const soilTex = this._makeNoiseTexture('#7c5a3c', '#3d2817');
    this.topsoilMat = new THREE.MeshStandardMaterial({
      map: soilTex,
      color: new THREE.Color('#8a6b4e'),
      roughness: 0.92,
      metalness: 0.02,
    });
    const topsoil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), this.topsoilMat);
    topsoil.position.y = -0.08;
    topsoil.castShadow = true;
    topsoil.receiveShadow = true;
    group.add(topsoil);

    // Grass border carpet on perimeter (leaves central root bed exposed earth)
    const grassMat = new THREE.MeshStandardMaterial({ color: '#4d7c42', roughness: 0.9 });
    const grassTex = this._makeNoiseTexture('#568548', '#39612f');
    grassMat.map = grassTex;
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.025, d - 0.06), grassMat);
    lawn.position.y = 0.008;
    lawn.receiveShadow = true;
    group.add(lawn);

    // Raised tilled durian root bed mound (exposed rich soil)
    const moundGeo = new THREE.CylinderGeometry(1.38, 1.62, 0.14, 36);
    const mound = new THREE.Mesh(moundGeo, this.topsoilMat);
    mound.position.set(-0.55, 0.05, 0.05);
    mound.receiveShadow = true;
    mound.castShadow = true;
    group.add(mound);

    // Dynamic damp wetness ring around dripper zone
    const wetGeo = new THREE.CircleGeometry(1.16, 36);
    this.wetRingMat = new THREE.MeshStandardMaterial({
      color: '#2e1d11',
      roughness: 0.35,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
    });
    const wetRing = new THREE.Mesh(wetGeo, this.wetRingMat);
    wetRing.rotation.x = -Math.PI / 2;
    wetRing.position.set(-0.55, 0.123, 0.05);
    wetRing.receiveShadow = true;
    group.add(wetRing);

    // Decorative stepping stones & gravel path near panel
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#b8b4aa', roughness: 0.88 });
    const padPanel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 1.05), stoneMat);
    padPanel.position.set(1.95, 0.03, 0.15);
    padPanel.receiveShadow = true;
    padPanel.castShadow = true;
    group.add(padPanel);

    const padTank = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 2.35), stoneMat);
    padTank.position.set(-2.18, 0.03, -0.35);
    padTank.receiveShadow = true;
    padTank.castShadow = true;
    group.add(padTank);

    // Small decorative stones & grass tufts
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#3b6d34', roughness: 0.85 });
    const tuftPositions = [
      [1.2, 1.6], [2.6, 1.5], [-2.7, 1.65], [-1.3, 1.75],
      [2.65, -1.65], [0.85, -1.72], [-0.95, -1.78],
    ];
    for (const [tx, tz] of tuftPositions) {
      const tuft = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.19, 5), tuftMat);
        blade.position.set((Math.random() - 0.5) * 0.12, 0.08, (Math.random() - 0.5) * 0.12);
        blade.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
        blade.castShadow = true;
        tuft.add(blade);
      }
      tuft.position.set(tx, 0.01, tz);
      group.add(tuft);
    }

    this.scene.add(group);
  }

  _buildDurianTree() {
    this.treeGroup = new THREE.Group();
    this.treeGroup.position.set(-0.65, 0.1, -0.12);

    const barkTex = this._makeNoiseTexture('#5f432c', '#3c291a');
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });

    // Curved tapered main trunk
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04, 0.65, 0.02),
      new THREE.Vector3(-0.03, 1.35, -0.04),
      new THREE.Vector3(0.02, 1.98, 0.0),
    ]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 20, 0.145, 10, false);
    // Taper trunk upward
    const posAttr = trunkGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const t = Math.max(0, Math.min(1, y / 2.0));
      const scale = 1.25 - t * 0.58;
      posAttr.setX(i, posAttr.getX(i) * scale);
      posAttr.setZ(i, posAttr.getZ(i) * scale);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.treeGroup.add(trunk);

    // Flared root buttresses
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2 + 0.25;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.06, 0.28, Math.sin(ang) * 0.06),
        new THREE.Vector3(Math.cos(ang) * 0.24, 0.08, Math.sin(ang) * 0.24),
        new THREE.Vector3(Math.cos(ang) * 0.44, -0.02, Math.sin(ang) * 0.44),
      ]);
      const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 8, 0.055, 7, false), barkMat);
      rootMesh.castShadow = true;
      this.treeGroup.add(rootMesh);
    }

    // Main ascending branches
    const branchSpecs = [
      [[0, 1.35, 0], [0.48, 1.65, 0.28], [0.82, 1.92, 0.42]],
      [[0, 1.48, 0], [-0.52, 1.72, 0.24], [-0.88, 2.0, 0.35]],
      [[0, 1.56, 0], [0.16, 1.88, -0.52], [0.32, 2.15, -0.82]],
      [[0, 1.62, 0], [-0.36, 1.92, -0.42], [-0.62, 2.22, -0.68]],
    ];
    for (const pts of branchSpecs) {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const bMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.052, 7, false), barkMat);
      bMesh.castShadow = true;
      this.treeGroup.add(bMesh);
    }

    // Layered botanical canopy (sways gently)
    this.canopyGroup = new THREE.Group();
    const leafColors = ['#1b4d2e', '#246039', '#2e7445', '#3b8851'];
    const leafMats = leafColors.map((hex) => new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.78,
      flatShading: true,
    }));

    const puffs = [
      [0.0, 2.65, 0.0, 0.82, 0],
      [0.72, 2.22, 0.38, 0.64, 1],
      [-0.78, 2.28, 0.32, 0.66, 2],
      [0.34, 2.42, -0.68, 0.62, 1],
      [-0.58, 2.48, -0.56, 0.60, 0],
      [0.52, 2.62, -0.1, 0.56, 2],
      [-0.38, 2.75, 0.22, 0.54, 3],
      [0.12, 2.98, -0.18, 0.52, 3],
      [0.86, 2.02, -0.18, 0.46, 1],
      [-0.86, 2.06, -0.22, 0.48, 0],
      [0.08, 2.18, 0.68, 0.54, 2],
    ];

    for (const [x, y, z, rad, matIdx] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), leafMats[matIdx]);
      puff.position.set(x, y, z);
      puff.scale.set(1.08, 0.76, 1.04);
      puff.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      puff.castShadow = true;
      puff.receiveShadow = true;
      this.canopyGroup.add(puff);
    }

    // 4 hanging spiky durian fruits beneath main branches
    const durianSpots = [
      [0.56, 1.54, 0.3],
      [-0.58, 1.58, 0.24],
      [0.24, 1.72, -0.55],
      [-0.22, 1.48, 0.42],
    ];
    for (const [dx, dy, dz] of durianSpots) {
      const fruit = this._createDurianFruit();
      fruit.position.set(dx, dy, dz);
      this.canopyGroup.add(fruit);
    }

    this.treeGroup.add(this.canopyGroup);
    this._registerInteractable(this.treeGroup, 'pohonDurian', new THREE.Vector3(0, 2.4, 0));
    this.scene.add(this.treeGroup);
  }

  _createDurianFruit() {
    const g = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: '#5b4328', roughness: 0.9 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 6), stemMat);
    stem.position.y = 0.14;
    g.add(stem);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#a5ad36',
      roughness: 0.72,
      flatShading: true,
    });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), bodyMat);
    body.scale.set(0.92, 1.18, 0.92);
    body.castShadow = true;
    g.add(body);

    // Conical spikes around durian
    const spikeMat = new THREE.MeshStandardMaterial({ color: '#b7b944', roughness: 0.75 });
    const spikeGeo = new THREE.ConeGeometry(0.024, 0.055, 4);
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.5, 0.7], [-0.7, 0.5, 0.7], [0.7, 0.5, -0.7], [-0.7, 0.5, -0.7],
      [0.7, -0.5, 0.7], [-0.7, -0.5, 0.7], [0.7, -0.5, -0.7], [-0.7, -0.5, -0.7],
      [0, -1, 0],
    ];
    for (const [vx, vy, vz] of dirs) {
      const v = new THREE.Vector3(vx, vy, vz).normalize();
      const s = new THREE.Mesh(spikeGeo, spikeMat);
      s.position.copy(v).multiplyScalar(0.115);
      s.position.y *= 1.14;
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      g.add(s);
    }
    return g;
  }

  _buildWaterSystem() {
    const group = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: '#5b6865', roughness: 0.45, metalness: 0.65 });
    const pvcMat = new THREE.MeshStandardMaterial({ color: '#cfd8d6', roughness: 0.45, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#b89444', roughness: 0.35, metalness: 0.78 });

    // Tank steel stand at (-2.3, 0, -0.9)
    const tankPos = new THREE.Vector3(-2.3, 0.06, -0.9);
    const legOffsets = [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), metalMat);
      leg.position.set(tankPos.x + lx, tankPos.y + 0.21, tankPos.z + lz);
      leg.castShadow = true;
      group.add(leg);
    }
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.05, 24), metalMat);
    platform.position.set(tankPos.x, tankPos.y + 0.42, tankPos.z);
    platform.castShadow = true;
    platform.receiveShadow = true;
    group.add(platform);

    // Translucent water tank body (clear blue-tinted shell showing vivid internal water)
    const tankShellMat = new THREE.MeshStandardMaterial({
      color: '#cfe9f7',
      roughness: 0.2,
      metalness: 0.05,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const tankShell = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.15, 28), tankShellMat);
    tankShell.position.set(tankPos.x, tankPos.y + 1.02, tankPos.z);
    tankShell.renderOrder = 2;
    group.add(tankShell);

    // Structural ribs on tank
    for (const ry of [0.72, 1.02, 1.32]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.016, 8, 28), new THREE.MeshStandardMaterial({
        color: '#2d6d96',
        roughness: 0.4,
      }));
      rib.rotation.x = Math.PI / 2;
      rib.position.set(tankPos.x, tankPos.y + ry, tankPos.z);
      group.add(rib);
    }

    // Tank dark blue cap + hatch lid
    const tankTop = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.06, 28), new THREE.MeshStandardMaterial({
      color: '#1f5378',
      roughness: 0.45,
    }));
    tankTop.position.set(tankPos.x, tankPos.y + 1.6, tankPos.z);
    group.add(tankTop);
    const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.08, 18), new THREE.MeshStandardMaterial({
      color: '#173b56',
      roughness: 0.5,
    }));
    tankLid.position.set(tankPos.x, tankPos.y + 1.66, tankPos.z);
    group.add(tankLid);

    // Internal animated water column
    this.tankWaterMat = new THREE.MeshStandardMaterial({
      color: '#2d7dd2',
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    this.tankWater = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.88, 24), this.tankWaterMat);
    this.tankWater.position.set(tankPos.x, tankPos.y + 0.9, tankPos.z);
    group.add(this.tankWater);

    // Electric Water Pump at (-2.08, 0.06, 0.35)
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(-2.08, 0.06, 0.35);

    const pumpBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.34), metalMat);
    pumpBase.position.y = 0.03;
    pumpBase.castShadow = true;
    pumpGroup.add(pumpBase);

    const motorMat = new THREE.MeshStandardMaterial({ color: '#21547d', roughness: 0.42, metalness: 0.35 });
    const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 18), motorMat);
    motorBody.rotation.z = Math.PI / 2;
    motorBody.position.set(-0.04, 0.21, 0);
    motorBody.castShadow = true;
    pumpGroup.add(motorBody);

    // Motor cooling fins
    for (let f = -0.14; f <= 0.06; f += 0.05) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.014, 18), motorMat);
      fin.rotation.z = Math.PI / 2;
      fin.position.set(f, 0.21, 0);
      pumpGroup.add(fin);
    }

    // Pump volute head
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.11, 20), brassMat);
    head.rotation.z = Math.PI / 2;
    head.position.set(0.17, 0.21, 0);
    head.castShadow = true;
    pumpGroup.add(head);

    // Spinning impeller hub (rotates when pump is ON)
    this.pumpRotor = new THREE.Group();
    this.pumpRotor.position.set(0.23, 0.21, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), metalMat);
    hub.rotation.z = Math.PI / 2;
    this.pumpRotor.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.028), new THREE.MeshStandardMaterial({
        color: '#f2cf6b',
        roughness: 0.35,
      }));
      blade.rotation.x = (b * Math.PI) / 4;
      this.pumpRotor.add(blade);
    }
    pumpGroup.add(this.pumpRotor);

    // Glowing pump status ring
    this.pumpRingMat = new THREE.MeshStandardMaterial({
      color: '#1f4d78',
      emissive: '#2d7dd2',
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    const statusRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 10, 24), this.pumpRingMat);
    statusRing.rotation.y = Math.PI / 2;
    statusRing.position.set(0.11, 0.21, 0);
    pumpGroup.add(statusRing);

    group.add(pumpGroup);

    // Main supply pipe: Tank -> Pump -> Drip Ring
    this.pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 0.62, -0.35),
      new THREE.Vector3(-2.3, 0.28, -0.15),
      new THREE.Vector3(-2.08, 0.28, 0.22),
      new THREE.Vector3(-1.85, 0.28, 0.35),
      new THREE.Vector3(-1.52, 0.15, 0.25),
      new THREE.Vector3(-1.38, 0.14, 0.05),
    ]);
    const pipeMesh = new THREE.Mesh(new THREE.TubeGeometry(this.pipeCurve, 32, 0.038, 10, false), pvcMat);
    pipeMesh.castShadow = true;
    group.add(pipeMesh);

    // Drip irrigation ring encircling durian roots
    const ringCenter = new THREE.Vector3(-0.62, 0.155, -0.05);
    const ringRadius = 0.78;
    const dripRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.026, 10, 36),
      new THREE.MeshStandardMaterial({ color: '#2b3431', roughness: 0.65 })
    );
    dripRing.rotation.x = Math.PI / 2;
    dripRing.position.copy(ringCenter);
    dripRing.castShadow = true;
    group.add(dripRing);

    // 6 Brass Drip Nozzles + spray particle emitters
    this.nozzlePositions = [];
    for (let n = 0; n < 6; n++) {
      const ang = (n / 6) * Math.PI * 2 + 0.3;
      const nx = ringCenter.x + Math.cos(ang) * ringRadius;
      const nz = ringCenter.z + Math.sin(ang) * ringRadius;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.055, 8), brassMat);
      nozzle.position.set(nx, ringCenter.y + 0.02, nz);
      group.add(nozzle);
      this.nozzlePositions.push({
        pos: new THREE.Vector3(nx, ringCenter.y + 0.04, nz),
        inward: new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang)),
      });
    }

    // Animated blue flow pulses gliding along supply pipe
    this.pipePulses = [];
    const pulseGeo = new THREE.SphereGeometry(0.044, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: '#3ea6ff', transparent: true, opacity: 0.9 });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(pulseGeo, pulseMat);
      m.visible = false;
      m.userData.phase = i / 12;
      group.add(m);
      this.pipePulses.push(m);
    }

    // 3D Water Droplet Particle System for drip nozzles
    this.dropletCount = 72;
    this.droplets = [];
    const dropGeo = new THREE.SphereGeometry(0.022, 7, 7);
    const dropMat = new THREE.MeshStandardMaterial({
      color: '#4bb4ff',
      emissive: '#1c78c8',
      emissiveIntensity: 0.35,
      roughness: 0.15,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < this.dropletCount; i++) {
      const mesh = new THREE.Mesh(dropGeo, dropMat);
      mesh.visible = false;
      const nozzle = this.nozzlePositions[i % this.nozzlePositions.length];
      group.add(mesh);
      this.droplets.push({
        mesh,
        nozzle,
        life: Math.random(),
        speed: 0.9 + Math.random() * 0.55,
        spread: (Math.random() - 0.5) * 0.18,
      });
    }

    this._registerInteractable(group, 'pompaTank', new THREE.Vector3(-2.25, 1.85, -0.8));
    this.scene.add(group);
  }

  _buildSoilProbes() {
    // 1. Soil Moisture Probe (GPIO34 - orange cable)
    const soilProbe = new THREE.Group();
    soilProbe.position.set(0.42, 0.11, 0.72);
    soilProbe.rotation.y = -0.35;

    const pcbDark = new THREE.MeshStandardMaterial({ color: '#1b2621', roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.85 });

    // Waterproof top cap
    const capSoil = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: '#d9721b', roughness: 0.45 })
    );
    capSoil.position.y = 0.19;
    capSoil.castShadow = true;
    soilProbe.add(capSoil);

    // Dual-prong fork going into soil
    for (const px of [-0.038, 0.038]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.018), pcbDark);
      prong.position.set(px, 0.04, 0);
      soilProbe.add(prong);
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.18, 0.022), goldMat);
      trace.position.set(px, 0.03, 0);
      soilProbe.add(trace);
    }

    this._registerInteractable(soilProbe, 'probeTanah', new THREE.Vector3(0, 0.38, 0));
    this.scene.add(soilProbe);

    // 2. Soil pH Probe (GPIO35 - yellow cable)
    const phProbe = new THREE.Group();
    phProbe.position.set(-0.22, 0.11, 1.08);

    const phCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.062, 0.13, 14),
      new THREE.MeshStandardMaterial({ color: '#e0b822', roughness: 0.4 })
    );
    phCollar.position.y = 0.21;
    phCollar.castShadow = true;
    phProbe.add(phCollar);

    const phShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.022, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: '#9aa4a0', roughness: 0.3, metalness: 0.78 })
    );
    phShaft.position.y = 0.06;
    phShaft.castShadow = true;
    phProbe.add(phShaft);

    this._registerInteractable(phProbe, 'probePh', new THREE.Vector3(0, 0.38, 0));
    this.scene.add(phProbe);
  }

  _buildPanelBox() {
    this.panelRoot = new THREE.Group();
    this.panelRoot.position.set(1.95, 0.06, 0.15);
    this.panelRoot.rotation.y = -0.38;

    const steelMat = new THREE.MeshStandardMaterial({ color: '#788480', roughness: 0.42, metalness: 0.7 });
    const boxMat = new THREE.MeshStandardMaterial({ color: '#dfe5e2', roughness: 0.52, metalness: 0.08 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: '#26332e', roughness: 0.6 });

    // Mounting flange & steel post (terminates cleanly flush under the enclosure base)
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), steelMat);
    flange.position.y = 0.025;
    this.panelRoot.add(flange);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 16), steelMat);
    post.position.set(0, 0.39, -0.06);
    post.castShadow = true;
    this.panelRoot.add(post);

    const topCollar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.24), steelMat);
    topCollar.position.set(0, 0.735, -0.06);
    this.panelRoot.add(topCollar);

    // Enclosure main shell (hollow interior cavity + upper instrument hood)
    const boxW = 1.38;
    const boxH = 1.46;
    const boxD = 0.48;
    const centerY = 1.48;

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, 0.06), boxMat);
    backWall.position.set(0, centerY, -boxD / 2 + 0.03);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.panelRoot.add(backWall);

    // Side walls, top & bottom
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, boxH, boxD), boxMat);
    leftWall.position.set(-boxW / 2 + 0.03, centerY, 0);
    leftWall.castShadow = true;
    this.panelRoot.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, boxH, boxD), boxMat);
    rightWall.position.set(boxW / 2 - 0.03, centerY, 0);
    rightWall.castShadow = true;
    this.panelRoot.add(rightWall);

    const topRoof = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.1, 0.07, boxD + 0.14), new THREE.MeshStandardMaterial({
      color: '#1e5240',
      roughness: 0.48,
    }));
    topRoof.position.set(0, centerY + boxH / 2 + 0.02, 0.04);
    topRoof.castShadow = true;
    this.panelRoot.add(topRoof);

    const bottomWall = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.06, boxD), boxMat);
    bottomWall.position.set(0, centerY - boxH / 2 + 0.03, 0);
    bottomWall.castShadow = true;
    this.panelRoot.add(bottomWall);

    // Bottom PG9 Cable Glands (saved for exact world cable docking)
    this.cableGlands = [];
    for (const gx of [-0.42, -0.16, 0.16, 0.42]) {
      const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.09, 10), darkTrim);
      gland.position.set(gx, centerY - boxH / 2 - 0.035, 0.02);
      this.panelRoot.add(gland);
      this.cableGlands.push(gland);
    }

    // Internal dark mounting backplate
    const dinPlate = new THREE.Mesh(
      new THREE.BoxGeometry(boxW - 0.18, 0.78, 0.025),
      new THREE.MeshStandardMaterial({ color: '#1a2823', roughness: 0.75 })
    );
    dinPlate.position.set(0, centerY - 0.25, -boxD / 2 + 0.075);
    this.panelRoot.add(dinPlate);

    // --- UPPER FRONT INSTRUMENT BEZEL (Always visible & legible even when door opens) ---
    const upperBezel = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.06, 0.56, 0.05), darkTrim);
    upperBezel.position.set(0, centerY + 0.42, boxD / 2 - 0.02);
    this.panelRoot.add(upperBezel);

    // Engraved faceplate caption strip beneath LEDs & buzzer
    const stripTex = this._makeFaceplateLabelTexture();
    const labelStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.095),
      new THREE.MeshBasicMaterial({ map: stripTex, transparent: true })
    );
    labelStrip.position.set(0.02, centerY + 0.152, boxD / 2 + 0.008);
    this.panelRoot.add(labelStrip);

    // 1. LCD 16x2 I2C (0x27)
    const lcdGroup = new THREE.Group();
    lcdGroup.position.set(0, centerY + 0.53, boxD / 2 + 0.015);
    const lcdFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.31, 0.035),
      new THREE.MeshStandardMaterial({ color: '#111614', roughness: 0.45 })
    );
    lcdGroup.add(lcdFrame);

    const lcdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.25),
      new THREE.MeshBasicMaterial({ map: this.lcdDisplay.texture })
    );
    lcdScreen.position.z = 0.02;
    lcdGroup.add(lcdScreen);
    this._registerInteractable(lcdGroup, 'lcd', new THREE.Vector3(0, 0.24, 0.08));
    this.panelRoot.add(lcdGroup);

    // 2. Blue Pump LED Indicator (Relay NO -> Blue LED)
    const ledPompaGroup = new THREE.Group();
    ledPompaGroup.position.set(-0.34, centerY + 0.25, boxD / 2 + 0.015);
    const bezelBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.03, 18), steelMat);
    bezelBlue.rotation.x = Math.PI / 2;
    ledPompaGroup.add(bezelBlue);

    this.ledPompaMat = new THREE.MeshStandardMaterial({
      color: '#1b4775',
      emissive: '#2d7dd2',
      emissiveIntensity: 0.08,
      roughness: 0.18,
    });
    const ledBlueDome = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), this.ledPompaMat);
    ledBlueDome.position.z = 0.018;
    ledPompaGroup.add(ledBlueDome);

    this.ledPompaLight = new THREE.PointLight('#2d7dd2', 0, 1.35);
    this.ledPompaLight.position.set(0, 0, 0.16);
    ledPompaGroup.add(this.ledPompaLight);

    this._registerInteractable(ledPompaGroup, 'ledPompa', new THREE.Vector3(-0.08, -0.02, 0.1));
    this.panelRoot.add(ledPompaGroup);

    // 3. Red pH Alarm LED (GPIO25) + Piezo Buzzer (GPIO33)
    const alarmGroup = new THREE.Group();
    alarmGroup.position.set(0.2, centerY + 0.25, boxD / 2 + 0.015);

    const bezelRed = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.03, 18), steelMat);
    bezelRed.rotation.x = Math.PI / 2;
    bezelRed.position.x = -0.14;
    alarmGroup.add(bezelRed);

    this.ledPhMat = new THREE.MeshStandardMaterial({
      color: '#631b15',
      emissive: '#e03124',
      emissiveIntensity: 0.08,
      roughness: 0.18,
    });
    const ledRedDome = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), this.ledPhMat);
    ledRedDome.position.set(-0.14, 0, 0.018);
    alarmGroup.add(ledRedDome);

    this.ledPhLight = new THREE.PointLight('#e03124', 0, 1.35);
    this.ledPhLight.position.set(-0.14, 0, 0.16);
    alarmGroup.add(this.ledPhLight);

    // Active Piezo Buzzer
    const buzzerBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.055, 18),
      new THREE.MeshStandardMaterial({ color: '#171918', roughness: 0.55 })
    );
    buzzerBody.rotation.x = Math.PI / 2;
    buzzerBody.position.set(0.16, 0, 0.022);
    alarmGroup.add(buzzerBody);

    const buzzerHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: '#3b4240', roughness: 0.4 })
    );
    buzzerHole.rotation.x = Math.PI / 2;
    buzzerHole.position.set(0.16, 0, 0.025);
    alarmGroup.add(buzzerHole);

    // Expanding red sound wave rings for 500ms buzzer pulse
    this.buzzerRings = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: '#e03124',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.009, 8, 24), rMat);
      rMesh.position.set(0.16, 0, 0.07 + i * 0.03);
      rMesh.visible = false;
      alarmGroup.add(rMesh);
      this.buzzerRings.push({ mesh: rMesh, mat: rMat, offset: i / 3 });
    }

    this._registerInteractable(alarmGroup, 'alarmPh', new THREE.Vector3(0.04, 0.04, 0.12));
    this.panelRoot.add(alarmGroup);

    // --- INTERNAL HARDWARE (Visible through clear lower door & when door opens) ---
    // 4. ESP32 DevKitC v4 (left side inside box)
    const espGroup = new THREE.Group();
    espGroup.position.set(-0.28, centerY - 0.25, -boxD / 2 + 0.12);

    const espPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.62, 0.024),
      new THREE.MeshStandardMaterial({ color: '#14171a', roughness: 0.55 })
    );
    espGroup.add(espPcb);

    // Metallic ESP-WROOM-32 RF shield with crisp label texture
    const rfTex = this._makeChipTexture('ESP32', 'WROOM-32');
    const rfShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.24, 0.032),
      new THREE.MeshStandardMaterial({ map: rfTex, roughness: 0.28, metalness: 0.72 })
    );
    rfShield.position.set(0, 0.12, 0.026);
    espGroup.add(rfShield);

    // USB micro port
    const usbPort = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.035), steelMat);
    usbPort.position.set(0, -0.29, 0.025);
    espGroup.add(usbPort);

    // Gold pin headers (two rows)
    const pinMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.9 });
    for (const px of [-0.135, 0.135]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.032), pinMat);
      strip.position.set(px, -0.02, 0.02);
      espGroup.add(strip);
    }

    // Onboard ESP32 power LED (red) + WiFi LED (blinking blue)
    const pwrLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.022, 0.02),
      new THREE.MeshStandardMaterial({ color: '#ff4238', emissive: '#ff3020', emissiveIntensity: 1.5 })
    );
    pwrLed.position.set(-0.06, -0.18, 0.02);
    espGroup.add(pwrLed);

    this.espWifiLedMat = new THREE.MeshStandardMaterial({
      color: '#1b64c2',
      emissive: '#3ea6ff',
      emissiveIntensity: 1.2,
    });
    const wifiLed = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.02), this.espWifiLedMat);
    wifiLed.position.set(0.06, -0.18, 0.02);
    espGroup.add(wifiLed);

    this._registerInteractable(espGroup, 'esp32', new THREE.Vector3(0, 0.1, 0.15));
    this.panelRoot.add(espGroup);

    // 5. PNP Relay Module (right side inside box, GPIO26)
    const relayGroup = new THREE.Group();
    relayGroup.position.set(0.28, centerY - 0.25, -boxD / 2 + 0.12);

    const relayPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.44, 0.024),
      new THREE.MeshStandardMaterial({ color: '#1b3d6d', roughness: 0.5 })
    );
    relayGroup.add(relayPcb);

    // Classic blue Songle relay cube
    const relayCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.21, 0.16),
      new THREE.MeshStandardMaterial({ color: '#1f74d4', roughness: 0.35 })
    );
    relayCube.position.set(0, 0.03, 0.09);
    relayGroup.add(relayCube);

    // Green screw terminal block (COM / NO / NC)
    const termBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.09, 0.09),
      new THREE.MeshStandardMaterial({ color: '#278449', roughness: 0.5 })
    );
    termBlock.position.set(0, 0.18, 0.055);
    relayGroup.add(termBlock);

    // Relay status trigger LED (green)
    this.relayLedMat = new THREE.MeshStandardMaterial({
      color: '#175229',
      emissive: '#2ce06b',
      emissiveIntensity: 0.05,
    });
    const relayLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), this.relayLedMat);
    relayLed.position.set(-0.09, -0.15, 0.022);
    relayGroup.add(relayLed);

    this._registerInteractable(relayGroup, 'relay', new THREE.Vector3(0, 0.08, 0.18));
    this.panelRoot.add(relayGroup);

    // Two 220-ohm axial resistors inside panel
    const resMat = new THREE.MeshStandardMaterial({ color: '#d7be91', roughness: 0.65 });
    for (const rx of [-0.02, 0.06]) {
      const res = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 8), resMat);
      res.position.set(rx, centerY - 0.53, -boxD / 2 + 0.11);
      this.panelRoot.add(res);
    }

    // Internal color-coded jumper wiring (exact diagram.json color scheme!)
    const wires = [
      // GPIO26 -> Relay IN (green)
      { color: '#2ecc71', pts: [[-0.14, centerY - 0.22, -0.11], [0.02, centerY - 0.34, -0.08], [0.16, centerY - 0.38, -0.1]] },
      // Relay NO -> Blue LED (blue)
      { color: '#2d7dd2', pts: [[0.28, centerY - 0.05, -0.07], [0.15, centerY + 0.08, -0.02], [-0.34, centerY + 0.24, 0.18]] },
      // GPIO25 -> Red pH LED (red)
      { color: '#e74c3c', pts: [[-0.14, centerY - 0.12, -0.11], [-0.04, centerY + 0.05, 0.0], [0.06, centerY + 0.24, 0.18]] },
      // GPIO33 -> Buzzer (purple)
      { color: '#9b59b6', pts: [[-0.14, centerY - 0.05, -0.11], [0.1, centerY + 0.06, 0.03], [0.36, centerY + 0.24, 0.18]] },
      // I2C SDA GPIO21 -> LCD (green)
      { color: '#27ae60', pts: [[-0.15, centerY - 0.01, -0.11], [-0.12, centerY + 0.22, 0.02], [-0.08, centerY + 0.44, 0.18]] },
      // I2C SCL GPIO22 -> LCD (blue)
      { color: '#2980b9', pts: [[-0.15, centerY + 0.03, -0.11], [-0.05, centerY + 0.24, 0.02], [0.04, centerY + 0.44, 0.18]] },
      // Power 5V/3V3 bus (red)
      { color: '#c0392b', pts: [[-0.4, centerY - 0.52, -0.11], [-0.28, centerY - 0.56, -0.1], [0.22, centerY - 0.46, -0.1]] },
      // GND bus (black)
      { color: '#1b1d1c', pts: [[-0.36, centerY - 0.58, -0.11], [0.0, centerY - 0.6, -0.1], [0.32, centerY - 0.46, -0.1]] },
    ];
    for (const w of wires) {
      const curve = new THREE.CatmullRomCurve3(w.pts.map((p) => new THREE.Vector3(...p)));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 14, 0.011, 6, false),
        new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.55 })
      );
      this.panelRoot.add(tube);
    }

    // --- HINGED TRANSPARENT POLYCARBONATE LOWER INSPECTION DOOR ---
    this.doorPivot = new THREE.Group();
    this.doorPivot.position.set(-boxW / 2 + 0.04, centerY - 0.28, boxD / 2 - 0.01);

    const doorW = boxW - 0.08;
    const doorH = 0.84;

    // Door perimeter frame
    const frameThick = 0.055;
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, frameThick, 0.035), darkTrim);
    fTop.position.set(doorW / 2, doorH / 2 - frameThick / 2, 0);
    this.doorPivot.add(fTop);

    const fBot = new THREE.Mesh(new THREE.BoxGeometry(doorW, frameThick, 0.035), darkTrim);
    fBot.position.set(doorW / 2, -doorH / 2 + frameThick / 2, 0);
    this.doorPivot.add(fBot);

    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(frameThick, doorH, 0.035), darkTrim);
    fLeft.position.set(frameThick / 2, 0, 0);
    this.doorPivot.add(fLeft);

    const fRight = new THREE.Mesh(new THREE.BoxGeometry(frameThick, doorH, 0.035), darkTrim);
    fRight.position.set(doorW - frameThick / 2, 0, 0);
    this.doorPivot.add(fRight);

    // Clear polycarbonate glass pane
    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - frameThick * 2, doorH - frameThick * 2),
      new THREE.MeshPhysicalMaterial({
        color: '#eef6f2',
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.65,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      })
    );
    glassPane.position.set(doorW / 2, 0, 0.005);
    this.doorPivot.add(glassPane);

    // Metallic latch handle on right side of door
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.05), steelMat);
    handle.position.set(doorW - 0.05, 0, 0.03);
    this.doorPivot.add(handle);

    this.panelRoot.add(this.doorPivot);

    // --- 6. SIDE-MOUNTED WHITE DHT22 SENSOR (GPIO4) ---
    const dhtGroup = new THREE.Group();
    dhtGroup.position.set(-boxW / 2 - 0.075, centerY + 0.08, -0.02);

    const dhtBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.24, 0.18),
      new THREE.MeshStandardMaterial({ color: '#f4f6f4', roughness: 0.45 })
    );
    dhtBody.castShadow = true;
    dhtGroup.add(dhtBody);

    // Classic slotted DHT22 ventilation grid
    const gridMat = new THREE.MeshStandardMaterial({ color: '#6b7570', roughness: 0.8 });
    for (let gy = -0.06; gy <= 0.06; gy += 0.03) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.12), gridMat);
      slot.position.set(-0.055, gy, 0);
      dhtGroup.add(slot);
    }

    // Mini protective rain hood above DHT22
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.24), new THREE.MeshStandardMaterial({
      color: '#1e5240',
      roughness: 0.5,
    }));
    hood.position.set(-0.01, 0.145, 0);
    hood.rotation.z = 0.14;
    dhtGroup.add(hood);

    this._registerInteractable(dhtGroup, 'dht22', new THREE.Vector3(-0.08, 0.18, 0));
    this.panelRoot.add(dhtGroup);

    this.scene.add(this.panelRoot);
  }

  _makeChipTexture(lineA, lineB) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4cac7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#9aa19e';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.fillStyle = '#2c3330';
    ctx.textAlign = 'center';
    ctx.font = '700 42px "Consolas", monospace';
    ctx.fillText(lineA, 128, 114);
    ctx.font = '600 28px "Consolas", monospace';
    ctx.fillText(lineB, 128, 158);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeFaceplateLabelTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 48);
    ctx.fillStyle = '#dce6e0';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POMPA', 78, 24);
    ctx.fillText('pH ALARM', 274, 24);
    ctx.fillText('BUZZER', 422, 24);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildGroundCables() {
    this.panelRoot.updateMatrixWorld(true);
    const gPos = (idx) => {
      const v = new THREE.Vector3();
      this.cableGlands[idx].getWorldPosition(v);
      return [v.x, v.y - 0.02, v.z];
    };
    const glandSoil = gPos(0);
    const glandPh = gPos(1);
    const glandPump = gPos(2);

    // External routed cables plugged cleanly into PG9 glands
    const cableDefs = [
      // Soil Moisture Probe (GPIO34) -> PG9 Gland 0 (Orange)
      {
        color: '#e67e22',
        pts: [
          [0.42, 0.34, 0.72],
          [0.84, 0.14, 0.72],
          [1.36, 0.14, 0.56],
          [glandSoil[0], 0.44, glandSoil[2] + 0.08],
          glandSoil,
        ],
      },
      // Soil pH Probe (GPIO35) -> PG9 Gland 1 (Yellow)
      {
        color: '#f1c40f',
        pts: [
          [-0.22, 0.34, 1.08],
          [0.54, 0.12, 1.15],
          [1.46, 0.12, 0.74],
          [glandPh[0], 0.44, glandPh[2] + 0.08],
          glandPh,
        ],
      },
      // Relay Pump Power Conduit -> Electric Water Pump (Blue)
      {
        color: '#2d7dd2',
        pts: [
          glandPump,
          [glandPump[0], 0.38, glandPump[2] - 0.14],
          [1.45, 0.08, -0.68],
          [0.15, 0.06, -1.25],
          [-1.35, 0.06, -0.65],
          [-1.95, 0.22, 0.28],
        ],
      },
    ];

    for (const def of cableDefs) {
      const curve = new THREE.CatmullRomCurve3(def.pts.map((p) => new THREE.Vector3(...p)));
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, 0.019, 8, false),
        new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.5 })
      );
      mesh.castShadow = true;
      this.scene.add(mesh);
    }
  }

  _initPointerEvents() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._downPos = { x: 0, y: 0 };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this._downPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      dom.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
      if (dist > 6) return; // user dragged camera, not a click

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      if (hits.length > 0) {
        const key = hits[0].object.userData.componentKey;
        if (key && COMPONENT_INFO[key]) {
          this.focusComponent(key);
          if (this.onSelectComponent) this.onSelectComponent(key);
        }
      }
    });
  }

  setState(nextState) {
    this.currentState = { ...this.currentState, ...nextState };
  }

  setLcdLines(line0, line1) {
    this.lcdDisplay.render(line0, line1);
  }

  setDoorOpen(isOpen) {
    this.doorOpen = Boolean(isOpen);
  }

  setLabelsVisible(visible) {
    this.labelsVisible = Boolean(visible);
  }

  setCameraPreset(presetName) {
    const p = CAMERA_PRESETS[presetName];
    if (!p) return;
    if (typeof p.openDoor === 'boolean') {
      this.doorOpen = p.openDoor;
    }
    this._startCameraTween(new THREE.Vector3(...p.pos), new THREE.Vector3(...p.target));
  }

  focusComponent(key) {
    const info = COMPONENT_INFO[key];
    if (!info) return;
    if (typeof info.openDoor === 'boolean') {
      this.doorOpen = info.openDoor;
    }
    this._startCameraTween(new THREE.Vector3(...info.cam), new THREE.Vector3(...info.target));
  }

  _startCameraTween(endPos, endTarget) {
    if (this.reducedMotion) {
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.cameraTween = null;
      return;
    }
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      elapsed: 0,
      duration: 0.72,
    };
  }

  getProjectedLabels() {
    if (!this.labelsVisible) return [];
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();
    return this.labelAnchors.map(({ key, object }) => {
      object.getWorldPosition(v);
      v.project(this.camera);
      const visible = v.z < 1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.05 && v.y < 1.05;
      return {
        key,
        name: COMPONENT_INFO[key]?.nama || key,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible,
      };
    });
  }

  resize() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.85 ? 54 : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    this._rafId = requestAnimationFrame(this._animate);
    const nowMs = performance.now();
    const dt = Math.min((nowMs - this._lastFrameMs) / 1000, 0.05);
    this._lastFrameMs = nowMs;
    const elapsed = (nowMs - this._startMs) / 1000;
    const s = this.currentState;

    // 1. Camera smooth easing tween
    if (this.cameraTween) {
      this.cameraTween.elapsed += dt;
      const t = Math.min(1, this.cameraTween.elapsed / this.cameraTween.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, ease);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, ease);
      if (t >= 1) this.cameraTween = null;
    }

    // 2. Smoothly animate hinged transparent door
    const targetDoor = this.doorOpen ? -Math.PI * 0.62 : 0;
    this.doorAngle += (targetDoor - this.doorAngle) * Math.min(1, dt * 8);
    this.doorPivot.rotation.y = this.doorAngle;

    // 3. Soil moisture visual reactivity (dry light brown -> rich dark damp soil)
    const dampFactor = Math.max(0, Math.min(1, s.tanah / 100));
    const dryCol = new THREE.Color('#a4835c');
    const wetCol = new THREE.Color('#422c1b');
    this.topsoilMat.color.lerpColors(dryCol, wetCol, dampFactor);
    this.wetRingMat.opacity = 0.14 + dampFactor * 0.34 + (s.pompa ? 0.24 : 0);

    // 4. Gentle durian canopy wind sway
    if (!this.reducedMotion) {
      this.canopyGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.018;
      this.canopyGroup.rotation.x = Math.cos(elapsed * 0.65) * 0.012;
    }

    // 5. ESP32 onboard WiFi activity LED
    if (s.offline) {
      this.espWifiLedMat.emissiveIntensity = 0.02;
    } else {
      this.espWifiLedMat.emissiveIntensity = Math.floor(nowMs / 650) % 2 === 0 ? 1.4 : 0.2;
    }

    // 6. Pump indicators, impeller, pipe pulses & 3D water spray particles
    const pumpOn = Boolean(s.pompa);
    this.ledPompaMat.emissiveIntensity = pumpOn ? 2.1 : 0.08;
    this.ledPompaLight.intensity = pumpOn ? 1.15 : 0;
    this.relayLedMat.emissiveIntensity = pumpOn ? 1.9 : 0.05;
    this.pumpRingMat.emissiveIntensity = pumpOn ? 1.85 : 0.05;

    if (pumpOn && !this.reducedMotion) {
      this.pumpRotor.rotation.x += dt * 16;
      this.tankWater.position.y = 0.96 + Math.sin(elapsed * 3.5) * 0.008;
    }

    for (const pulse of this.pipePulses) {
      pulse.visible = pumpOn;
      if (pumpOn) {
        pulse.userData.phase = (pulse.userData.phase + dt * 0.55) % 1;
        this.pipeCurve.getPointAt(pulse.userData.phase, pulse.position);
      }
    }

    for (const d of this.droplets) {
      d.mesh.visible = pumpOn;
      if (!pumpOn) continue;
      d.life = (d.life + dt * d.speed) % 1;
      const t = d.life;
      const origin = d.nozzle.pos;
      const inward = d.nozzle.inward;
      // Parabolic water spray inward toward durian root zone
      const horiz = t * 0.44;
      const yArc = Math.sin(t * Math.PI) * 0.24 - t * t * 0.1;
      d.mesh.position.set(
        origin.x + inward.x * horiz + d.spread * t,
        Math.max(0.13, origin.y + yArc),
        origin.z + inward.z * horiz + d.spread * t
      );
      const scale = 0.75 + (1 - t) * 0.55;
      d.mesh.scale.setScalar(scale);
    }

    // 7. pH Alarm LED (steady red) + Buzzer 500ms ON/OFF expanding wave rings
    const phAlert = Boolean(s.ph_bermasalah);
    this.ledPhMat.emissiveIntensity = phAlert ? 2.2 : 0.08;
    this.ledPhLight.intensity = phAlert ? 1.2 : 0;

    const buzzerPulseOn = phAlert && Math.floor(nowMs / 500) % 2 === 0;
    for (const ring of this.buzzerRings) {
      ring.mesh.visible = phAlert;
      if (!phAlert) continue;
      const phase = ((nowMs / 500) + ring.offset) % 1;
      const sc = 0.8 + phase * 1.9;
      ring.mesh.scale.setScalar(sc);
      ring.mat.opacity = buzzerPulseOn ? (1 - phase) * 0.85 : (1 - phase) * 0.12;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
