export const telegramUrl = 'https://t.me/wr0ngn4m3';

// QR matrix generated from telegramUrl with Segno, without the quiet zone.
const matrix = `1111111011001110001111111
1000001011011000001000001
1011101010111110001011101
1011101001110101101011101
1011101010100110101011101
1000001001110110101000001
1111111010101010101111111
0000000001110110000000000
1001111111000001010010111
0111000111000001100011110
1001011011111001000011001
1001110000001001110101111
1110111101001001001000001
1010000001000011100010010
1100101000111111010011111
1010010010110001011101101
1011011010100111111110110
0000000010111011100010110
1111111011010010101010001
1000001011101101100010000
1011101011001101111110011
1011101011100011011000011
1011101000101010110011111
1000001001000000001110111
1111111011101111101001001`.split('\n');

const quietZone = 4;
const cell = 8;
const size = (matrix.length + quietZone * 2) * cell;
const glyphs = '#@%xO';
const glyphSize = 6.05;
const offsets = [[-2, -2], [2, -2], [-2, 2], [2, 2]];
const qrGlyphs = [];
const ink = '#fff';

for (let row = 0; row < matrix.length; row++) {
  for (let column = 0; column < matrix[row].length; column++) {
    if (matrix[row][column] !== '1') continue;
    const x = (column + quietZone + .5) * cell;
    const y = (row + quietZone + .5) * cell;
    offsets.forEach(([dx, dy], corner) => {
      const glyph = glyphs[(column + row * 3 + corner * 2) % glyphs.length];
      qrGlyphs.push([x + dx, y + dy, glyph]);
    });
  }
}

function setGlyphStyle(context, fontSize, ink) {
  context.fillStyle = ink;
  context.font = `700 ${fontSize}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
}

export function animateContactQr(canvas, dialog, reducedMotion) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const ratio = Math.min(Math.max(devicePixelRatio || 1, 1), 2);
  canvas.width = canvas.height = Math.round(size * ratio);
  context.scale(canvas.width / size, canvas.height / size);
  if (matchMedia('(max-width: 640px)').matches) {
    // Fit bold ASCII glyphs into the existing grid, leaving the background transparent.
    const stamp = document.createElement('canvas');
    const stampSize = 32;
    const denseGlyphs = '#@';
    stamp.width = stampSize * denseGlyphs.length;
    stamp.height = stampSize;
    const brush = stamp.getContext('2d');
    for (const [index, glyph] of [...denseGlyphs].entries()) {
      brush.font = '900 24px monospace';
      brush.fillStyle = brush.strokeStyle = ink;
      brush.lineWidth = 4.5;
      const metrics = brush.measureText(glyph);
      const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
      const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      brush.save();
      brush.beginPath();
      brush.rect(index * stampSize, 0, stampSize, stampSize);
      brush.clip();
      brush.translate(index * stampSize, 0);
      brush.scale(stampSize / width, stampSize / height);
      brush.strokeText(glyph, metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxAscent);
      brush.fillText(glyph, metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxAscent);
      brush.restore();
    }
    const tile = cell / 2;
    for (const [index, [x, y]] of qrGlyphs.entries()) {
      const glyphIndex = (index + Math.floor(index / offsets.length)) % denseGlyphs.length;
      context.drawImage(stamp, glyphIndex * stampSize, 0, stampSize, stampSize,
        x - tile / 2, y - tile / 2, tile, tile);
    }
  } else {
    setGlyphStyle(context, glyphSize, ink);
    context.strokeStyle = ink;
    context.lineWidth = .55;
    for (const [x, y, glyph] of qrGlyphs) {
      context.strokeText(glyph, x, y, cell / 2);
      context.fillText(glyph, x, y, cell / 2);
    }
  }
  if (reducedMotion) return;

  const flight = document.createElement('canvas');
  flight.className = 'contact-qr-flight';
  flight.setAttribute('aria-hidden', 'true');
  const brush = flight.getContext('2d');
  if (!brush) return;
  document.body.append(flight);
  canvas.style.opacity = '0';
  const particles = qrGlyphs.map(([x, y, glyph], index) => {
    const alongEdge = Math.random() * 1.16 - .08;
    const beyondEdge = .025 + Math.random() * .16;
    const origins = [[alongEdge, -beyondEdge], [1 + beyondEdge, alongEdge],
      [alongEdge, 1 + beyondEdge], [-beyondEdge, alongEdge]];
    const [fromX, fromY] = origins[index % origins.length];
    return [x, y, fromX, fromY, Math.random() * .26, glyph];
  });
  const start = performance.now();
  function draw(now) {
    const progress = Math.min(1, (now - start) / 780);
    if (dialog.hidden || !canvas.isConnected || progress === 1) {
      flight.remove();
      canvas.style.opacity = '';
      return;
    }
    const width = innerWidth, height = innerHeight;
    if (flight.width !== width || flight.height !== height) {
      flight.width = width;
      flight.height = height;
    }
    brush.clearRect(0, 0, width, height);
    const rect = canvas.getBoundingClientRect();
    const scale = rect.width / size;
    setGlyphStyle(brush, glyphSize * scale, ink);
    for (const [x, y, fromX, fromY, delay, glyph] of particles) {
      const t = Math.max(0, (progress - delay) / (1 - delay));
      const remaining = (1 - t) ** 3;
      const targetX = rect.left + x * scale;
      const targetY = rect.top + y * scale;
      const currentX = targetX + (fromX * width - targetX) * remaining;
      const currentY = targetY + (fromY * height - targetY) * remaining;
      brush.globalAlpha = Math.min(1, t * 6);
      brush.fillText(glyph, currentX, currentY, cell / 2 * scale);
    }
    requestAnimationFrame(draw);
  }
  draw(start);
}
