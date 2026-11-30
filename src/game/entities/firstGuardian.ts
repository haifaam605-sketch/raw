import * as THREE from 'three';
import {
  ColliderBox,
  EnemyAnimationState,
  GuardianAttackType,
  IEnemyCharacterModel,
} from '../types';

function createGuardianCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function createGuardianSkinTexture(): THREE.CanvasTexture | null {
  const canvas = createGuardianCanvas(256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm light-olive Mediterranean base complexion matching reference photo
  ctx.fillStyle = '#cf9e80';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm cheek/nose undertone variation
  const warmGlow = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  warmGlow.addColorStop(0, 'rgba(218, 165, 134, 0.35)');
  warmGlow.addColorStop(0.65, 'rgba(198, 143, 114, 0.16)');
  warmGlow.addColorStop(1, 'rgba(170, 122, 98, 0.25)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, 256, 256);

  // Fine organic skin pores & micro-variation
  let seed = 48271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.6 + rand() * 1.4;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(165, 115, 88, 0.08)' : 'rgba(232, 190, 162, 0.07)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGuardianHairBeardTexture(): THREE.CanvasTexture | null {
  const canvas = createGuardianCanvas(256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep dark brown-black hair/beard base
  ctx.fillStyle = '#171313';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 91373;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Overlapping curly/wavy hair strands for natural coarse texture
  for (let i = 0; i < 1400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const radius = 3 + rand() * 5.5;
    const a0 = rand() * Math.PI * 2;
    const a1 = a0 + 1.2 + rand() * 1.6;
    const tone = rand();
    ctx.strokeStyle =
      tone < 0.4
        ? 'rgba(12, 9, 10, 0.72)'
        : tone < 0.8
          ? 'rgba(38, 30, 28, 0.65)'
          : 'rgba(54, 44, 40, 0.45)';
    ctx.lineWidth = 1.2 + rand() * 1.5;
    ctx.beginPath();
    ctx.arc(x, y, radius, a0, a1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createDarkTacticalTexture(): THREE.CanvasTexture | null {
  const canvas = createGuardianCanvas(256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#141319';
  ctx.fillRect(0, 0, 256, 256);

  // Fine tactical ripstop grid
  ctx.strokeStyle = 'rgba(38, 35, 48, 0.45)';
  ctx.lineWidth = 1;
  for (let p = 0; p < 256; p += 8) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }

  // Subtle distressed battle wear
  let seed = 23491;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(60, 52, 74, 0.12)' : 'rgba(6, 5, 9, 0.25)';
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 14, 1 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Deforms a sphere into a sturdy, broad-jawed rounded-oval human head matching
 * the reference person's facial proportions (broad forehead, fuller cheeks,
 * strong wide lower jaw, rounded chin, subtle eye sockets & cheekbone planes).
 * Head center sits at local y = 0.132, facing +Z.
 */
function createSculptedGuardianHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.126, 32, 26);
  const pos = geo.attributes.position;
  const centerY = 0.132;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i); // relative to sphere center before offset
    let z = pos.getZ(i);

    // Base proportions: broad rounded-oval head, sturdy jaw
    x *= 0.96;
    y *= 1.15;
    z *= 1.02;

    const absX = Math.abs(x);

    // Broaden & slightly square the lower jaw / chin area
    if (y < -0.025 && z > -0.04) {
      const jawWeight = THREE.MathUtils.clamp((-0.025 - y) / 0.11, 0, 1);
      // Fuller jaw sides (mandibular width) while keeping rounded chin
      x *= 1 + jawWeight * 0.11 * (1 - Math.max(0, z) * 2.2);
      if (z > 0.02) {
        z += jawWeight * 0.012;
      }
      // Gentle flattening right beneath the chin bottom
      if (y < -0.115) {
        y = -0.115 + (y + 0.115) * 0.52;
      }
    }

    // Fuller rounded cheeks (mid-face)
    if (y > -0.055 && y < 0.025 && z > 0.03) {
      const cheekMask = Math.exp(-Math.pow((absX - 0.058) / 0.04, 2));
      const vertMask = Math.exp(-Math.pow((y + 0.015) / 0.04, 2));
      z += 0.01 * cheekMask * vertMask;
      x += Math.sign(x) * 0.006 * cheekMask * vertMask;
    }

    // Subtle eye socket hollows under the brow
    if (z > 0.05 && y > -0.006 && y < 0.032) {
      const eyeDist = Math.hypot((absX - 0.039) / 0.024, (y - 0.012) / 0.016);
      if (eyeDist < 1.35) {
        const dent = (1 - eyeDist / 1.35) * 0.012;
        z -= dent;
      }
    }

    // Subtle brow ridge prominence just above sockets
    if (z > 0.075 && y >= 0.025 && y <= 0.052 && absX < 0.072) {
      const browMask = (1 - absX / 0.072) * Math.sin(((y - 0.025) / 0.027) * Math.PI);
      z += 0.008 * browMask;
    }

    // Broad sturdy forehead & slightly tapered temples
    if (y > 0.045) {
      const topWeight = THREE.MathUtils.clamp((y - 0.045) / 0.09, 0, 1);
      if (absX > 0.078 && z > -0.02) {
        x *= 1 - 0.04 * (1 - topWeight * 0.5);
      }
      if (z > 0.04) {
        z += 0.006 * (1 - topWeight * 0.7);
      }
    }

    // Subtle back-of-neck taper
    if (z < -0.05 && y < -0.04) {
      z += 0.012;
    }

    pos.setXYZ(i, x, y + centerY, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Full-body procedural 3D character for THE FIRST GUARDIAN (~2.02m tall).
 * Closely preserves the reference photograph's facial structure, broad oval face,
 * warm light-olive skin, thick straight low-set eyebrows, calm deep-set eyes
 * (given a subtle supernatural violet iris glow), short cropped curly dark hair
 * with faded sides, clean-cheek jawline-and-chin beard, and trimmed mustache,
 * reimagined in a dark high-collared sleeveless tactical guardian outfit.
 * Implements IEnemyCharacterModel for seamless future replacement with a GLB/GLTF rig.
 */
export class ProceduralGuardianCharacter implements IEnemyCharacterModel {
  public readonly group: THREE.Group;

  private rootRig: THREE.Group;
  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private chest: THREE.Group;
  private neck: THREE.Group;
  private head: THREE.Group;

  private leftShoulder: THREE.Group;
  private leftElbow: THREE.Group;
  private rightShoulder: THREE.Group;
  private rightElbow: THREE.Group;

  private leftHip: THREE.Group;
  private leftKnee: THREE.Group;
  private rightHip: THREE.Group;
  private rightKnee: THREE.Group;

  private eyeIrisMat: THREE.MeshStandardMaterial;
  private auraMat: THREE.MeshStandardMaterial;
  private skinMat: THREE.MeshStandardMaterial;
  private armorMat: THREE.MeshStandardMaterial;
  private eyeGlowLight: THREE.PointLight;

  // Supernatural Transformation Form (Spiked pauldrons, chest energy core, forearm blades, back spines)
  private transformGroup: THREE.Group;
  private transformLeftBlade: THREE.Mesh;
  private transformRightBlade: THREE.Mesh;
  private transformCoreMat: THREE.MeshStandardMaterial;
  private transformed = false;

  private stridePhase = 0;
  private hitFlash = 0;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(isSoftwareGl: boolean) {
    this.group = new THREE.Group();
    this.group.name = 'FirstGuardianRoot';

    this.rootRig = new THREE.Group();
    this.group.add(this.rootRig);

    const track = <T extends { dispose(): void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const skinTex = createGuardianSkinTexture();
    if (skinTex) track(skinTex);

    const hairBeardTex = createGuardianHairBeardTexture();
    if (hairBeardTex) track(hairBeardTex);

    const armorTex = createDarkTacticalTexture();
    if (armorTex) track(armorTex);

    // Materials
    this.skinMat = track(
      new THREE.MeshStandardMaterial({
        color: skinTex ? 0xffffff : 0xcf9e80,
        map: skinTex ?? undefined,
        roughness: 0.62,
        metalness: 0.03,
      }),
    );
    const lipMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xa66e60,
        roughness: 0.52,
        metalness: 0.02,
      }),
    );
    const mouthLineMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x452723,
        roughness: 0.78,
        metalness: 0.0,
      }),
    );
    const scleraMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xded8d2,
        roughness: 0.28,
        metalness: 0.02,
      }),
    );
    const pupilMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x09060e,
        roughness: 0.15,
        metalness: 0.05,
      }),
    );
    const lashRimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1a1414,
        roughness: 0.75,
        metalness: 0.02,
      }),
    );
    const hairBeardMat = track(
      new THREE.MeshStandardMaterial({
        color: hairBeardTex ? 0xffffff : 0x181313,
        map: hairBeardTex ?? undefined,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    const sideFadeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x26201f,
        map: hairBeardTex ?? undefined,
        roughness: 0.84,
        metalness: 0.04,
      }),
    );
    this.armorMat = track(
      new THREE.MeshStandardMaterial({
        color: armorTex ? 0xffffff : 0x15141a,
        map: armorTex ?? undefined,
        roughness: 0.54,
        metalness: 0.34,
      }),
    );
    const zipperMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x8f939e,
        roughness: 0.28,
        metalness: 0.85,
      }),
    );
    const collarToggleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4a418,
        emissive: 0x3b2a04,
        emissiveIntensity: 0.35,
        roughness: 0.42,
        metalness: 0.35,
      }),
    );
    const tatteredClothMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x111015,
        map: armorTex ?? undefined,
        roughness: 0.88,
        metalness: 0.06,
      }),
    );
    const tacticalPantsMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x181720,
        map: armorTex ?? undefined,
        roughness: 0.82,
        metalness: 0.08,
      }),
    );
    const bootMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x100f13,
        roughness: 0.48,
        metalness: 0.3,
      }),
    );
    this.eyeIrisMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 1.85,
        roughness: 0.16,
      }),
    );
    this.auraMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9333ea,
        emissive: 0x7e22ce,
        emissiveIntensity: 1.35,
        roughness: 0.35,
        metalness: 0.4,
      }),
    );

    // --- Pelvis (hip center at y = 1.04m for imposing 2.02m guardian build) ---
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 1.04, 0);
    this.rootRig.add(this.pelvis);

    const pelvisMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.38, 0.18, 0.23)),
      tacticalPantsMat,
    );
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    this.pelvis.add(pelvisMesh);

    const utilityBelt = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.41, 0.075, 0.25)),
      this.armorMat,
    );
    utilityBelt.position.y = 0.07;
    utilityBelt.castShadow = true;
    this.pelvis.add(utilityBelt);

    const beltBuckle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.085, 0.055, 0.03)),
      this.auraMat,
    );
    beltBuckle.position.set(0, 0.07, 0.13);
    this.pelvis.add(beltBuckle);

    // Distressed dark waist-tasset flaps
    for (const sx of [-0.14, 0.14]) {
      const tasset = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.13, 0.32, 0.036)),
        tatteredClothMat,
      );
      tasset.position.set(sx, -0.13, 0.124);
      tasset.rotation.z = sx > 0 ? -0.08 : 0.08;
      tasset.castShadow = true;
      this.pelvis.add(tasset);
    }

    // --- Torso & Dark High-Collared Sleeveless Tactical Armor ---
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.09, 0);
    this.pelvis.add(this.torso);

    const absMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.198, 0.178, 0.28, 14)),
      tatteredClothMat,
    );
    absMesh.scale.set(1.12, 1, 0.74);
    absMesh.position.y = 0.14;
    absMesh.castShadow = true;
    this.torso.add(absMesh);

    this.chest = new THREE.Group();
    this.chest.position.set(0, 0.27, 0);
    this.torso.add(this.chest);

    // Dark sleeveless tactical armor vest (echoing the reference black zip jacket silhouette)
    const chestPlate = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.248, 0.2, 0.33, 14)),
      this.armorMat,
    );
    chestPlate.scale.set(1.18, 1, 0.75);
    chestPlate.position.y = 0.16;
    chestPlate.castShadow = true;
    chestPlate.receiveShadow = true;
    this.chest.add(chestPlate);

    // Central tactical zipper seam + metallic zipper clasp (reference jacket nod)
    const zipTrack = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.016, 0.52, 0.016)),
      zipperMetalMat,
    );
    zipTrack.position.set(0, 0.04, 0.182);
    this.chest.add(zipTrack);

    const zipPull = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.022, 0.044, 0.018)),
      zipperMetalMat,
    );
    zipPull.position.set(0, 0.245, 0.191);
    zipPull.rotation.x = 0.12;
    this.chest.add(zipPull);

    // Subtle supernatural rune sigil flanking the upper chest armor
    const chestSigil = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.044, 0)),
      this.auraMat,
    );
    chestSigil.scale.set(1, 1.3, 0.4);
    chestSigil.position.set(0, 0.15, 0.184);
    this.chest.add(chestSigil);

    // High structured guardian collar (inspired by the raised black hoodie/jacket collar)
    const collarArc = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.132, 0.145, 0.095, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56)),
      this.armorMat,
    );
    collarArc.position.set(0, 0.345, -0.005);
    collarArc.rotation.y = Math.PI;
    collarArc.castShadow = true;
    this.chest.add(collarArc);

    const collarInner = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.126, 0.138, 0.092, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56)),
      tatteredClothMat,
    );
    collarInner.position.set(0, 0.345, -0.005);
    collarInner.rotation.y = Math.PI;
    this.chest.add(collarInner);

    // Subtle amber-gold collar cord toggles (echoing reference jacket collar detail)
    for (const side of [-1, 1]) {
      const collarFlap = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.058, 0.085, 0.032)),
        this.armorMat,
      );
      collarFlap.position.set(side * 0.068, 0.338, 0.118);
      collarFlap.rotation.y = side * -0.45;
      collarFlap.rotation.x = -0.18;
      this.chest.add(collarFlap);

      const togglePin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 8)),
        collarToggleMat,
      );
      togglePin.position.set(side * 0.072, 0.348, 0.134);
      this.chest.add(togglePin);
    }

    // Sleeveless shoulder armor trim with subtle violet energy seams
    for (const side of [-1, 1]) {
      const shoulderRim = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.115, 0.075, 0.235)),
        this.armorMat,
      );
      shoulderRim.position.set(side * 0.258, 0.292, 0);
      shoulderRim.rotation.z = side * -0.22;
      shoulderRim.castShadow = true;
      this.chest.add(shoulderRim);

      const seamGlow = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.022, 0.055, 0.205)),
        this.auraMat,
      );
      seamGlow.position.set(side * 0.212, 0.282, 0);
      this.chest.add(seamGlow);
    }

    // --- Sturdy Neck & Reference-Matched Sculpted Head ---
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.33, 0);
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.074, 0.088, 0.115, 14)),
      this.skinMat,
    );
    neckMesh.position.set(0, 0.052, -0.006);
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    this.head = new THREE.Group();
    this.head.name = 'GuardianHead';
    this.head.position.set(0, 0.1, 0);
    this.neck.add(this.head);

    // 1. Vertex-sculpted broad oval cranium + sturdy jaw
    const cranium = new THREE.Mesh(
      track(createSculptedGuardianHeadGeometry()),
      this.skinMat,
    );
    cranium.castShadow = true;
    cranium.receiveShadow = true;
    this.head.add(cranium);

    // 2. Natural rounded ears on both sides
    for (const side of [-1, 1]) {
      const earOuter = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.026, 10, 10)),
        this.skinMat,
      );
      earOuter.scale.set(0.45, 1.15, 0.72);
      earOuter.position.set(side * 0.122, 0.134, -0.008);
      earOuter.rotation.y = side * -0.28;
      earOuter.castShadow = true;
      this.head.add(earOuter);

      const earInner = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.015, 8, 8)),
        lipMat,
      );
      earInner.scale.set(0.35, 0.85, 0.55);
      earInner.position.set(side * 0.124, 0.133, -0.004);
      earInner.rotation.y = side * -0.28;
      this.head.add(earInner);
    }

    // 3. Sculpted Nose (straight medium bridge + rounded tip + alar nostril wings)
    const noseBridge = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0115, 0.016, 0.052, 10)),
      this.skinMat,
    );
    noseBridge.scale.set(1.08, 1, 0.92);
    noseBridge.position.set(0, 0.132, 0.119);
    noseBridge.rotation.x = -0.26;
    noseBridge.castShadow = true;
    this.head.add(noseBridge);

    const noseTip = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0185, 12, 10)),
      this.skinMat,
    );
    noseTip.scale.set(1.12, 0.88, 1.05);
    noseTip.position.set(0, 0.109, 0.13);
    noseTip.castShadow = true;
    this.head.add(noseTip);

    for (const side of [-1, 1]) {
      const nostrilWing = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0115, 10, 8)),
        this.skinMat,
      );
      nostrilWing.scale.set(0.95, 0.8, 0.95);
      nostrilWing.position.set(side * 0.0145, 0.107, 0.123);
      this.head.add(nostrilWing);

      const nostrilHole = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0052, 8, 6)),
        mouthLineMat,
      );
      nostrilHole.scale.set(0.9, 0.45, 1.05);
      nostrilHole.position.set(side * 0.0105, 0.102, 0.125);
      this.head.add(nostrilHole);
    }

    // 4. Calm Serious Lips & Mouth (sculpted upper bow, fuller lower lip, parting line)
    for (const side of [-1, 1]) {
      const upperLipHalf = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0155, 10, 8)),
        lipMat,
      );
      upperLipHalf.scale.set(1.35, 0.42, 0.72);
      upperLipHalf.position.set(side * 0.012, 0.072, 0.121);
      upperLipHalf.rotation.z = side * -0.1;
      upperLipHalf.rotation.y = side * 0.18;
      this.head.add(upperLipHalf);
    }

    const lowerLip = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.022, 12, 10)),
      lipMat,
    );
    lowerLip.scale.set(1.25, 0.45, 0.75);
    lowerLip.position.set(0, 0.06, 0.12);
    this.head.add(lowerLip);

    const mouthPart = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.044, 0.0032, 0.012)),
      mouthLineMat,
    );
    mouthPart.position.set(0, 0.066, 0.126);
    this.head.add(mouthPart);

    // 5. Thick Straight Low-Set Dark Eyebrows (key likeness trait from photo)
    for (const side of [-1, 1]) {
      const browInner = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.032, 0.0125, 0.016)),
        hairBeardMat,
      );
      browInner.position.set(side * 0.026, 0.159, 0.119);
      browInner.rotation.y = side * 0.12;
      browInner.rotation.z = side * 0.025;
      this.head.add(browInner);

      const browOuter = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.028, 0.0105, 0.015)),
        hairBeardMat,
      );
      browOuter.position.set(side * 0.053, 0.157, 0.111);
      browOuter.rotation.y = side * 0.34;
      browOuter.rotation.z = side * -0.06;
      this.head.add(browOuter);
    }

    // 6. Deep-Set Calm Human Eyes with Supernatural Glowing Violet Irises
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.039, 0.141, 0.109);
      eyeGroup.rotation.y = side * 0.16;
      this.head.add(eyeGroup);

      // Sclera eyeball
      const eyeball = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0145, 12, 10)),
        scleraMat,
      );
      eyeball.scale.set(1.15, 0.85, 0.85);
      eyeGroup.add(eyeball);

      // Glowing supernatural violet iris (keeps human scale & pupil contrast)
      const iris = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0068, 0.0068, 0.004, 12)),
        this.eyeIrisMat,
      );
      iris.rotation.x = Math.PI / 2;
      iris.position.set(0, -0.0005, 0.0112);
      eyeGroup.add(iris);

      // Crisp dark pupil
      const pupil = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0031, 0.0031, 0.0045, 10)),
        pupilMat,
      );
      pupil.rotation.x = Math.PI / 2;
      pupil.position.set(0, -0.0005, 0.0118);
      eyeGroup.add(pupil);

      // Heavy calm upper eyelid + dark lash line
      const upperLid = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.016, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)),
        this.skinMat,
      );
      upperLid.scale.set(1.18, 0.82, 0.92);
      upperLid.position.set(0, 0.0035, 0.001);
      upperLid.rotation.x = 0.24;
      eyeGroup.add(upperLid);

      const upperLash = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.028, 0.0028, 0.006)),
        lashRimMat,
      );
      upperLash.position.set(0, 0.0042, 0.012);
      eyeGroup.add(upperLash);

      // Lower eyelid rim
      const lowerLid = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.027, 0.005, 0.009)),
        this.skinMat,
      );
      lowerLid.position.set(0, -0.0072, 0.009);
      eyeGroup.add(lowerLid);
    }

    this.eyeGlowLight = new THREE.PointLight(
      0xa855f7,
      isSoftwareGl ? 0.55 : 0.95,
      3.0,
      2,
    );
    this.eyeGlowLight.position.set(0, 0.145, 0.22);
    this.head.add(this.eyeGlowLight);

    // 7. Short Cropped Curly Dark Hair with Faded Sides (matching photo silhouette)
    // Upper/back fitted hair cap leaving broad forehead exposed
    const hairCap = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          0.129,
          24,
          16,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.5,
        ),
      ),
      hairBeardMat,
    );
    hairCap.scale.set(0.97, 1.06, 1.03);
    hairCap.position.set(0, 0.146, -0.016);
    hairCap.rotation.x = -0.22; // exposes broad forehead cleanly
    hairCap.castShadow = true;
    this.head.add(hairCap);

    // Back nape short fade
    const napeFade = new THREE.Mesh(
      track(
        new THREE.CylinderGeometry(
          0.114,
          0.095,
          0.085,
          14,
          1,
          false,
          Math.PI * 0.65,
          Math.PI * 0.7,
        ),
      ),
      sideFadeMat,
    );
    napeFade.position.set(0, 0.105, -0.018);
    this.head.add(napeFade);

    // Faded tight temple side panels
    for (const side of [-1, 1]) {
      const templeFade = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.018, 0.072, 0.068)),
        sideFadeMat,
      );
      templeFade.position.set(side * 0.114, 0.165, 0.016);
      templeFade.rotation.y = side * -0.18;
      this.head.add(templeFade);
    }

    // Short curly crown tufts (dense natural short curls, NOT a tall boxy slab)
    const curlCoords: Array<[number, number, number, number]> = [
      [0, 0.246, 0.072, 0.025],
      [-0.036, 0.242, 0.068, 0.024],
      [0.036, 0.242, 0.068, 0.024],
      [-0.068, 0.232, 0.055, 0.022],
      [0.068, 0.232, 0.055, 0.022],
      [0, 0.264, 0.032, 0.028],
      [-0.044, 0.258, 0.028, 0.026],
      [0.044, 0.258, 0.028, 0.026],
      [-0.082, 0.244, 0.015, 0.023],
      [0.082, 0.244, 0.015, 0.023],
      [0, 0.268, -0.018, 0.029],
      [-0.048, 0.26, -0.024, 0.026],
      [0.048, 0.26, -0.024, 0.026],
      [-0.085, 0.24, -0.032, 0.023],
      [0.085, 0.24, -0.032, 0.023],
      [0, 0.252, -0.068, 0.027],
      [-0.048, 0.244, -0.068, 0.024],
      [0.048, 0.244, -0.068, 0.024],
    ];
    for (const [cx, cy, cz, cr] of curlCoords) {
      const tuft = new THREE.Mesh(
        track(new THREE.SphereGeometry(cr, 10, 8)),
        hairBeardMat,
      );
      tuft.scale.set(1.15, 0.78, 1.12);
      tuft.position.set(cx, cy, cz);
      tuft.castShadow = true;
      this.head.add(tuft);
    }

    // 8. Clean-Cheek Jawline-and-Chin Beard + Trimmed Mustache (exact photo layout)
    // Sideburns descending into lower-jawline strap (leaves upper cheeks clean!)
    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.019, 0.064, 0.028)),
        hairBeardMat,
      );
      sideburn.position.set(side * 0.111, 0.106, 0.028);
      sideburn.rotation.x = 0.24;
      sideburn.rotation.y = side * -0.15;
      this.head.add(sideburn);

      const jawAngleBeard = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.033, 10, 8)),
        hairBeardMat,
      );
      jawAngleBeard.scale.set(0.65, 1.08, 1.48);
      jawAngleBeard.position.set(side * 0.095, 0.058, 0.042);
      jawAngleBeard.rotation.y = side * 0.36;
      jawAngleBeard.rotation.x = 0.32;
      jawAngleBeard.castShadow = true;
      this.head.add(jawAngleBeard);

      const lowerJawBeard = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.032, 10, 8)),
        hairBeardMat,
      );
      lowerJawBeard.scale.set(1.12, 0.92, 1.25);
      lowerJawBeard.position.set(side * 0.058, 0.034, 0.084);
      lowerJawBeard.rotation.y = side * 0.55;
      lowerJawBeard.castShadow = true;
      this.head.add(lowerJawBeard);
    }

    // Rounded chin beard cup (smooth rounded jawline beard, NOT a pointy cone)
    const chinBeard = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.052, 14, 12)),
      hairBeardMat,
    );
    chinBeard.scale.set(1.16, 0.74, 0.95);
    chinBeard.position.set(0, 0.022, 0.088);
    chinBeard.castShadow = true;
    this.head.add(chinBeard);

    const underChinBeard = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.062, 12, 10)),
      hairBeardMat,
    );
    underChinBeard.scale.set(1.22, 0.56, 1.15);
    underChinBeard.position.set(0, 0.015, 0.048);
    this.head.add(underChinBeard);

    // Subtle trimmed soul-patch connector below lower lip
    const soulPatch = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.015, 8, 8)),
      hairBeardMat,
    );
    soulPatch.scale.set(0.85, 1.25, 0.45);
    soulPatch.position.set(0, 0.043, 0.118);
    this.head.add(soulPatch);

    // Neatly trimmed contoured mustache above upper lip (leaves skin gap to cheeks)
    for (const side of [-1, 1]) {
      const mustacheHalf = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.016, 10, 8)),
        hairBeardMat,
      );
      mustacheHalf.scale.set(1.55, 0.42, 0.56);
      mustacheHalf.position.set(side * 0.018, 0.084, 0.12);
      mustacheHalf.rotation.z = side * -0.22;
      mustacheHalf.rotation.y = side * 0.24;
      this.head.add(mustacheHalf);
    }

    // --- Muscular Exposed Arms + Dark Armored Bracers ---
    const buildArm = (side: 1 | -1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.295, 0.26, 0);
      this.chest.add(shoulder);

      const deltoid = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.072, 12, 10)),
        this.skinMat,
      );
      deltoid.castShadow = true;
      shoulder.add(deltoid);

      const bicep = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.058, 0.05, 0.27, 12)),
        this.skinMat,
      );
      bicep.position.y = -0.14;
      bicep.castShadow = true;
      shoulder.add(bicep);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);

      // Dark forearm bracer
      const bracer = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.054, 0.044, 0.25, 12)),
        this.armorMat,
      );
      bracer.position.y = -0.13;
      bracer.castShadow = true;
      elbow.add(bracer);

      const bracerGlow = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.018, 0.16, 0.02)),
        this.auraMat,
      );
      bracerGlow.position.set(side * 0.042, -0.13, 0.02);
      elbow.add(bracerGlow);

      const fist = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.064, 0.095, 0.075)),
        this.skinMat,
      );
      fist.position.y = -0.29;
      fist.castShadow = true;
      elbow.add(fist);

      return { shoulder, elbow };
    };

    const leftArm = buildArm(1);
    this.leftShoulder = leftArm.shoulder;
    this.leftElbow = leftArm.elbow;

    const rightArm = buildArm(-1);
    this.rightShoulder = rightArm.shoulder;
    this.rightElbow = rightArm.elbow;

    // --- Tactical Trousers + Knee Guards + Heavy Combat Boots ---
    const buildLeg = (side: 1 | -1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.115, -0.05, 0);
      this.pelvis.add(hip);

      const thigh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.096, 0.078, 0.47, 12)),
        tacticalPantsMat,
      );
      thigh.position.y = -0.235;
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      hip.add(thigh);

      // Cargo thigh pocket
      const pocket = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.045, 0.16, 0.12)),
        tacticalPantsMat,
      );
      pocket.position.set(side * 0.082, -0.24, 0.01);
      hip.add(pocket);

      const knee = new THREE.Group();
      knee.position.set(0, -0.47, 0);
      hip.add(knee);

      const kneeGuard = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.095, 0.1, 0.05)),
        this.armorMat,
      );
      kneeGuard.position.set(0, 0.01, 0.068);
      kneeGuard.castShadow = true;
      knee.add(kneeGuard);

      const shin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.074, 0.058, 0.44, 12)),
        tacticalPantsMat,
      );
      shin.position.y = -0.22;
      shin.castShadow = true;
      knee.add(shin);

      const boot = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.118, 0.11, 0.25)),
        bootMat,
      );
      boot.position.set(0, -0.465, 0.038);
      boot.castShadow = true;
      knee.add(boot);

      return { hip, knee };
    };

    const leftLeg = buildLeg(1);
    this.leftHip = leftLeg.hip;
    this.leftKnee = leftLeg.knee;

    const rightLeg = buildLeg(-1);
    this.rightHip = rightLeg.hip;
    this.rightKnee = rightLeg.knee;

    // --- Supernatural Transformation Armor & Energy Weapons (revealed during transform phase) ---
    this.transformGroup = new THREE.Group();
    this.transformGroup.name = 'GuardianTransformedOverlay';
    this.transformGroup.visible = false;
    this.chest.add(this.transformGroup);

    this.transformCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 2.2,
        roughness: 0.2,
        metalness: 0.5,
      }),
    );
    const darkSpikedArmorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0d0b14,
        roughness: 0.34,
        metalness: 0.72,
      }),
    );

    // Expanding Chest Core Ring
    const coreRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.11, 0.018, 8, 20)),
      this.transformCoreMat,
    );
    coreRing.position.set(0, 0.16, 0.185);
    this.transformGroup.add(coreRing);

    // Spiked Obsidian Pauldrons + Back Energy Spines
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.19, 0.11, 0.27)),
        darkSpikedArmorMat,
      );
      pauldron.position.set(side * 0.31, 0.33, 0);
      pauldron.rotation.z = side * -0.35;
      pauldron.castShadow = true;
      this.transformGroup.add(pauldron);

      for (let s = 0; s < 2; s++) {
        const spike = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.032, 0.18 - s * 0.03, 6)),
          this.transformCoreMat,
        );
        spike.position.set(side * (0.35 + s * 0.04), 0.4 + s * 0.02, -0.04 + s * 0.08);
        spike.rotation.z = side * -0.42;
        this.transformGroup.add(spike);
      }

      const backSpine = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.034, 0.28, 6)),
        this.transformCoreMat,
      );
      backSpine.position.set(side * 0.11, 0.28, -0.2);
      backSpine.rotation.x = -0.58;
      backSpine.rotation.z = side * -0.22;
      this.transformGroup.add(backSpine);
    }

    // Forearm Crimson-Violet Energy Blades attached to elbows
    const bladeGeo = track(new THREE.ConeGeometry(0.04, 0.56, 4));
    this.transformLeftBlade = new THREE.Mesh(bladeGeo, this.transformCoreMat);
    this.transformLeftBlade.position.set(0.06, -0.22, 0.12);
    this.transformLeftBlade.rotation.x = Math.PI * 0.52;
    this.transformLeftBlade.visible = false;
    this.leftElbow.add(this.transformLeftBlade);

    this.transformRightBlade = new THREE.Mesh(bladeGeo, this.transformCoreMat);
    this.transformRightBlade.position.set(-0.06, -0.22, 0.12);
    this.transformRightBlade.rotation.x = Math.PI * 0.52;
    this.transformRightBlade.visible = false;
    this.rightElbow.add(this.transformRightBlade);
  }

  public setTransformed(transformed: boolean): void {
    this.transformed = transformed;
    this.transformGroup.visible = transformed;
    this.transformLeftBlade.visible = transformed;
    this.transformRightBlade.visible = transformed;
    if (transformed) {
      this.rootRig.scale.setScalar(1.12);
      this.eyeIrisMat.color.setHex(0xf43f5e);
      this.eyeIrisMat.emissive.setHex(0xe11d48);
      this.auraMat.color.setHex(0xf43f5e);
      this.auraMat.emissive.setHex(0xc026d3);
      this.eyeGlowLight.color.setHex(0xf43f5e);
    } else {
      this.rootRig.scale.setScalar(1.0);
      this.eyeIrisMat.color.setHex(0xc084fc);
      this.eyeIrisMat.emissive.setHex(0x9333ea);
      this.auraMat.color.setHex(0x9333ea);
      this.auraMat.emissive.setHex(0x7e22ce);
      this.eyeGlowLight.color.setHex(0xa855f7);
    }
  }

  public setHitFlash(amount: number): void {
    this.hitFlash = Math.max(this.hitFlash, amount);
  }

  public resetPose(): void {
    this.hitFlash = 0;
    this.stridePhase = 0;
    this.setTransformed(false);
    this.armorMat.emissiveIntensity = 0;
    this.skinMat.emissiveIntensity = 0;
    this.auraMat.emissiveIntensity = 1.35;

    this.rootRig.position.set(0, 0, 0);
    this.rootRig.rotation.set(0, 0, 0);
    this.pelvis.position.y = 1.04;
    this.torso.rotation.set(0, 0, 0);
    this.chest.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.leftHip.rotation.set(0, 0, 0);
    this.rightHip.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
    this.leftShoulder.rotation.set(0, 0, 0.14);
    this.rightShoulder.rotation.set(0, 0, -0.14);
    this.leftElbow.rotation.set(-0.35, 0, 0);
    this.rightElbow.rotation.set(-0.35, 0, 0);
  }

  public updateAnimation(
    state: EnemyAnimationState,
    stateTime: number,
    delta: number,
    elapsed: number,
  ): void {
    const dt = Math.min(delta, 0.05);

    // Hit flash decay on armor & skin
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 5.5);
      this.armorMat.emissive.setHex(0xffffff);
      this.armorMat.emissiveIntensity = this.hitFlash * 0.95;
      this.skinMat.emissive.setHex(0xff7777);
      this.skinMat.emissiveIntensity = this.hitFlash * 0.45;
    } else {
      this.armorMat.emissiveIntensity = 0;
      this.skinMat.emissiveIntensity = 0;
    }

    // Subtle supernatural eye iris pulse & attack/entrance/transform aura flare
    const isEntrance =
      state === 'entrance_descend' || state === 'entrance_roar' || state === 'transform';
    const isAttacking =
      state === 'attack' ||
      state === 'attack_heavy' ||
      state === 'attack_fast' ||
      state === 'attack_jump' ||
      state === 'attack_area';
    this.eyeIrisMat.emissiveIntensity =
      state === 'death'
        ? 0
        : isEntrance
          ? 3.8 + Math.sin(elapsed * 14) * 0.7
          : this.transformed
            ? 2.4 + Math.sin(elapsed * 4.2) * 0.55
            : 1.7 + Math.sin(elapsed * 3.2) * 0.45;
    this.eyeGlowLight.intensity =
      state === 'death'
        ? 0
        : isEntrance
          ? 2.2
          : this.transformed
            ? 1.25 + Math.sin(elapsed * 4.2) * 0.3
            : 0.8 + Math.sin(elapsed * 3.2) * 0.22;
    this.auraMat.emissiveIntensity =
      state === 'death'
        ? 0.15
        : isEntrance
          ? 3.6
          : isAttacking
            ? 2.9
            : this.transformed
              ? 2.1
              : 1.35;
    if (this.transformed) {
      this.transformCoreMat.emissiveIntensity =
        state === 'transform' ? 4.2 : isAttacking ? 3.2 : 2.1 + Math.sin(elapsed * 5) * 0.5;
    }

    // Target pose parameters
    let rootY = 0;
    let rootPitch = 0;
    let rootRoll = 0;
    let pelvisY = 1.04;
    let torsoPitch = 0;
    let chestYaw = 0;
    let headPitch = 0;
    let headYaw = 0;
    let leftHipX = 0;
    let rightHipX = 0;
    let leftKneeX = 0;
    let rightKneeX = 0;
    let leftShX = 0;
    let rightShX = 0;
    let leftShZ = 0.14;
    let rightShZ = -0.14;
    let leftElX = -0.35;
    let rightElX = -0.35;

    if (state === 'idle') {
      pelvisY = 1.04 + Math.sin(elapsed * 2.0) * 0.014;
      torsoPitch = 0.04 + Math.sin(elapsed * 2.0) * 0.015;
      headPitch = -0.03 + Math.sin(elapsed * 1.6) * 0.02;
      headYaw = Math.sin(elapsed * 0.85) * 0.06;
      leftShX = Math.sin(elapsed * 2.0) * 0.04 - 0.1;
      rightShX = -Math.sin(elapsed * 2.0) * 0.04 - 0.1;
      leftElX = -0.42;
      rightElX = -0.42;
    } else if (state === 'walk' || state === 'chase' || state === 'run') {
      const isRun = state === 'run';
      const isChase = state === 'chase';
      const cadence = isRun ? 13.4 : isChase ? 9.6 : 5.2;
      this.stridePhase += dt * cadence;
      const s = Math.sin(this.stridePhase);
      const c = Math.cos(this.stridePhase);
      const legAmp = isRun ? 0.96 : isChase ? 0.72 : 0.42;
      const armAmp = isRun ? 1.02 : isChase ? 0.68 : 0.35;

      leftHipX = s * legAmp;
      rightHipX = -s * legAmp;
      leftKneeX = Math.max(0, -c) * (isRun ? 1.12 : isChase ? 0.85 : 0.48);
      rightKneeX = Math.max(0, c) * (isRun ? 1.12 : isChase ? 0.85 : 0.48);

      leftShX = -s * armAmp;
      rightShX = s * armAmp;
      leftElX = isRun ? -1.08 : isChase ? -0.85 : -0.45;
      rightElX = leftElX;
      torsoPitch = isRun ? 0.3 : isChase ? 0.2 : 0.06;
      headPitch = isRun ? -0.22 : isChase ? -0.14 : -0.02;
      chestYaw = s * (isRun ? 0.2 : isChase ? 0.14 : 0.07);
      pelvisY = 1.04 + Math.abs(s) * (isRun ? 0.068 : isChase ? 0.045 : 0.02);
    } else if (state === 'attack') {
      // Normal sweep smash (0..0.92s)
      const t = Math.min(1, stateTime / 0.92);
      if (t < 0.42) {
        const w = t / 0.42;
        rightShX = -2.35 * w;
        leftShX = -1.65 * w;
        rightElX = -0.55;
        leftElX = -0.65;
        torsoPitch = -0.18 * w;
        headPitch = 0.08 * w;
        chestYaw = -0.35 * w;
      } else if (t < 0.68) {
        const s = (t - 0.42) / 0.26;
        rightShX = -2.35 + s * 2.95;
        leftShX = -1.65 + s * 2.15;
        rightElX = -0.3;
        leftElX = -0.35;
        torsoPitch = -0.18 + s * 0.56;
        headPitch = -0.18 * s;
        chestYaw = -0.35 + s * 0.75;
      } else {
        const r = (t - 0.68) / 0.24;
        rightShX = 0.6 * (1 - r);
        leftShX = 0.5 * (1 - r);
        torsoPitch = 0.38 * (1 - r);
        headPitch = -0.14 * (1 - r);
        chestYaw = 0.4 * (1 - r);
      }
    } else if (state === 'attack_heavy') {
      // Long overhead windup (0..0.52), crushing double-fist slam (0.52..0.76), follow-through
      const t = Math.min(1, stateTime / 1.18);
      if (t < 0.45) {
        const w = t / 0.45;
        pelvisY = 1.04 - 0.12 * w;
        torsoPitch = -0.28 * w;
        leftShX = -2.75 * w;
        rightShX = -2.75 * w;
        leftShZ = 0.32 * w;
        rightShZ = -0.32 * w;
        leftElX = -0.25;
        rightElX = -0.25;
      } else if (t < 0.68) {
        const s = (t - 0.45) / 0.23;
        pelvisY = 0.92 - 0.16 * s;
        torsoPitch = -0.28 + s * 0.88;
        leftShX = -2.75 + s * 3.45;
        rightShX = -2.75 + s * 3.45;
        leftKneeX = 0.42 * s;
        rightKneeX = 0.42 * s;
      } else {
        const r = (t - 0.68) / 0.32;
        pelvisY = 0.76 + 0.28 * r;
        torsoPitch = 0.6 * (1 - r);
        leftShX = 0.7 * (1 - r);
        rightShX = 0.7 * (1 - r);
      }
    } else if (state === 'attack_fast') {
      // Snappy twin horizontal cross-slashes (0..0.58s)
      const t = Math.min(1, stateTime / 0.58);
      if (t < 0.32) {
        const w = t / 0.32;
        chestYaw = -0.7 * w;
        rightShX = -1.45 * w;
        leftShX = 0.45 * w;
        torsoPitch = 0.18 * w;
      } else if (t < 0.65) {
        const s = (t - 0.32) / 0.33;
        chestYaw = -0.7 + s * 1.45;
        rightShX = -1.45 + s * 2.15;
        leftShX = 0.45 - s * 1.95;
        torsoPitch = 0.25;
      } else {
        const r = (t - 0.65) / 0.35;
        chestYaw = 0.75 * (1 - r);
        leftShX = -1.5 * (1 - r);
        torsoPitch = 0.25 * (1 - r);
      }
    } else if (state === 'attack_jump') {
      // Crouch -> leap arc -> meteor fist slam (0..1.05s)
      const t = Math.min(1, stateTime / 1.05);
      if (t < 0.22) {
        const c = t / 0.22;
        pelvisY = 1.04 - 0.24 * c;
        torsoPitch = 0.32 * c;
        leftKneeX = 0.6 * c;
        rightKneeX = 0.6 * c;
      } else if (t < 0.74) {
        const arc = (t - 0.22) / 0.52;
        rootY = Math.sin(arc * Math.PI) * 2.05;
        leftShX = -2.45 * arc;
        rightShX = -2.45 * arc;
        torsoPitch = 0.28 - arc * 0.45;
        leftHipX = -0.35;
        rightHipX = 0.25;
      } else {
        const l = (t - 0.74) / 0.26;
        pelvisY = 1.04 - 0.28 * (1 - l);
        torsoPitch = 0.52 * (1 - l);
        leftShX = 0.65 * (1 - l);
        rightShX = 0.65 * (1 - l);
      }
    } else if (state === 'attack_area') {
      // Charge energy -> slam fists into ground unleashing AoE wave (0..1.25s)
      const t = Math.min(1, stateTime / 1.25);
      if (t < 0.5) {
        const c = t / 0.5;
        pelvisY = 1.04 + 0.14 * c;
        torsoPitch = -0.25 * c;
        leftShX = -1.55 * c;
        rightShX = -1.55 * c;
        leftShZ = 0.85 * c;
        rightShZ = -0.85 * c;
        headPitch = -0.32 * c;
      } else if (t < 0.72) {
        const s = (t - 0.5) / 0.22;
        pelvisY = 1.18 - 0.42 * s;
        torsoPitch = -0.25 + s * 0.82;
        leftShX = -1.55 + s * 2.35;
        rightShX = -1.55 + s * 2.35;
        leftShZ = 0.85 - s * 0.7;
        rightShZ = -0.85 + s * 0.7;
      } else {
        const r = (t - 0.72) / 0.28;
        pelvisY = 0.76 + 0.28 * r;
        torsoPitch = 0.57 * (1 - r);
      }
    } else if (state === 'defend') {
      // Crossed armored forearms shield stance
      pelvisY = 0.94;
      torsoPitch = 0.16;
      chestYaw = 0.18;
      leftShX = -1.1;
      rightShX = -1.1;
      leftShZ = -0.25;
      rightShZ = 0.25;
      leftElX = -1.62;
      rightElX = -1.62;
    } else if (state === 'evade') {
      // Agile sidestep lean
      pelvisY = 0.92;
      torsoPitch = 0.22;
      rootRoll = 0.24;
      leftHipX = -0.35;
      rightHipX = 0.35;
      leftShZ = 0.45;
      rightShZ = -0.45;
    } else if (state === 'recover') {
      // Exhausted heavy-breathing punish window
      const breath = Math.sin(elapsed * 8.5);
      pelvisY = 0.96 + breath * 0.025;
      torsoPitch = 0.28 + breath * 0.04;
      headPitch = 0.24;
      leftShX = 0.22;
      rightShX = 0.22;
      leftElX = -0.2;
      rightElX = -0.2;
    } else if (state === 'transform') {
      // Supernatural power surge transformation pose
      const t = Math.min(1, stateTime / 1.5);
      if (t < 0.36) {
        const c = t / 0.36;
        pelvisY = 1.04 - 0.22 * c;
        torsoPitch = 0.35 * c;
        leftShX = -0.45 * c;
        rightShX = -0.45 * c;
        leftElX = -1.35 * c;
        rightElX = -1.35 * c;
      } else {
        const surge = Math.min(1, (t - 0.36) / 0.32);
        pelvisY = 0.82 + 0.3 * surge;
        torsoPitch = 0.35 - 0.65 * surge;
        headPitch = -0.42 * surge;
        leftShX = -1.15 * surge;
        rightShX = -1.15 * surge;
        leftShZ = 0.14 + 0.95 * surge;
        rightShZ = -0.14 - 0.95 * surge;
        leftElX = -0.4;
        rightElX = -0.4;
      }
    } else if (state === 'hit') {
      // Snappy stagger impact
      const t = Math.min(1, stateTime / 0.36);
      const recoil = t < 0.32 ? t / 0.32 : 1 - (t - 0.32) / 0.68;
      torsoPitch = -0.44 * recoil;
      headPitch = -0.32 * recoil;
      chestYaw = 0.34 * recoil;
      pelvisY = 1.04 - 0.07 * recoil;
      leftHipX = -0.18 * recoil;
      rightHipX = 0.12 * recoil;
      leftKneeX = 0.25 * recoil;
      rightKneeX = 0.18 * recoil;
      leftShX = 0.45 * recoil;
      rightShX = 0.45 * recoil;
      leftShZ = 0.46;
      rightShZ = -0.46;
    } else if (state === 'entrance_descend') {
      // Airborne sky-descent dive posture
      torsoPitch = 0.34;
      headPitch = -0.24;
      pelvisY = 0.94;
      leftHipX = -0.45;
      rightHipX = -0.25;
      leftKneeX = 0.72;
      rightKneeX = 0.48;
      leftShX = -0.45;
      rightShX = -0.45;
      leftShZ = 0.62;
      rightShZ = -0.62;
      leftElX = -0.55;
      rightElX = -0.55;
    } else if (state === 'entrance_roar') {
      const squatPhase = Math.max(0, 1 - stateTime / 0.32);
      const roarPhase = Math.min(1, Math.max(0, (stateTime - 0.28) / 0.45));
      pelvisY = 1.04 - 0.34 * squatPhase + 0.04 * roarPhase;
      torsoPitch = 0.48 * squatPhase - 0.26 * roarPhase;
      headPitch = 0.2 * squatPhase - 0.35 * roarPhase;
      leftHipX = -0.48 * squatPhase;
      rightHipX = -0.48 * squatPhase;
      leftKneeX = 0.88 * squatPhase;
      rightKneeX = 0.88 * squatPhase;
      leftShX = 0.35 * squatPhase - 0.85 * roarPhase;
      rightShX = 0.35 * squatPhase - 0.85 * roarPhase;
      leftShZ = 0.35 + 0.65 * roarPhase;
      rightShZ = -0.35 - 0.65 * roarPhase;
      leftElX = -0.95 * roarPhase - 0.4 * squatPhase;
      rightElX = -0.95 * roarPhase - 0.4 * squatPhase;
    } else if (state === 'death') {
      const t = Math.min(1, stateTime / 1.1);
      const ease = 1 - Math.pow(1 - t, 2);
      rootPitch = -ease * (Math.PI * 0.48);
      rootY = ease * 0.18;
      headPitch = 0.28 * ease;
      leftShX = -0.6 * ease;
      rightShX = -0.4 * ease;
      leftShZ = 0.45 * ease;
      rightShZ = -0.45 * ease;
    }

    const dampSpeed = isAttacking || state === 'hit' || state === 'evade' ? 20 : 12;
    this.rootRig.position.y = THREE.MathUtils.damp(this.rootRig.position.y, rootY, dampSpeed, dt);
    this.rootRig.rotation.x = THREE.MathUtils.damp(this.rootRig.rotation.x, rootPitch, 10, dt);
    this.rootRig.rotation.z = THREE.MathUtils.damp(this.rootRig.rotation.z, rootRoll, 14, dt);
    this.pelvis.position.y = THREE.MathUtils.damp(this.pelvis.position.y, pelvisY, dampSpeed, dt);
    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, torsoPitch, dampSpeed, dt);
    this.chest.rotation.y = THREE.MathUtils.damp(this.chest.rotation.y, chestYaw, dampSpeed, dt);
    this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, headPitch, dampSpeed, dt);
    this.head.rotation.y = THREE.MathUtils.damp(this.head.rotation.y, headYaw, 8, dt);

    this.leftHip.rotation.x = THREE.MathUtils.damp(this.leftHip.rotation.x, leftHipX, dampSpeed, dt);
    this.rightHip.rotation.x = THREE.MathUtils.damp(this.rightHip.rotation.x, rightHipX, dampSpeed, dt);
    this.leftKnee.rotation.x = THREE.MathUtils.damp(this.leftKnee.rotation.x, leftKneeX, dampSpeed, dt);
    this.rightKnee.rotation.x = THREE.MathUtils.damp(this.rightKnee.rotation.x, rightKneeX, dampSpeed, dt);

    this.leftShoulder.rotation.x = THREE.MathUtils.damp(this.leftShoulder.rotation.x, leftShX, dampSpeed, dt);
    this.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rightShoulder.rotation.x, rightShX, dampSpeed, dt);
    this.leftShoulder.rotation.z = THREE.MathUtils.damp(this.leftShoulder.rotation.z, leftShZ, dampSpeed, dt);
    this.rightShoulder.rotation.z = THREE.MathUtils.damp(this.rightShoulder.rotation.z, rightShZ, dampSpeed, dt);
    this.leftElbow.rotation.x = THREE.MathUtils.damp(this.leftElbow.rotation.x, leftElX, dampSpeed, dt);
    this.rightElbow.rotation.x = THREE.MathUtils.damp(this.rightElbow.rotation.x, rightElX, dampSpeed, dt);
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}

export interface GuardianStepEvents {
  dealtDamageToPlayer: number;
  justStartedAttack: boolean;
  activeAttackType: GuardianAttackType | null;
  justStartedAreaTelegraph: boolean;
  justTriggeredAreaExplosion: boolean;
  justDefeated: boolean;
  emitDescentSmoke: boolean;
  emitDescentWind: boolean;
  justLandedImpact: boolean;
  justRoaredAtGate: boolean;
  justStartedTransform: boolean;
  justFinishedEntrance: boolean;
  justFootstep: boolean;
  footstepIsRunning: boolean;
}

export interface GuardianDamageResult {
  killed: boolean;
  actualDamage: number;
  wasDefended: boolean;
  wasEvaded: boolean;
}

/**
 * Combat & AI Controller for THE FIRST GUARDIAN.
 * Supports sky-descent + transformation cinematic, 5 non-repeating attack variations,
 * defensive parry stance, evasive sidesteps, post-heavy recovery windows, and respawn.
 */
export class FirstGuardianController {
  public readonly name = 'THE FIRST GUARDIAN';
  public readonly model: IEnemyCharacterModel;
  public readonly position = new THREE.Vector3();
  public yaw = 0;

  public health = 280;
  public readonly maxHealth = 280;
  public defeated = false;
  public transformed = false;
  public animState: EnemyAnimationState = 'idle';
  public activeAttackType: GuardianAttackType | null = null;
  public attackTelegraph: string | null = null;

  private readonly homePosition = new THREE.Vector3();
  private stateTime = 0;
  private attackCooldownTimer = 0;
  private attackStrikeResolved = false;
  private lastAttackType: GuardianAttackType | null = null;
  private patrolAngle = 0;
  private strideAccum = 0;
  private evadeDirX = 0;
  private evadeDirZ = 0;
  private jumpOriginX = 0;
  private jumpOriginZ = 0;
  private jumpTargetX = 0;
  private jumpTargetZ = 0;
  private areaTelegraphSent = false;

  // Cinematic Sky-Descent + Transformation Entrance State
  private entranceActive = false;
  private entranceTimer = 0;
  private entranceLanded = false;
  private entranceRoared = false;
  private entranceTransformed = false;
  private smokeEmitAccum = 0;
  private windEmitAccum = 0;

  private readonly detectRange = 15.0;
  private readonly attackRange = 2.6;
  private readonly walkSpeed = 1.5;
  private readonly chaseSpeed = 3.45;
  private readonly runSpeed = 4.9;
  private readonly enemyRadius = 0.52;

  private colliders: ColliderBox[];

  constructor(
    spawnPos: THREE.Vector3,
    colliders: ColliderBox[],
    isSoftwareGl: boolean,
    alreadyDefeated = false,
  ) {
    this.homePosition.copy(spawnPos);
    this.position.copy(spawnPos);
    this.colliders = colliders;
    this.model = new ProceduralGuardianCharacter(isSoftwareGl);
    this.model.group.position.copy(this.position);

    if (alreadyDefeated) {
      this.defeated = true;
      this.health = 0;
      this.animState = 'death';
      this.stateTime = 1.5;
      this.model.updateAnimation('death', 1.5, 0.016, 0);
    }
  }

  public isEntranceActive(): boolean {
    return this.entranceActive;
  }

  public startEntranceCinematic(spawnPos: THREE.Vector3): void {
    if (this.defeated) return;
    this.homePosition.copy(spawnPos);
    this.position.set(spawnPos.x, 16.5, spawnPos.z);
    this.yaw = 0; // Face the room gate (+Z)
    this.entranceActive = true;
    this.entranceTimer = 0;
    this.entranceLanded = false;
    this.entranceRoared = false;
    this.entranceTransformed = false;
    this.transformed = false;
    this.activeAttackType = null;
    this.attackTelegraph = null;
    this.smokeEmitAccum = 0;
    this.windEmitAccum = 0;
    this.animState = 'entrance_descend';
    this.stateTime = 0;
    this.attackCooldownTimer = 0.85;
    this.attackStrikeResolved = false;
    this.model.resetPose();
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.yaw;
  }

  public takeDamage(
    amount: number,
    knockbackDir?: THREE.Vector3,
    knockbackStrength = 0.45,
    rng: () => number = Math.random,
  ): GuardianDamageResult {
    if (this.defeated || this.entranceActive || amount <= 0) {
      return { killed: false, actualDamage: 0, wasDefended: false, wasEvaded: false };
    }

    // Active defensive stance mitigates 50% incoming damage
    const isDefending = this.animState === 'defend';
    const effectiveDamage = isDefending ? Math.max(1, Math.round(amount * 0.5)) : amount;

    const prevHealth = this.health;
    this.health = Math.max(0, this.health - effectiveDamage);
    const actualDamage = Math.max(0, prevHealth - this.health);
    this.model.setHitFlash(isDefending ? 0.45 : 1);

    if (knockbackDir && knockbackDir.lengthSq() > 0.001) {
      const kbScale = isDefending ? 0.35 : 1;
      this.position.x += knockbackDir.x * knockbackStrength * kbScale;
      this.position.z += knockbackDir.z * knockbackStrength * kbScale;
      this.resolveCollisions();
    }

    if (this.health <= 0) {
      this.defeated = true;
      this.activeAttackType = null;
      this.attackTelegraph = null;
      this.animState = 'death';
      this.stateTime = 0;
      return { killed: true, actualDamage, wasDefended: isDefending, wasEvaded: false };
    }

    // Reactive Defense or Evasion when neutral (never interrupts player punish during 'recover')
    const isAttacking =
      this.animState === 'attack' ||
      this.animState === 'attack_heavy' ||
      this.animState === 'attack_fast' ||
      this.animState === 'attack_jump' ||
      this.animState === 'attack_area';

    if (!isAttacking && this.animState !== 'recover' && this.animState !== 'defend' && this.animState !== 'evade') {
      const reactionRoll = rng();
      if (reactionRoll < 0.18) {
        // Enter defensive guard stance for 0.72s
        this.animState = 'defend';
        this.stateTime = 0;
        this.attackTelegraph = 'الحارس في وضعية دفاع!';
      } else if (reactionRoll < 0.3) {
        // Quick evasive sidestep
        const perpSign = rng() < 0.5 ? 1 : -1;
        const kx = knockbackDir?.x ?? 0;
        const kz = knockbackDir?.z ?? 1;
        this.evadeDirX = -kz * perpSign;
        this.evadeDirZ = kx * perpSign;
        this.animState = 'evade';
        this.stateTime = 0;
        this.attackTelegraph = null;
      } else {
        this.animState = 'hit';
        this.stateTime = 0;
      }
    }

    return { killed: false, actualDamage, wasDefended: isDefending, wasEvaded: false };
  }

  public reset(spawnPos: THREE.Vector3): void {
    this.homePosition.copy(spawnPos);
    this.position.copy(spawnPos);
    this.position.y = 0;
    this.yaw = 0;
    this.patrolAngle = 0;
    this.strideAccum = 0;
    this.health = this.maxHealth;
    this.defeated = false;
    this.transformed = false;
    this.entranceActive = false;
    this.entranceTimer = 0;
    this.entranceLanded = false;
    this.entranceRoared = false;
    this.entranceTransformed = false;
    this.animState = 'idle';
    this.activeAttackType = null;
    this.attackTelegraph = null;
    this.lastAttackType = null;
    this.stateTime = 0;
    this.attackCooldownTimer = 0;
    this.attackStrikeResolved = false;
    this.model.resetPose();
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.yaw;
  }

  /**
   * Selects a varied attack type, guaranteeing the same attack is never repeated back-to-back.
   */
  public selectNextAttackType(distToPlayer: number, rng: () => number = Math.random): GuardianAttackType {
    const candidates: GuardianAttackType[] =
      distToPlayer > 3.1
        ? ['jump', 'area', 'fast']
        : ['normal', 'heavy', 'fast', 'area', 'jump'];
    const filtered = candidates.filter((c) => c !== this.lastAttackType);
    const pool = filtered.length > 0 ? filtered : candidates;
    const chosen = pool[Math.floor(rng() * pool.length)] ?? 'normal';
    this.lastAttackType = chosen;
    return chosen;
  }

  private beginAttack(type: GuardianAttackType, playerPos: THREE.Vector3): void {
    this.activeAttackType = type;
    this.attackStrikeResolved = false;
    this.areaTelegraphSent = false;
    this.stateTime = 0;

    if (type === 'heavy') {
      this.animState = 'attack_heavy';
      this.attackTelegraph = 'ضربة ساحقة! راوغ [Q]';
    } else if (type === 'fast') {
      this.animState = 'attack_fast';
      this.attackTelegraph = 'هجوم خاطف!';
    } else if (type === 'jump') {
      this.animState = 'attack_jump';
      this.jumpOriginX = this.position.x;
      this.jumpOriginZ = this.position.z;
      this.jumpTargetX = playerPos.x;
      this.jumpTargetZ = playerPos.z;
      this.attackTelegraph = 'قفزة ساحقة! ابتعد!';
    } else if (type === 'area') {
      this.animState = 'attack_area';
      this.attackTelegraph = 'موجة طاقة محيطة! راوغ [Q]';
    } else {
      this.animState = 'attack';
      this.attackTelegraph = null;
    }
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInRoom: boolean,
  ): GuardianStepEvents {
    const dt = Math.min(delta, 0.05);
    this.stateTime += dt;
    this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);

    const events: GuardianStepEvents = {
      dealtDamageToPlayer: 0,
      justStartedAttack: false,
      activeAttackType: this.activeAttackType,
      justStartedAreaTelegraph: false,
      justTriggeredAreaExplosion: false,
      justDefeated: false,
      emitDescentSmoke: false,
      emitDescentWind: false,
      justLandedImpact: false,
      justRoaredAtGate: false,
      justStartedTransform: false,
      justFinishedEntrance: false,
      justFootstep: false,
      footstepIsRunning: false,
    };

    if (this.defeated) {
      this.model.updateAnimation('death', this.stateTime, dt, elapsed);
      return events;
    }

    if (this.entranceActive) {
      this.entranceTimer += dt;
      const descendDuration = 1.05;
      const roarDuration = 1.05;
      const transformDuration = 1.5;

      if (this.entranceTimer < descendDuration) {
        const progress = this.entranceTimer / descendDuration;
        const fallEase = progress * progress;
        this.position.y = 16.5 * (1 - fallEase);
        this.animState = 'entrance_descend';
        if (!this.entranceRoared && progress >= 0.35) {
          this.entranceRoared = true;
          events.justRoaredAtGate = true;
        }
        this.smokeEmitAccum += dt;
        if (this.smokeEmitAccum >= 0.045) {
          this.smokeEmitAccum = 0;
          events.emitDescentSmoke = true;
        }
        this.windEmitAccum += dt;
        if (this.windEmitAccum >= 0.09) {
          this.windEmitAccum = 0;
          events.emitDescentWind = true;
        }
      } else if (this.entranceTimer < descendDuration + roarDuration) {
        this.position.y = 0;
        if (!this.entranceLanded) {
          this.entranceLanded = true;
          this.animState = 'entrance_roar';
          this.stateTime = 0;
          events.justLandedImpact = true;
        }
      } else if (this.entranceTimer < descendDuration + roarDuration + transformDuration) {
        this.position.y = 0;
        if (!this.entranceTransformed) {
          this.entranceTransformed = true;
          this.transformed = true;
          this.model.setTransformed?.(true);
          this.animState = 'transform';
          this.stateTime = 0;
          events.justStartedTransform = true;
        }
      } else {
        this.entranceActive = false;
        this.animState = 'idle';
        this.stateTime = 0;
        events.justFinishedEntrance = true;
      }

      this.model.group.position.copy(this.position);
      this.model.group.rotation.y = this.yaw;
      this.model.updateAnimation(this.animState, this.stateTime, dt, elapsed);
      return events;
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;

    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const distToPlayer = Math.hypot(dx, dz);

    if (this.animState === 'hit') {
      if (this.stateTime >= 0.32) {
        this.animState = distToPlayer > 4.4 ? 'run' : 'chase';
        this.stateTime = 0;
      }
    } else if (this.animState === 'defend') {
      if (distToPlayer > 0.1) this.turnToward(Math.atan2(dx, dz), dt, 10);
      if (this.stateTime >= 0.72) {
        this.attackTelegraph = null;
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 0.4;
      }
    } else if (this.animState === 'evade') {
      this.position.x += this.evadeDirX * 5.2 * dt;
      this.position.z += this.evadeDirZ * 5.2 * dt;
      this.resolveCollisions();
      if (distToPlayer > 0.1) this.turnToward(Math.atan2(dx, dz), dt, 10);
      if (this.stateTime >= 0.36) {
        this.animState = 'chase';
        this.stateTime = 0;
        this.attackCooldownTimer = 0.25;
      }
    } else if (this.animState === 'recover') {
      // Punishable recovery window after Heavy or Area attacks
      if (this.stateTime >= 0.92) {
        this.attackTelegraph = null;
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 0.75;
      }
    } else if (this.animState === 'attack') {
      if (this.stateTime < 0.34 && distToPlayer > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 9);
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.45) {
        this.attackStrikeResolved = true;
        if (distToPlayer <= this.attackRange + 0.55) {
          events.dealtDamageToPlayer = 16;
        }
      }
      if (this.stateTime >= 0.92) {
        this.activeAttackType = null;
        this.attackTelegraph = null;
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 1.35;
      }
    } else if (this.animState === 'attack_heavy') {
      if (this.stateTime < 0.42 && distToPlayer > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 6);
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.6) {
        this.attackStrikeResolved = true;
        if (distToPlayer <= this.attackRange + 0.95) {
          events.dealtDamageToPlayer = 26;
        }
      }
      if (this.stateTime >= 1.18) {
        this.activeAttackType = null;
        this.attackTelegraph = 'نافذة هجوم مضاد!';
        this.animState = 'recover';
        this.stateTime = 0;
      }
    } else if (this.animState === 'attack_fast') {
      if (this.stateTime < 0.22 && distToPlayer > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 14);
      }
      if (this.stateTime >= 0.18 && this.stateTime <= 0.36 && distToPlayer > 1.2) {
        const inv = 1 / Math.max(0.001, distToPlayer);
        this.position.x += dx * inv * 5.8 * dt;
        this.position.z += dz * inv * 5.8 * dt;
        this.resolveCollisions();
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.26) {
        this.attackStrikeResolved = true;
        if (distToPlayer <= this.attackRange + 0.5) {
          events.dealtDamageToPlayer = 12;
        }
      }
      if (this.stateTime >= 0.58) {
        this.activeAttackType = null;
        this.attackTelegraph = null;
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 1.05;
      }
    } else if (this.animState === 'attack_jump') {
      if (this.stateTime >= 0.22 && this.stateTime <= 0.78) {
        const leapT = THREE.MathUtils.clamp((this.stateTime - 0.22) / 0.56, 0, 1);
        this.position.x = THREE.MathUtils.lerp(this.jumpOriginX, this.jumpTargetX, leapT);
        this.position.z = THREE.MathUtils.lerp(this.jumpOriginZ, this.jumpTargetZ, leapT);
        this.resolveCollisions();
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.78) {
        this.attackStrikeResolved = true;
        events.justLandedImpact = true;
        if (distToPlayer <= 3.0) {
          events.dealtDamageToPlayer = 22;
        }
      }
      if (this.stateTime >= 1.05) {
        this.activeAttackType = null;
        this.attackTelegraph = null;
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 1.45;
      }
    } else if (this.animState === 'attack_area') {
      if (!this.areaTelegraphSent) {
        this.areaTelegraphSent = true;
        events.justStartedAreaTelegraph = true;
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.64) {
        this.attackStrikeResolved = true;
        events.justTriggeredAreaExplosion = true;
        if (distToPlayer <= 4.2) {
          events.dealtDamageToPlayer = 24;
        }
      }
      if (this.stateTime >= 1.25) {
        this.activeAttackType = null;
        this.attackTelegraph = 'نافذة هجوم مضاد!';
        this.animState = 'recover';
        this.stateTime = 0;
      }
    } else if (playerInRoom && distToPlayer <= this.detectRange) {
      if (distToPlayer > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 9.5);
      }

      if (distToPlayer <= this.attackRange && this.attackCooldownTimer <= 0) {
        const nextType = this.selectNextAttackType(distToPlayer);
        this.beginAttack(nextType, playerPos);
        events.justStartedAttack = true;
        events.activeAttackType = nextType;
      } else if (
        distToPlayer > 3.4 &&
        distToPlayer < 7.2 &&
        this.attackCooldownTimer <= 0 &&
        Math.random() < dt * 1.4
      ) {
        // Long-range gap closer (Jump or Area)
        const gapType = this.selectNextAttackType(distToPlayer);
        this.beginAttack(gapType, playerPos);
        events.justStartedAttack = true;
        events.activeAttackType = gapType;
      } else if (distToPlayer > this.attackRange * 0.88) {
        const shouldRun = distToPlayer > 4.2;
        this.animState = shouldRun ? 'run' : 'chase';
        const moveSpeed = shouldRun ? this.runSpeed : this.chaseSpeed;
        const inv = 1 / Math.max(0.001, distToPlayer);
        this.position.x += dx * inv * moveSpeed * dt;
        this.position.z += dz * inv * moveSpeed * dt;
        this.resolveCollisions();
      } else {
        this.animState = 'idle';
      }
    } else {
      // Slow intimidating patrol around room center when player is outside
      this.patrolAngle += dt * 0.45;
      const patrolTargetX = this.homePosition.x + Math.cos(this.patrolAngle) * 1.8;
      const patrolTargetZ = this.homePosition.z + Math.sin(this.patrolAngle) * 1.2;
      const pdx = patrolTargetX - this.position.x;
      const pdz = patrolTargetZ - this.position.z;
      const pDist = Math.hypot(pdx, pdz);

      if (pDist > 0.25) {
        this.animState = 'walk';
        this.turnToward(Math.atan2(pdx, pdz), dt, 5);
        this.position.x += (pdx / pDist) * this.walkSpeed * dt;
        this.position.z += (pdz / pDist) * this.walkSpeed * dt;
        this.resolveCollisions();
      } else {
        this.animState = 'idle';
      }
    }

    const movedDist = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    if (
      movedDist > 0.002 &&
      (this.animState === 'walk' || this.animState === 'chase' || this.animState === 'run')
    ) {
      this.strideAccum += movedDist;
      const stepLength = this.animState === 'run' ? 1.15 : this.animState === 'chase' ? 0.98 : 0.85;
      if (this.strideAccum >= stepLength) {
        this.strideAccum -= stepLength;
        events.justFootstep = true;
        events.footstepIsRunning = this.animState === 'run';
      }
    } else {
      this.strideAccum = 0;
    }

    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.yaw;
    this.model.updateAnimation(this.animState, this.stateTime, dt, elapsed);

    return events;
  }

  private turnToward(targetYaw: number, dt: number, speed: number): void {
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * (1 - Math.exp(-speed * dt));
  }

  private resolveCollisions(): void {
    const r = this.enemyRadius;
    for (let i = 0; i < this.colliders.length; i++) {
      const box = this.colliders[i];
      if (box.maxY <= 0.1) continue;
      if (
        this.position.x + r > box.minX &&
        this.position.x - r < box.maxX &&
        this.position.z + r > box.minZ &&
        this.position.z - r < box.maxZ
      ) {
        const ox1 = this.position.x + r - box.minX;
        const ox2 = box.maxX - (this.position.x - r);
        const oz1 = this.position.z + r - box.minZ;
        const oz2 = box.maxZ - (this.position.z - r);
        const minOverlap = Math.min(ox1, ox2, oz1, oz2);
        if (minOverlap === ox1) this.position.x = box.minX - r;
        else if (minOverlap === ox2) this.position.x = box.maxX + r;
        else if (minOverlap === oz1) this.position.z = box.minZ - r;
        else this.position.z = box.maxZ + r;
      }
    }
  }

  public dispose(): void {
    this.model.dispose();
  }
}
