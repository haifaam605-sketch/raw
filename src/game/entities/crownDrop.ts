import * as THREE from 'three';

/**
 * Collectible 3D Royal Crown dropped by THE FIRST GUARDIAN (5% drop chance).
 * Multi-part composite 3D crown floating above a glowing sanctuary beacon ring.
 */
export class CrownDropEntity {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public readonly dropId: number;
  public collected = false;

  private crownRig = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private beaconBeam: THREE.Mesh;
  private crownLight: THREE.PointLight;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(dropId: number, spawnPos: THREE.Vector3, isSoftwareGl: boolean) {
    this.dropId = dropId;
    this.position.set(spawnPos.x, 0, spawnPos.z);
    this.group.name = `CrownDrop_${dropId}`;
    this.group.position.copy(this.position);

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.disposables.push(m);
      return m;
    };

    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.92,
      }),
    );
    const darkGoldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.32,
        metalness: 0.88,
      }),
    );
    const velvetMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x581c87,
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const gemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xc026d3,
        emissiveIntensity: 1.8,
        roughness: 0.14,
        metalness: 0.25,
      }),
    );
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    this.beaconRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.45, 0.72, 28)),
      ringMat,
    );
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.y = 0.05;
    this.group.add(this.beaconRing);

    this.beaconBeam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.42, 4.2, 16, 1, true)),
      beamMat,
    );
    this.beaconBeam.position.y = 2.15;
    this.group.add(this.beaconBeam);

    this.crownRig.position.y = 0.75;
    this.crownRig.scale.setScalar(1.35);
    this.group.add(this.crownRig);

    const baseBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.11, 16)),
      goldMat,
    );
    baseBand.castShadow = true;
    this.crownRig.add(baseBand);

    const rimTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.225, 0.024, 8, 24)),
      darkGoldMat,
    );
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.y = -0.05;
    this.crownRig.add(rimTorus);

    const velvetCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      velvetMat,
    );
    velvetCap.position.y = 0.01;
    this.crownRig.add(velvetCap);

    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.19, 4));
    const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = Math.cos(a) * 0.215;
      const sz = Math.sin(a) * 0.215;

      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(sx, 0.13, sz);
      spike.rotation.z = -Math.cos(a) * 0.18;
      spike.rotation.x = Math.sin(a) * 0.18;
      spike.castShadow = true;
      this.crownRig.add(spike);

      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(Math.cos(a) * 0.24, 0.23, Math.sin(a) * 0.24);
      this.crownRig.add(gem);
    }

    const frontGem = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.044, 0)),
      gemMat,
    );
    frontGem.position.set(0, 0.01, 0.245);
    this.crownRig.add(frontGem);

    this.crownLight = new THREE.PointLight(0xfbbf24, isSoftwareGl ? 2.2 : 4.2, 6.5, 1.8);
    this.crownLight.position.set(0, 1.05, 0);
    this.group.add(this.crownLight);
  }

  public isPlayerNear(px: number, pz: number, radius = 2.45): boolean {
    if (this.collected) return false;
    return Math.hypot(this.position.x - px, this.position.z - pz) <= radius;
  }

  public markCollected(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.group.visible = false;
    return true;
  }

  public update(elapsed: number): void {
    if (this.collected) return;
    this.crownRig.position.y = 0.72 + Math.sin(elapsed * 2.8) * 0.11;
    this.crownRig.rotation.y = elapsed * 1.45;
    const pulse = 1 + Math.sin(elapsed * 4.0) * 0.08;
    this.beaconRing.scale.setScalar(pulse);
    this.beaconBeam.rotation.y = -elapsed * 0.6;
    this.crownLight.intensity = 3.6 + Math.sin(elapsed * 3.8) * 0.9;
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}

/**
 * Collectible 3D Mythic Sword drop for RAW TITAN SWORD (500 Damage).
 * Hovering radiant greatsword framed by dual energy halos and a celestial beam.
 */
export class TitanSwordDropEntity {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public readonly dropId: number;
  public collected = false;

  private swordRig = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private beaconBeam: THREE.Mesh;
  private auraLight: THREE.PointLight;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(dropId: number, spawnPos: THREE.Vector3, isSoftwareGl: boolean) {
    this.dropId = dropId;
    this.position.set(spawnPos.x, 0, spawnPos.z);
    this.group.name = `TitanSwordDrop_${dropId}`;
    this.group.position.copy(this.position);

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.disposables.push(m);
      return m;
    };

    const bladeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.14,
        metalness: 0.96,
      }),
    );
    const guardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x92400e,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.92,
      }),
    );
    const coreGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.2,
        roughness: 0.18,
      }),
    );
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    this.beaconRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.55, 0.88, 28)),
      ringMat,
    );
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.y = 0.05;
    this.group.add(this.beaconRing);

    this.beaconBeam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.52, 5.2, 16, 1, true)),
      beamMat,
    );
    this.beaconBeam.position.y = 2.6;
    this.group.add(this.beaconBeam);

    this.swordRig.position.y = 1.15;
    this.swordRig.rotation.z = 0.18;
    this.group.add(this.swordRig);

    const grip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 10)),
      guardMat,
    );
    grip.position.y = -0.58;
    this.swordRig.add(grip);

    const guard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.075, 0.095)),
      guardMat,
    );
    guard.position.y = -0.38;
    this.swordRig.add(guard);

    const coreGem = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.068, 0)),
      coreGlowMat,
    );
    coreGem.position.set(0, -0.38, 0.06);
    this.swordRig.add(coreGem);

    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.125, 1.12, 0.028)),
      bladeMat,
    );
    blade.position.y = 0.22;
    blade.castShadow = true;
    this.swordRig.add(blade);

    const energyEdge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.148, 1.06, 0.012)),
      coreGlowMat,
    );
    energyEdge.position.y = 0.22;
    this.swordRig.add(energyEdge);

    const tip = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.088, 0.24, 4)),
      bladeMat,
    );
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 0.9;
    this.swordRig.add(tip);

    this.auraLight = new THREE.PointLight(0x38bdf8, isSoftwareGl ? 2.6 : 5.5, 8.0, 1.7);
    this.auraLight.position.set(0, 1.35, 0);
    this.group.add(this.auraLight);
  }

  public isPlayerNear(px: number, pz: number, radius = 2.6): boolean {
    if (this.collected) return false;
    return Math.hypot(this.position.x - px, this.position.z - pz) <= radius;
  }

  public markCollected(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.group.visible = false;
    return true;
  }

  public update(elapsed: number): void {
    if (this.collected) return;
    this.swordRig.position.y = 1.12 + Math.sin(elapsed * 2.6) * 0.14;
    this.swordRig.rotation.y = elapsed * 1.65;
    const pulse = 1 + Math.sin(elapsed * 4.2) * 0.1;
    this.beaconRing.scale.setScalar(pulse);
    this.beaconBeam.rotation.y = elapsed * 0.7;
    this.auraLight.intensity = 4.6 + Math.sin(elapsed * 4.5) * 1.1;
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
