import * as THREE from 'three';

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface FlashLightPulse {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peakIntensity: number;
}

const _tmpPos = new THREE.Vector3();
const _tmpPos2 = new THREE.Vector3();

/**
 * Pooled, zero-allocation-per-frame 3D combat & atmospheric VFX manager for:
 * - Normal & sword-tier hit sparks, flash core & shock rings
 * - Leg Kick emerald-amber impact shockwave & sparks
 * - Special ability (Shadow Surge) violet shockwave & arcane impact burst
 * - Guardian cinematic sky-descent dark smoke, wind vortex & ground landing shockwave
 * - Guardian sanctuary respawn portal burst
 */
export class CombatEffectsManager {
  private readonly group = new THREE.Group();
  private readonly sparks: SparkParticle[] = [];
  private readonly smokePuffs: SmokePuff[] = [];
  private readonly rings: ExpandingRing[] = [];
  private readonly flashes: FlashLightPulse[] = [];

  private sparkGeo: THREE.OctahedronGeometry;
  private smokeGeo: THREE.DodecahedronGeometry;
  private ringGeo: THREE.RingGeometry;
  private flashOrbGeo: THREE.SphereGeometry;

  private normalSparkMat: THREE.MeshBasicMaterial;
  private specialSparkMat: THREE.MeshBasicMaterial;
  private respawnSparkMat: THREE.MeshBasicMaterial;
  private swordGoldSparkMat: THREE.MeshBasicMaterial;
  private dustSparkMat: THREE.MeshBasicMaterial;
  private kickSparkMat: THREE.MeshBasicMaterial;
  private shadowDashSparkMat: THREE.MeshBasicMaterial;

  private normalOrb: THREE.Mesh;
  private normalOrbMat: THREE.MeshBasicMaterial;
  private normalOrbLife = 0;

  private specialOrb: THREE.Mesh;
  private specialOrbMat: THREE.MeshBasicMaterial;
  private specialOrbLife = 0;

  private disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.group.name = 'CombatEffectsGroup';
    scene.add(this.group);

    this.sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    this.smokeGeo = new THREE.DodecahedronGeometry(0.28, 0);
    this.ringGeo = new THREE.RingGeometry(0.28, 0.44, 24);
    this.flashOrbGeo = new THREE.SphereGeometry(0.22, 10, 8);

    this.normalSparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.specialSparkMat = new THREE.MeshBasicMaterial({
      color: 0xd8b4fe,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.respawnSparkMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.swordGoldSparkMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.dustSparkMat = new THREE.MeshBasicMaterial({
      color: 0xa89984,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.kickSparkMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.shadowDashSparkMat = new THREE.MeshBasicMaterial({
      color: 0x7e22ce,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });

    this.normalOrbMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.normalOrb = new THREE.Mesh(this.flashOrbGeo, this.normalOrbMat);
    this.normalOrb.visible = false;
    this.group.add(this.normalOrb);

    this.specialOrbMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.specialOrb = new THREE.Mesh(this.flashOrbGeo, this.specialOrbMat);
    this.specialOrb.visible = false;
    this.group.add(this.specialOrb);

    this.disposables.push(
      this.sparkGeo,
      this.smokeGeo,
      this.ringGeo,
      this.flashOrbGeo,
      this.normalSparkMat,
      this.specialSparkMat,
      this.respawnSparkMat,
      this.swordGoldSparkMat,
      this.dustSparkMat,
      this.kickSparkMat,
      this.shadowDashSparkMat,
      this.normalOrbMat,
      this.specialOrbMat,
    );

    const sparkCount = isSoftwareGl ? 28 : 52;
    for (let i = 0; i < sparkCount; i++) {
      const mat = i % 2 === 0 ? this.normalSparkMat : this.specialSparkMat;
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
        gravity: 9.8,
        baseScale: 1,
      });
    }

    // Pre-allocate dark smoke & dust puff pool (28 puffs)
    const puffCount = isSoftwareGl ? 16 : 28;
    for (let i = 0; i < puffCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x1c1726,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.smokePuffs.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.8,
        startScale: 0.5,
        endScale: 2.2,
        baseOpacity: 0.5,
      });
    }

    // Pre-allocate ring pool (14 rings)
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.25,
        startScale: 0.3,
        endScale: 2.0,
        baseOpacity: 0.8,
      });
    }

    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffd27d, 0, 7.5, 2);
      light.visible = false;
      this.group.add(light);
      this.flashes.push({
        light,
        life: 0,
        maxLife: 0.14,
        peakIntensity: 3.0,
      });
    }
  }

  private spawnSpark(
    pos: THREE.Vector3,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    scale: number,
    gravity: number,
    mat: THREE.MeshBasicMaterial,
  ): void {
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (sp.life <= 0) {
        sp.mesh.material = mat;
        sp.mesh.position.copy(pos);
        sp.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        sp.mesh.scale.setScalar(scale);
        sp.mesh.visible = true;
        sp.vel.set(vx, vy, vz);
        sp.life = life;
        sp.maxLife = life;
        sp.gravity = gravity;
        sp.baseScale = scale;
        return;
      }
    }
  }

  private spawnPuff(
    pos: THREE.Vector3,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startScale: number,
    endScale: number,
    colorHex: number,
    opacity: number,
  ): void {
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const pf = this.smokePuffs[i];
      if (pf.life <= 0) {
        pf.mat.color.setHex(colorHex);
        pf.mat.opacity = opacity;
        pf.mesh.position.copy(pos);
        pf.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        pf.mesh.scale.setScalar(startScale);
        pf.mesh.visible = true;
        pf.vel.set(vx, vy, vz);
        pf.life = life;
        pf.maxLife = life;
        pf.startScale = startScale;
        pf.endScale = endScale;
        pf.baseOpacity = opacity;
        return;
      }
    }
  }

  private spawnRing(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    opacity: number,
    lookNormal?: THREE.Vector3,
  ): void {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life <= 0) {
        r.mat.color.setHex(colorHex);
        r.mat.opacity = opacity;
        r.mesh.position.copy(pos);
        if (lookNormal) {
          r.mesh.lookAt(
            pos.x + lookNormal.x,
            pos.y + lookNormal.y,
            pos.z + lookNormal.z,
          );
        } else {
          r.mesh.rotation.set(-Math.PI / 2, 0, 0);
        }
        r.mesh.scale.setScalar(startScale);
        r.mesh.visible = true;
        r.life = duration;
        r.maxLife = duration;
        r.startScale = startScale;
        r.endScale = endScale;
        r.baseOpacity = opacity;
        return;
      }
    }
  }

  private spawnFlashLight(
    pos: THREE.Vector3,
    colorHex: number,
    intensity: number,
    duration: number,
  ): void {
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (f.life <= 0) {
        f.light.color.setHex(colorHex);
        f.light.position.copy(pos);
        f.light.intensity = intensity;
        f.light.visible = true;
        f.life = duration;
        f.maxLife = duration;
        f.peakIntensity = intensity;
        return;
      }
    }
  }

  /**
   * Warm golden-white or sword-tier melee impact sparks + slash shock ring.
   */
  public spawnNormalHitImpact(
    hitPos: THREE.Vector3,
    strikeDir: THREE.Vector3,
    swordLevel = 0,
  ): void {
    this.normalOrb.position.copy(hitPos);
    this.normalOrb.scale.setScalar(0.55 + swordLevel * 0.14);
    this.normalOrbMat.color.setHex(
      swordLevel === 2 ? 0xc084fc : swordLevel >= 3 ? 0xf59e0b : 0xfde68a,
    );
    this.normalOrb.visible = true;
    this.normalOrbLife = 0.14;

    const ringColor = swordLevel === 2 ? 0xc084fc : swordLevel >= 3 ? 0xf59e0b : 0xfbbf24;
    const sparkMat =
      swordLevel === 2
        ? this.specialSparkMat
        : swordLevel >= 3
          ? this.swordGoldSparkMat
          : this.normalSparkMat;

    this.spawnRing(
      hitPos,
      ringColor,
      0.35 + swordLevel * 0.08,
      1.85 + swordLevel * 0.32,
      0.21,
      0.82,
      strikeDir,
    );
    this.spawnFlashLight(hitPos, ringColor, 3.2 + swordLevel * 0.65, 0.14);

    const sparkCount = 12 + swordLevel * 2;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 2.6 + Math.random() * (3.4 + swordLevel * 0.5);
      const vx = Math.cos(angle) * speed - strikeDir.x * 1.4;
      const vy = 0.8 + Math.random() * 2.8;
      const vz = Math.sin(angle) * speed - strikeDir.z * 1.4;
      this.spawnSpark(
        hitPos,
        vx,
        vy,
        vz,
        0.24 + Math.random() * 0.14,
        0.65 + swordLevel * 0.12 + Math.random() * 0.45,
        11.5,
        sparkMat,
      );
    }
  }

  /**
   * Emerald-amber impact shockwave & kinetic sparks for Leg Kick hits.
   */
  public spawnKickImpact(hitPos: THREE.Vector3, strikeDir: THREE.Vector3): void {
    this.normalOrb.position.copy(hitPos);
    this.normalOrb.scale.setScalar(0.8);
    this.normalOrbMat.color.setHex(0x34d399);
    this.normalOrb.visible = true;
    this.normalOrbLife = 0.14;

    this.spawnRing(hitPos, 0x34d399, 0.42, 2.35, 0.24, 0.88, strikeDir);
    this.spawnRing(hitPos, 0xfbbf24, 0.25, 1.75, 0.2, 0.72, strikeDir);
    this.spawnFlashLight(hitPos, 0x34d399, 3.8, 0.16);

    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const speed = 3.2 + Math.random() * 3.6;
      this.spawnSpark(
        hitPos,
        Math.cos(angle) * speed + strikeDir.x * 1.4,
        1.1 + Math.random() * 2.6,
        Math.sin(angle) * speed + strikeDir.z * 1.4,
        0.26 + Math.random() * 0.14,
        0.75 + Math.random() * 0.45,
        10.0,
        i % 3 === 0 ? this.swordGoldSparkMat : this.kickSparkMat,
      );
    }
  }

  /**
   * Swirling wind-vortex dust & dark smoke puffs emitted around Guardian descent.
   */
  public spawnWindVortexPuff(pos: THREE.Vector3, angle: number): void {
    const radius = 1.45;
    _tmpPos.set(
      pos.x + Math.cos(angle) * radius,
      Math.max(0.35, pos.y * 0.55 + 0.4),
      pos.z + Math.sin(angle) * radius,
    );
    const tangentX = -Math.sin(angle) * 3.4;
    const tangentZ = Math.cos(angle) * 3.4;
    this.spawnPuff(
      _tmpPos,
      tangentX,
      0.85,
      tangentZ,
      0.62,
      0.55,
      1.95,
      0x4c1d95,
      0.48,
    );
    _tmpPos2.set(pos.x, 0.12, pos.z);
    this.spawnRing(_tmpPos2, 0x9333ea, 2.8, 0.55, 0.32, 0.45);
  }

  /**
   * Dark smoke plume emitted while THE FIRST GUARDIAN descends from the sky.
   */
  public spawnSmokePuff(pos: THREE.Vector3): void {
    _tmpPos.set(
      pos.x + (Math.random() - 0.5) * 0.75,
      pos.y + Math.random() * 0.6,
      pos.z + (Math.random() - 0.5) * 0.75,
    );
    this.spawnPuff(
      _tmpPos,
      (Math.random() - 0.5) * 0.95,
      0.65 + Math.random() * 0.95,
      (Math.random() - 0.5) * 0.95,
      0.8 + Math.random() * 0.35,
      0.8,
      2.5,
      Math.random() > 0.35 ? 0x1a1523 : 0x3b0764,
      0.62,
    );
  }

  /**
   * Dramatic ground impact dust burst, dark smoke ring, and shockwave on Guardian touchdown.
   */
  public spawnGuardianLandingImpact(groundPos: THREE.Vector3): void {
    _tmpPos.set(groundPos.x, 0.08, groundPos.z);
    this.spawnRing(_tmpPos, 0xc084fc, 0.75, 7.6, 0.6, 0.95);
    this.spawnRing(_tmpPos, 0xa89984, 0.55, 5.8, 0.48, 0.85);
    this.spawnRing(_tmpPos, 0xf59e0b, 0.35, 3.8, 0.34, 0.65);
    _tmpPos2.set(groundPos.x, 1.5, groundPos.z);
    this.spawnFlashLight(_tmpPos2, 0xa855f7, 9.2, 0.5);

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      _tmpPos2.set(
        groundPos.x + Math.cos(a) * 0.75,
        0.24,
        groundPos.z + Math.sin(a) * 0.75,
      );
      const speed = 3.0 + Math.random() * 2.8;
      this.spawnPuff(
        _tmpPos2,
        Math.cos(a) * speed,
        0.55 + Math.random() * 1.45,
        Math.sin(a) * speed,
        0.85 + Math.random() * 0.4,
        0.95,
        3.1,
        i % 2 === 0 ? 0x262130 : 0x786c5e,
        0.64,
      );
    }

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.15;
      const spd = 3.6 + Math.random() * 4.4;
      this.spawnSpark(
        _tmpPos,
        Math.cos(a) * spd,
        1.8 + Math.random() * 3.0,
        Math.sin(a) * spd,
        0.44 + Math.random() * 0.24,
        1.0 + Math.random() * 0.55,
        10.5,
        i % 2 === 0 ? this.specialSparkMat : this.dustSparkMat,
      );
    }
  }

  /**
   * Dramatic dark-crimson & violet transformation burst for THE FIRST GUARDIAN.
   */
  public spawnTransformationBurst(pos: THREE.Vector3): void {
    _tmpPos.set(pos.x, 0.1, pos.z);
    this.spawnRing(_tmpPos, 0xef4444, 0.45, 7.2, 0.68, 0.92);
    this.spawnRing(_tmpPos, 0xa855f7, 0.85, 5.4, 0.56, 0.88);
    this.spawnRing(_tmpPos, 0xfbbf24, 0.35, 3.6, 0.44, 0.72);
    _tmpPos2.set(pos.x, 1.45, pos.z);
    this.spawnFlashLight(_tmpPos2, 0xe11d48, 8.8, 0.62);

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      _tmpPos2.set(pos.x + Math.cos(a) * 0.65, 0.35 + (i % 3) * 0.45, pos.z + Math.sin(a) * 0.65);
      const speed = 2.4 + Math.random() * 2.6;
      this.spawnPuff(
        _tmpPos2,
        Math.cos(a) * speed,
        1.1 + Math.random() * 1.8,
        Math.sin(a) * speed,
        0.95,
        0.75,
        2.9,
        i % 2 === 0 ? 0x3b0764 : 0x7f1d1d,
        0.65,
      );
    }

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const spd = 3.2 + Math.random() * 4.5;
      _tmpPos2.set(pos.x, 1.15, pos.z);
      this.spawnSpark(
        _tmpPos2,
        Math.cos(a) * spd,
        1.8 + Math.random() * 3.6,
        Math.sin(a) * spd,
        0.48 + Math.random() * 0.25,
        0.95 + Math.random() * 0.55,
        8.2,
        i % 2 === 0 ? this.specialSparkMat : this.swordGoldSparkMat,
      );
    }
  }

  /**
   * Ground crimson-violet AoE telegraph ring warning the player to dodge/back away.
   */
  public spawnGuardianAreaTelegraph(pos: THREE.Vector3, radius: number): void {
    _tmpPos.set(pos.x, 0.08, pos.z);
    const ringScale = Math.max(2.5, radius * 2.25);
    this.spawnRing(_tmpPos, 0xef4444, ringScale, ringScale * 0.92, 0.58, 0.85);
    this.spawnRing(_tmpPos, 0xc084fc, 0.55, ringScale, 0.56, 0.68);
    _tmpPos2.set(pos.x, 1.1, pos.z);
    this.spawnFlashLight(_tmpPos2, 0xef4444, 4.4, 0.48);
  }

  /**
   * Expanding AoE shockwave blast when Guardian area attack triggers.
   */
  public spawnGuardianAreaExplosion(pos: THREE.Vector3): void {
    _tmpPos.set(pos.x, 0.1, pos.z);
    this.spawnRing(_tmpPos, 0xf43f5e, 0.65, 8.8, 0.52, 0.96);
    this.spawnRing(_tmpPos, 0xa855f7, 0.45, 6.8, 0.46, 0.88);
    this.spawnRing(_tmpPos, 0xfbbf24, 0.35, 4.5, 0.36, 0.72);
    _tmpPos2.set(pos.x, 1.4, pos.z);
    this.spawnFlashLight(_tmpPos2, 0xf43f5e, 7.6, 0.36);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      _tmpPos2.set(pos.x + Math.cos(a) * 0.8, 0.25, pos.z + Math.sin(a) * 0.8);
      const spd = 4.2 + Math.random() * 2.8;
      this.spawnPuff(
        _tmpPos2,
        Math.cos(a) * spd,
        0.5 + Math.random() * 1.1,
        Math.sin(a) * spd,
        0.72,
        0.7,
        2.5,
        i % 2 === 0 ? 0x4c1d95 : 0x450a0a,
        0.58,
      );
    }

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const spd = 4.4 + Math.random() * 4.2;
      this.spawnSpark(
        _tmpPos,
        Math.cos(a) * spd,
        1.5 + Math.random() * 2.6,
        Math.sin(a) * spd,
        0.4 + Math.random() * 0.2,
        0.95 + Math.random() * 0.45,
        9.5,
        i % 2 === 0 ? this.specialSparkMat : this.swordGoldSparkMat,
      );
    }
  }

  /**
   * Radiant aura burst around player when activating XP/Money/Damage potions.
   */
  public spawnPotionActivateBurst(pos: THREE.Vector3, colorHex: number): void {
    _tmpPos.set(pos.x, 0.14, pos.z);
    this.spawnRing(_tmpPos, colorHex, 0.4, 3.2, 0.48, 0.9);
    _tmpPos.set(pos.x, 0.95, pos.z);
    this.spawnRing(_tmpPos, colorHex, 0.3, 2.4, 0.42, 0.78);
    _tmpPos2.set(pos.x, 1.35, pos.z);
    this.spawnFlashLight(_tmpPos2, colorHex, 4.6, 0.34);

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      _tmpPos.set(pos.x + Math.cos(a) * 0.45, 0.45, pos.z + Math.sin(a) * 0.45);
      this.spawnSpark(
        _tmpPos,
        Math.cos(a) * 1.2,
        2.5 + Math.random() * 2.2,
        Math.sin(a) * 1.2,
        0.48 + Math.random() * 0.18,
        0.85 + Math.random() * 0.35,
        2.5,
        this.swordGoldSparkMat,
      );
    }
  }

  /**
   * Distinct violet arcane burst for Shadow Surge (player origin + target impact point).
   */
  public spawnSpecialSurgeCast(originPos: THREE.Vector3): void {
    _tmpPos.set(originPos.x, 0.08, originPos.z);
    this.spawnRing(_tmpPos, 0xc084fc, 0.8, 5.4, 0.42, 0.85);
    this.spawnRing(_tmpPos, 0xe879f9, 0.5, 3.8, 0.34, 0.75);
    _tmpPos2.set(originPos.x, 1.1, originPos.z);
    this.spawnFlashLight(_tmpPos2, 0xa855f7, 4.5, 0.24);

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      _tmpPos.set(
        originPos.x + Math.cos(a) * 0.55,
        0.35 + Math.random() * 0.5,
        originPos.z + Math.sin(a) * 0.55,
      );
      this.spawnSpark(
        _tmpPos,
        Math.cos(a) * 4.4,
        1.6 + Math.random() * 2.4,
        Math.sin(a) * 4.4,
        0.38 + Math.random() * 0.15,
        1.0 + Math.random() * 0.4,
        4.2,
        this.specialSparkMat,
      );
    }
  }

  /**
   * Distinct violet arcane impact explosion at the exact Guardian hit location.
   */
  public spawnSpecialHitImpact(hitPos: THREE.Vector3, strikeDir: THREE.Vector3): void {
    this.specialOrb.position.copy(hitPos);
    this.specialOrb.scale.setScalar(0.95);
    this.specialOrb.visible = true;
    this.specialOrbLife = 0.22;

    this.spawnRing(hitPos, 0xe879f9, 0.5, 2.8, 0.28, 0.85, strikeDir);
    this.spawnFlashLight(hitPos, 0xc084fc, 4.8, 0.22);

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 3.2 + Math.random() * 4.2;
      this.spawnSpark(
        hitPos,
        Math.cos(angle) * speed - strikeDir.x * 1.8,
        1.2 + Math.random() * 3.5,
        Math.sin(angle) * speed - strikeDir.z * 1.8,
        0.32 + Math.random() * 0.18,
        0.95 + Math.random() * 0.55,
        7.5,
        this.specialSparkMat,
      );
    }
  }

  /**
   * Subtle dark-violet portal emergence effect when THE FIRST GUARDIAN respawns.
   */
  public spawnGuardianRespawnEffect(spawnPos: THREE.Vector3): void {
    _tmpPos.set(spawnPos.x, 0.08, spawnPos.z);
    this.spawnRing(_tmpPos, 0x9333ea, 2.4, 0.5, 0.55, 0.85);
    this.spawnRing(_tmpPos, 0xc084fc, 0.6, 3.2, 0.5, 0.75);
    _tmpPos2.set(spawnPos.x, 1.35, spawnPos.z);
    this.spawnFlashLight(_tmpPos2, 0xa855f7, 4.2, 0.35);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      _tmpPos.set(
        spawnPos.x + Math.cos(a) * 0.75,
        0.15 + Math.random() * 0.3,
        spawnPos.z + Math.sin(a) * 0.75,
      );
      this.spawnSpark(
        _tmpPos,
        -Math.cos(a) * 0.6,
        2.6 + Math.random() * 2.4,
        -Math.sin(a) * 0.6,
        0.55 + Math.random() * 0.2,
        0.9 + Math.random() * 0.4,
        1.2,
        this.respawnSparkMat,
      );
    }
  }

  /**
   * Initial burst of dark shadow energy & obsidian smoke when SHADOW DASH activates.
   */
  public spawnShadowDashBurst(pos: THREE.Vector3, dirX: number, dirZ: number): void {
    _tmpPos.set(pos.x, 0.1, pos.z);
    this.spawnRing(_tmpPos, 0x7e22ce, 0.35, 2.55, 0.26, 0.85);

    _tmpPos2.set(pos.x, 0.95, pos.z);
    _tmpPos.set(dirX, 0, dirZ);
    this.spawnRing(_tmpPos2, 0xc084fc, 0.32, 1.9, 0.22, 0.72, _tmpPos);
    this.spawnFlashLight(_tmpPos2, 0x7e22ce, 3.8, 0.2);

    for (let i = 0; i < 6; i++) {
      _tmpPos.set(
        pos.x - dirX * 0.25 + (Math.random() - 0.5) * 0.45,
        0.35 + Math.random() * 0.9,
        pos.z - dirZ * 0.25 + (Math.random() - 0.5) * 0.45,
      );
      this.spawnPuff(
        _tmpPos,
        -dirX * (2.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.1,
        0.35 + Math.random() * 0.75,
        -dirZ * (2.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.1,
        0.36 + Math.random() * 0.14,
        0.48,
        1.35,
        i % 2 === 0 ? 0x110c1c : 0x3b0764,
        0.58,
      );
    }

    for (let i = 0; i < 10; i++) {
      _tmpPos.set(
        pos.x + (Math.random() - 0.5) * 0.38,
        0.45 + Math.random() * 0.85,
        pos.z + (Math.random() - 0.5) * 0.38,
      );
      this.spawnSpark(
        _tmpPos,
        -dirX * (3.8 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
        0.4 + Math.random() * 1.5,
        -dirZ * (3.8 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
        0.24 + Math.random() * 0.12,
        0.78 + Math.random() * 0.36,
        3.2,
        i % 3 === 0 ? this.specialSparkMat : this.shadowDashSparkMat,
      );
    }
  }

  /**
   * Lightweight dark shadow smoke & violet energy streak emitted behind the player during SHADOW DASH.
   */
  public spawnShadowDashTrail(pos: THREE.Vector3, dirX: number, dirZ: number): void {
    _tmpPos.set(
      pos.x - dirX * 0.32 + (Math.random() - 0.5) * 0.32,
      0.55 + Math.random() * 0.65,
      pos.z - dirZ * 0.32 + (Math.random() - 0.5) * 0.32,
    );
    this.spawnPuff(
      _tmpPos,
      -dirX * 1.9 + (Math.random() - 0.5) * 0.65,
      0.28 + Math.random() * 0.45,
      -dirZ * 1.9 + (Math.random() - 0.5) * 0.65,
      0.28 + Math.random() * 0.1,
      0.42,
      1.1,
      Math.random() > 0.4 ? 0x130d1f : 0x4c1d95,
      0.52,
    );

    for (let i = 0; i < 3; i++) {
      _tmpPos2.set(
        pos.x - dirX * 0.24 + (Math.random() - 0.5) * 0.35,
        0.4 + Math.random() * 0.85,
        pos.z - dirZ * 0.24 + (Math.random() - 0.5) * 0.35,
      );
      this.spawnSpark(
        _tmpPos2,
        -dirX * (2.8 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.2,
        0.25 + Math.random() * 1.1,
        -dirZ * (2.8 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.2,
        0.2 + Math.random() * 0.1,
        0.7 + Math.random() * 0.3,
        2.0,
        i === 0 ? this.specialSparkMat : this.shadowDashSparkMat,
      );
    }
  }

  public update(delta: number): void {
    const dt = Math.min(delta, 0.05);

    if (this.normalOrbLife > 0) {
      this.normalOrbLife = Math.max(0, this.normalOrbLife - dt);
      const t = 1 - this.normalOrbLife / 0.14;
      this.normalOrb.scale.setScalar(0.55 + t * 0.95);
      this.normalOrbMat.opacity = (1 - t) * 0.72;
      if (this.normalOrbLife <= 0) this.normalOrb.visible = false;
    }

    if (this.specialOrbLife > 0) {
      this.specialOrbLife = Math.max(0, this.specialOrbLife - dt);
      const t = 1 - this.specialOrbLife / 0.22;
      this.specialOrb.scale.setScalar(0.9 + t * 1.45);
      this.specialOrbMat.opacity = (1 - t) * 0.75;
      if (this.specialOrbLife <= 0) this.specialOrb.visible = false;
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      sp.vel.y -= sp.gravity * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.mesh.position.y < 0.04) {
        sp.mesh.position.y = 0.04;
        sp.vel.y *= -0.35;
      }
      const ratio = sp.life / sp.maxLife;
      sp.mesh.scale.setScalar(sp.baseScale * ratio);
      sp.mesh.rotation.x += dt * 10;
      sp.mesh.rotation.y += dt * 12;
    }

    for (let i = 0; i < this.smokePuffs.length; i++) {
      const pf = this.smokePuffs[i];
      if (pf.life <= 0) continue;
      pf.life -= dt;
      if (pf.life <= 0) {
        pf.mesh.visible = false;
        continue;
      }
      pf.vel.multiplyScalar(Math.exp(-2.8 * dt));
      pf.mesh.position.addScaledVector(pf.vel, dt);
      const t = 1 - pf.life / pf.maxLife;
      const scale = THREE.MathUtils.lerp(pf.startScale, pf.endScale, 1 - Math.pow(1 - t, 2));
      pf.mesh.scale.setScalar(scale);
      pf.mat.opacity = pf.baseOpacity * (1 - t);
      pf.mesh.rotation.y += dt * 0.8;
    }

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const scale = THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 2));
      r.mesh.scale.setScalar(scale);
      r.mat.opacity = r.baseOpacity * (1 - t);
    }

    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.light.visible = false;
        f.light.intensity = 0;
        continue;
      }
      f.light.intensity = f.peakIntensity * (f.life / f.maxLife);
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
    this.group.parent?.remove(this.group);
  }
}
