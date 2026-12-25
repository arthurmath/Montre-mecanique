/* Matières (PBR) et textures procédurales : grain sablé, brossage soleillé, minuterie du réhaut. */
import * as T from 'three';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function canvasTex(w: number, h: number, draw: Draw, srgb = false): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas 2D indisponible');
  draw(g, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

// Carte d'anisotropie : direction tangentielle autour du centre (brossage soleillé / circulaire)
function sunrayMap(size = 512): T.DataTexture {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size - 0.5, v = (y + 0.5) / size - 0.5, r = Math.hypot(u, v) || 1e-6;
    const tx = -v / r, ty = u / r, i = (y * size + x) * 4;
    d[i] = (tx * 0.5 + 0.5) * 255; d[i + 1] = (ty * 0.5 + 0.5) * 255;
    d[i + 2] = r < 0.015 ? 0 : 255; d[i + 3] = 255;
  }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat);
  t.colorSpace = T.NoColorSpace;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function createMaterials(renderer: T.WebGLRenderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Grain sablé (fini « frosted » des ponts et de la platine du TY2809)
  const grain = canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = 120 + Math.random() * 135;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  grain.repeat.set(0.5, 0.5);
  grain.anisotropy = aniso;

  // Stries fines radiales pour la rugosité du cadran soleillé
  const rays = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 2600; i++) {
      const a = Math.random() * Math.PI * 2, l = w * 0.5;
      const v = 110 + Math.random() * 120 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},0.35)`;
      g.lineWidth = 0.7 + Math.random() * 1.2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke();
    }
  });
  rays.wrapS = rays.wrapT = T.ClampToEdgeWrapping;

  const sun = sunrayMap(512);
  const sunRotor = sun.clone();
  sunRotor.repeat.set(1 / 32, 1 / 32); sunRotor.offset.set(0.5, 0.5);
  sunRotor.wrapS = sunRotor.wrapT = T.ClampToEdgeWrapping; sunRotor.needsUpdate = true;

  // Stries radiales profondes et irrégulières de la masse oscillante (texture centrée, 32 mm de côté)
  const striae = canvasTex(2048, 2048, (g, w, h) => {
    g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 2600; i++) {
      const a = Math.random() * Math.PI * 2, da = (Math.random() - 0.5) * 0.012;
      const r0 = (10.8 + Math.random() * 2.4) * w / 32, r1 = r0 + (0.6 + Math.random() * 2.6) * w / 32;
      const v = 70 + Math.random() * 185 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
      g.lineWidth = 1 + Math.random() * 4;
      g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a + da) * r1, Math.sin(a + da) * r1); g.stroke();
    }
  });
  striae.repeat.set(1 / 32, 1 / 32); striae.offset.set(0.5, 0.5);
  striae.wrapS = striae.wrapT = T.ClampToEdgeWrapping;
  striae.anisotropy = aniso;

  // Dégradé bleu du cadran (réhaut compris)
  const dialColor = canvasTex(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
    gr.addColorStop(0, '#1d4bb0'); gr.addColorStop(0.7, '#123683'); gr.addColorStop(1, '#0a2258');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, true);
  dialColor.wrapS = dialColor.wrapT = T.ClampToEdgeWrapping;

  // Minuterie imprimée sur le réhaut (u = tour complet)
  const track = canvasTex(4096, 64, (g, w, h) => {
    g.fillStyle = '#16408f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f7ff';
    for (let k = 0; k < 60; k++) {
      const x = (k / 60) * w, big = k % 5 === 0;
      const tw = big ? 18 : 9, th = big ? 30 : 22;
      g.fillRect(x - tw / 2, h * 0.5 - th / 2, tw, th);
      if (k === 0) g.fillRect(w - tw / 2, h * 0.5 - th / 2, tw, th);
    }
  }, true);
  track.anisotropy = aniso;

  const phys = (o: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial(o);

  return {
    tex: { grain, rays, sun, sunRotor, striae, dialColor, track },
    plate: phys({ color: 0xaab1bb, metalness: 1, roughness: 0.62, roughnessMap: grain, bumpMap: grain, bumpScale: 0.35 }),
    plateEdge: phys({ color: 0xe2e6ec, metalness: 1, roughness: 0.14 }),
    gold: phys({ color: 0xdcab55, metalness: 1, roughness: 0.3 }),
    goldEdge: phys({ color: 0xf1c879, metalness: 1, roughness: 0.16 }),
    steel: phys({ color: 0xd8dde4, metalness: 1, roughness: 0.15 }),
    pinion: phys({ color: 0xbcc3cd, metalness: 1, roughness: 0.2 }),
    darkSteel: phys({ color: 0x6e7887, metalness: 1, roughness: 0.42 }),
    blued: phys({ color: 0x1d3c9c, metalness: 0.85, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    ruby: phys({ color: 0xc0143f, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0x52061e, ior: 1.76, specularIntensity: 1 }),
    mainspring: phys({ color: 0xe6ecf5, metalness: 1, roughness: 0.2, emissive: 0x141a24 }),
    hairspring: phys({ color: 0xaebfdc, metalness: 1, roughness: 0.28 }),
    balance: phys({ color: 0xe9b660, metalness: 1, roughness: 0.2 }),
    caseBrushed: phys({ color: 0xd3d8df, metalness: 1, roughness: 0.32, anisotropy: 0.75 }),
    casePolished: phys({ color: 0xe6eaef, metalness: 1, roughness: 0.06 }),
    // biseaux : un poli miroir n'y refléterait, vu de face, que les murs sombres du studio, d'où le satiné et l'émissif
    caseBevel: phys({ color: 0xe6eaef, metalness: 1, roughness: 0.2, emissive: 0x565b63 }),
    bezelScrew: phys({ color: 0xf2f4f7, metalness: 0.85, roughness: 0.28, emissive: 0x3a3e44 }),
    bezelSlot: phys({ color: 0x858c97, metalness: 0.6, roughness: 0.45 }),
    dial: phys({ color: 0xffffff, map: dialColor, metalness: 0.55, roughness: 0.34, roughnessMap: rays, anisotropy: 1, anisotropyMap: sun, clearcoat: 0.25, clearcoatRoughness: 0.12, envMapIntensity: 0.8 }),
    flange: phys({ color: 0xffffff, map: track, metalness: 0.2, roughness: 0.45 }),
    lume: phys({ color: 0xf1f4ec, metalness: 0, roughness: 0.55, emissive: 0x1a1f18 }),
    rotor: phys({ color: 0xc5ccd6, metalness: 1, roughness: 0.3, anisotropy: 0.9, anisotropyMap: sunRotor }),
    rotorBand: phys({ color: 0xa9aaab, metalness: 1, roughness: 0.38, anisotropy: 0.6, anisotropyMap: sunRotor }),
    rotorMass: phys({ color: 0x9ea3aa, metalness: 1, roughness: 0.5, map: striae, roughnessMap: striae, bumpMap: striae, bumpScale: 1.2, anisotropy: 0.7, anisotropyMap: sunRotor }),
    glass: phys({ color: 0xffffff, metalness: 0, roughness: 0.0, transparent: true, opacity: 0.06, specularIntensity: 0.35, envMapIntensity: 0.45, depthWrite: false, side: T.DoubleSide }),
    axis: new T.LineDashedMaterial({ color: 0xdfe8ff, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0, depthWrite: false }),
    slot: new T.MeshStandardMaterial({ color: 0x050914, roughness: 0.6, metalness: 0.2 }),
  };
}

export type Materials = ReturnType<typeof createMaterials>;

/** Matières partagées. Vide jusqu'à l'appel d'initMaterials, qui a besoin du renderer. */
export const M = {} as Materials;

export function initMaterials(renderer: T.WebGLRenderer): void {
  Object.assign(M, createMaterials(renderer));
}
