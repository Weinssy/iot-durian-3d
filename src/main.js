import {
  ATURAN_SUGENO,
  DURASI_MINIMUM,
  JEDA_SETELAH_SIRAM_MS,
  LABEL_SUHU,
  LABEL_TANAH,
  formatLcdLines,
  hitungFuzzySugeno,
  isPhBermasalah,
  pesanPeringatanPh,
} from './fuzzy.js';
import { MQTT_CONFIG, MqttBridge, getActiveBrokerUrl } from './mqttBridge.js';
import { BuzzerAudio } from './buzzerAudio.js';
import { COMPONENT_INFO, DurianIotScene } from './scene3d.js';

const PRESETS = {
  ideal: {
    tanah: 70,
    suhu: 29.0,
    lembab_udara: 70,
    ph: 6.0,
    offline: false,
    note: 'Tanah 70%, suhu 29 C -> fuzzy 2,72 dtk (< 3,5 dtk), pompa tetap mati.',
  },
  kering: {
    tanah: 35,
    suhu: 29.0,
    lembab_udara: 68,
    ph: 6.0,
    offline: false,
    note: 'Skenario uji Wokwi: tanah 35%, suhu 29 C -> fuzzy 12,00 dtk, pompa aktif.',
  },
  keringPanas: {
    tanah: 35,
    suhu: 35.0,
    lembab_udara: 55,
    ph: 6.0,
    offline: false,
    note: 'Tanah 35%, suhu 35 C -> fuzzy maksimum 16,00 dtk.',
  },
  siramSingkat: {
    tanah: 62,
    suhu: 29.0,
    lembab_udara: 70,
    ph: 6.1,
    offline: false,
    note: 'Tanah 62%, suhu 29 C -> fuzzy 4,00 dtk (>= 3,5 dtk), siram singkat.',
  },
  phAsam: {
    tanah: 70,
    suhu: 29.0,
    lembab_udara: 70,
    ph: 4.5,
    offline: false,
    note: 'pH 4,50 di bawah 5,5 -> LED merah tetap nyala & buzzer berbunyi tiap 500 ms.',
  },
  offlineLokal: {
    tanah: 35,
    suhu: 29.0,
    lembab_udara: 70,
    ph: 6.0,
    offline: true,
    note: 'Jaringan putus: LCD bergantian OFFLINE-lokal OK, kontrol fuzzy lokal tetap berjalan.',
  },
};

const $ = (id) => document.getElementById(id);

const appState = {
  source: 'simulasi', // 'simulasi' | 'mqtt'
  mqttStatus: 'idle',
  mqttMessage: 'Mode simulasi lokal aktif',

  // Data telemetry (persis 8 field JSON sketch.ino + internal timing)
  tanah: 70.0,
  suhu: 29.0,
  lembab_udara: 70.0,
  ph: 6.0,
  fuzzy_detik: 2.72,
  pompa: false,
  mode: 'otomatis', // 'otomatis' | 'manual'
  ph_bermasalah: false,

  // Timing state
  offline: false,
  pompaBerhentiPada: 0,
  jedaResapSampai: 0,
  sisaSiramDetik: 0,
  sisaResapDetik: 0,

  selectedComponent: null,
};

const buzzer = new BuzzerAudio();
const scene = new DurianIotScene($('viewport3d'), {
  onSelectComponent: (key) => showInspector(key),
});

const mqttBridge = new MqttBridge({
  onStatus: (status, message) => {
    appState.mqttStatus = status;
    appState.mqttMessage = message;
    if (appState.source === 'mqtt') {
      appState.offline = status === 'offline' || status === 'error' || status === 'blocked';
    }
    updateConnectionBanner();
  },
  onData: (d) => {
    if (appState.source !== 'mqtt') return;
    const prevPompa = appState.pompa;
    appState.tanah = Number(d.tanah);
    appState.suhu = Number(d.suhu);
    appState.lembab_udara = Number(d.lembab_udara);
    appState.ph = Number(d.ph);
    appState.fuzzy_detik = Number(d.fuzzy_detik);
    appState.pompa = Boolean(d.pompa);
    appState.mode = d.mode === 'manual' ? 'manual' : 'otomatis';
    appState.ph_bermasalah = Boolean(d.ph_bermasalah);
    appState.offline = false;

    // Perkiraan countdown LCD saat pompa otomatis baru mulai menyala dari MQTT
    const now = performance.now();
    if (!prevPompa && appState.pompa && appState.mode === 'otomatis') {
      appState.pompaBerhentiPada = now + Math.max(1, appState.fuzzy_detik) * 1000;
    } else if (!appState.pompa) {
      appState.pompaBerhentiPada = 0;
    }

    syncUiFromState();
  },
  onError: () => {},
});

// Build floating 3D label elements
const labelLayer = $('labelLayer');
const labelNodes = new Map();
for (const key of Object.keys(COMPONENT_INFO)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pin-label';
  btn.textContent = COMPONENT_INFO[key].nama.split(' (')[0];
  btn.addEventListener('click', () => {
    scene.focusComponent(key);
    showInspector(key);
  });
  labelLayer.appendChild(btn);
  labelNodes.set(key, btn);
}

// Build Fuzzy 3x3 matrix DOM cells
const fuzzyCells = [];
function buildFuzzyMatrix() {
  const tbody = $('fuzzyMatrixBody');
  tbody.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.innerHTML = `${LABEL_TANAH[i]} <span class="mu-val" id="muTanah-${i}">0.00</span>`;
    tr.appendChild(th);

    fuzzyCells[i] = [];
    for (let j = 0; j < 3; j++) {
      const td = document.createElement('td');
      td.innerHTML = `<span class="rule-out">${ATURAN_SUGENO[i][j]}s</span><span class="rule-alpha">0.00</span>`;
      tr.appendChild(td);
      fuzzyCells[i][j] = td;
    }
    tbody.appendChild(tr);
  }
}
buildFuzzyMatrix();

function evaluateLocalFuzzy(forceImmediate = false) {
  const fuzzy = hitungFuzzySugeno(appState.tanah, appState.suhu);
  appState.fuzzy_detik = Number(fuzzy.durasi.toFixed(2));
  appState.ph_bermasalah = isPhBermasalah(appState.ph);

  const now = performance.now();
  if (appState.mode === 'otomatis') {
    if (forceImmediate) {
      appState.jedaResapSampai = 0;
      if (appState.fuzzy_detik >= DURASI_MINIMUM) {
        appState.pompa = true;
        appState.pompaBerhentiPada = now + appState.fuzzy_detik * 1000;
      } else {
        appState.pompa = false;
        appState.pompaBerhentiPada = 0;
      }
    } else if (!appState.pompa && now >= appState.jedaResapSampai) {
      if (appState.fuzzy_detik >= DURASI_MINIMUM) {
        appState.pompa = true;
        appState.pompaBerhentiPada = now + appState.fuzzy_detik * 1000;
      }
    }
  }
}

function updateConnectionBanner() {
  const el = $('connStatus');
  el.className = 'conn-pill';
  if (appState.source === 'simulasi') {
    el.classList.add(appState.offline ? 'is-warn' : 'is-sim');
    el.textContent = appState.offline ? 'Simulasi offline (lokal aktif)' : 'Simulasi lokal (Sugeno 3x3)';
  } else {
    if (appState.mqttStatus === 'live') el.classList.add('is-live');
    else if (appState.mqttStatus === 'waiting' || appState.mqttStatus === 'connecting') el.classList.add('is-wait');
    else el.classList.add('is-warn');
    el.textContent = appState.mqttMessage;
  }
}

function syncUiFromState() {
  // Readouts
  $('valTanah').textContent = `${appState.tanah.toFixed(0)}%`;
  $('valSuhu').textContent = `${appState.suhu.toFixed(1)} °C`;
  $('valLembab').textContent = `${appState.lembab_udara.toFixed(0)}%`;
  $('valPh').textContent = appState.ph.toFixed(2);
  $('valFuzzy').textContent = `${appState.fuzzy_detik.toFixed(2)} dtk`;

  // Soil bar indicator
  $('soilBarFill').style.width = `${Math.max(0, Math.min(100, appState.tanah))}%`;

  // Pump state
  const pumpBadge = $('valPompa');
  pumpBadge.textContent = appState.pompa ? 'JALAN' : 'Mati';
  pumpBadge.classList.toggle('is-on', appState.pompa);

  let pumpSub = `Mode ${appState.mode}`;
  if (appState.pompa && appState.mode === 'otomatis' && appState.sisaSiramDetik > 0) {
    pumpSub = `Otomatis, sisa ${Math.ceil(appState.sisaSiramDetik)} dtk`;
  } else if (!appState.pompa && appState.mode === 'otomatis' && appState.sisaResapDetik > 0) {
    pumpSub = `Jeda resap ${Math.ceil(appState.sisaResapDetik)} dtk`;
  } else if (appState.mode === 'manual') {
    pumpSub = appState.pompa ? 'Manual aktif terus' : 'Manual mati (fuzzy diabaikan)';
  }
  $('valPompaSub').textContent = pumpSub;

  // pH warning banner
  const phAlertBox = $('phAlertBox');
  const phMsg = pesanPeringatanPh(appState.ph);
  if (appState.ph_bermasalah && phMsg) {
    phAlertBox.hidden = false;
    phAlertBox.textContent = phMsg;
  } else {
    phAlertBox.hidden = true;
  }

  // Pump mode buttons active state
  $('btnManualOn').classList.toggle('is-active', appState.mode === 'manual' && appState.pompa);
  $('btnManualOff').classList.toggle('is-active', appState.mode === 'manual' && !appState.pompa);
  $('btnAuto').classList.toggle('is-active', appState.mode === 'otomatis');

  // Update sliders to reflect current values cleanly
  $('sliderTanah').value = String(Math.round(appState.tanah));
  $('sliderSuhu').value = appState.suhu.toFixed(1);
  $('sliderLembab').value = String(Math.round(appState.lembab_udara));
  $('sliderPh').value = appState.ph.toFixed(2);
  $('outTanah').textContent = `${Math.round(appState.tanah)}%`;
  $('outSuhu').textContent = `${appState.suhu.toFixed(1)} °C`;
  $('outLembab').textContent = `${Math.round(appState.lembab_udara)}%`;
  $('outPh').textContent = appState.ph.toFixed(2);

  // Update live Fuzzy Sugeno 3x3 table
  const fuzzy = hitungFuzzySugeno(appState.tanah, appState.suhu);
  for (let i = 0; i < 3; i++) {
    const tEl = $(`muTanah-${i}`);
    if (tEl) tEl.textContent = fuzzy.muTanah[i].toFixed(2);
    const sEl = $(`muSuhu-${i}`);
    if (sEl) sEl.textContent = fuzzy.muSuhu[i].toFixed(2);
    for (let j = 0; j < 3; j++) {
      const alfa = fuzzy.matriksAlfa[i][j];
      const cell = fuzzyCells[i][j];
      cell.querySelector('.rule-alpha').textContent = alfa.toFixed(2);
      cell.classList.toggle('is-firing', alfa > 0);
      cell.style.setProperty('--alpha', alfa.toFixed(2));
    }
  }
  const thresholdNote = fuzzy.durasi >= DURASI_MINIMUM
    ? `>= ${DURASI_MINIMUM} dtk (pompa menyala)`
    : `< ${DURASI_MINIMUM} dtk (belum perlu siram)`;
  $('fuzzySummary').textContent = `Hasil: ${fuzzy.durasi.toFixed(2)} dtk, ${thresholdNote}`;

  // Update component inspector live reading if open
  if (appState.selectedComponent) {
    renderInspectorLiveValue(appState.selectedComponent);
  }
}

function showInspector(key) {
  const info = COMPONENT_INFO[key];
  if (!info) return;
  appState.selectedComponent = key;
  $('inspectorTitle').textContent = info.nama;
  $('inspectorPin').textContent = info.pin;
  $('inspectorDesc').textContent = info.peran;
  renderInspectorLiveValue(key);
  $('inspectorCard').hidden = false;
  $('chkDoor').checked = scene.doorOpen;
}

function renderInspectorLiveValue(key) {
  const el = $('inspectorLive');
  if (key === 'probeTanah') el.textContent = `Terbaca sekarang: ${appState.tanah.toFixed(1)}% (ideal 60-80%)`;
  else if (key === 'probePh') el.textContent = `Terbaca sekarang: pH ${appState.ph.toFixed(2)} (${appState.ph_bermasalah ? 'DI LUAR IDEAL' : 'ideal 5,5-6,5'})`;
  else if (key === 'dht22') el.textContent = `Terbaca sekarang: ${appState.suhu.toFixed(1)} °C, RH ${appState.lembab_udara.toFixed(0)}%`;
  else if (key === 'relay' || key === 'ledPompa' || key === 'pompaTank') {
    el.textContent = `Status sekarang: ${appState.pompa ? 'AKTIF (menyiram)' : 'Mati'} · mode ${appState.mode}`;
  } else if (key === 'alarmPh') {
    el.textContent = appState.ph_bermasalah ? 'ALARM AKTIF: LED merah nyala + buzzer 500 ms' : 'Normal (pH dalam rentang 5,5-6,5)';
  } else if (key === 'lcd') {
    const [l0, l1] = formatLcdLines(appState, performance.now());
    el.textContent = `LCD: "${l0.trim()}" / "${l1.trim()}"`;
  } else if (key === 'esp32') {
    el.textContent = `Fuzzy: ${appState.fuzzy_detik.toFixed(2)} dtk · ${appState.offline ? 'Offline lokal aktif' : 'Online MQTT'}`;
  } else {
    el.textContent = `Kondisi lahan: Tanah ${appState.tanah.toFixed(0)}%, Suhu ${appState.suhu.toFixed(1)} °C, pH ${appState.ph.toFixed(2)}`;
  }
}

// --- EVENT WIRING ---

// Source mode segmented toggle (Simulasi Lokal vs Live Wokwi MQTT)
document.querySelectorAll('[data-source]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.source;
    if (next === appState.source) return;
    appState.source = next;

    document.querySelectorAll('[data-source]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.source === next);
      b.setAttribute('aria-pressed', String(b.dataset.source === next));
    });

    $('simControls').hidden = next !== 'simulasi';
    $('mqttInfoBox').hidden = next !== 'mqtt';

    if (next === 'mqtt') {
      appState.offline = false;
      $('mqttBrokerUrl').textContent = getActiveBrokerUrl();
      mqttBridge.connect();
    } else {
      mqttBridge.disconnect();
      appState.offline = $('chkSimOffline').checked;
      evaluateLocalFuzzy(false);
    }
    updateConnectionBanner();
    syncUiFromState();
  });
});

// Camera presets
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cam = btn.dataset.cam;
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.cam === cam);
    });
    scene.setCameraPreset(cam);
    $('chkDoor').checked = scene.doorOpen;
  });
});

// Local simulation sliders
function handleSliderInput() {
  if (appState.source !== 'simulasi') return;
  appState.tanah = Number($('sliderTanah').value);
  appState.suhu = Number($('sliderSuhu').value);
  appState.lembab_udara = Number($('sliderLembab').value);
  appState.ph = Number($('sliderPh').value);
  $('scenarioSelect').value = 'custom';
  $('scenarioNote').textContent = 'Nilai sensor diatur manual lewat slider simulasi.';
  evaluateLocalFuzzy(true);
  syncUiFromState();
}

['sliderTanah', 'sliderSuhu', 'sliderLembab', 'sliderPh'].forEach((id) => {
  $(id).addEventListener('input', handleSliderInput);
});

$('chkSimOffline').addEventListener('change', (e) => {
  if (appState.source !== 'simulasi') return;
  appState.offline = e.target.checked;
  updateConnectionBanner();
  syncUiFromState();
});

// Preset scenario selector
$('scenarioSelect').addEventListener('change', (e) => {
  const preset = PRESETS[e.target.value];
  if (!preset) return;
  appState.tanah = preset.tanah;
  appState.suhu = preset.suhu;
  appState.lembab_udara = preset.lembab_udara;
  appState.ph = preset.ph;
  appState.offline = preset.offline;
  appState.mode = 'otomatis';
  $('chkSimOffline').checked = preset.offline;
  $('scenarioNote').textContent = preset.note;
  evaluateLocalFuzzy(true);
  updateConnectionBanner();
  syncUiFromState();
});

// Pump actuator commands (works in both Simulasi & Live MQTT!)
function dispatchPumpCommand(cmd) {
  if (appState.source === 'mqtt') {
    const ok = mqttBridge.sendCommand(cmd);
    $('cmdFeedback').textContent = ok
      ? `Perintah "${cmd}" dikirim ke ${MQTT_CONFIG.topicCommand}.`
      : 'Broker belum tersambung, perintah belum terkirim.';
    return;
  }

  const now = performance.now();
  if (cmd === 'MANUAL_ON') {
    appState.mode = 'manual';
    appState.pompa = true;
    appState.pompaBerhentiPada = 0;
  } else if (cmd === 'MANUAL_OFF') {
    appState.mode = 'manual';
    appState.pompa = false;
    appState.pompaBerhentiPada = 0;
  } else if (cmd === 'OTOMATIS') {
    appState.mode = 'otomatis';
    appState.pompa = false;
    appState.pompaBerhentiPada = 0;
    appState.jedaResapSampai = 0;
    evaluateLocalFuzzy(true);
  }
  $('cmdFeedback').textContent = `Simulasi lokal menjalankan "${cmd}" (${new Date().toLocaleTimeString('id-ID')}).`;
  syncUiFromState();
  // Ensure fresh cycle evaluation timestamp
  if (now < 0) return;
}

$('btnManualOn').addEventListener('click', () => dispatchPumpCommand('MANUAL_ON'));
$('btnManualOff').addEventListener('click', () => dispatchPumpCommand('MANUAL_OFF'));
$('btnAuto').addEventListener('click', () => dispatchPumpCommand('OTOMATIS'));

$('btnReconnectMqtt').addEventListener('click', () => {
  if (appState.source === 'mqtt') mqttBridge.connect();
});

// 3D visual toggles
$('chkDoor').addEventListener('change', (e) => {
  scene.setDoorOpen(e.target.checked);
});

$('chkLabels').addEventListener('change', (e) => {
  scene.setLabelsVisible(e.target.checked);
  labelLayer.hidden = !e.target.checked;
});

$('chkAudio').addEventListener('change', (e) => {
  buzzer.setEnabled(e.target.checked);
});

$('btnCloseInspector').addEventListener('click', () => {
  appState.selectedComponent = null;
  $('inspectorCard').hidden = true;
});

// Drawer collapse toggle (desktop & mobile)
const drawer = $('controlDrawer');
const drawerToggle = $('btnToggleDrawer');
drawerToggle.addEventListener('click', () => {
  const collapsed = drawer.classList.toggle('is-collapsed');
  drawerToggle.textContent = collapsed ? 'Buka kontrol' : 'Tutup kontrol';
  drawerToggle.setAttribute('aria-expanded', String(!collapsed));
});

// Auto-collapse drawer on small mobile screens initially so 3D diorama opens cleanly
if (window.innerWidth < 768) {
  drawer.classList.add('is-collapsed');
  drawerToggle.textContent = 'Buka kontrol';
  drawerToggle.setAttribute('aria-expanded', 'false');
}

// --- MAIN REALTIME SIMULATION & RENDER TICK ---
let lastUiSync = 0;
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now();

  if (appState.source === 'simulasi') {
    if (appState.mode === 'otomatis' && appState.pompa) {
      const rem = (appState.pompaBerhentiPada - now) / 1000;
      if (rem <= 0) {
        appState.pompa = false;
        appState.sisaSiramDetik = 0;
        appState.jedaResapSampai = now + JEDA_SETELAH_SIRAM_MS;
      } else {
        appState.sisaSiramDetik = rem;
      }
    } else {
      appState.sisaSiramDetik = 0;
    }

    if (!appState.pompa && appState.jedaResapSampai > now) {
      appState.sisaResapDetik = (appState.jedaResapSampai - now) / 1000;
    } else if (!appState.pompa && appState.jedaResapSampai > 0 && now >= appState.jedaResapSampai) {
      appState.jedaResapSampai = 0;
      appState.sisaResapDetik = 0;
      // Evaluasi ulang setelah jeda resap 10 detik selesai
      evaluateLocalFuzzy(false);
    } else {
      appState.sisaResapDetik = 0;
    }
  } else {
    if (appState.pompa && appState.mode === 'otomatis' && appState.pompaBerhentiPada > now) {
      appState.sisaSiramDetik = (appState.pompaBerhentiPada - now) / 1000;
    } else {
      appState.sisaSiramDetik = 0;
    }
    appState.sisaResapDetik = 0;
  }

  // Update 3D scene state & LCD 16x2 canvas texture
  scene.setState(appState);
  const [line0, line1] = formatLcdLines(appState, now);
  scene.setLcdLines(line0, line1);

  // Update LCD mini readout in drawer
  $('lcdLine0').textContent = line0;
  $('lcdLine1').textContent = line1;

  // Update optional buzzer Web Audio pulse (500ms ON / 500ms OFF)
  buzzer.update(appState.ph_bermasalah, now);

  // Update floating 3D HTML labels if enabled
  if (scene.labelsVisible) {
    const projected = scene.getProjectedLabels();
    for (const item of projected) {
      const node = labelNodes.get(item.key);
      if (!node) continue;
      if (!item.visible) {
        node.style.opacity = '0';
        node.style.pointerEvents = 'none';
      } else {
        node.style.opacity = '1';
        node.style.pointerEvents = 'auto';
        node.style.transform = `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -100%)`;
      }
    }
  }

  // Throttle lightweight DOM countdown text updates (5 Hz)
  if (now - lastUiSync > 200) {
    lastUiSync = now;
    syncUiFromState();
  }
}

// Initial boot state
evaluateLocalFuzzy(false);
updateConnectionBanner();
syncUiFromState();
requestAnimationFrame(tick);
