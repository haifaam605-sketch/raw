import * as THREE from 'three';
import { createDamascusTextures, DamascusTextureSet } from '../textures/proceduralTextures';
import { ColliderBox } from '../types';
import { buildRawShop, RawShopBuild } from './rawShop';
import { buildSecretHoodieRoom, SecretRoomBuild } from './secretHoodieRoom';

export interface DamascusWorldBuild {
  group: THREE.Group;
  colliders: ColliderBox[];
  cameraOccluders: THREE.Object3D[];
  spawnPosition: THREE.Vector3;
  spawnYaw: number;
  chestPosition: THREE.Vector3;
  chestRotationY: number;
  secretRoom: SecretRoomBuild;
  rawShop: RawShopBuild;
  getZoneNameAt(x: number, z: number): string;
  update(elapsed: number): void;
  dispose(): void;
}

interface BuildingSpec {
  id: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  hGround: number;
  hUpper: number;
  hasBalcony?: 'N' | 'S' | 'E' | 'W';
  doorFace?: 'N' | 'S' | 'E' | 'W';
  tint?: number;
}

export function buildDamascusWorld(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): DamascusWorldBuild {
  const group = new THREE.Group();
  group.name = 'OldDamascusDistrict';

  const colliders: ColliderBox[] = [];
  const cameraOccluders: THREE.Object3D[] = [];
  const disposables: Array<{ dispose(): void }> = [];
  const lanternLights: THREE.PointLight[] = [];

  const textures: DamascusTextureSet = createDamascusTextures(maxAnisotropy);
  disposables.push(textures);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // --- Shared PBR Materials ---
  const cobbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.045,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const ablaqMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ablaqMap,
      bumpMap: textures.ablaqBump,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.03,
    }),
  );

  const plasterWarmMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plasterMap,
      color: 0xf4e8d4,
      roughness: 0.92,
      metalness: 0.01,
    }),
  );

  const plasterOchreMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plasterMap,
      color: 0xe6cfa8,
      roughness: 0.9,
      metalness: 0.01,
    }),
  );

  const plasterSandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plasterMap,
      color: 0xd9c7ad,
      roughness: 0.91,
      metalness: 0.01,
    }),
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );

  const latticeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodLatticeMap,
      roughness: 0.74,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc99640,
      roughness: 0.3,
      metalness: 0.85,
    }),
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22201e,
      roughness: 0.52,
      metalness: 0.72,
    }),
  );

  const fabricAwningMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.fabricStripeMap,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.carpetMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const stoneTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9b79c,
      roughness: 0.85,
      metalness: 0.03,
    }),
  );

  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b6469,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.88,
    }),
  );

  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x385e2a,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9e5134,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );

  const lanternGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffa733,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );

  // --- 1. Ground Stone Plaza (extended beyond playable quarter into horizon) ---
  const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(140, 140)), cobbleMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Helper to register an AABB collider
  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    tag: ColliderBox['tag'] = 'building',
  ) => {
    colliders.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: 0,
      maxY: h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      tag,
    });
  };

  // --- 2. Traditional Shami Building Generator ---
  const buildShamiHouse = (spec: BuildingSpec) => {
    const house = new THREE.Group();
    house.position.set(spec.cx, 0, spec.cz);

    const upperMat =
      spec.tint === 1 ? plasterOchreMat : spec.tint === 2 ? plasterSandMat : plasterWarmMat;

    // Ground Floor (Ablaq basalt/limestone striped courses)
    const groundBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.w, spec.hGround, spec.d)),
      ablaqMat,
    );
    groundBox.position.y = spec.hGround / 2;
    groundBox.castShadow = true;
    groundBox.receiveShadow = true;
    house.add(groundBox);
    cameraOccluders.push(groundBox);

    // Stone Cornice Divider
    const cornice = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.w + 0.18, 0.22, spec.d + 0.18)),
      stoneTrimMat,
    );
    cornice.position.y = spec.hGround + 0.05;
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    house.add(cornice);

    // Upper Floor (aged lime plaster, slightly overhanging like historic Damascene houses)
    const overhang = 0.24;
    const upperBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.w + overhang, spec.hUpper, spec.d + overhang)),
      upperMat,
    );
    upperBox.position.y = spec.hGround + spec.hUpper / 2;
    upperBox.castShadow = true;
    upperBox.receiveShadow = true;
    house.add(upperBox);
    cameraOccluders.push(upperBox);

    // Roof Parapet Rim
    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.w + overhang + 0.14, 0.38, spec.d + overhang + 0.14)),
      stoneTrimMat,
    );
    parapet.position.y = spec.hGround + spec.hUpper + 0.19;
    parapet.castShadow = true;
    house.add(parapet);

    // Traditional Arched Studded Wooden Door
    if (spec.doorFace) {
      const doorGroup = new THREE.Group();
      const frame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.56, 2.55, 0.18)),
        stoneTrimMat,
      );
      frame.position.y = 1.28;
      doorGroup.add(frame);

      const doorLeaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.22, 2.3, 0.12)),
        woodMat,
      );
      doorLeaf.position.set(0, 1.15, 0.05);
      doorGroup.add(doorLeaf);

      const archHeader = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 12, 1, false, 0, Math.PI)),
        stoneTrimMat,
      );
      archHeader.rotation.z = Math.PI / 2;
      archHeader.rotation.y = Math.PI / 2;
      archHeader.position.set(0, 2.45, 0.02);
      doorGroup.add(archHeader);

      const knocker = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.08, 0.018, 6, 12)),
        brassMat,
      );
      knocker.position.set(0.24, 1.32, 0.14);
      doorGroup.add(knocker);

      if (spec.doorFace === 'N') {
        doorGroup.position.set(0, 0, -spec.d / 2 - 0.02);
        doorGroup.rotation.y = Math.PI;
      } else if (spec.doorFace === 'S') {
        doorGroup.position.set(0, 0, spec.d / 2 + 0.02);
      } else if (spec.doorFace === 'E') {
        doorGroup.position.set(spec.w / 2 + 0.02, 0, 0);
        doorGroup.rotation.y = Math.PI / 2;
      } else if (spec.doorFace === 'W') {
        doorGroup.position.set(-spec.w / 2 - 0.02, 0, 0);
        doorGroup.rotation.y = -Math.PI / 2;
      }
      house.add(doorGroup);
    }

    // Overhanging Mashrabiya Wooden Bay Window / Balcony
    if (spec.hasBalcony) {
      const mash = new THREE.Group();
      const boxW = Math.min(2.6, (spec.hasBalcony === 'N' || spec.hasBalcony === 'S' ? spec.w : spec.d) * 0.56);
      const bay = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(boxW, 1.75, 0.85)),
        latticeMat,
      );
      bay.castShadow = true;
      mash.add(bay);

      // Timber support corbels underneath
      for (const sx of [-boxW * 0.35, boxW * 0.35]) {
        const corbel = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.16, 0.5, 0.72)),
          woodMat,
        );
        corbel.position.set(sx, -1.02, -0.05);
        corbel.rotation.x = 0.35;
        mash.add(corbel);
      }

      const bayRoof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(boxW + 0.18, 0.14, 0.98)),
        woodMat,
      );
      bayRoof.position.y = 0.92;
      mash.add(bayRoof);

      const yPos = spec.hGround + spec.hUpper * 0.45;
      if (spec.hasBalcony === 'N') {
        mash.position.set(0, yPos, -(spec.d + overhang) / 2 - 0.35);
        mash.rotation.y = Math.PI;
      } else if (spec.hasBalcony === 'S') {
        mash.position.set(0, yPos, (spec.d + overhang) / 2 + 0.35);
      } else if (spec.hasBalcony === 'E') {
        mash.position.set((spec.w + overhang) / 2 + 0.35, yPos, 0);
        mash.rotation.y = Math.PI / 2;
      } else if (spec.hasBalcony === 'W') {
        mash.position.set(-(spec.w + overhang) / 2 - 0.35, yPos, 0);
        mash.rotation.y = -Math.PI / 2;
      }
      house.add(mash);
    }

    group.add(house);
    addCollider(spec.id, spec.cx, spec.cz, spec.w, spec.d, spec.hGround + spec.hUpper, 'building');
  };

  // --- District Layout (Interconnected Narrow Alleys + Souq Square + Secret Courtyard) ---
  const buildings: BuildingSpec[] = [
    // Spawn Alley West & East flanks (Player starts at x=-10, z=16.5 facing -Z)
    { id: 'b_spawn_w1', cx: -15.5, cz: 15, w: 6, d: 14, hGround: 3.6, hUpper: 3.8, hasBalcony: 'E', doorFace: 'E', tint: 0 },
    { id: 'b_spawn_e1', cx: -4.5, cz: 15, w: 6, d: 14, hGround: 3.5, hUpper: 3.6, hasBalcony: 'W', doorFace: 'W', tint: 1 },
    // Southern gate house closing off behind spawn cleanly
    { id: 'b_south_cap', cx: -10, cz: 23.5, w: 17, d: 5, hGround: 3.8, hUpper: 3.4, doorFace: 'N', tint: 2 },

    // Souq Square Perimeter Buildings (wide 6.5m opening from Spawn Alley into Souq)
    { id: 'b_souq_sw', cx: -14.0, cz: 4.5, w: 6, d: 7, hGround: 3.7, hUpper: 4.1, hasBalcony: 'E', doorFace: 'E', tint: 2 },
    { id: 'b_souq_nw', cx: -14.0, cz: -7.5, w: 6, d: 7, hGround: 3.8, hUpper: 3.9, hasBalcony: 'S', doorFace: 'E', tint: 1 },
    { id: 'b_souq_se', cx: 8.5, cz: 10.5, w: 8, d: 11, hGround: 3.6, hUpper: 4.0, hasBalcony: 'W', doorFace: 'W', tint: 0 },
    { id: 'b_souq_ne_mid', cx: 8.5, cz: -1.5, w: 6, d: 6.5, hGround: 3.7, hUpper: 3.7, hasBalcony: 'W', doorFace: 'S', tint: 2 },

    // Northern Block framing the Souq Square & Qantara Passage
    { id: 'b_north_main', cx: -2.5, cz: -12.5, w: 12, d: 7, hGround: 3.8, hUpper: 4.2, hasBalcony: 'S', doorFace: 'S', tint: 0 },

    // Secret North-East Courtyard Enclosure (flanks open portal x=12.5..16.5 into Secret Hoodie Room)
    { id: 'b_secret_portal_w', cx: 6.0, cz: -15.5, w: 6.5, d: 4.5, hGround: 4.0, hUpper: 4.0, hasBalcony: 'S', tint: 1 },
    { id: 'b_secret_portal_e', cx: 19.6, cz: -16.6, w: 4.5, d: 2.4, hGround: 4.0, hUpper: 4.0, tint: 1 },
    { id: 'b_secret_east', cx: 21.5, cz: -8.5, w: 5.5, d: 16, hGround: 3.8, hUpper: 3.8, hasBalcony: 'W', doorFace: 'W', tint: 0 },
    { id: 'b_secret_south', cx: 15.5, cz: 2.5, w: 9, d: 7, hGround: 3.6, hUpper: 3.5, hasBalcony: 'N', tint: 2 },

    // Western Spice Alley Outer Wall Buildings
    { id: 'b_west_outer', cx: -22.5, cz: 0, w: 5.0, d: 28, hGround: 3.9, hUpper: 3.8, hasBalcony: 'E', doorFace: 'E', tint: 1 },
    { id: 'b_west_north_cap', cx: -17.5, cz: -15.5, w: 11, d: 5, hGround: 3.8, hUpper: 3.5, tint: 2 },
    { id: 'b_south_east_cap', cx: 2.0, cz: 17.5, w: 8, d: 5, hGround: 3.7, hUpper: 3.4, tint: 1 },
  ];

  buildings.forEach(buildShamiHouse);

  // --- 3. Qantara (Traditional Overhanging Stone Archway spanning the passage to the secret courtyard) ---
  // Spans between b_north_main (x=3.5) and b_souq_ne_mid around x=6.8, z=-6.8
  const qantaraGroup = new THREE.Group();
  qantaraGroup.position.set(6.8, 0, -6.8);

  // Overhead vaulted stone bridge (bottom at y=3.6m so player & camera pass cleanly underneath!)
  const bridgeBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 2.8, 4.2)),
    ablaqMat,
  );
  bridgeBody.position.y = 5.0;
  bridgeBody.castShadow = true;
  bridgeBody.receiveShadow = true;
  qantaraGroup.add(bridgeBody);
  cameraOccluders.push(bridgeBody);

  // Decorative stone arch ribs on front & back of Qantara
  for (const rz of [-2.05, 2.05]) {
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(2.1, 0.22, 8, 18, Math.PI)),
      stoneTrimMat,
    );
    rib.position.set(0, 3.6, rz);
    rib.castShadow = true;
    qantaraGroup.add(rib);
  }
  group.add(qantaraGroup);

  // --- 4. Central Octagonal Bahra Water Fountain (at x=0, z=1.5) ---
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, 1.5);

  const basinOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.85, 1.95, 0.56, 8)),
    ablaqMat,
  );
  basinOuter.position.y = 0.28;
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  fountainGroup.add(basinOuter);

  const basinRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.92, 1.92, 0.1, 8)),
    stoneTrimMat,
  );
  basinRim.position.y = 0.58;
  fountainGroup.add(basinRim);

  const waterSurface = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.62, 1.62, 0.04, 8)),
    waterMat,
  );
  waterSurface.position.y = 0.48;
  fountainGroup.add(waterSurface);

  const centerSpout = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.05, 10)),
    stoneTrimMat,
  );
  centerSpout.position.y = 0.52;
  centerSpout.castShadow = true;
  fountainGroup.add(centerSpout);

  const spoutBowl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.16, 0.22, 10)),
    brassMat,
  );
  spoutBowl.position.y = 1.04;
  fountainGroup.add(spoutBowl);

  group.add(fountainGroup);
  addCollider('fountain_bahra', 0, 1.5, 3.5, 3.5, 1.2, 'prop');

  // --- 5. Souq Market Stalls, Carpets, Spice Sacks & Potted Citrus Trees ---
  const addSouqStall = (id: string, x: number, z: number, rotY: number) => {
    const stall = new THREE.Group();
    stall.position.set(x, 0, z);
    stall.rotation.y = rotY;

    // Wooden counter table
    const counter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.88, 1.05)),
      woodMat,
    );
    counter.position.y = 0.44;
    counter.castShadow = true;
    counter.receiveShadow = true;
    stall.add(counter);

    // Corner posts
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 6));
    for (const [px, pz] of [
      [-1.2, -0.45],
      [1.2, -0.45],
      [-1.2, 0.45],
      [1.2, 0.45],
    ]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.27, pz);
      post.castShadow = true;
      stall.add(post);
    }

    // Slanted striped awning
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.85, 0.06, 1.55)),
      fabricAwningMat,
    );
    awning.position.set(0, 2.48, 0.12);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    stall.add(awning);

    // Brass tray + spice bowls on counter
    const tray = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.04, 12)),
      brassMat,
    );
    tray.position.set(-0.55, 0.91, 0);
    stall.add(tray);

    const spiceColors = [0xb45309, 0x991b1b, 0xd97706];
    spiceColors.forEach((col, i) => {
      const sackMat = trackMat(
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.95 }),
      );
      const sack = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.22, 8, 8)),
        sackMat,
      );
      sack.scale.set(1, 0.72, 1);
      sack.position.set(0.15 + i * 0.42, 0.96, 0.08);
      stall.add(sack);
    });

    group.add(stall);
    const isRotated = Math.abs(Math.sin(rotY)) > 0.7;
    addCollider(id, x, z, isRotated ? 1.2 : 2.7, isRotated ? 2.7 : 1.2, 2.5, 'prop');
  };

  addSouqStall('stall_east_1', 3.7, 6.2, -Math.PI / 2);
  addSouqStall('stall_west_1', -9.8, 3.8, Math.PI / 2);
  addSouqStall('stall_north_1', -3.2, -8.1, 0);

  // Hanging Syrian carpets on Souq walls (visual richness)
  const addWallCarpet = (x: number, y: number, z: number, rotY: number) => {
    const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.1, 0.05)), carpetMat);
    rug.position.set(x, y, z);
    rug.rotation.y = rotY;
    rug.castShadow = true;
    group.add(rug);
  };
  addWallCarpet(-10.92, 2.1, 5.0, Math.PI / 2);
  addWallCarpet(4.42, 2.1, 9.2, -Math.PI / 2);
  addWallCarpet(-0.5, 2.1, -8.92, 0);

  // Potted Olive/Citrus trees in terracotta planters
  const addPottedTree = (id: string, x: number, z: number) => {
    const potGroup = new THREE.Group();
    potGroup.position.set(x, 0, z);

    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.3, 0.65, 10)),
      terracottaMat,
    );
    pot.position.y = 0.325;
    pot.castShadow = true;
    potGroup.add(pot);

    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 7)),
      woodMat,
    );
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    potGroup.add(trunk);

    const canopy1 = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.68, 1)),
      foliageMat,
    );
    canopy1.position.y = 2.05;
    canopy1.castShadow = true;
    potGroup.add(canopy1);

    const canopy2 = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.48, 1)),
      foliageMat,
    );
    canopy2.position.set(0.28, 2.25, 0.18);
    canopy2.castShadow = true;
    potGroup.add(canopy2);

    group.add(potGroup);
    addCollider(id, x, z, 0.9, 0.9, 2.5, 'prop');
  };

  addPottedTree('tree_fountain_1', -3.6, 4.4);
  addPottedTree('tree_fountain_2', 3.4, -2.5);
  addPottedTree('tree_secret_1', 10.6, -12.6);
  addPottedTree('tree_secret_2', 17.8, -7.8);

  // --- 6. Warm Brass Damascene Street Lanterns ---
  const addWallLantern = (x: number, y: number, z: number, withLight: boolean) => {
    const lan = new THREE.Group();
    lan.position.set(x, y, z);

    const bracket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.45)),
      ironMat,
    );
    lan.add(bracket);

    const body = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.32, 6)),
      lanternGlassMat,
    );
    body.position.set(0, -0.22, 0.18);
    lan.add(body);

    const cap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.15, 0.14, 6)),
      brassMat,
    );
    cap.position.set(0, -0.02, 0.18);
    lan.add(cap);

    if (withLight && !isSoftwareGl) {
      const pt = new THREE.PointLight(0xffaa44, 2.2, 9.5, 2);
      pt.position.set(0, -0.25, 0.2);
      lan.add(pt);
      lanternLights.push(pt);
    }
    group.add(lan);
  };

  addWallLantern(-12.3, 3.0, 14.5, true);
  addWallLantern(-7.7, 3.0, 10.5, false);
  addWallLantern(-1.5, 3.1, -8.8, true);
  addWallLantern(6.8, 3.3, -6.8, true);
  addWallLantern(15.2, 3.0, -14.2, true);

  // --- 7. Overhead Alley Shade Beams (gives vertical depth in Spawn Alley) ---
  for (const bz of [11.5, 15.0, 18.5]) {
    const beam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 5.8, 6)),
      woodMat,
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(-10.1, 4.5, bz);
    beam.castShadow = true;
    group.add(beam);
  }

  // --- 8. Distant Damascus Skyline Silhouette (Domes & Minaret beyond perimeter) ---
  const skylineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb99d7a,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  // Distant stone minaret rising beyond North-West rooftops
  const minaretGroup = new THREE.Group();
  minaretGroup.position.set(-22, 0, -28);
  const minaretBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 14, 3.2)),
    skylineMat,
  );
  minaretBase.position.y = 7;
  minaretGroup.add(minaretBase);

  const minaretShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.1, 1.35, 9, 8)),
    skylineMat,
  );
  minaretShaft.position.y = 18.5;
  minaretGroup.add(minaretShaft);

  const minaretCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.3, 3.2, 8)),
    brassMat,
  );
  minaretCap.position.y = 24.6;
  minaretGroup.add(minaretCap);
  group.add(minaretGroup);

  // Distant dome & outer rooftops (placed cleanly beyond the Secret Hoodie Room)
  const domeBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.2, 4.4, 6, 16)),
    skylineMat,
  );
  domeBase.position.set(28, 3, -42);
  group.add(domeBase);
  const domeTop = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(4.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    skylineMat,
  );
  domeTop.position.set(28, 6, -42);
  group.add(domeTop);

  // Invisible boundary colliders sealing the outer perimeter alleys so player stays inside playable quarter
  addCollider('bound_west_alley_south', -19.0, 9.5, 4, 2, 5, 'boundary');
  addCollider('bound_east_gap', 21, 5, 4, 12, 5, 'boundary');
  addCollider('bound_south_east', 5, 19, 10, 4, 5, 'boundary');

  // --- 9. Build & Connect Secret Hoodie Room (through North-East courtyard portal) ---
  const secretRoom = buildSecretHoodieRoom(textures, isSoftwareGl);
  group.add(secretRoom.group);
  colliders.push(...secretRoom.colliders);
  cameraOccluders.push(...secretRoom.cameraOccluders);

  // --- 10. Build & Connect Physical 3D RAW SHOP in South-East Souq Square ---
  const rawShop = buildRawShop(textures, maxAnisotropy, isSoftwareGl);
  group.add(rawShop.group);
  colliders.push(...rawShop.colliders);
  cameraOccluders.push(...rawShop.cameraOccluders);

  // Purple portal guide beacons flanking the entrance to the Secret Hoodie Room
  const portalGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 2.0,
    }),
  );
  for (const px of [12.35, 16.65]) {
    const sconce = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.42, 0.18)),
      portalGlowMat,
    );
    sconce.position.set(px, 2.7, -16.85);
    group.add(sconce);
  }

  return {
    group,
    colliders,
    cameraOccluders,
    spawnPosition: new THREE.Vector3(-10, 0, 16.5),
    spawnYaw: Math.PI, // Facing North (-Z) down the alley toward Souq Square
    chestPosition: new THREE.Vector3(17.1, 0, -11.6),
    chestRotationY: -Math.PI * 0.3,
    secretRoom,
    rawShop,
    getZoneNameAt(x: number, z: number): string {
      if (secretRoom.isInsideRoom(x, z)) {
        return 'غرفة الهودي السرية';
      }
      if (rawShop.isNearShop(x, z)) {
        return 'متجر RAW SHOP';
      }
      if (x > 8.5 && z < -3.5) {
        return 'فناء القنطرة المخفي';
      }
      if (x > -8.5 && x < 5.5 && z > -8.5 && z < 8.5) {
        return 'ساحة السوق القديم';
      }
      if (x < -12.5) {
        return 'زقاق التوابل';
      }
      return 'أزقة دمشق القديمة';
    },
    update(elapsed: number): void {
      for (let i = 0; i < lanternLights.length; i++) {
        lanternLights[i].intensity = 2.0 + Math.sin(elapsed * 4.5 + i * 1.7) * 0.25;
      }
      secretRoom.update(elapsed);
      rawShop.update(elapsed);
    },
    dispose(): void {
      secretRoom.dispose();
      rawShop.dispose();
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
