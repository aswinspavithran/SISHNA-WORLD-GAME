import * as THREE from 'three';
import type { CampusPlayableTextures } from './campusTypes';

export interface CampusMaterialLibrary {
  grassMat: THREE.MeshStandardMaterial;
  lawnBrightMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  paverMat: THREE.MeshStandardMaterial;
  trackMat: THREE.MeshStandardMaterial;
  whitePlasterMat: THREE.MeshStandardMaterial;
  creamWallMat: THREE.MeshStandardMaterial;
  interiorWallMat: THREE.MeshStandardMaterial;
  corridorFloorMat: THREE.MeshStandardMaterial;
  terracottaRoofMat: THREE.MeshStandardMaterial;
  canteenGreenRoofMat: THREE.MeshStandardMaterial;
  gecRedMat: THREE.MeshStandardMaterial;
  gecYellowMat: THREE.MeshStandardMaterial;
  gecStoneMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  darkFrameMat: THREE.MeshStandardMaterial;
  woodDeskMat: THREE.MeshStandardMaterial;
  woodDarkMat: THREE.MeshStandardMaterial;
  metalSteelMat: THREE.MeshStandardMaterial;
  machineGreenMat: THREE.MeshStandardMaterial;
  machineBlueMat: THREE.MeshStandardMaterial;
  robotOrangeMat: THREE.MeshStandardMaterial;
  navySignMat: THREE.MeshStandardMaterial;
  screenGlowMat: THREE.MeshStandardMaterial;
  serverGlowMat: THREE.MeshStandardMaterial;
  redSeatMat: THREE.MeshStandardMaterial;
  hedgeMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  leafLightMat: THREE.MeshStandardMaterial;
  leafDeepMat: THREE.MeshStandardMaterial;
  flowerRedMat: THREE.MeshStandardMaterial;
  flowerYellowMat: THREE.MeshStandardMaterial;
  flowerPinkMat: THREE.MeshStandardMaterial;
  redStoneMat: THREE.MeshStandardMaterial;
  bathTileMat: THREE.MeshStandardMaterial;
  porcelainMat: THREE.MeshStandardMaterial;
  mirrorMat: THREE.MeshStandardMaterial;
  waterBlueMat: THREE.MeshStandardMaterial;
  chalkboardMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  createSignMaterial(
    lines: string[],
    bgTop: string,
    bgBottom: string,
    borderColor: string,
    textColor: string,
    w?: number,
    h?: number
  ): THREE.MeshStandardMaterial;
  createRedStoneSfiMaterial(): THREE.MeshStandardMaterial;
  dispose(): void;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

export function createCampusMaterials(textures: CampusPlayableTextures): CampusMaterialLibrary {
  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const grassTile = track(textures.grassTex.clone());
  grassTile.needsUpdate = true;
  grassTile.colorSpace = THREE.SRGBColorSpace;
  grassTile.wrapS = THREE.RepeatWrapping;
  grassTile.wrapT = THREE.RepeatWrapping;
  grassTile.repeat.set(28, 28);

  const asphaltTex = track(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#40454e';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) {
          const shade = 52 + (i % 28);
          ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
          ctx.fillRect((i * 53) % w, (i * 97) % h, 3, 3);
        }
        ctx.fillStyle = 'rgba(235, 224, 180, 0.28)';
        ctx.fillRect(w * 0.48, 0, w * 0.04, h * 0.42);
      },
      12,
      12
    )
  );

  const paverTex = track(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#c4baa8';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(85, 76, 66, 0.35)';
        ctx.lineWidth = 2;
        for (let y = 0; y < h; y += 32) {
          for (let x = 0; x < w; x += 32) {
            const ox = ((y / 32) % 2) * 16;
            ctx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#cbc1ae' : '#beb39e';
            ctx.fillRect(x + ox - 16, y + 1, 30, 30);
            ctx.strokeRect(x + ox - 16, y + 1, 30, 30);
          }
        }
      },
      10,
      10
    )
  );

  const tileFloorTex = track(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#dfd8cc';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(130, 120, 108, 0.35)';
        ctx.lineWidth = 2;
        for (let y = 0; y < h; y += 64) {
          for (let x = 0; x < w; x += 64) {
            ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? '#e6dfd4' : '#d9d1c4';
            ctx.fillRect(x + 1, y + 1, 62, 62);
            ctx.strokeRect(x + 1, y + 1, 62, 62);
          }
        }
      },
      10,
      10
    )
  );

  const roofTileTex = track(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#b4482c';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 16) {
          ctx.fillStyle = y % 32 === 0 ? '#c35234' : '#a13e24';
          ctx.fillRect(0, y, w, 13);
          ctx.fillStyle = 'rgba(40, 12, 6, 0.28)';
          ctx.fillRect(0, y + 13, w, 3);
        }
      },
      6,
      6
    )
  );

  const woodTile = track(textures.woodTex.clone());
  woodTile.needsUpdate = true;
  woodTile.colorSpace = THREE.SRGBColorSpace;
  woodTile.wrapS = THREE.RepeatWrapping;
  woodTile.wrapT = THREE.RepeatWrapping;
  woodTile.repeat.set(3, 3);

  const grassMat = track(new THREE.MeshStandardMaterial({ map: grassTile, color: 0x6ea858, roughness: 0.88 }));
  const lawnBrightMat = track(new THREE.MeshStandardMaterial({ map: grassTile, color: 0x7bc456, roughness: 0.84 }));
  const asphaltMat = track(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.86 }));
  const paverMat = track(new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.78 }));
  const trackMat = track(new THREE.MeshStandardMaterial({ color: 0xc9a87a, roughness: 0.86 }));

  const whitePlasterMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.62 }));
  const creamWallMat = track(new THREE.MeshStandardMaterial({ color: 0xede2cf, roughness: 0.66 }));
  const interiorWallMat = track(new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.72 }));
  const corridorFloorMat = track(new THREE.MeshStandardMaterial({ map: tileFloorTex, roughness: 0.42 }));
  const terracottaRoofMat = track(new THREE.MeshStandardMaterial({ map: roofTileTex, roughness: 0.72 }));
  const canteenGreenRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.62 }));

  const gecRedMat = track(new THREE.MeshStandardMaterial({ color: 0xb83424, roughness: 0.54 }));
  const gecYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xf2d272, roughness: 0.56 }));
  const gecStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x9ca3aa, roughness: 0.8 }));

  const windowGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x264462,
      roughness: 0.16,
      metalness: 0.35,
    })
  );
  const darkFrameMat = track(new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.55, metalness: 0.25 }));
  const woodDeskMat = track(new THREE.MeshStandardMaterial({ map: woodTile, color: 0xc4925e, roughness: 0.62 }));
  const woodDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.65 }));
  const metalSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.36, metalness: 0.68 }));
  const machineGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x2f6d52, roughness: 0.46, metalness: 0.35 }));
  const machineBlueMat = track(new THREE.MeshStandardMaterial({ color: 0x265c96, roughness: 0.44, metalness: 0.38 }));
  const robotOrangeMat = track(new THREE.MeshStandardMaterial({ color: 0xe6681c, roughness: 0.35, metalness: 0.42 }));
  const navySignMat = track(new THREE.MeshStandardMaterial({ color: 0x1c355c, roughness: 0.45 }));

  const screenGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2868b8,
      emissive: 0x2a7cff,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    })
  );
  const serverGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x162436,
      emissive: 0x24d4ff,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    })
  );
  const redSeatMat = track(new THREE.MeshStandardMaterial({ color: 0xa62632, roughness: 0.72 }));
  const hedgeMat = track(new THREE.MeshStandardMaterial({ color: 0x358230, roughness: 0.84 }));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5d4129, roughness: 0.88 }));
  const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x2d7830, roughness: 0.82 }));
  const leafLightMat = track(new THREE.MeshStandardMaterial({ color: 0x45943a, roughness: 0.8 }));
  const leafDeepMat = track(new THREE.MeshStandardMaterial({ color: 0x1e5c26, roughness: 0.85 }));
  const flowerRedMat = track(new THREE.MeshStandardMaterial({ color: 0xd8442c, roughness: 0.72 }));
  const flowerYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xf2c838, roughness: 0.72 }));
  const flowerPinkMat = track(new THREE.MeshStandardMaterial({ color: 0xe66898, roughness: 0.72 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0xbcb8ae, roughness: 0.82 }));

  const redStoneTex = track(
    makeCanvasTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#9a382c';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 32) {
          const offset = ((y / 32) % 2) * 32;
          for (let x = -32; x < w + 32; x += 64) {
            const shade = ((x * 13 + y * 7) % 24) - 12;
            ctx.fillStyle = `rgb(${156 + shade}, ${54 + Math.floor(shade * 0.5)}, ${44 + Math.floor(shade * 0.4)})`;
            ctx.fillRect(x + offset + 2, y + 2, 60, 28);
            ctx.strokeStyle = 'rgba(55, 18, 12, 0.48)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + offset + 2, y + 2, 60, 28);
          }
        }
        // Subtle natural weathering speckles
        for (let i = 0; i < 480; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(40, 14, 10, 0.16)' : 'rgba(230, 175, 145, 0.10)';
          ctx.fillRect((i * 47) % w, (i * 89) % h, 3, 3);
        }
      },
      3,
      2
    )
  );
  const redStoneMat = track(new THREE.MeshStandardMaterial({ map: redStoneTex, roughness: 0.88 }));

  const bathTileTex = track(
    makeCanvasTex(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#d4e6ec';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(90, 120, 132, 0.35)';
        ctx.lineWidth = 2;
        for (let y = 0; y < h; y += 32) {
          for (let x = 0; x < w; x += 32) {
            ctx.strokeRect(x, y, 32, 32);
          }
        }
      },
      6,
      6
    )
  );
  const bathTileMat = track(new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.36 }));
  const porcelainMat = track(new THREE.MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.22, metalness: 0.05 }));
  const mirrorMat = track(new THREE.MeshStandardMaterial({ color: 0xd0e8f4, roughness: 0.08, metalness: 0.88 }));
  const waterBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3eb8ff,
      emissive: 0x1a78cc,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      transparent: true,
      opacity: 0.82,
    })
  );
  const chalkboardMat = track(new THREE.MeshStandardMaterial({ color: 0x1c4532, roughness: 0.78 }));
  const ropeMat = track(new THREE.MeshStandardMaterial({ color: 0x9b7a4e, roughness: 0.9 }));

  const createRedStoneSfiMaterial = (): THREE.MeshStandardMaterial => {
    const tex = track(
      makeCanvasTex(512, 160, (ctx, cw, ch) => {
        // Red stone masonry base
        ctx.fillStyle = '#9e382c';
        ctx.fillRect(0, 0, cw, ch);
        for (let y = 0; y < ch; y += 28) {
          const offset = ((y / 28) % 2) * 32;
          for (let x = -32; x < cw + 32; x += 64) {
            const shade = ((x * 11 + y * 5) % 20) - 10;
            ctx.fillStyle = `rgb(${158 + shade}, ${54 + Math.floor(shade * 0.4)}, ${44 + Math.floor(shade * 0.35)})`;
            ctx.fillRect(x + offset + 1, y + 1, 62, 26);
          }
        }
        // Natural weathering
        for (let i = 0; i < 600; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(32, 10, 8, 0.16)' : 'rgba(240, 190, 165, 0.08)';
          ctx.fillRect((i * 71) % cw, (i * 113) % ch, 3, 3);
        }
        // Painted / engraved SFI lettering directly onto stone surface
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 96px Georgia, serif';
        ctx.fillStyle = 'rgba(42, 12, 8, 0.55)';
        ctx.fillText('SFI', cw / 2 + 3, ch / 2 + 4);
        ctx.fillStyle = '#f6efe4';
        ctx.fillText('SFI', cw / 2, ch / 2);
        // Subtle weathered stone speckles over letters so it looks physically painted on stone
        ctx.fillStyle = 'rgba(154, 56, 44, 0.24)';
        for (let i = 0; i < 80; i++) {
          ctx.fillRect(150 + ((i * 29) % 210), 34 + ((i * 19) % 92), 3, 2);
        }
        ctx.restore();
      })
    );
    return track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86 }));
  };

  const createSignMaterial = (
    lines: string[],
    bgTop: string,
    bgBottom: string,
    borderColor: string,
    textColor: string,
    w = 512,
    h = 144
  ): THREE.MeshStandardMaterial => {
    const tex = track(
      makeCanvasTex(w, h, (ctx, cw, ch) => {
        const grad = ctx.createLinearGradient(0, 0, 0, ch);
        grad.addColorStop(0, bgTop);
        grad.addColorStop(1, bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, ch);

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, cw - 16, ch - 16);

        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const step = ch / (lines.length + 1);
        lines.forEach((line, idx) => {
          const maxFont = idx === 0 ? Math.floor(ch * 0.34) : Math.floor(ch * 0.22);
          const fitFont = Math.min(maxFont, Math.floor((cw - 48) / Math.max(8, line.length * 0.6)));
          ctx.font = `700 ${Math.max(14, fitFont)}px Georgia, serif`;
          ctx.fillText(line, cw / 2, step * (idx + 1));
        });
      })
    );
    return track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44 }));
  };

  return {
    grassMat,
    lawnBrightMat,
    asphaltMat,
    paverMat,
    trackMat,
    whitePlasterMat,
    creamWallMat,
    interiorWallMat,
    corridorFloorMat,
    terracottaRoofMat,
    canteenGreenRoofMat,
    gecRedMat,
    gecYellowMat,
    gecStoneMat,
    windowGlassMat,
    darkFrameMat,
    woodDeskMat,
    woodDarkMat,
    metalSteelMat,
    machineGreenMat,
    machineBlueMat,
    robotOrangeMat,
    navySignMat,
    screenGlowMat,
    serverGlowMat,
    redSeatMat,
    hedgeMat,
    trunkMat,
    leafMat,
    leafLightMat,
    leafDeepMat,
    flowerRedMat,
    flowerYellowMat,
    flowerPinkMat,
    redStoneMat,
    bathTileMat,
    porcelainMat,
    mirrorMat,
    waterBlueMat,
    chalkboardMat,
    ropeMat,
    concreteMat,
    createSignMaterial,
    createRedStoneSfiMaterial,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
