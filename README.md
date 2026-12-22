# Model 3D Irigasi Durian IoT (Kelompok 3)

Visualisasi 3D interaktif berbasis Three.js untuk sistem **Irigasi Durian Adaptif (Fuzzy Sugeno 3x3 + Pemantauan pH + MQTT)** yang kompatibel langsung dengan prototipe Wokwi Kelompok 3.

## Cara Menjalankan
1. **Paling disarankan (untuk demo & Live MQTT)**: klik dua kali `buka-demo.bat` atau jalankan di terminal:
   ```powershell
   python -m http.server 8080
   ```
   Lalu buka `http://localhost:8080` di browser.
2. **Buka langsung offline**: bisa juga klik dua kali `index.html` (bundel JS sudah lokal tanpa ketergantungan CDN).

## Kompatibilitas Prototipe Wokwi
- Proyek Wokwi: https://wokwi.com/projects/483911036313418753
- Broker MQTT WebSocket: `ws://broker.hivemq.com:8000/mqtt` (otomatis memakai `wss://broker.hivemq.com:8884/mqtt` saat diakses lewat HTTPS / GitHub Pages)
- Topik data sensor: `iot-durian-k3-2027-a7f3/data`
- Topik perintah pompa: `iot-durian-k3-2027-a7f3/perintah` (`MANUAL_ON`, `MANUAL_OFF`, `OTOMATIS`)
- Semua pin & indikator mengikuti `diagram.json` dan `sketch.ino`:
  - ESP32 DevKitC v4 + Relay PNP (`GPIO26`) + LED biru pompa
  - LCD 16x2 I2C (`0x27`, `GPIO21`/`GPIO22`) dengan prioritas tampilan persis `sketch.ino`
  - DHT22 (`GPIO4`), Probe Kelembaban Tanah (`GPIO34`, kabel oranye), Probe pH Tanah (`GPIO35`, kabel kuning)
  - Peringatan pH (`< 5,5` atau `> 6,5`): LED merah (`GPIO25`) + buzzer putus-putus 500 ms (`GPIO33`)

## Build Ulang Bundel (jika mengubah kode di `src/`)
```powershell
npm run build
```
