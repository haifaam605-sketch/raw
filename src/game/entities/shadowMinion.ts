import * as THREE from 'three';
import { MINION_REWARD_CONFIG } from '../data/hoodies';
import {
  ColliderBox,
  EnemyAnimationState,
  IEnemyCharacterModel,
} from '../types';

/**
 * Full-body procedural 3D Shadow Stalker Minion (~1.38m tall).
 * Agile, hooded dark-stone sentinel summoned inside the Secret Room during boss fights.
 */
export class ProceduralShadowMinionCharacter implements IEnemyCharacterModel {
  public readonly group: THREE.Group;

  private rootRig: THREE.Group;
  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private head: THREE.Group;

  private leftShoulder: THREE.Group;
  private rightShoulder: THREE.Group;
  private leftHip: THREE.Group;
  private rightHip: THREE.Group;

  private bodyMat: THREE.MeshStandardMaterial;
  private coreMat: THREE.MeshStandardMaterial;

  private stridePhase = 0;
  private hitFlash = 0;
  private disposables: Array<{ dispose(): void }> = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ShadowMinionRoot';

    this.rootRig = new THREE.Group();
    this.group.add(this.rootRig);

    const track = <T extends { dispose(): void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    this.bodyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x16121f,
        roughness: 0.65,
        metalness: 0.28,
      }),
    );
    const cloakMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e162c,
        roughness: 0.85,
        metalness: 0.1,
      }),
    );
    this.coreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 1.9,
        roughness: 0.25,
      }),
    );

    // Pelvis (y = 0.68m)
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.68, 0);
    this.rootRig.add(this.pelvis);

    const pelvisMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.26, 0.13, 0.17)),
      this.bodyMat,
    );
    pelvisMesh.castShadow = true;
    this.pelvis.add(pelvisMesh);

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.08, 0);
    this.pelvis.add(this.torso);

    const chestMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.13, 0.36, 10)),
      cloakMat,
    );
    chestMesh.scale.set(1.12, 1, 0.78);
    chestMesh.position.y = 0.19;
    chestMesh.castShadow = true;
    this.torso.add(chestMesh);

    const coreCrystal = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.055, 0)),
      this.coreMat,
    );
    coreCrystal.position.set(0, 0.22, 0.135);
    this.torso.add(coreCrystal);

    // Head + Shadow Hood + Glowing Eyes
    this.head = new THREE.Group();
    this.head.position.set(0, 0.4, 0.01);
    this.torso.add(this.head);

    const skullMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 12, 10)),
      this.bodyMat,
    );
    skullMesh.position.y = 0.09;
    skullMesh.castShadow = true;
    this.head.add(skullMesh);

    const hoodCap = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.14, 0.22, 10)),
      cloakMat,
    );
    hoodCap.position.set(0, 0.14, -0.02);
    hoodCap.rotation.x = -0.25;
    this.head.add(hoodCap);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.028, 0.014, 0.02)),
        this.coreMat,
      );
      eye.position.set(side * 0.036, 0.095, 0.098);
      eye.rotation.z = side * -0.18;
      this.head.add(eye);
    }

    // Clawed Shadow Arms
    const buildArm = (side: 1 | -1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.21, 0.34, 0);
      this.torso.add(shoulder);

      const armMesh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.042, 0.032, 0.36, 8)),
        this.bodyMat,
      );
      armMesh.position.y = -0.17;
      armMesh.castShadow = true;
      shoulder.add(armMesh);

      const claw = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.034, 0.14, 5)),
        this.coreMat,
      );
      claw.position.set(0, -0.4, 0.04);
      claw.rotation.x = Math.PI * 0.85;
      shoulder.add(claw);

      return shoulder;
    };

    this.leftShoulder = buildArm(1);
    this.rightShoulder = buildArm(-1);

    // Agile Legs
    const buildLeg = (side: 1 | -1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.085, -0.05, 0);
      this.pelvis.add(hip);

      const legMesh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.058, 0.042, 0.54, 8)),
        this.bodyMat,
      );
      legMesh.position.y = -0.27;
      legMesh.castShadow = true;
      hip.add(legMesh);

      const foot = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.085, 0.075, 0.16)),
        cloakMat,
      );
      foot.position.set(0, -0.57, 0.03);
      hip.add(foot);

      return hip;
    };

    this.leftHip = buildLeg(1);
    this.rightHip = buildLeg(-1);
  }

  public setHitFlash(amount: number): void {
    this.hitFlash = Math.max(this.hitFlash, amount);
  }

  public resetPose(): void {
    this.hitFlash = 0;
    this.stridePhase = 0;
    this.bodyMat.emissiveIntensity = 0;
    this.rootRig.position.set(0, 0, 0);
    this.rootRig.rotation.set(0, 0, 0);
    this.pelvis.position.y = 0.68;
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.leftHip.rotation.set(0, 0, 0);
    this.rightHip.rotation.set(0, 0, 0);
    this.leftShoulder.rotation.set(-0.3, 0, 0.18);
    this.rightShoulder.rotation.set(-0.3, 0, -0.18);
  }

  public updateAnimation(
    state: EnemyAnimationState,
    stateTime: number,
    delta: number,
    elapsed: number,
  ): void {
    const dt = Math.min(delta, 0.05);

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 6.0);
      this.bodyMat.emissive.setHex(0xffffff);
      this.bodyMat.emissiveIntensity = this.hitFlash * 0.9;
    } else {
      this.bodyMat.emissiveIntensity = 0;
    }

    this.coreMat.emissiveIntensity =
      state === 'death' ? 0.1 : state === 'attack' ? 3.2 : 1.85 + Math.sin(elapsed * 5) * 0.35;

    let rootY = 0;
    let rootPitch = 0;
    let pelvisY = 0.68;
    let torsoPitch = 0.1;
    let leftHipX = 0;
    let rightHipX = 0;
    let leftShX = -0.35;
    let rightShX = -0.35;

    if (state === 'idle') {
      pelvisY = 0.68 + Math.sin(elapsed * 3.4) * 0.02;
      torsoPitch = 0.12 + Math.sin(elapsed * 3.4) * 0.03;
    } else if (state === 'walk' || state === 'chase' || state === 'run') {
      const cadence = state === 'chase' || state === 'run' ? 11.2 : 6.4;
      this.stridePhase += dt * cadence;
      const s = Math.sin(this.stridePhase);
      leftHipX = s * 0.72;
      rightHipX = -s * 0.72;
      leftShX = -0.55 - s * 0.65;
      rightShX = -0.55 + s * 0.65;
      torsoPitch = 0.28;
      pelvisY = 0.68 + Math.abs(s) * 0.05;
    } else if (state === 'attack') {
      const t = Math.min(1, stateTime / 0.64);
      if (t < 0.42) {
        const w = t / 0.42;
        leftShX = -1.9 * w;
        rightShX = -1.9 * w;
        torsoPitch = -0.22 * w;
      } else {
        const s = (t - 0.42) / 0.58;
        leftShX = -1.9 + s * 2.7;
        rightShX = -1.9 + s * 2.7;
        torsoPitch = -0.22 + s * 0.72;
      }
    } else if (state === 'hit') {
      const t = Math.min(1, stateTime / 0.28);
      const r = 1 - t;
      torsoPitch = -0.55 * r;
      pelvisY = 0.68 - 0.06 * r;
    } else if (state === 'death') {
      const t = Math.min(1, stateTime / 0.65);
      const ease = 1 - Math.pow(1 - t, 2);
      rootPitch = -ease * (Math.PI * 0.48);
      rootY = ease * 0.14;
      this.rootRig.scale.setScalar(Math.max(0.25, 1 - ease * 0.45));
    }

    const damp = state === 'attack' || state === 'hit' ? 20 : 14;
    this.rootRig.position.y = THREE.MathUtils.damp(this.rootRig.position.y, rootY, damp, dt);
    this.rootRig.rotation.x = THREE.MathUtils.damp(this.rootRig.rotation.x, rootPitch, 12, dt);
    this.pelvis.position.y = THREE.MathUtils.damp(this.pelvis.position.y, pelvisY, damp, dt);
    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, torsoPitch, damp, dt);
    this.leftHip.rotation.x = THREE.MathUtils.damp(this.leftHip.rotation.x, leftHipX, damp, dt);
    this.rightHip.rotation.x = THREE.MathUtils.damp(this.rightHip.rotation.x, rightHipX, damp, dt);
    this.leftShoulder.rotation.x = THREE.MathUtils.damp(this.leftShoulder.rotation.x, leftShX, damp, dt);
    this.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rightShoulder.rotation.x, rightShX, damp, dt);
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}

export interface MinionStepEvents {
  dealtDamageToPlayer: number;
  justAttacked: boolean;
  readyToRemove: boolean;
}

export interface MinionDamageResult {
  killed: boolean;
  actualDamage: number;
}

/**
 * Combat & AI Controller for a Shadow Stalker Minion.
 */
export class ShadowMinionController {
  public readonly spawnId: number;
  public readonly name = 'SHADOW MINION';
  public readonly model: ProceduralShadowMinionCharacter;
  public readonly position = new THREE.Vector3();
  public yaw = 0;

  public health = MINION_REWARD_CONFIG.maxHealth;
  public readonly maxHealth = MINION_REWARD_CONFIG.maxHealth;
  public defeated = false;
  public animState: EnemyAnimationState = 'idle';

  private stateTime = 0;
  private attackCooldownTimer = 0.6;
  private attackStrikeResolved = false;
  private deathTimer = 0;

  private readonly detectRange = 16.0;
  private readonly attackRange = 2.05;
  private readonly chaseSpeed = 3.55;
  private readonly attackDamage = MINION_REWARD_CONFIG.attackDamage;
  private readonly enemyRadius = 0.36;
  private colliders: ColliderBox[];

  constructor(spawnId: number, spawnPos: THREE.Vector3, colliders: ColliderBox[]) {
    this.spawnId = spawnId;
    this.position.copy(spawnPos);
    this.position.y = 0;
    this.colliders = colliders;
    this.model = new ProceduralShadowMinionCharacter();
    this.model.group.position.copy(this.position);
  }

  public takeDamage(
    amount: number,
    knockbackDir?: THREE.Vector3,
    knockbackStrength = 0.65,
  ): MinionDamageResult {
    if (this.defeated || amount <= 0) {
      return { killed: false, actualDamage: 0 };
    }
    const prev = this.health;
    this.health = Math.max(0, this.health - amount);
    const actualDamage = Math.max(0, prev - this.health);
    this.model.setHitFlash(1);

    if (knockbackDir && knockbackDir.lengthSq() > 0.001) {
      this.position.x += knockbackDir.x * knockbackStrength;
      this.position.z += knockbackDir.z * knockbackStrength;
      this.resolveCollisions();
    }

    if (this.health <= 0) {
      this.defeated = true;
      this.animState = 'death';
      this.stateTime = 0;
      this.deathTimer = 0.72;
      return { killed: true, actualDamage };
    }

    if (this.animState !== 'attack') {
      this.animState = 'hit';
      this.stateTime = 0;
    }
    return { killed: false, actualDamage };
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInRoom: boolean,
  ): MinionStepEvents {
    const dt = Math.min(delta, 0.05);
    this.stateTime += dt;
    this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);

    const events: MinionStepEvents = {
      dealtDamageToPlayer: 0,
      justAttacked: false,
      readyToRemove: false,
    };

    if (this.defeated) {
      this.deathTimer -= dt;
      this.model.updateAnimation('death', this.stateTime, dt, elapsed);
      if (this.deathTimer <= 0) {
        events.readyToRemove = true;
      }
      return events;
    }

    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);

    if (this.animState === 'hit') {
      if (this.stateTime >= 0.28) {
        this.animState = 'chase';
        this.stateTime = 0;
      }
    } else if (this.animState === 'attack') {
      if (this.stateTime < 0.25 && dist > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 10);
      }
      if (!this.attackStrikeResolved && this.stateTime >= 0.32) {
        this.attackStrikeResolved = true;
        if (dist <= this.attackRange + 0.45) {
          events.dealtDamageToPlayer = this.attackDamage;
        }
      }
      if (this.stateTime >= 0.64) {
        this.animState = 'idle';
        this.stateTime = 0;
        this.attackCooldownTimer = 1.4;
      }
    } else if (playerInRoom && dist <= this.detectRange) {
      if (dist > 0.1) {
        this.turnToward(Math.atan2(dx, dz), dt, 10);
      }
      if (dist <= this.attackRange && this.attackCooldownTimer <= 0) {
        this.animState = 'attack';
        this.stateTime = 0;
        this.attackStrikeResolved = false;
        events.justAttacked = true;
      } else if (dist > this.attackRange * 0.85) {
        this.animState = 'chase';
        const inv = 1 / Math.max(0.001, dist);
        this.position.x += dx * inv * this.chaseSpeed * dt;
        this.position.z += dz * inv * this.chaseSpeed * dt;
        this.resolveCollisions();
      } else {
        this.animState = 'idle';
      }
    } else {
      this.animState = 'idle';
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
