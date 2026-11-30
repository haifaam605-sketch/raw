import * as THREE from 'three';
import { SWORD_UPGRADES } from '../data/hoodies';
import { DamascusTextureSet } from '../textures/proceduralTextures';
import { ColliderBox } from '../types';

export interface RawShopBuild {
  group: THREE.Group;
  colliders: ColliderBox[];
  cameraOccluders: THREE.Object3D[];
  interactionPos: THREE.Vector3;
  isNearShop(x: number, z: number): boolean;
  setSwordDisplayLevel(level: number): void;
  update(elapsed: number): void;
  dispose(): void;
}

function createRawShopSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Dark aged cedar plaque with warm brass border
  ctx.fillStyle = '#181310';
  ctx.fillRect(0, 0, 512, 160);

  // Inner subtle grain lines
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 12; y < 150; y += 16) {
    ctx.beginPath();
    ctx.moveTo(18, y);
    ctx.lineTo(494, y);
    ctx.stroke();
  }

  // Ornate gold/brass double frame
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  // Main "RAW SHOP" title
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 74px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RAW SHOP', 256, 72);

  // Subtle subtitle
  ctx.fillStyle = '#e7e5e4';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('BLADES · ELIXIRS · DAMASCUS SOUQ', 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildRawShop(
  textures: DamascusTextureSet,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): RawShopBuild {
  const group = new THREE.Group();
  group.name = 'RawShopPavilion';

  const colliders: ColliderBox[] = [];
  const cameraOccluders: THREE.Object3D[] = [];
  const disposables: Array<{ dispose(): void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const shopCenterX = 1.5;
  const shopCenterZ = 12.6;
  group.position.set(shopCenterX, 0, shopCenterZ);

  // Materials
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ablaqMap,
      bumpMap: textures.ablaqBump,
      bumpScale: 0.035,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      roughness: 0.72,
      metalness: 0.06,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.fabricStripeMap,
      color: 0x991b1b,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const signTex = createRawShopSignTexture(maxAnisotropy);
  disposables.push(signTex);
  const signFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.45,
      metalness: 0.15,
      emissive: 0x3b1f06,
      emissiveIntensity: 0.45,
    }),
  );

  const elixirGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
    }),
  );
  const healRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    }),
  );

  const displayBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.2,
      metalness: 0.92,
    }),
  );
  const displayEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.5,
    }),
  );
  const displayGuardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.32,
      metalness: 0.86,
    }),
  );

  // 1. Raised Stone Pavilion Floor & Wooden Counter
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.1, 0.16, 3.2)),
    stoneMat,
  );
  plinth.position.set(0, 0.08, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main wooden counter (behind which NPC shopkeeper stands)
  const counter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 0.96, 0.78)),
    woodMat,
  );
  counter.position.set(0, 0.64, -0.35);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);
  cameraOccluders.push(counter);

  const counterTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.32, 0.08, 0.88)),
    brassMat,
  );
  counterTrim.position.set(0, 1.14, -0.35);
  group.add(counterTrim);

  // 4 Cedar Canopy Posts + Slanted Awning + "RAW SHOP" Signboard
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 3.1, 8));
  for (const [px, pz] of [
    [-2.3, -1.35],
    [2.3, -1.35],
    [-2.3, 1.35],
    [2.3, 1.35],
  ]) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, 1.68, pz);
    post.castShadow = true;
    group.add(post);
  }

  const awning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.2, 0.08, 3.4)),
    awningMat,
  );
  awning.position.set(0, 3.22, -0.05);
  awning.rotation.x = -0.14;
  awning.castShadow = true;
  group.add(awning);
  cameraOccluders.push(awning);

  // "RAW SHOP" 3D Signboard facing North (-Z) toward Souq Square
  const signBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.9, 0.92, 0.14)),
    woodMat,
  );
  signBack.position.set(0, 3.62, -1.42);
  signBack.castShadow = true;
  group.add(signBack);

  const signFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.74, 0.82)),
    signFaceMat,
  );
  signFace.position.set(0, 3.62, -1.5);
  signFace.rotation.y = Math.PI; // Face North (-Z)
  group.add(signFace);

  // Back sign face so readable from inside too
  const signFaceBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.74, 0.82)),
    signFaceMat,
  );
  signFaceBack.position.set(0, 3.62, -1.34);
  group.add(signFaceBack);

  // 2. NPC Shopkeeper (Composite multi-part merchant behind counter)
  const merchant = new THREE.Group();
  merchant.position.set(0, 0.16, 0.42);
  merchant.rotation.y = Math.PI; // Facing North (-Z) toward customer
  group.add(merchant);

  const robeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.88 }),
  );
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc29372, roughness: 0.72 }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 }),
  );
  const fezMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 }),
  );

  const robe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 1.15, 12)),
    robeMat,
  );
  robe.position.y = 0.58;
  robe.castShadow = true;
  merchant.add(robe);

  const vest = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.2, 0.18, 0.45, 12)),
    vestMat,
  );
  vest.position.y = 1.12;
  vest.castShadow = true;
  merchant.add(vest);

  const sash = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.195, 0.195, 0.12, 12)),
    brassMat,
  );
  sash.position.y = 0.9;
  merchant.add(sash);

  const merchantHead = new THREE.Group();
  merchantHead.position.set(0, 1.44, 0);
  merchant.add(merchantHead);

  const headSphere = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.115, 12, 10)),
    skinMat,
  );
  headSphere.scale.set(0.94, 1.08, 1);
  headSphere.castShadow = true;
  merchantHead.add(headSphere);

  const beard = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.095, 10, 8)),
    hairMat,
  );
  beard.scale.set(0.9, 0.72, 0.82);
  beard.position.set(0, -0.055, 0.045);
  merchantHead.add(beard);

  const fez = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.088, 0.102, 0.12, 12)),
    fezMat,
  );
  fez.position.set(0, 0.12, -0.01);
  merchantHead.add(fez);

  const merchantArmR = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.42, 8)),
    robeMat,
  );
  merchantArmR.position.set(-0.24, 1.08, 0.12);
  merchantArmR.rotation.set(-0.6, 0, -0.18);
  merchant.add(merchantArmR);

  const merchantArmL = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.42, 8)),
    robeMat,
  );
  merchantArmL.position.set(0.24, 1.06, 0.08);
  merchantArmL.rotation.set(-0.4, 0, 0.18);
  merchant.add(merchantArmL);

  // 3. Item Stand A (Left): FULL HEALTH RESTORE Pedestal
  const healthStand = new THREE.Group();
  healthStand.position.set(-1.75, 0.16, -1.12);
  group.add(healthStand);

  const healthPedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.86, 10)),
    stoneMat,
  );
  healthPedestal.position.y = 0.43;
  healthPedestal.castShadow = true;
  healthPedestal.receiveShadow = true;
  healthStand.add(healthPedestal);

  const healthRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.36, 0.03, 8, 20)),
    healRingMat,
  );
  healthRing.rotation.x = Math.PI / 2;
  healthRing.position.y = 0.88;
  healthStand.add(healthRing);

  const potionGroup = new THREE.Group();
  potionGroup.position.y = 1.24;
  healthStand.add(potionGroup);

  const flaskBody = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.18, 1)),
    elixirGlassMat,
  );
  potionGroup.add(flaskBody);

  const flaskNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.14, 10)),
    brassMat,
  );
  flaskNeck.position.y = 0.18;
  potionGroup.add(flaskNeck);

  // 4. Item Stand B (Right): UPGRADEABLE SWORD Pedestal
  const swordStand = new THREE.Group();
  swordStand.position.set(1.75, 0.16, -1.12);
  group.add(swordStand);

  const swordPedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.86, 10)),
    stoneMat,
  );
  swordPedestal.position.y = 0.43;
  swordPedestal.castShadow = true;
  swordPedestal.receiveShadow = true;
  swordStand.add(swordPedestal);

  const swordBaseRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.36, 0.03, 8, 20)),
    displayEdgeMat,
  );
  swordBaseRing.rotation.x = Math.PI / 2;
  swordBaseRing.position.y = 0.88;
  swordStand.add(swordBaseRing);

  const displaySword = new THREE.Group();
  displaySword.position.y = 1.38;
  displaySword.rotation.z = 0.24;
  swordStand.add(displaySword);

  const dispGrip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.22, 8)),
    woodMat,
  );
  dispGrip.position.y = -0.3;
  displaySword.add(dispGrip);

  const dispGuard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.06)),
    displayGuardMat,
  );
  dispGuard.position.y = -0.18;
  displaySword.add(dispGuard);

  const dispBlade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.065, 0.72, 0.018)),
    displayBladeMat,
  );
  dispBlade.position.y = 0.2;
  dispBlade.castShadow = true;
  displaySword.add(dispBlade);

  const dispTip = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.046, 0.14, 4)),
    displayBladeMat,
  );
  dispTip.rotation.y = Math.PI / 4;
  dispTip.position.y = 0.63;
  displaySword.add(dispTip);

  const dispEdge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.074, 0.68, 0.008)),
    displayEdgeMat,
  );
  dispEdge.position.y = 0.2;
  displaySword.add(dispEdge);

  // Warm Overhead Shop Light
  if (!isSoftwareGl) {
    const shopLight = new THREE.PointLight(0xffb85c, 4.0, 11, 1.8);
    shopLight.position.set(0, 2.75, -0.6);
    group.add(shopLight);
  }

  // Register Colliders in world coordinates
  const addShopCollider = (id: string, lx: number, lz: number, w: number, d: number, h: number) => {
    colliders.push({
      id,
      minX: shopCenterX + lx - w / 2,
      maxX: shopCenterX + lx + w / 2,
      minY: 0,
      maxY: h,
      minZ: shopCenterZ + lz - d / 2,
      maxZ: shopCenterZ + lz + d / 2,
      tag: 'prop',
    });
  };
  addShopCollider('raw_shop_counter', 0, 0.05, 3.6, 1.9, 2.5);
  addShopCollider('raw_shop_health_stand', -1.75, -1.12, 0.92, 0.92, 2.0);
  addShopCollider('raw_shop_sword_stand', 1.75, -1.12, 0.92, 0.92, 2.0);

  const interactionPos = new THREE.Vector3(shopCenterX, 0, shopCenterZ - 2.35);

  const setSwordDisplayLevel = (level: number): void => {
    // Show current tier visual or next tier preview
    const previewIdx = Math.max(0, Math.min(2, level >= 3 ? 2 : level));
    const stage = SWORD_UPGRADES[previewIdx];
    displayBladeMat.color.setHex(stage.visualConfig.bladeColor);
    displayGuardMat.color.setHex(stage.visualConfig.guardColor);
    displayEdgeMat.color.setHex(stage.visualConfig.edgeGlowColor);
    displayEdgeMat.emissive.setHex(stage.visualConfig.edgeGlowColor);
    displayEdgeMat.emissiveIntensity = 0.9 + previewIdx * 0.45;
  };
  setSwordDisplayLevel(0);

  return {
    group,
    colliders,
    cameraOccluders,
    interactionPos,
    isNearShop(x: number, z: number): boolean {
      return (
        Math.hypot(x - interactionPos.x, z - interactionPos.z) <= 3.35 ||
        Math.hypot(x - (shopCenterX - 1.75), z - (shopCenterZ - 1.12)) <= 2.2 ||
        Math.hypot(x - (shopCenterX + 1.75), z - (shopCenterZ - 1.12)) <= 2.2
      );
    },
    setSwordDisplayLevel,
    update(elapsed: number): void {
      potionGroup.position.y = 1.24 + Math.sin(elapsed * 2.4) * 0.07;
      potionGroup.rotation.y = elapsed * 1.1;

      displaySword.position.y = 1.38 + Math.sin(elapsed * 2.1 + 1.2) * 0.07;
      displaySword.rotation.y = elapsed * 0.9;

      merchantHead.rotation.y = Math.sin(elapsed * 1.1) * 0.22;
      merchantArmR.rotation.x = -0.6 + Math.sin(elapsed * 2.2) * 0.14;
    },
    dispose(): void {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
