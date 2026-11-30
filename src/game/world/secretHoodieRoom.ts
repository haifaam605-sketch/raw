import * as THREE from 'three';
import { DamascusTextureSet } from '../textures/proceduralTextures';
import { ColliderBox } from '../types';

export interface SecretRoomBuild {
  group: THREE.Group;
  colliders: ColliderBox[];
  cameraOccluders: THREE.Object3D[];
  guardianSpawnPos: THREE.Vector3;
  platformPos: THREE.Vector3;
  isInsideRoom(x: number, z: number): boolean;
  setHoodieDisplayed(visible: boolean): void;
  setDramaticLighting(boost: number): void;
  update(elapsed: number): void;
  dispose(): void;
}

export function buildSecretHoodieRoom(
  textures: DamascusTextureSet,
  isSoftwareGl: boolean,
): SecretRoomBuild {
  const group = new THREE.Group();
  group.name = 'SecretHoodieRoom';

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

  // --- Dark Purple & Black Ancient Damascus Materials ---
  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ablaqMap,
      bumpMap: textures.ablaqBump,
      bumpScale: 0.04,
      color: 0x3b3347,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );

  const obsidianFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.045,
      color: 0x262130,
      roughness: 0.65,
      metalness: 0.16,
    }),
  );

  const obsidianTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x120e18,
      roughness: 0.42,
      metalness: 0.55,
    }),
  );

  const purpleGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );

  const hoodieDisplayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x120d1a,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );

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

  // Room dimensions: x in [8.0, 21.0] (center 14.5, width 13.0), z in [-32.0, -17.5] (center -24.75, depth 14.5)
  const roomCenterX = 14.5;
  const roomHeight = 6.2;

  // 1. Dark Basalt Floor (raised slightly at y = 0.015 so no z-fighting with world ground)
  const floor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.4, 0.03, 15.4)),
    obsidianFloorMat,
  );
  floor.position.set(roomCenterX, 0.015, -24.6);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle glowing purple floor runner leading to the platform
  const runnerGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.15, 0.02, 10.5)),
    purpleGlowMat,
  );
  runnerGlow.position.set(roomCenterX, 0.025, -23.5);
  group.add(runnerGlow);

  // 2. Room Enclosure Walls & Vaulted Ceiling
  // North Back Wall (z = -32.25)
  const northWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.0, roomHeight, 1.0)),
    darkStoneMat,
  );
  northWall.position.set(roomCenterX, roomHeight / 2, -32.25);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  group.add(northWall);
  cameraOccluders.push(northWall);
  addCollider('secret_room_north', roomCenterX, -32.25, 14.0, 1.0, roomHeight);

  // West Wall (x = 7.75)
  const westWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.0, roomHeight, 15.5)),
    darkStoneMat,
  );
  westWall.position.set(7.75, roomHeight / 2, -24.75);
  westWall.castShadow = true;
  westWall.receiveShadow = true;
  group.add(westWall);
  cameraOccluders.push(westWall);
  addCollider('secret_room_west', 7.75, -24.75, 1.0, 15.5, roomHeight);

  // East Wall (x = 21.25)
  const eastWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.0, roomHeight, 15.5)),
    darkStoneMat,
  );
  eastWall.position.set(21.25, roomHeight / 2, -24.75);
  eastWall.castShadow = true;
  eastWall.receiveShadow = true;
  group.add(eastWall);
  cameraOccluders.push(eastWall);
  addCollider('secret_room_east', 21.25, -24.75, 1.0, 15.5, roomHeight);

  // South Walls flanking the 4m entrance portal (portal at x in [12.5, 16.5], z = -17.5)
  const southWestWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.8, roomHeight, 1.0)),
    darkStoneMat,
  );
  southWestWall.position.set(10.1, roomHeight / 2, -17.5);
  southWestWall.castShadow = true;
  southWestWall.receiveShadow = true;
  group.add(southWestWall);
  cameraOccluders.push(southWestWall);
  addCollider('secret_room_sw', 10.1, -17.5, 4.8, 1.0, roomHeight);

  const southEastWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.8, roomHeight, 1.0)),
    darkStoneMat,
  );
  southEastWall.position.set(18.9, roomHeight / 2, -17.5);
  southEastWall.castShadow = true;
  southEastWall.receiveShadow = true;
  group.add(southEastWall);
  cameraOccluders.push(southEastWall);
  addCollider('secret_room_se', 18.9, -17.5, 4.8, 1.0, roomHeight);

  // Portal Arch Lintel above entrance (y >= 3.8m so player & camera fit comfortably)
  const portalLintel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 2.4, 1.2)),
    darkStoneMat,
  );
  portalLintel.position.set(14.5, 5.0, -17.5);
  group.add(portalLintel);
  cameraOccluders.push(portalLintel);

  const portalArch = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.0, 0.2, 8, 18, Math.PI)),
    obsidianTrimMat,
  );
  portalArch.position.set(14.5, 3.8, -16.9);
  group.add(portalArch);

  // Roof Ceiling Perimeter with Open Sky-Rift Skylight directly above Guardian spawn (x=14.5, z=-24.5)
  const roofSouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.5, 0.6, 4.9)),
    obsidianTrimMat,
  );
  roofSouth.position.set(roomCenterX, roomHeight + 0.3, -19.3);
  group.add(roofSouth);
  cameraOccluders.push(roofSouth);

  const roofNorth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.5, 0.6, 5.1)),
    obsidianTrimMat,
  );
  roofNorth.position.set(roomCenterX, roomHeight + 0.3, -29.9);
  group.add(roofNorth);
  cameraOccluders.push(roofNorth);

  const roofWest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.45, 0.6, 5.7)),
    obsidianTrimMat,
  );
  roofWest.position.set(9.47, roomHeight + 0.3, -24.5);
  group.add(roofWest);
  cameraOccluders.push(roofWest);

  const roofEast = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.45, 0.6, 5.7)),
    obsidianTrimMat,
  );
  roofEast.position.set(19.53, roomHeight + 0.3, -24.5);
  group.add(roofEast);
  cameraOccluders.push(roofEast);

  // Glowing Skylight Rift Ring framing the Guardian's sky descent
  const riftRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.7, 0.14, 10, 32)),
    purpleGlowMat,
  );
  riftRing.rotation.x = Math.PI / 2;
  riftRing.position.set(roomCenterX, roomHeight + 0.12, -24.5);
  group.add(riftRing);

  const descentSpotlight = new THREE.SpotLight(0xa855f7, isSoftwareGl ? 3.5 : 8.5, 18, Math.PI * 0.24, 0.6, 1.4);
  descentSpotlight.position.set(roomCenterX, 11.5, -24.5);
  descentSpotlight.target.position.set(roomCenterX, 0, -24.5);
  group.add(descentSpotlight);
  group.add(descentSpotlight.target);

  // 3. Carved Stone Columns with Purple Braziers
  const columnCoords: Array<[number, number]> = [
    [10.2, -21.2],
    [18.8, -21.2],
    [10.2, -28.0],
    [18.8, -28.0],
  ];
  const brazierLights: THREE.PointLight[] = [];

  columnCoords.forEach(([cx, cz], idx) => {
    const col = new THREE.Group();
    col.position.set(cx, 0, cz);

    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.48, roomHeight, 8)),
      darkStoneMat,
    );
    shaft.position.y = roomHeight / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    col.add(shaft);
    cameraOccluders.push(shaft);

    const ring = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.25, 8)),
      obsidianTrimMat,
    );
    ring.position.y = 2.4;
    col.add(ring);

    const glowBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.08, 8)),
      purpleGlowMat,
    );
    glowBand.position.y = 2.56;
    col.add(glowBand);

    if (!isSoftwareGl && idx % 2 === 0) {
      const pt = new THREE.PointLight(0x9333ea, 4.2, 13, 1.8);
      pt.position.set(0, 3.0, 0);
      col.add(pt);
      brazierLights.push(pt);
    }

    group.add(col);
    addCollider(`secret_col_${idx}`, cx, cz, 0.95, 0.95, roomHeight, 'prop');
  });

  // 4. Decorative RAW Branding on North Sanctuary Wall
  const rawBrandGroup = new THREE.Group();
  rawBrandGroup.position.set(roomCenterX, 4.15, -31.68);

  const brandBackplate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 1.15, 0.12)),
    obsidianTrimMat,
  );
  rawBrandGroup.add(brandBackplate);

  // Geometric "R A W" sculptural letters made of glowing purple-violet bars
  const letterBarGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.62, 0.08));
  // 'R'
  const rLeft = new THREE.Mesh(letterBarGeo, purpleGlowMat);
  rLeft.position.set(-1.15, 0, 0.08);
  const rTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.11, 0.08)), purpleGlowMat);
  rTop.position.set(-1.0, 0.25, 0.08);
  const rMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.11, 0.08)), purpleGlowMat);
  rMid.position.set(-1.0, 0.02, 0.08);
  const rLoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.28, 0.08)), purpleGlowMat);
  rLoop.position.set(-0.84, 0.14, 0.08);
  const rLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.08)), purpleGlowMat);
  rLeg.position.set(-0.92, -0.15, 0.08);
  rLeg.rotation.z = 0.48;
  rawBrandGroup.add(rLeft, rTop, rMid, rLoop, rLeg);

  // 'A'
  const aLeft = new THREE.Mesh(letterBarGeo, purpleGlowMat);
  aLeft.position.set(-0.18, 0, 0.08);
  aLeft.rotation.z = -0.22;
  const aRight = new THREE.Mesh(letterBarGeo, purpleGlowMat);
  aRight.position.set(0.18, 0, 0.08);
  aRight.rotation.z = 0.22;
  const aCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.08)), purpleGlowMat);
  aCross.position.set(0, -0.05, 0.08);
  rawBrandGroup.add(aLeft, aRight, aCross);

  // 'W'
  const wOffsets = [-0.28, -0.09, 0.09, 0.28];
  wOffsets.forEach((ox, i) => {
    const bar = new THREE.Mesh(letterBarGeo, purpleGlowMat);
    bar.position.set(1.0 + ox, 0, 0.08);
    bar.rotation.z = i % 2 === 0 ? 0.18 : -0.18;
    rawBrandGroup.add(bar);
  });
  group.add(rawBrandGroup);

  // 5. Glowing Hoodie Display Platform (behind THE FIRST GUARDIAN)
  const platformPos = new THREE.Vector3(roomCenterX, 0, -29.3);
  const platformGroup = new THREE.Group();
  platformGroup.position.copy(platformPos);

  const tier1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.9, 2.1, 0.28, 12)),
    obsidianTrimMat,
  );
  tier1.position.y = 0.14;
  tier1.receiveShadow = true;
  platformGroup.add(tier1);

  const tier2 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.35, 1.5, 0.34, 12)),
    darkStoneMat,
  );
  tier2.position.y = 0.45;
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  platformGroup.add(tier2);

  const energyRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.38, 0.045, 8, 32)),
    purpleGlowMat,
  );
  energyRing.rotation.x = Math.PI / 2;
  energyRing.position.y = 0.63;
  platformGroup.add(energyRing);

  // Floating 3D Second Hoodie Display Sculpture
  const hoodieShowcase = new THREE.Group();
  hoodieShowcase.position.y = 1.65;
  platformGroup.add(hoodieShowcase);

  const showcaseTorso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.56, 12)),
    hoodieDisplayMat,
  );
  showcaseTorso.scale.set(1.15, 1, 0.72);
  hoodieShowcase.add(showcaseTorso);

  const showcaseHood = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72)),
    hoodieDisplayMat,
  );
  showcaseHood.position.set(0, 0.36, -0.02);
  hoodieShowcase.add(showcaseHood);

  const showcaseSleeveL = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 8)),
    hoodieDisplayMat,
  );
  showcaseSleeveL.position.set(0.32, 0.04, 0);
  showcaseSleeveL.rotation.z = -0.35;
  hoodieShowcase.add(showcaseSleeveL);

  const showcaseSleeveR = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 8)),
    hoodieDisplayMat,
  );
  showcaseSleeveR.position.set(-0.32, 0.04, 0);
  showcaseSleeveR.rotation.z = 0.35;
  hoodieShowcase.add(showcaseSleeveR);

  const showcaseCrest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.04, 0.02)),
    purpleGlowMat,
  );
  showcaseCrest.position.set(0.09, 0.14, 0.16);
  hoodieShowcase.add(showcaseCrest);

  const platformLight = new THREE.PointLight(0xa855f7, isSoftwareGl ? 2.5 : 5.5, 10, 1.8);
  platformLight.position.set(0, 2.5, 0.4);
  platformGroup.add(platformLight);

  group.add(platformGroup);
  addCollider('secret_hoodie_platform', platformPos.x, platformPos.z, 2.8, 2.8, 2.0, 'prop');

  // 6. Atmospheric Drifting Purple Motes
  const moteCount = 65;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = 8.6 + Math.random() * 11.8;
    motePositions[i * 3 + 1] = 0.4 + Math.random() * 4.5;
    motePositions[i * 3 + 2] = -31.2 + Math.random() * 13.0;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xd8b4fe,
      size: 0.075,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  let dramaticBoost = 0;

  return {
    group,
    colliders,
    cameraOccluders,
    guardianSpawnPos: new THREE.Vector3(roomCenterX, 0, -24.5),
    platformPos,
    isInsideRoom(x: number, z: number): boolean {
      return x >= 8.0 && x <= 21.0 && z <= -17.0 && z >= -32.2;
    },
    setHoodieDisplayed(visible: boolean): void {
      hoodieShowcase.visible = visible;
    },
    setDramaticLighting(boost: number): void {
      dramaticBoost = Math.max(0, boost);
    },
    update(elapsed: number): void {
      if (hoodieShowcase.visible) {
        hoodieShowcase.position.y = 1.65 + Math.sin(elapsed * 2.2) * 0.12;
        hoodieShowcase.rotation.y = elapsed * 0.9;
      }
      descentSpotlight.intensity =
        (isSoftwareGl ? 3.5 : 8.5) + dramaticBoost * 16.0;
      purpleGlowMat.emissiveIntensity = 2.0 + dramaticBoost * 2.2;
      platformLight.intensity =
        (isSoftwareGl ? 2.5 : 5.2) + Math.sin(elapsed * 2.8) * 0.8 + dramaticBoost * 3.5;
      for (let i = 0; i < brazierLights.length; i++) {
        brazierLights[i].intensity =
          4.0 + Math.sin(elapsed * 3.4 + i * 2.1) * 0.6 + dramaticBoost * 4.5;
      }
      motes.position.y = Math.sin(elapsed * 0.6) * 0.15;
    },
    dispose(): void {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
