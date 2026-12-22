import * as THREE from 'three';

/**
 * Renderer HD44780 LCD 16x2 I2C (0x27) berbasis CanvasTexture.
 */
export class Lcd16x2Display {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 176;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    this.lastLine0 = '';
    this.lastLine1 = '';
    this.render('Irigasi Durian  ', 'Kelompok 3      ');
  }

  render(line0, line1) {
    if (line0 === this.lastLine0 && line1 === this.lastLine1) return;
    this.lastLine0 = line0;
    this.lastLine1 = line1;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Backlight hijau-kuning khas LCD 16x2
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#7eb936');
    grad.addColorStop(0.5, '#8bc83c');
    grad.addColorStop(1, '#71aa2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Inner bezel vignette
    ctx.strokeStyle = 'rgba(20, 42, 10, 0.35)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    // 16x2 character cell boxes
    const padX = 24;
    const padY = 24;
    const gapX = 4;
    const gapY = 14;
    const cellW = (w - padX * 2 - gapX * 15) / 16;
    const cellH = (h - padY * 2 - gapY) / 2;

    const rows = [line0.padEnd(16, ' '), line1.padEnd(16, ' ')];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 34px "Consolas", "Courier New", monospace';

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 16; c++) {
        const x = padX + c * (cellW + gapX);
        const y = padY + r * (cellH + gapY);

        // Faint LCD pixel cell shadow
        ctx.fillStyle = 'rgba(24, 54, 12, 0.09)';
        ctx.fillRect(x, y, cellW, cellH);

        const ch = rows[r][c] || ' ';
        if (ch !== ' ') {
          // Slight drop shadow on LCD glass
          ctx.fillStyle = 'rgba(20, 42, 10, 0.18)';
          ctx.fillText(ch, x + cellW / 2 + 1.2, y + cellH / 2 + 2.5);

          ctx.fillStyle = '#132a08';
          ctx.fillText(ch, x + cellW / 2, y + cellH / 2 + 1);
        }
      }
    }

    // Subtle glass reflection diagonal
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    this.texture.needsUpdate = true;
  }
}
