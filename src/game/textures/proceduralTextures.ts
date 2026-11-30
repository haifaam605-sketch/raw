import * as THREE from 'three';

export interface DamascusTextureSet {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  ablaqMap: THREE.CanvasTexture;
  ablaqBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodLatticeMap: THREE.CanvasTexture;
  fabricStripeMap: THREE.CanvasTexture;
  carpetMap: THREE.CanvasTexture;
  dispose(): void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random so textures look consistent across sessions
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createDamascusTextures(maxAnisotropy: number): DamascusTextureSet {
  const rand = seededRand(1946);

  // 1. Cobblestone paving (dark Damascus basalt + warm limestone blocks)
  const [cobbleC, cobbleCtx] = makeCanvas(512, 512);
  const [cobbleBumpC, cobbleBumpCtx] = makeCanvas(512, 512);

  cobbleCtx.fillStyle = '#2d2824';
  cobbleCtx.fillRect(0, 0, 512, 512);
  cobbleBumpCtx.fillStyle = '#202020';
  cobbleBumpCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      const isBasalt = rand() > 0.35;
      const baseLum = isBasalt ? 42 + rand() * 24 : 96 + rand() * 28;
      const warmShift = isBasalt ? 4 : 16;

      cobbleCtx.fillStyle = `rgb(${Math.round(baseLum + warmShift)}, ${Math.round(
        baseLum + warmShift * 0.6,
      )}, ${Math.round(baseLum)})`;
      cobbleCtx.beginPath();
      cobbleCtx.roundRect(x, y, w, h, 7);
      cobbleCtx.fill();

      // Subtle stone wear highlight
      cobbleCtx.strokeStyle = 'rgba(255, 240, 215, 0.09)';
      cobbleCtx.lineWidth = 2;
      cobbleCtx.strokeRect(x + 2, y + 2, w - 4, h - 4);

      // Bump height
      const bVal = Math.round(165 + rand() * 70);
      cobbleBumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      cobbleBumpCtx.beginPath();
      cobbleBumpCtx.roundRect(x, y, w, h, 7);
      cobbleBumpCtx.fill();
    }
  }

  // Fine grit speckle
  for (let i = 0; i < 1800; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const alpha = 0.04 + rand() * 0.08;
    cobbleCtx.fillStyle = rand() > 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(235,215,185,${alpha})`;
    cobbleCtx.fillRect(px, py, 2, 2);
  }

  const cobbleMap = configureTexture(new THREE.CanvasTexture(cobbleC), true, 12, 12, maxAnisotropy);
  const cobbleBump = configureTexture(
    new THREE.CanvasTexture(cobbleBumpC),
    false,
    12,
    12,
    maxAnisotropy,
  );

  // 2. Ablaq Stone Masonry (Signature Old Damascus alternating limestone & basalt courses)
  const [ablaqC, ablaqCtx] = makeCanvas(512, 512);
  const [ablaqBumpC, ablaqBumpCtx] = makeCanvas(512, 512);

  ablaqCtx.fillStyle = '#5c5349';
  ablaqCtx.fillRect(0, 0, 512, 512);
  ablaqBumpCtx.fillStyle = '#303030';
  ablaqBumpCtx.fillRect(0, 0, 512, 512);

  const courseCount = 8;
  const courseH = 512 / courseCount;
  for (let r = 0; r < courseCount; r++) {
    const isLight = r % 2 === 0;
    const blockCount = 4;
    const bw = 512 / blockCount;
    const offset = (r % 2) * (bw * 0.5);

    for (let c = -1; c <= blockCount; c++) {
      const bx = c * bw + offset + 2;
      const by = r * courseH + 2;
      const w = bw - 4;
      const h = courseH - 4;

      if (isLight) {
        const v = 188 + Math.round((rand() - 0.5) * 20);
        ablaqCtx.fillStyle = `rgb(${v + 12}, ${v}, ${v - 18})`;
      } else {
        const v = 54 + Math.round((rand() - 0.5) * 14);
        ablaqCtx.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v})`;
      }
      ablaqCtx.fillRect(bx, by, w, h);

      const bv = 190 + Math.round((rand() - 0.5) * 35);
      ablaqBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      ablaqBumpCtx.fillRect(bx, by, w, h);
    }
  }
  for (let i = 0; i < 1400; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    ablaqCtx.fillStyle = `rgba(30, 22, 16, ${0.03 + rand() * 0.06})`;
    ablaqCtx.fillRect(px, py, 3, 2);
  }

  const ablaqMap = configureTexture(new THREE.CanvasTexture(ablaqC), true, 2, 2, maxAnisotropy);
  const ablaqBump = configureTexture(
    new THREE.CanvasTexture(ablaqBumpC),
    false,
    2,
    2,
    maxAnisotropy,
  );

  // 3. Aged Damascene Limestone Plaster (upper story walls)
  const [plasterC, plasterCtx] = makeCanvas(512, 512);
  plasterCtx.fillStyle = '#d6c3a5';
  plasterCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const r = 6 + rand() * 24;
    plasterCtx.fillStyle =
      rand() > 0.45 ? 'rgba(180, 152, 118, 0.07)' : 'rgba(245, 232, 210, 0.07)';
    plasterCtx.beginPath();
    plasterCtx.arc(px, py, r, 0, Math.PI * 2);
    plasterCtx.fill();
  }
  // Subtle lime cracks
  plasterCtx.strokeStyle = 'rgba(110, 90, 68, 0.12)';
  plasterCtx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    plasterCtx.beginPath();
    plasterCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 45;
      cy += rand() * 35;
      plasterCtx.lineTo(cx, cy);
    }
    plasterCtx.stroke();
  }
  const plasterMap = configureTexture(new THREE.CanvasTexture(plasterC), true, 2, 2, maxAnisotropy);

  // 4. Carved Walnut / Cedar Wood (traditional doors & beams)
  const [woodC, woodCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#4e3322';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    woodCtx.fillStyle = x % 64 === 0 ? 'rgba(35,20,12,0.22)' : 'rgba(110,72,46,0.14)';
    woodCtx.fillRect(x, 0, 30, 256);
    woodCtx.fillStyle = 'rgba(20, 12, 8, 0.45)';
    woodCtx.fillRect(x + 30, 0, 2, 256);
  }
  for (let i = 0; i < 320; i++) {
    woodCtx.fillStyle = 'rgba(24, 14, 8, 0.16)';
    woodCtx.fillRect(rand() * 256, rand() * 256, 1, 14 + rand() * 26);
  }
  const woodMap = configureTexture(new THREE.CanvasTexture(woodC), true, 1, 1, maxAnisotropy);

  // 5. Mashrabiya Wooden Lattice
  const [latC, latCtx] = makeCanvas(256, 256);
  latCtx.fillStyle = '#23160f';
  latCtx.fillRect(0, 0, 256, 256);
  latCtx.strokeStyle = '#6a442c';
  latCtx.lineWidth = 7;
  for (let i = -256; i < 512; i += 28) {
    latCtx.beginPath();
    latCtx.moveTo(i, 0);
    latCtx.lineTo(i + 256, 256);
    latCtx.stroke();

    latCtx.beginPath();
    latCtx.moveTo(i + 256, 0);
    latCtx.lineTo(i, 256);
    latCtx.stroke();
  }
  latCtx.strokeStyle = '#7b5236';
  latCtx.lineWidth = 10;
  latCtx.strokeRect(5, 5, 246, 246);
  const woodLatticeMap = configureTexture(new THREE.CanvasTexture(latC), true, 2, 2, maxAnisotropy);

  // 6. Souq Fabric Awning (striped Levantine market cloth)
  const [fabC, fabCtx] = makeCanvas(256, 256);
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    const idx = (x / stripeW) % 3;
    fabCtx.fillStyle = idx === 0 ? '#8c3525' : idx === 1 ? '#d8c5a3' : '#2f4550';
    fabCtx.fillRect(x, 0, stripeW, 256);
  }
  for (let y = 0; y < 256; y += 4) {
    fabCtx.fillStyle = 'rgba(0,0,0,0.06)';
    fabCtx.fillRect(0, y, 256, 1);
  }
  const fabricStripeMap = configureTexture(
    new THREE.CanvasTexture(fabC),
    true,
    2,
    1,
    maxAnisotropy,
  );

  // 7. Traditional Syrian Carpet / Rug pattern
  const [carpC, carpCtx] = makeCanvas(256, 256);
  carpCtx.fillStyle = '#741f1d';
  carpCtx.fillRect(0, 0, 256, 256);
  carpCtx.strokeStyle = '#d4a657';
  carpCtx.lineWidth = 10;
  carpCtx.strokeRect(14, 14, 228, 228);
  carpCtx.strokeStyle = '#1f3b4d';
  carpCtx.lineWidth = 6;
  carpCtx.strokeRect(28, 28, 200, 200);
  // Central geometric medallion
  carpCtx.fillStyle = '#1f3b4d';
  carpCtx.beginPath();
  carpCtx.moveTo(128, 56);
  carpCtx.lineTo(188, 128);
  carpCtx.lineTo(128, 200);
  carpCtx.lineTo(68, 128);
  carpCtx.closePath();
  carpCtx.fill();
  carpCtx.strokeStyle = '#e0b86b';
  carpCtx.lineWidth = 4;
  carpCtx.stroke();
  const carpetMap = configureTexture(new THREE.CanvasTexture(carpC), true, 1, 1, maxAnisotropy);

  return {
    cobbleMap,
    cobbleBump,
    ablaqMap,
    ablaqBump,
    plasterMap,
    woodMap,
    woodLatticeMap,
    fabricStripeMap,
    carpetMap,
    dispose() {
      cobbleMap.dispose();
      cobbleBump.dispose();
      ablaqMap.dispose();
      ablaqBump.dispose();
      plasterMap.dispose();
      woodMap.dispose();
      woodLatticeMap.dispose();
      fabricStripeMap.dispose();
      carpetMap.dispose();
    },
  };
}
