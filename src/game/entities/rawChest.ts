import * as THREE from 'three';

export class RawChestEntity {
  public readonly group: THREE.Group;
  public readonly position: THREE.Vector3;

  private lidPivot: THREE.Group;
  private innerHoodieDisplay: THREE.Group;
  private glowLight: THREE.PointLight;
  private emblemMat: THREE.MeshStandardMaterial;
  private particles: THREE.Points;
  private particlePositions: Float32Array;
  private particleVelocities: Float32Array;
  private particleActive = false;
  private particleAge = 0;

  private opened = false;
  private openProgress = 0; // 0 = closed, 1 = fully open
  private animActive = false;

  private disposables: Array<{ dispose(): void }> = [];

  constructor(pos: THREE.Vector3, rotationY = 0) {
    this.position = pos.clone();
    this.group = new THREE.Group();
    this.group.position.copy(this.position);
    this.group.rotation.y = rotationY;
    this.group.name = 'RawChest';

    const track = <T extends { dispose(): void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const obsidianMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x181716,
        roughness: 0.48,
        metalness: 0.65,
      }),
    );
    const cedarMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2619,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xc8963e,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );
    this.emblemMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.5,
      }),
    );

    // Stone pedestal beneath chest so it sits naturally in the hidden courtyard alcove
    const plinthMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c5349,
        roughness: 0.9,
        metalness: 0.04,
      }),
    );
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.14, 1.05)), plinthMat);
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.group.add(plinth);

    // Chest base box (width 1.08, height 0.52, depth 0.68)
    const chestYBase = 0.14;
    const wallT = 0.06;

    // Bottom plate
    const bottom = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.08, 0.08, 0.68)),
      obsidianMat,
    );
    bottom.position.y = chestYBase + 0.04;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    this.group.add(bottom);

    // 4 hollowed walls so interior is genuinely recessed
    const frontWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.08, 0.44, wallT)),
      cedarMat,
    );
    frontWall.position.set(0, chestYBase + 0.3, 0.34 - wallT / 2);
    frontWall.castShadow = true;
    this.group.add(frontWall);

    const backWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.08, 0.44, wallT)),
      cedarMat,
    );
    backWall.position.set(0, chestYBase + 0.3, -0.34 + wallT / 2);
    backWall.castShadow = true;
    this.group.add(backWall);

    const leftWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(wallT, 0.44, 0.56)),
      cedarMat,
    );
    leftWall.position.set(-0.54 + wallT / 2, chestYBase + 0.3, 0);
    leftWall.castShadow = true;
    this.group.add(leftWall);

    const rightWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(wallT, 0.44, 0.56)),
      cedarMat,
    );
    rightWall.position.set(0.54 - wallT / 2, chestYBase + 0.3, 0);
    rightWall.castShadow = true;
    this.group.add(rightWall);

    // Brass corner brackets
    const cornerGeo = track(new THREE.BoxGeometry(0.09, 0.52, 0.09));
    const corners = [
      [-0.51, 0.31],
      [0.51, 0.31],
      [-0.51, -0.31],
      [0.51, -0.31],
    ];
    for (const [cx, cz] of corners) {
      const bracket = new THREE.Mesh(cornerGeo, brassMat);
      bracket.position.set(cx, chestYBase + 0.26, cz);
      bracket.castShadow = true;
      this.group.add(bracket);
    }

    // Glowing front RAW crest lockplate
    const lockPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.16, 0.04)),
      obsidianMat,
    );
    lockPlate.position.set(0, chestYBase + 0.42, 0.35);
    this.group.add(lockPlate);

    const crestBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.045, 0.025)),
      this.emblemMat,
    );
    crestBar.position.set(0, chestYBase + 0.42, 0.37);
    this.group.add(crestBar);

    // --- Hinged Lid Pivot (at back top edge) ---
    this.lidPivot = new THREE.Group();
    this.lidPivot.position.set(0, chestYBase + 0.52, -0.34);
    this.group.add(this.lidPivot);

    const lidMain = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.12, 0.16, 0.72)),
      obsidianMat,
    );
    lidMain.position.set(0, 0.08, 0.34);
    lidMain.castShadow = true;
    this.lidPivot.add(lidMain);

    const lidTopTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.92, 0.06, 0.52)),
      brassMat,
    );
    lidTopTrim.position.set(0, 0.17, 0.34);
    lidTopTrim.castShadow = true;
    this.lidPivot.add(lidTopTrim);

    const lidGlowStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.56, 0.02, 0.04)),
      this.emblemMat,
    );
    lidGlowStrip.position.set(0, 0.02, 0.69);
    this.lidPivot.add(lidGlowStrip);

    // --- Inner Folded RAW BASIC Hoodie Display ---
    this.innerHoodieDisplay = new THREE.Group();
    this.innerHoodieDisplay.position.set(0, chestYBase + 0.24, 0);
    this.group.add(this.innerHoodieDisplay);

    const hoodieCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1a19,
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const hoodieFold = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.16, 0.36)),
      hoodieCoreMat,
    );
    hoodieFold.castShadow = true;
    this.innerHoodieDisplay.add(hoodieFold);

    const hoodieCollarFold = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.11, 0.04, 8, 14)),
      hoodieCoreMat,
    );
    hoodieCollarFold.rotation.x = Math.PI / 2;
    hoodieCollarFold.position.set(0, 0.09, -0.05);
    this.innerHoodieDisplay.add(hoodieCollarFold);

    const hoodieCrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.02, 0.05)),
      this.emblemMat,
    );
    hoodieCrest.position.set(0, 0.09, 0.08);
    this.innerHoodieDisplay.add(hoodieCrest);

    // Warm Beacon PointLight (subtle before open, brightens during reveal)
    this.glowLight = new THREE.PointLight(0xf59e0b, 1.4, 7.5, 2);
    this.glowLight.position.set(0, chestYBase + 0.72, 0.15);
    this.group.add(this.glowLight);

    // --- Particle Burst System (56 golden dust/ember motes) ---
    const pCount = 56;
    this.particlePositions = new Float32Array(pCount * 3);
    this.particleVelocities = new Float32Array(pCount * 3);
    const pGeo = track(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));

    const pMat = track(
      new THREE.PointsMaterial({
        color: 0xfbbf24,
        size: 0.08,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.particles = new THREE.Points(pGeo, pMat);
    this.particles.visible = false;
    this.group.add(this.particles);
  }

  public isOpened(): boolean {
    return this.opened;
  }

  public setOpenedImmediate(): void {
    this.opened = true;
    this.openProgress = 1;
    this.animActive = false;
    this.lidPivot.rotation.x = -Math.PI * 0.58;
    this.innerHoodieDisplay.position.y = 0.62;
    this.innerHoodieDisplay.visible = false; // Collected into inventory
    this.glowLight.intensity = 0.7;
    this.emblemMat.emissiveIntensity = 0.6;
  }

  public triggerOpen(): boolean {
    if (this.opened) return false;
    this.opened = true;
    this.animActive = true;

    // Seed burst particles
    const count = this.particlePositions.length / 3;
    for (let i = 0; i < count; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 0.6;
      this.particlePositions[i * 3 + 1] = 0.55 + Math.random() * 0.25;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.4;

      this.particleVelocities[i * 3] = (Math.random() - 0.5) * 1.4;
      this.particleVelocities[i * 3 + 1] = 1.2 + Math.random() * 1.8;
      this.particleVelocities[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.visible = true;
    (this.particles.material as THREE.PointsMaterial).opacity = 1;
    this.particleActive = true;
    this.particleAge = 0;
    return true;
  }

  public update(delta: number, elapsed: number): void {
    // Gentle idle shimmer when closed
    if (!this.opened) {
      const pulse = 1.1 + Math.sin(elapsed * 2.6) * 0.45;
      this.emblemMat.emissiveIntensity = pulse;
      this.glowLight.intensity = 1.0 + Math.sin(elapsed * 2.6) * 0.35;
    }

    if (this.animActive) {
      this.openProgress = Math.min(1, this.openProgress + delta * 1.35);
      // Smooth ease-out back curve for lid swing
      const t = 1 - Math.pow(1 - this.openProgress, 3);
      this.lidPivot.rotation.x = -t * Math.PI * 0.58;
      this.innerHoodieDisplay.position.y = 0.38 + t * 0.48;
      this.innerHoodieDisplay.rotation.y = elapsed * 1.6;
      this.glowLight.intensity = 1.5 + Math.sin(t * Math.PI) * 3.8;

      if (this.openProgress >= 1) {
        this.animActive = false;
        this.innerHoodieDisplay.visible = false;
        this.glowLight.intensity = 0.7;
        this.emblemMat.emissiveIntensity = 0.6;
      }
    }

    if (this.particleActive) {
      this.particleAge += delta;
      const count = this.particlePositions.length / 3;
      for (let i = 0; i < count; i++) {
        this.particlePositions[i * 3] += this.particleVelocities[i * 3] * delta;
        this.particlePositions[i * 3 + 1] += this.particleVelocities[i * 3 + 1] * delta;
        this.particlePositions[i * 3 + 2] += this.particleVelocities[i * 3 + 2] * delta;
        this.particleVelocities[i * 3 + 1] -= 1.1 * delta;
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
      const mat = this.particles.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1 - this.particleAge / 1.8);
      if (this.particleAge >= 1.8) {
        this.particleActive = false;
        this.particles.visible = false;
      }
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
