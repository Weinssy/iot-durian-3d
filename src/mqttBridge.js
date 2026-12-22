import mqtt from 'mqtt';

export const MQTT_CONFIG = {
  brokerWsUrl: 'ws://broker.hivemq.com:8000/mqtt',
  brokerWssUrl: 'wss://broker.hivemq.com:8884/mqtt',
  topicData: 'iot-durian-k3-2027-a7f3/data',
  topicCommand: 'iot-durian-k3-2027-a7f3/perintah',
  wokwiUrl: 'https://wokwi.com/projects/483911036313418753',
};

export function getActiveBrokerUrl() {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return MQTT_CONFIG.brokerWssUrl;
  }
  return MQTT_CONFIG.brokerWsUrl;
}

export class MqttBridge {
  constructor({ onStatus, onData, onError }) {
    this.onStatus = onStatus;
    this.onData = onData;
    this.onError = onError;
    this.client = null;
    this.connected = false;
    this.lastMessageAt = 0;
  }

  connect(overrideUrl) {
    this.disconnect();

    const brokerUrl = overrideUrl || getActiveBrokerUrl();
    const clientId = 'model3d-durian-' + Math.random().toString(16).slice(2, 8);
    this.onStatus('connecting', 'Menghubungkan ke broker HiveMQ...');

    try {
      this.client = mqtt.connect(brokerUrl, {
        clientId,
        reconnectPeriod: 5000,
        connectTimeout: 10000,
      });
    } catch (err) {
      this.onStatus('error', 'Gagal memulai koneksi MQTT');
      if (this.onError) this.onError(err);
      return;
    }

    this.client.on('connect', () => {
      this.connected = true;
      this.onStatus('waiting', 'Tersambung ke broker, menunggu data ESP32');
      this.client.subscribe(MQTT_CONFIG.topicData, (err) => {
        if (err && this.onError) this.onError(err);
      });
    });

    this.client.on('message', (_topic, payload) => {
      let data;
      try {
        data = JSON.parse(payload.toString());
      } catch {
        return;
      }
      if (typeof data.tanah !== 'number' || typeof data.ph !== 'number') return;

      this.lastMessageAt = Date.now();
      const jam = new Date().toLocaleTimeString('id-ID');
      this.onStatus('live', `ESP32 hidup (${jam})`);
      if (this.onData) this.onData(data);
    });

    this.client.on('reconnect', () => {
      this.connected = false;
      this.onStatus('connecting', 'Menyambung ulang ke broker HiveMQ...');
    });

    this.client.on('close', () => {
      this.connected = false;
      if (this.client) {
        this.onStatus('offline', 'Koneksi broker terputus');
      }
    });

    this.client.on('error', (err) => {
      this.connected = false;
      this.onStatus('error', 'Gangguan koneksi broker HiveMQ');
      if (this.onError) this.onError(err);
    });
  }

  sendCommand(command) {
    const allowed = ['MANUAL_ON', 'MANUAL_OFF', 'OTOMATIS'];
    if (!allowed.includes(command)) return false;
    if (!this.client || !this.connected) return false;
    this.client.publish(MQTT_CONFIG.topicCommand, command);
    return true;
  }

  disconnect() {
    if (this.client) {
      const prev = this.client;
      this.client = null;
      this.connected = false;
      try {
        prev.end(true);
      } catch {
        // ignore close errors
      }
    }
  }
}
