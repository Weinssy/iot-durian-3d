/**
 * Synthesizer Web Audio API opsional untuk buzzer aktif GPIO33
 * dengan pola persis 500 ms bunyi / 500 ms diam saat pH bermasalah.
 */
export class BuzzerAudio {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.osc = null;
    this.gain = null;
    this.isBeeping = false;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      this._ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } else {
      this._setBeep(false);
    }
  }

  update(phBermasalah, nowMs) {
    if (!this.enabled || !phBermasalah) {
      this._setBeep(false);
      return;
    }
    const pulseOn = Math.floor(nowMs / 500) % 2 === 0;
    this._setBeep(pulseOn);
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(this.ctx.destination);

    this.osc = this.ctx.createOscillator();
    this.osc.type = 'square';
    this.osc.frequency.value = 2350;
    this.osc.connect(this.gain);
    this.osc.start();
  }

  _setBeep(on) {
    if (this.isBeeping === on) return;
    this.isBeeping = on;
    if (!this.ctx || !this.gain) return;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(on ? 0.035 : 0.0, now, 0.01);
  }
}
