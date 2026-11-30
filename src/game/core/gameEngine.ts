import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/soundEngine';
import {
  ARMOR_CATALOG,
  calculatePlayerIncomingDamage,
  calculatePlayerOutgoingDamage,
  clearPersistentState,
  computeLevelProgress,
  computeUnlockedSkills,
  CROWNS_REQUIRED_FOR_SWORD,
  DESTROYER_SWORD_ID,
  DESTROYER_SWORD_STAGES,
  getActiveSwordInfo,
  GUARDIAN_RESPAWN_DELAY_SECONDS,
  GUARDIAN_REWARD_CONFIG,
  GUARDIAN_REWARD_KEY,
  GuardianRollResult,
  HOODIE_CATALOG,
  LEG_KICK_CONFIG,
  loadPersistentSave,
  MINION_REWARD_CONFIG,
  POTION_CATALOG,
  RESOURCE_CATALOG,
  rollGuardianBonusDrops,
  savePersistentState,
  SECOND_HOODIE_ID,
  SHADOW_DASH_CONFIG,
  SHADOW_DASH_SKILL_ID,
  SHOP_HEALTH_RESTORE,
  SKILL_CATALOG,
  SPECIAL_SWORD_CATALOG,
  SWORD_UPGRADES,
} from '../data/hoodies';
import { CombatEffectsManager } from '../effects/combatEffects';
import { CrownDropEntity, TitanSwordDropEntity } from '../entities/crownDrop';
import { FirstGuardianController } from '../entities/firstGuardian';
import { ProceduralPlayerCharacter } from '../entities/playerCharacter';
import { RawChestEntity } from '../entities/rawChest';
import { ShadowMinionController } from '../entities/shadowMinion';
import {
  ActivePotionTimers,
  DamageNumberStyle,
  FloatingDamageNumber,
  GameStateSnapshot,
  HoodieItem,
  ICharacterModel,
  OwnedArmorRecord,
  OwnedHoodieRecord,
  OwnedSwordRecord,
  PlayerSkillState,
  RewardNotification,
  ShopNotice,
} from '../types';
import { buildDamascusWorld, DamascusWorldBuild } from '../world/damascusWorld';
import { ThirdPersonController } from './thirdPersonController';

const _hitPos = new THREE.Vector3();
const _strikeDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _tmpDropPos = new THREE.Vector3();

interface ActiveDamagePopup {
  id: number;
  amount: number;
  style: DamageNumberStyle;
  worldPos: THREE.Vector3;
  life: number;
  maxLife: number;
  screenX: number;
  screenY: number;
  visible: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectTouchDevice(): boolean {
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export class RawHoodieGameEngine {
  private container: HTMLElement;
  private onStateChange: (snapshot: GameStateSnapshot) => void;
  private onOpenShopRequested?: () => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private sunLight: THREE.DirectionalLight;
  private world: DamascusWorldBuild;
  private character: ICharacterModel;
  private guardian: FirstGuardianController;
  private chest: RawChestEntity;
  private controller: ThirdPersonController;
  private sound: SoundEngine;
  private combatEffects: CombatEffectsManager;
  private contactShadow: THREE.Mesh;
  private guardianShadow: THREE.Mesh;

  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Game & Progression State
  private started = false;
  private externalPaused = false;
  private health = 100;
  private readonly maxHealth = 100;
  private stamina = 100;
  private readonly maxStamina = 100;
  private sprintExhausted = false;
  private coins = 0;
  private crowns = 0;
  private swordLevel = 0;
  private destroyerSwordLevel = 0;
  private ownedSwords: OwnedSwordRecord[] = [];
  private equippedSwordUid: string | null = null;
  private equippedSwordId: string | null = null;
  private ownedArmors: OwnedArmorRecord[] = [];
  private equippedArmorId: string | null = null;
  private potionQuantities: Record<string, number> = {};
  private activePotions: ActivePotionTimers = {
    xpDoubleRemaining: 0,
    moneyDoubleRemaining: 0,
    damageDoubleRemaining: 0,
  };
  private resourceQuantities: Record<string, number> = {};
  private totalXp = 0;
  private level = 1;
  private xpIntoLevel = 0;
  private xpForNextLevel = GUARDIAN_REWARD_CONFIG.baseLevelXp;
  private unlockedSkills: string[] = [];
  private skillUnlockBanner: string | null = null;
  private skillUnlockBannerTimer = 0;
  private guardianDefeatsCount = 0;

  private chestOpened = false;
  private claimedRewards: string[] = [];
  private ownedHoodies: OwnedHoodieRecord[] = [];
  private equippedHoodieId: string | null = null;
  private justUnlockedHoodie: HoodieItem | null = null;
  private rewardNotification: RewardNotification | null = null;
  private rewardToastTimer = 0;
  private shopNotice: ShopNotice | null = null;
  private shopNoticeTimer = 0;
  private inventoryNotice: ShopNotice | null = null;
  private inventoryNoticeTimer = 0;
  private exchangeCelebration: string | null = null;
  private exchangeCelebrationTimer = 0;
  private isPurchasing = false;

  // Crown & Special Titan Sword Drops + Floating Damage Numbers
  private activeCrownDrops: CrownDropEntity[] = [];
  private nextCrownDropId = 1;
  private nearCrownDrop = false;
  private activeTitanDrops: TitanSwordDropEntity[] = [];
  private nextTitanDropId = 1;
  private nearTitanDrop = false;
  private dropBanner: string | null = null;
  private dropBannerTimer = 0;
  private activeDamagePopups: ActiveDamagePopup[] = [];
  private nextDamageNumberId = 1;

  // Guardian Respawn, Cinematic Entrance & Duplicate Reward Prevention
  private activeGuardianSpawnId = 1;
  private rewardedSpawnIds = new Set<number>();
  private guardianRespawnTimer = 0;
  private cinematicActive = false;
  private cinematicSafetyTimer = 0;
  private cinematicBanner: string | null = null;
  private cinematicBannerTimer = 0;
  private guardianEngagedInFight = false;
  private dramaticLightBoost = 0;
  private vortexAngle = 0;

  // Boss Minions (Bounded wave: max 2 active at a time)
  private minions: ShadowMinionController[] = [];
  private nextMinionSpawnId = 1;
  private rewardedMinionSpawnIds = new Set<number>();
  private minionRespawnTimer = 0;
  private totalMinionsDefeated = 0;
  private recentMinionReward: { amount: number; label: string } | null = null;
  private recentMinionRewardTimer = 0;

  private isTouchDevice: boolean;
  private currentLocomotion: GameStateSnapshot['locomotion'] = 'idle';
  private isSprinting = false;
  private isBlocking = false;
  private playerGrounded = true;
  private specialCooldownRemaining = 0;
  private surgeAnimTimer = 0;
  private shadowDashTrailTimer = 0;
  private nearChest = false;
  private nearShop = false;
  private distanceToChest = 0;
  private bearingToChest = 0;
  private inSecretRoom = false;
  private lastZoneName = '';
  private lastHudEmitTime = 0;

  constructor(
    container: HTMLElement,
    onStateChange: (snapshot: GameStateSnapshot) => void,
    onOpenShopRequested?: () => void,
  ) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.onOpenShopRequested = onOpenShopRequested;
    this.isTouchDevice = detectTouchDevice();
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sound = new SoundEngine();

    // 1. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    // 2. Scene, Sky & Atmospheric Fog
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xdcc29e);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xdcc29e, 0.017);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3. Camera
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.15, 160);

    // 4. Outdoor Golden-Hour Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbfd8f2, 0x8b6b4a, 0.72);
    hemiLight.position.set(0, 40, 0);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b5, 2.35);
    this.sunLight.position.set(-18, 28, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x9ec5e8, 0.45);
    rimLight.position.set(20, 14, -22);
    this.scene.add(rimLight);

    // 5. Build Old Damascus District + Secret Hoodie Room
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildDamascusWorld(maxAniso, this.isSoftwareGl);
    this.scene.add(this.world.group);

    // 6. Create Interactive RAW Chest
    this.chest = new RawChestEntity(this.world.chestPosition, this.world.chestRotationY);
    this.scene.add(this.chest.group);
    this.world.colliders.push({
      id: 'raw_chest_plinth',
      minX: this.world.chestPosition.x - 0.85,
      maxX: this.world.chestPosition.x + 0.85,
      minY: 0,
      maxY: 1.2,
      minZ: this.world.chestPosition.z - 0.65,
      maxZ: this.world.chestPosition.z + 0.65,
      tag: 'prop',
    });

    // 7. Restore Permanent Save State
    const saved = loadPersistentSave();
    this.chestOpened = saved.chestOpened;
    this.claimedRewards = saved.claimedRewards;
    this.coins = saved.coins;
    this.crowns = saved.crowns;
    this.swordLevel = saved.swordLevel;
    this.destroyerSwordLevel = saved.destroyerSwordLevel;
    this.ownedSwords = saved.ownedSwords;
    this.equippedSwordUid = saved.equippedSwordUid;
    this.equippedSwordId = saved.equippedSwordId;
    this.ownedArmors = saved.ownedArmors;
    this.equippedArmorId = saved.equippedArmorId;
    this.potionQuantities = saved.potionQuantities;
    this.activePotions = saved.activePotions;
    this.resourceQuantities = saved.resourceQuantities;
    this.guardianDefeatsCount = saved.guardianDefeatsCount;
    this.unlockedSkills = saved.unlockedSkills;
    this.applyTotalXp(saved.totalXp, false);
    this.ownedHoodies = saved.ownedHoodies;
    this.equippedHoodieId = saved.equippedHoodieId;

    if (this.chestOpened) {
      this.chest.setOpenedImmediate();
    }
    this.world.secretRoom.setHoodieDisplayed(!this.ownsSecondHoodie());
    this.world.rawShop.setSwordDisplayLevel(
      Math.max(this.swordLevel, this.destroyerSwordLevel > 0 ? 3 : 0),
    );

    // 8. Create Third-Person Player Character + Contact Shadow
    this.character = new ProceduralPlayerCharacter();
    this.character.group.position.copy(this.world.spawnPosition);
    this.character.group.rotation.y = this.world.spawnYaw;
    this.scene.add(this.character.group);
    if (this.equippedHoodieId && HOODIE_CATALOG[this.equippedHoodieId]) {
      this.character.setEquippedHoodie(HOODIE_CATALOG[this.equippedHoodieId]);
    }
    this.syncCharacterSword();
    this.syncCharacterArmor();

    const shadowGeo = new THREE.CircleGeometry(0.45, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(this.world.spawnPosition.x, 0.02, this.world.spawnPosition.z);
    this.scene.add(this.contactShadow);

    // 9. Create THE FIRST GUARDIAN inside the Secret Hoodie Room
    this.guardian = new FirstGuardianController(
      this.world.secretRoom.guardianSpawnPos,
      this.world.colliders,
      this.isSoftwareGl,
      false,
    );
    this.scene.add(this.guardian.model.group);

    this.guardianShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 20),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.guardianShadow.rotation.x = -Math.PI / 2;
    this.guardianShadow.position.set(
      this.guardian.position.x,
      0.03,
      this.guardian.position.z,
    );
    this.scene.add(this.guardianShadow);

    // Pooled 3D Combat Impact, Special Surge & Respawn Effects
    this.combatEffects = new CombatEffectsManager(this.scene, this.isSoftwareGl);

    // 10. Third-Person Controller with Integrated Combat & Leg Kick Callbacks
    this.controller = new ThirdPersonController(
      this.world.spawnPosition,
      this.world.spawnYaw,
      this.world.colliders,
      this.world.cameraOccluders,
      this.renderer.domElement,
      {
        onPointerLockChange: () => this.emitSnapshot(true),
        onUserInteraction: () => this.sound.unlock(),
        onAttackStart: (comboStep) => {
          const activeSword = this.getCurrentWeaponInfo();
          this.sound.playAttackSwing(comboStep, activeSword.visualTier);
        },
        onAttackStrike: () => this.handlePlayerAttackStrike(),
        onKickStart: () => this.sound.playLegKickSwing(),
        onKickStrike: () => this.handlePlayerKickStrike(),
        onDodgeStart: () => {
          this.stamina = Math.max(0, this.stamina - 16);
          this.sound.playDodge();
        },
        onShadowDashStart: (dirX, dirZ) => {
          this.sound.playShadowDash();
          this.controller.triggerCameraShake(0.08, 0.16);
          this.combatEffects.spawnShadowDashBurst(this.controller.position, dirX, dirZ);
          this.shadowDashTrailTimer = 0;
          this.emitSnapshot(true);
        },
        onSpecialTrigger: () => this.triggerSpecialAbility(),
      },
    );

    this.controller.setShadowDashUnlocked(this.unlockedSkills.includes(SHADOW_DASH_SKILL_ID));

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleInteractKey);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.controller.update(0.016, this.camera, true);
    this.updateObjectiveProximity();
    this.emitSnapshot(true);

    this.tick();
  }

  private ownsSecondHoodie(): boolean {
    return this.ownedHoodies.some((h) => h.hoodieId === SECOND_HOODIE_ID);
  }

  private syncCharacterSword(): void {
    const active = getActiveSwordInfo(
      this.swordLevel,
      this.destroyerSwordLevel,
      this.equippedSwordId,
      this.ownedSwords,
    );
    this.equippedSwordId = active.equippedId;
    if (!active.equippedId) {
      this.equippedSwordUid = null;
    } else if (active.equippedId === 'SHOP_SWORD') {
      this.equippedSwordUid = 'SHOP_SWORD';
    } else if (
      !this.equippedSwordUid ||
      !this.ownedSwords.some(
        (s) => s.uid === this.equippedSwordUid && s.swordId === active.equippedId,
      )
    ) {
      this.equippedSwordUid =
        this.ownedSwords.find((s) => s.swordId === active.equippedId)?.uid ?? null;
    }
    this.character.setSwordLevel(active.visualTier, active.customVisual);
  }

  private syncCharacterArmor(): void {
    const armor = this.equippedArmorId ? ARMOR_CATALOG[this.equippedArmorId] ?? null : null;
    this.character.setEquippedArmor(armor);
  }

  private applyTotalXp(xpTotal: number, announceUnlock = true): void {
    const progress = computeLevelProgress(xpTotal);
    this.totalXp = progress.totalXp;
    this.level = progress.level;
    this.xpIntoLevel = progress.xpIntoLevel;
    this.xpForNextLevel = progress.xpForNextLevel;

    const prevSet = new Set(this.unlockedSkills);
    const updatedSkills = computeUnlockedSkills(this.level, this.unlockedSkills);
    this.unlockedSkills = updatedSkills;
    this.controller?.setShadowDashUnlocked(updatedSkills.includes(SHADOW_DASH_SKILL_ID));

    if (announceUnlock) {
      const newlyUnlocked = SKILL_CATALOG.filter(
        (s) => !prevSet.has(s.id) && updatedSkills.includes(s.id),
      );
      if (newlyUnlocked.length > 0) {
        const first = newlyUnlocked[0];
        this.skillUnlockBanner = `تم فتح مهارة جديدة: ${first.name} [${first.keyHint}]!`;
        this.skillUnlockBannerTimer = 5.5;
        this.sound.playLevelUp();
      }
    }
  }

  public startGame(): void {
    this.sound.unlock();
    this.started = true;
    this.controller.setEnabled(!this.externalPaused && !this.cinematicActive);
    if (!this.isTouchDevice) {
      this.controller.requestPointerLock();
    }
    this.emitSnapshot(true);
  }

  public pauseControls(paused: boolean): void {
    this.externalPaused = paused;
    this.controller.setEnabled(this.started && !this.externalPaused && !this.cinematicActive);
    if (paused) {
      this.controller.exitPointerLock();
    }
  }

  public setJoystickInput(x: number, y: number): void {
    this.sound.unlock();
    this.controller.setJoystickInput(x, y);
  }

  public addCameraDelta(dx: number, dy: number): void {
    this.controller.addCameraDelta(dx, dy);
  }

  public triggerJump(): void {
    if (this.cinematicActive) return;
    this.sound.unlock();
    this.controller.triggerJump();
  }

  public triggerAttack(): void {
    if (this.cinematicActive) return;
    this.sound.unlock();
    this.controller.triggerAttack();
  }

  public triggerLegKick(): boolean {
    if (!this.started || this.cinematicActive) return false;
    this.sound.unlock();
    const fired = this.controller.triggerLegKick();
    if (fired) {
      this.emitSnapshot(true);
    }
    return fired;
  }

  public triggerDodge(): void {
    if (this.cinematicActive) return;
    this.sound.unlock();
    this.controller.triggerDodge();
  }

  public triggerShadowDash(): boolean {
    if (!this.started || this.cinematicActive) return false;
    this.sound.unlock();
    return this.controller.triggerShadowDash();
  }

  public setTouchBlock(active: boolean): void {
    this.sound.unlock();
    this.controller.setTouchBlock(active);
  }

  public triggerSpecialAbility(): void {
    if (!this.started || this.cinematicActive) return;
    const equipped = this.getEquippedHoodie();
    const ability = equipped?.specialAbility ?? null;
    if (!ability || this.specialCooldownRemaining > 0) return;

    this.sound.unlock();
    this.specialCooldownRemaining = ability.cooldownSeconds;
    this.surgeAnimTimer = 0.52;

    this.combatEffects.spawnSpecialSurgeCast(this.controller.position);
    this.sound.playSpecialSurge();
    this.controller.triggerCameraShake(0.1, 0.22);

    const damageDoubleActive = this.activePotions.damageDoubleRemaining > 0;
    const surgeDamage = calculatePlayerOutgoingDamage(ability.damage, {
      isAirCrit: false,
      damageDoubleActive,
    });

    let hitSomething = false;

    // Area damage against THE FIRST GUARDIAN
    const dx = this.guardian.position.x - this.controller.position.x;
    const dz = this.guardian.position.z - this.controller.position.z;
    const dist = Math.hypot(dx, dz);
    if (!this.guardian.defeated && dist <= ability.range) {
      const inv = 1 / Math.max(0.001, dist);
      _strikeDir.set(dx * inv, 0, dz * inv);
      _hitPos.set(
        this.guardian.position.x - _strikeDir.x * 0.45,
        1.36,
        this.guardian.position.z - _strikeDir.z * 0.45,
      );

      this.damageGuardian(surgeDamage, 'crit', _hitPos, _strikeDir, 0.85);
      this.combatEffects.spawnSpecialHitImpact(_hitPos, _strikeDir);
      hitSomething = true;
    }

    // Area damage against active Minions
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.defeated) continue;
      const mdx = m.position.x - this.controller.position.x;
      const mdz = m.position.z - this.controller.position.z;
      const mDist = Math.hypot(mdx, mdz);
      if (mDist <= ability.range) {
        const inv = 1 / Math.max(0.001, mDist);
        _strikeDir.set(mdx * inv, 0, mdz * inv);
        _hitPos.set(m.position.x, 1.0, m.position.z);
        this.damageMinion(m, surgeDamage, 'crit', _strikeDir, 0.95);
        this.combatEffects.spawnSpecialHitImpact(_hitPos, _strikeDir);
        hitSomething = true;
      }
    }

    if (hitSomething) {
      this.sound.playHitImpact(true, true);
      this.controller.triggerCameraShake(0.14, 0.25);
    }
    this.emitSnapshot(true);
  }

  public setTouchSprint(active: boolean): void {
    this.controller.setTouchSprint(active);
    this.emitSnapshot(true);
  }

  public setTouchModeOverride(isTouch: boolean): void {
    this.isTouchDevice = isTouch;
    this.emitSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    this.emitSnapshot(true);
  }

  public interactWithChest(): boolean {
    if (!this.started || this.chestOpened || !this.nearChest) {
      return false;
    }
    this.sound.unlock();
    const openedNow = this.chest.triggerOpen();
    if (!openedNow) return false;

    this.chestOpened = true;
    this.sound.playChestOpen();

    const rawBasic = HOODIE_CATALOG.RAW_BASIC;
    if (!this.ownedHoodies.some((h) => h.hoodieId === rawBasic.id)) {
      this.ownedHoodies = [
        ...this.ownedHoodies,
        {
          hoodieId: rawBasic.id,
          obtainedAt: Date.now(),
          source: 'صندوق RAW — دمشق القديمة',
        },
      ];
    }
    this.equippedHoodieId = rawBasic.id;
    this.character.setEquippedHoodie(rawBasic);
    this.justUnlockedHoodie = rawBasic;

    this.persistState();
    this.controller.exitPointerLock();
    this.emitSnapshot(true);
    return true;
  }

  public collectNearestCrown(): boolean {
    if (!this.started) return false;
    const px = this.controller.position.x;
    const pz = this.controller.position.z;

    for (let i = 0; i < this.activeCrownDrops.length; i++) {
      const drop = this.activeCrownDrops[i];
      if (drop.collected) continue;
      if (drop.isPlayerNear(px, pz, 2.6)) {
        if (!drop.markCollected()) return false;
        this.sound.unlock();
        this.crowns += 1;
        this.sound.playCrownPickup();
        this.scene.remove(drop.group);
        drop.dispose();
        this.activeCrownDrops.splice(i, 1);
        this.nearCrownDrop = this.activeCrownDrops.some(
          (d) => !d.collected && d.isPlayerNear(px, pz, 2.4),
        );
        this.dropBanner = 'تم جمع التاج الملكي! (+1 CROWN)';
        this.dropBannerTimer = 3.2;
        this.persistState();
        this.emitSnapshot(true);
        return true;
      }
    }
    return false;
  }

  public collectNearestTitanDrop(): boolean {
    if (!this.started) return false;
    const px = this.controller.position.x;
    const pz = this.controller.position.z;

    for (let i = 0; i < this.activeTitanDrops.length; i++) {
      const drop = this.activeTitanDrops[i];
      if (drop.collected) continue;
      if (drop.isPlayerNear(px, pz, 2.7)) {
        if (!drop.markCollected()) return false;
        this.sound.unlock();
        this.scene.remove(drop.group);
        drop.dispose();
        this.activeTitanDrops.splice(i, 1);
        this.nearTitanDrop = this.activeTitanDrops.some(
          (d) => !d.collected && d.isPlayerNear(px, pz, 2.5),
        );

        const titanDef = SPECIAL_SWORD_CATALOG.RAW_TITAN_SWORD;
        if (titanDef) {
          const newRecord: OwnedSwordRecord = {
            uid: `sword_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            swordId: titanDef.id,
            upgradeLevel: 1,
            obtainedAt: Date.now(),
            source: 'سقوط أسطوري نادر من THE FIRST GUARDIAN',
          };
          this.ownedSwords = [...this.ownedSwords, newRecord];
          this.equippedSwordId = titanDef.id;
          this.equippedSwordUid = newRecord.uid;
          this.syncCharacterSword();
        }

        this.sound.playSwordUpgradeForge();
        this.sound.playLevelUp();
        this.dropBanner = 'تمت إضافة RAW TITAN SWORD (500 DMG) إلى المخزون!';
        this.dropBannerTimer = 4.6;
        this.persistState();
        this.emitSnapshot(true);
        return true;
      }
    }
    return false;
  }

  public interactAction(): boolean {
    if (!this.started || this.cinematicActive) return false;
    if (this.nearTitanDrop && this.collectNearestTitanDrop()) {
      return true;
    }
    if (this.nearCrownDrop && this.collectNearestCrown()) {
      return true;
    }
    if (this.nearChest && !this.chestOpened) {
      return this.interactWithChest();
    }
    if (this.nearShop) {
      this.sound.unlock();
      this.onOpenShopRequested?.();
      return true;
    }
    return false;
  }

  public buyHealthRestore(): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      if (this.health >= this.maxHealth) {
        this.shopNotice = {
          message: 'صحتك ممتلئة بالفعل! لا حاجة لاستخدام الإكسير الآن.',
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }
      if (this.coins < SHOP_HEALTH_RESTORE.price) {
        this.shopNotice = {
          message: `NOT ENOUGH FREE COINS! تحتاج إلى ${SHOP_HEALTH_RESTORE.price} FREE COINS.`,
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      this.coins -= SHOP_HEALTH_RESTORE.price;
      this.health = this.maxHealth;
      this.sound.playShopPurchase();
      this.shopNotice = {
        message: 'تمت استعادة صحتك بالكامل (+100 HP)!',
        isError: false,
      };
      this.shopNoticeTimer = 3.5;
      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public buyNextSwordUpgrade(): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      if (this.swordLevel >= 3) {
        this.shopNotice = {
          message: 'لقد وصلت بالفعل إلى أعلى مستوى للسيف القياسي!',
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      const nextStage = SWORD_UPGRADES[this.swordLevel];
      if (!nextStage) return false;

      if (this.coins < nextStage.price) {
        this.shopNotice = {
          message: `NOT ENOUGH FREE COINS! تحتاج إلى ${nextStage.price.toLocaleString()} FREE COINS لفتح ${nextStage.name}.`,
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      this.coins -= nextStage.price;
      this.swordLevel = nextStage.level;
      this.equippedSwordId = 'SHOP_SWORD';
      this.equippedSwordUid = 'SHOP_SWORD';
      this.syncCharacterSword();
      this.world.rawShop.setSwordDisplayLevel(this.swordLevel);
      this.sound.playSwordUpgradeForge();
      this.shopNotice = {
        message: `تمت ترقية السيف إلى ${nextStage.name} (الضرر: ${nextStage.damage})!`,
        isError: false,
      };
      this.shopNoticeTimer = 4.0;
      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public buyOrUpgradeDestroyerSword(): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      if (this.destroyerSwordLevel >= 4) {
        this.shopNotice = {
          message: 'سيف RAW DESTROYER SWORD وصل بالفعل إلى المستوى الأقصى (LVL 4)!',
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      const nextStage = DESTROYER_SWORD_STAGES[this.destroyerSwordLevel];
      if (!nextStage) return false;

      if (this.coins < nextStage.price) {
        this.shopNotice = {
          message: `NOT ENOUGH FREE COINS! تحتاج إلى ${nextStage.price.toLocaleString()} FREE COINS لفتح ${nextStage.name}.`,
          isError: true,
        };
        this.shopNoticeTimer = 3.5;
        this.emitSnapshot(true);
        return false;
      }

      this.coins -= nextStage.price;
      this.destroyerSwordLevel = nextStage.level;

      // Keep exactly one RAW DESTROYER SWORD record in ownedSwords and increment its upgradeLevel
      const existingIdx = this.ownedSwords.findIndex((s) => s.swordId === DESTROYER_SWORD_ID);
      let activeUid: string;
      if (existingIdx >= 0) {
        const updated = [...this.ownedSwords];
        updated[existingIdx] = {
          ...updated[existingIdx],
          upgradeLevel: nextStage.level,
        };
        this.ownedSwords = updated;
        activeUid = updated[existingIdx].uid;
      } else {
        const newRecord: OwnedSwordRecord = {
          uid: `sword_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          swordId: DESTROYER_SWORD_ID,
          upgradeLevel: nextStage.level,
          obtainedAt: Date.now(),
          source: 'متجر RAW SHOP',
        };
        this.ownedSwords = [...this.ownedSwords, newRecord];
        activeUid = newRecord.uid;
      }

      this.equippedSwordId = DESTROYER_SWORD_ID;
      this.equippedSwordUid = activeUid;
      this.syncCharacterSword();
      this.world.rawShop.setSwordDisplayLevel(3);
      this.sound.playSwordUpgradeForge();

      this.shopNotice = {
        message:
          nextStage.level === 1
            ? `تم شراء ${nextStage.name} بنجاح (الضرر: ${nextStage.damage}) وإضافته للمخزون!`
            : `تمت ترقية ${nextStage.name} بنجاح! الضرر الآن ${nextStage.damage}${
                nextStage.lifestealPerHit > 0 ? ` + استعادة +${nextStage.lifestealPerHit} صحة!` : ''
              }`,
        isError: false,
      };
      this.shopNoticeTimer = 4.4;
      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public buyArmor(armorId = 'RAW_ARMOR'): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      const def = ARMOR_CATALOG[armorId];
      if (!def) return false;

      if (this.ownedArmors.some((a) => a.armorId === def.id)) {
        this.shopNotice = {
          message: `تمتلك ${def.name} بالفعل في مخزونك!`,
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      if (this.coins < def.price) {
        this.shopNotice = {
          message: `NOT ENOUGH FREE COINS! تحتاج إلى ${def.price.toLocaleString()} FREE COINS لشراء ${def.name}.`,
          isError: true,
        };
        this.shopNoticeTimer = 3.4;
        this.emitSnapshot(true);
        return false;
      }

      this.coins -= def.price;
      this.ownedArmors = [
        ...this.ownedArmors,
        {
          uid: `armor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          armorId: def.id,
          obtainedAt: Date.now(),
          source: 'متجر RAW SHOP',
        },
      ];
      this.equippedArmorId = def.id;
      this.syncCharacterArmor();
      this.sound.playShopPurchase();

      this.shopNotice = {
        message: `تم شراء وتجهيز ${def.name} (تقليص الضرر -${def.defensePercent}%)!`,
        isError: false,
      };
      this.shopNoticeTimer = 4.0;
      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public buyPotion(potionId: string): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      const def = POTION_CATALOG[potionId];
      if (!def) return false;

      if (this.coins < def.price) {
        this.shopNotice = {
          message: `NOT ENOUGH FREE COINS! تحتاج إلى ${def.price.toLocaleString()} FREE COINS لشراء ${def.name}.`,
          isError: true,
        };
        this.shopNoticeTimer = 3.2;
        this.emitSnapshot(true);
        return false;
      }

      this.coins -= def.price;
      const nextCount = (this.potionQuantities[def.id] ?? 0) + 1;
      this.potionQuantities = {
        ...this.potionQuantities,
        [def.id]: nextCount,
      };
      this.sound.playShopPurchase();

      this.shopNotice = {
        message: `تم شراء ${def.name} (الكمية في المخزون: x${nextCount})!`,
        isError: false,
      };
      this.shopNoticeTimer = 3.6;
      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public usePotion(potionId: string): boolean {
    const def = POTION_CATALOG[potionId];
    if (!def) return false;
    const count = this.potionQuantities[potionId] ?? 0;
    if (count <= 0) return false;

    this.sound.unlock();
    const nextQty = count - 1;
    const updatedQuantities = { ...this.potionQuantities };
    if (nextQty <= 0) {
      delete updatedQuantities[potionId];
    } else {
      updatedQuantities[potionId] = nextQty;
    }
    this.potionQuantities = updatedQuantities;

    let burstColor = 0x38bdf8;
    if (def.effectType === 'xp_double') {
      // Refresh duration to 120s cleanly (never stacks multiplier beyond 2x)
      this.activePotions = {
        ...this.activePotions,
        xpDoubleRemaining: def.durationSeconds,
      };
      burstColor = 0x38bdf8;
    } else if (def.effectType === 'money_double') {
      this.activePotions = {
        ...this.activePotions,
        moneyDoubleRemaining: def.durationSeconds,
      };
      burstColor = 0xfbbf24;
    } else if (def.effectType === 'damage_double') {
      this.activePotions = {
        ...this.activePotions,
        damageDoubleRemaining: def.durationSeconds,
      };
      burstColor = 0xf43f5e;
    }

    this.sound.playPotionUse();
    this.combatEffects.spawnPotionActivateBurst(this.controller.position, burstColor);
    this.inventoryNotice = {
      message: `تم تفعيل ${def.name} لمدة ${Math.round(def.durationSeconds / 60)} دقيقة!`,
      isError: false,
    };
    this.inventoryNoticeTimer = 3.6;
    this.persistState();
    this.emitSnapshot(true);
    return true;
  }

  public clearShopNotice(): void {
    this.shopNotice = null;
    this.shopNoticeTimer = 0;
    this.emitSnapshot(true);
  }

  public dismissUnlockBanner(): void {
    this.justUnlockedHoodie = null;
    this.rewardNotification = null;
    this.rewardToastTimer = 0;
    this.dropBanner = null;
    this.dropBannerTimer = 0;
    this.skillUnlockBanner = null;
    this.skillUnlockBannerTimer = 0;
    this.exchangeCelebration = null;
    this.exchangeCelebrationTimer = 0;
    this.inventoryNotice = null;
    this.inventoryNoticeTimer = 0;
    this.emitSnapshot(true);
  }

  public toggleEquipHoodie(hoodieId: string): void {
    const ownsIt = this.ownedHoodies.some((h) => h.hoodieId === hoodieId);
    if (!ownsIt) return;

    if (this.equippedHoodieId === hoodieId) {
      this.equippedHoodieId = null;
      this.character.setEquippedHoodie(null);
    } else {
      const item = HOODIE_CATALOG[hoodieId] ?? null;
      this.equippedHoodieId = item ? item.id : null;
      this.character.setEquippedHoodie(item);
    }

    this.persistState();
    this.emitSnapshot(true);
  }

  public toggleEquipSword(swordUidOrId: string): void {
    if (swordUidOrId === 'SHOP_SWORD') {
      if (this.swordLevel <= 0) return;
      if (this.equippedSwordUid === 'SHOP_SWORD') {
        this.equippedSwordId = null;
        this.equippedSwordUid = null;
      } else {
        this.equippedSwordId = 'SHOP_SWORD';
        this.equippedSwordUid = 'SHOP_SWORD';
      }
    } else {
      const match = this.ownedSwords.find(
        (s) => s.uid === swordUidOrId || s.swordId === swordUidOrId,
      );
      if (!match) return;
      if (match.swordId === DESTROYER_SWORD_ID) {
        if (this.destroyerSwordLevel <= 0) return;
      } else if (!SPECIAL_SWORD_CATALOG[match.swordId]) {
        return;
      }

      if (this.equippedSwordUid === match.uid) {
        this.equippedSwordId = null;
        this.equippedSwordUid = null;
      } else {
        this.equippedSwordId = match.swordId;
        this.equippedSwordUid = match.uid;
      }
    }

    if (this.equippedSwordId === null) {
      this.character.setSwordLevel(0, null);
    } else {
      this.syncCharacterSword();
    }

    this.persistState();
    this.emitSnapshot(true);
  }

  public toggleEquipArmor(armorId: string): void {
    const owns = this.ownedArmors.some((a) => a.armorId === armorId);
    if (!owns || !ARMOR_CATALOG[armorId]) return;

    this.equippedArmorId = this.equippedArmorId === armorId ? null : armorId;
    this.syncCharacterArmor();
    this.persistState();
    this.emitSnapshot(true);
  }

  public exchangeCrownsForSword(): boolean {
    if (this.isPurchasing) return false;
    this.isPurchasing = true;
    try {
      this.sound.unlock();
      if (this.crowns < CROWNS_REQUIRED_FOR_SWORD) {
        return false;
      }

      const sovereignSword = SPECIAL_SWORD_CATALOG.CROWN_SOVEREIGN_SWORD;
      if (!sovereignSword) return false;

      this.crowns -= CROWNS_REQUIRED_FOR_SWORD;
      const newRecord: OwnedSwordRecord = {
        uid: `sword_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        swordId: sovereignSword.id,
        upgradeLevel: 1,
        obtainedAt: Date.now(),
        source: 'استبدال تاجين (2 CROWNS)',
      };
      this.ownedSwords = [...this.ownedSwords, newRecord];
      this.equippedSwordId = sovereignSword.id;
      this.equippedSwordUid = newRecord.uid;
      this.syncCharacterSword();

      this.sound.playSwordUpgradeForge();
      this.sound.playLevelUp();
      this.exchangeCelebration = `تم الاستبدال بنجاح! حصلت على ${sovereignSword.name} (ضرر ${sovereignSword.damage})!`;
      this.exchangeCelebrationTimer = 4.5;

      this.persistState();
      this.emitSnapshot(true);
      return true;
    } finally {
      this.isPurchasing = false;
    }
  }

  public resetSession(): void {
    clearPersistentState();
    this.chestOpened = false;
    this.claimedRewards = [];
    this.coins = 0;
    this.crowns = 0;
    this.swordLevel = 0;
    this.destroyerSwordLevel = 0;
    this.ownedSwords = [];
    this.equippedSwordUid = null;
    this.equippedSwordId = null;
    this.ownedArmors = [];
    this.equippedArmorId = null;
    this.potionQuantities = {};
    this.activePotions = {
      xpDoubleRemaining: 0,
      moneyDoubleRemaining: 0,
      damageDoubleRemaining: 0,
    };
    this.resourceQuantities = {};
    this.guardianDefeatsCount = 0;
    this.unlockedSkills = [];
    this.skillUnlockBanner = null;
    this.skillUnlockBannerTimer = 0;
    this.applyTotalXp(0, false);
    this.ownedHoodies = [];
    this.equippedHoodieId = null;
    this.justUnlockedHoodie = null;
    this.rewardNotification = null;
    this.rewardToastTimer = 0;
    this.shopNotice = null;
    this.shopNoticeTimer = 0;
    this.inventoryNotice = null;
    this.inventoryNoticeTimer = 0;
    this.exchangeCelebration = null;
    this.exchangeCelebrationTimer = 0;
    this.dropBanner = null;
    this.dropBannerTimer = 0;
    this.nearCrownDrop = false;
    this.nearTitanDrop = false;
    this.activeDamagePopups = [];
    this.specialCooldownRemaining = 0;
    this.controller.resetKickCooldown();
    this.controller.resetShadowDash();
    this.controller.setShadowDashUnlocked(false);
    this.guardianRespawnTimer = 0;
    this.cinematicActive = false;
    this.cinematicSafetyTimer = 0;
    this.cinematicBanner = null;
    this.cinematicBannerTimer = 0;
    this.guardianEngagedInFight = false;
    this.dramaticLightBoost = 0;
    this.activeGuardianSpawnId += 1;
    this.rewardedSpawnIds.clear();
    this.clearMinions();
    this.totalMinionsDefeated = 0;
    this.recentMinionReward = null;
    this.recentMinionRewardTimer = 0;
    this.sound.stopBattleMusic();
    this.controller.setCinematicFocus(null);
    this.controller.setEnabled(this.started && !this.externalPaused);
    this.character.setEquippedHoodie(null);
    this.character.setSwordLevel(0, null);
    this.character.setEquippedArmor(null);
    this.world.rawShop.setSwordDisplayLevel(0);

    for (const drop of this.activeCrownDrops) {
      this.scene.remove(drop.group);
      drop.dispose();
    }
    this.activeCrownDrops = [];

    for (const drop of this.activeTitanDrops) {
      this.scene.remove(drop.group);
      drop.dispose();
    }
    this.activeTitanDrops = [];

    this.scene.remove(this.chest.group);
    this.chest.dispose();
    this.chest = new RawChestEntity(this.world.chestPosition, this.world.chestRotationY);
    this.scene.add(this.chest.group);

    this.guardian.reset(this.world.secretRoom.guardianSpawnPos);
    this.world.secretRoom.setHoodieDisplayed(true);
    this.world.secretRoom.setDramaticLighting(0);

    this.controller.position.copy(this.world.spawnPosition);
    this.controller.characterYaw = this.world.spawnYaw;
    this.controller.cameraYaw = this.world.spawnYaw + Math.PI;
    this.stamina = this.maxStamina;
    this.sprintExhausted = false;
    this.health = this.maxHealth;

    this.emitSnapshot(true);
  }

  private getCurrentWeaponInfo() {
    if (this.equippedSwordId === null) {
      return getActiveSwordInfo(0, 0, null, this.ownedSwords);
    }
    return getActiveSwordInfo(
      this.swordLevel,
      this.destroyerSwordLevel,
      this.equippedSwordId,
      this.ownedSwords,
    );
  }

  private spawnFloatingDamageNumberAt(
    worldOrigin: THREE.Vector3,
    yOffset: number,
    amount: number,
    style: DamageNumberStyle,
  ): void {
    if (amount <= 0) return;
    const worldPos = new THREE.Vector3(
      worldOrigin.x + (Math.random() - 0.5) * 0.42,
      worldOrigin.y + yOffset,
      worldOrigin.z + (Math.random() - 0.5) * 0.35,
    );
    const popup: ActiveDamagePopup = {
      id: this.nextDamageNumberId++,
      amount,
      style,
      worldPos,
      life: 0.95,
      maxLife: 0.95,
      screenX: 50,
      screenY: 40,
      visible: false,
    };
    this.projectDamagePopup(popup);
    this.activeDamagePopups.push(popup);
  }

  private projectDamagePopup(popup: ActiveDamagePopup): void {
    const progress = 1 - popup.life / popup.maxLife;
    _projVec.set(
      popup.worldPos.x,
      popup.worldPos.y + progress * 0.72,
      popup.worldPos.z,
    );
    _projVec.project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) {
      popup.visible = false;
      return;
    }
    popup.screenX = (_projVec.x * 0.5 + 0.5) * 100;
    popup.screenY = (-_projVec.y * 0.5 + 0.5) * 100;
    popup.visible =
      popup.screenX >= 2 &&
      popup.screenX <= 98 &&
      popup.screenY >= 4 &&
      popup.screenY <= 94;
  }

  private damageGuardian(
    rawAmount: number,
    style: DamageNumberStyle,
    _hitPos: THREE.Vector3,
    strikeDir: THREE.Vector3,
    knockbackStrength = 0.45,
  ): number {
    const res = this.guardian.takeDamage(rawAmount, strikeDir, knockbackStrength);
    if (res.actualDamage > 0) {
      const displayStyle: DamageNumberStyle = res.wasDefended ? 'blocked' : style;
      if (res.wasDefended) {
        this.sound.playGuardianDefendClang();
      }
      this.spawnFloatingDamageNumberAt(this.guardian.position, 2.24, res.actualDamage, displayStyle);
      if (res.killed) {
        this.handleGuardianDefeated();
      }
    }
    return res.actualDamage;
  }

  private damageMinion(
    minion: ShadowMinionController,
    rawAmount: number,
    style: DamageNumberStyle,
    strikeDir: THREE.Vector3,
    knockbackStrength = 0.65,
  ): number {
    const res = minion.takeDamage(rawAmount, strikeDir, knockbackStrength);
    if (res.actualDamage > 0) {
      this.spawnFloatingDamageNumberAt(minion.position, 1.55, res.actualDamage, style);
      this.sound.playMinionHit();
      if (res.killed) {
        this.handleMinionDefeated(minion);
      }
    }
    return res.actualDamage;
  }

  private handlePlayerAttackStrike(): void {
    if (this.cinematicActive) return;

    const weapon = this.getCurrentWeaponInfo();
    const isAirCrit = !this.playerGrounded;
    const damageDoubleActive = this.activePotions.damageDoubleRemaining > 0;
    const finalDamage = calculatePlayerOutgoingDamage(weapon.damage, {
      isAirCrit,
      damageDoubleActive,
    });
    const style: DamageNumberStyle =
      weapon.equippedId === 'RAW_TITAN_SWORD'
        ? 'titan'
        : isAirCrit
          ? 'crit'
          : weapon.isSword
            ? 'sword'
            : 'normal';

    const forwardX = Math.sin(this.controller.characterYaw);
    const forwardZ = Math.cos(this.controller.characterYaw);
    let landedHit = false;

    // 1. Check Guardian
    if (!this.guardian.defeated) {
      const dx = this.guardian.position.x - this.controller.position.x;
      const dz = this.guardian.position.z - this.controller.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= weapon.range) {
        const inv = 1 / Math.max(0.001, dist);
        const dot = (dx * forwardX + dz * forwardZ) * inv;

        if (dot > 0.1 || dist < 1.55) {
          _strikeDir.set(dx * inv, 0, dz * inv);
          _hitPos.set(
            this.guardian.position.x - _strikeDir.x * 0.42,
            1.34 + (Math.random() - 0.5) * 0.12,
            this.guardian.position.z - _strikeDir.z * 0.42,
          );
          const dealt = this.damageGuardian(finalDamage, style, _hitPos, _strikeDir, 0.45);
          if (dealt > 0) {
            landedHit = true;
            this.combatEffects.spawnNormalHitImpact(_hitPos, _strikeDir, weapon.visualTier);
          }
        }
      }
    }

    // 2. Check active Boss Minions
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.defeated) continue;
      const dx = m.position.x - this.controller.position.x;
      const dz = m.position.z - this.controller.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= weapon.range) {
        const inv = 1 / Math.max(0.001, dist);
        const dot = (dx * forwardX + dz * forwardZ) * inv;
        if (dot > -0.1 || dist < 1.5) {
          _strikeDir.set(dx * inv, 0, dz * inv);
          _hitPos.set(m.position.x - _strikeDir.x * 0.25, 0.95, m.position.z - _strikeDir.z * 0.25);
          const dealt = this.damageMinion(m, finalDamage, style, _strikeDir, 0.72);
          if (dealt > 0) {
            landedHit = true;
            this.combatEffects.spawnNormalHitImpact(_hitPos, _strikeDir, weapon.visualTier);
          }
        }
      }
    }

    if (landedHit) {
      // RAW DESTROYER SWORD LVL 4 lifesteal (+8 HP per hit)
      if (weapon.lifestealPerHit > 0) {
        this.health = Math.min(this.maxHealth, this.health + weapon.lifestealPerHit);
      }
      this.sound.playHitImpact(weapon.visualTier >= 2 || isAirCrit, false, weapon.visualTier);
      this.controller.triggerCameraShake(
        0.068 + weapon.visualTier * 0.014 + (isAirCrit ? 0.03 : 0),
        0.17,
      );
      this.emitSnapshot(true);
    }
  }

  private handlePlayerKickStrike(): void {
    if (this.cinematicActive) return;

    const damageDoubleActive = this.activePotions.damageDoubleRemaining > 0;
    const kickDamage = calculatePlayerOutgoingDamage(LEG_KICK_CONFIG.damage, {
      isAirCrit: false,
      damageDoubleActive,
    });
    const forwardX = Math.sin(this.controller.characterYaw);
    const forwardZ = Math.cos(this.controller.characterYaw);
    let hitSomething = false;

    if (!this.guardian.defeated) {
      const dx = this.guardian.position.x - this.controller.position.x;
      const dz = this.guardian.position.z - this.controller.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= LEG_KICK_CONFIG.range) {
        const inv = 1 / Math.max(0.001, dist);
        const dot = (dx * forwardX + dz * forwardZ) * inv;
        if (dot > 0.05 || dist < 1.65) {
          _strikeDir.set(dx * inv, 0, dz * inv);
          _hitPos.set(
            this.guardian.position.x - _strikeDir.x * 0.42,
            1.12,
            this.guardian.position.z - _strikeDir.z * 0.42,
          );
          this.damageGuardian(kickDamage, 'kick', _hitPos, _strikeDir, 1.35);
          this.combatEffects.spawnKickImpact(_hitPos, _strikeDir);
          hitSomething = true;
        }
      }
    }

    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.defeated) continue;
      const dx = m.position.x - this.controller.position.x;
      const dz = m.position.z - this.controller.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= LEG_KICK_CONFIG.range) {
        const inv = 1 / Math.max(0.001, dist);
        const dot = (dx * forwardX + dz * forwardZ) * inv;
        if (dot > -0.1 || dist < 1.6) {
          _strikeDir.set(dx * inv, 0, dz * inv);
          _hitPos.set(m.position.x, 0.9, m.position.z);
          this.damageMinion(m, kickDamage, 'kick', _strikeDir, 1.5);
          this.combatEffects.spawnKickImpact(_hitPos, _strikeDir);
          hitSomething = true;
        }
      }
    }

    if (hitSomething) {
      this.sound.playLegKickImpact();
      this.controller.triggerCameraShake(0.11, 0.21);
      this.emitSnapshot(true);
    }
  }

  private startGuardianCinematic(): void {
    if (this.cinematicActive || this.guardian.defeated || this.guardianEngagedInFight) return;
    this.cinematicActive = true;
    this.cinematicSafetyTimer = 5.4;
    this.dramaticLightBoost = 1.35;
    this.vortexAngle = 0;
    this.controller.setEnabled(false);
    this.controller.setCinematicFocus(this.world.secretRoom.guardianSpawnPos);
    this.guardian.startEntranceCinematic(this.world.secretRoom.guardianSpawnPos);
    this.sound.playGuardianCinematicIntro();
    this.emitSnapshot(true);
  }

  private finishGuardianCinematic(engageFight: boolean): void {
    this.cinematicActive = false;
    this.cinematicSafetyTimer = 0;
    if (engageFight && !this.guardian.defeated) {
      this.guardianEngagedInFight = true;
      this.sound.startBattleMusic();
      this.ensureInitialMinionsSpawned();
    }
    this.controller.setCinematicFocus(null);
    this.controller.setEnabled(this.started && !this.externalPaused);
    this.emitSnapshot(true);
  }

  private clearMinions(): void {
    for (const m of this.minions) {
      this.scene.remove(m.model.group);
      m.dispose();
    }
    this.minions = [];
    this.minionRespawnTimer = 0;
  }

  private spawnSingleMinion(offsetX: number, offsetZ: number): void {
    if (this.minions.length >= MINION_REWARD_CONFIG.maxActive) return;
    const base = this.world.secretRoom.guardianSpawnPos;
    const spawnPos = new THREE.Vector3(
      THREE.MathUtils.clamp(base.x + offsetX, 11.2, 17.8),
      0,
      THREE.MathUtils.clamp(base.z + offsetZ, -27.2, -19.8),
    );
    const minion = new ShadowMinionController(
      this.nextMinionSpawnId++,
      spawnPos,
      this.world.colliders,
    );
    this.minions.push(minion);
    this.scene.add(minion.model.group);
    this.combatEffects.spawnGuardianRespawnEffect(spawnPos);
  }

  private ensureInitialMinionsSpawned(): void {
    if (this.minions.length > 0 || this.guardian.defeated) return;
    this.spawnSingleMinion(-2.6, 1.4);
    this.spawnSingleMinion(2.6, 1.4);
    this.minionRespawnTimer = MINION_REWARD_CONFIG.respawnDelaySeconds;
  }

  private handleMinionDefeated(minion: ShadowMinionController): void {
    if (this.rewardedMinionSpawnIds.has(minion.spawnId)) {
      return;
    }
    this.rewardedMinionSpawnIds.add(minion.spawnId);
    this.totalMinionsDefeated += 1;
    this.sound.playMinionDeath();

    const moneyDouble = this.activePotions.moneyDoubleRemaining > 0;
    const xpDouble = this.activePotions.xpDoubleRemaining > 0;
    const coinsEarned = MINION_REWARD_CONFIG.coinsPerDefeat * (moneyDouble ? 2 : 1);
    const xpEarned = MINION_REWARD_CONFIG.xpPerDefeat * (xpDouble ? 2 : 1);

    this.coins += coinsEarned;
    this.applyTotalXp(this.totalXp + xpEarned);

    let resourceLabel = '';
    const updatedRes = { ...this.resourceQuantities };
    if (Math.random() < MINION_REWARD_CONFIG.shadowShardChance) {
      updatedRes.RES_SHADOW_SHARD = (updatedRes.RES_SHADOW_SHARD ?? 0) + 1;
      resourceLabel = ' +1 SHADOW SHARD';
    }
    if (Math.random() < MINION_REWARD_CONFIG.damascusSteelChance) {
      updatedRes.RES_DAMASCUS_STEEL = (updatedRes.RES_DAMASCUS_STEEL ?? 0) + 1;
      resourceLabel += ' +1 DAMASCUS STEEL';
    }
    this.resourceQuantities = updatedRes;

    this.recentMinionReward = {
      amount: coinsEarned,
      label: `SHADOW MINION DEFEATED! +${coinsEarned} COINS · +${xpEarned} XP${resourceLabel}`,
    };
    this.recentMinionRewardTimer = 3.2;

    this.persistState();
    this.emitSnapshot(true);
  }

  private spawnCrownDropNear(origin: THREE.Vector3): void {
    const safeX = THREE.MathUtils.clamp(origin.x + 0.65, 11.4, 17.6);
    const safeZ = THREE.MathUtils.clamp(origin.z + 0.65, -27.0, -19.8);
    _tmpDropPos.set(safeX, 0, safeZ);
    const crownDrop = new CrownDropEntity(
      this.nextCrownDropId++,
      _tmpDropPos.clone(),
      this.isSoftwareGl,
    );
    this.activeCrownDrops.push(crownDrop);
    this.scene.add(crownDrop.group);
    this.dropBanner = 'RARE CROWN FOUND!';
    this.dropBannerTimer = 4.6;
    this.sound.playCrownPickup();
  }

  private spawnTitanSwordDropNear(origin: THREE.Vector3): void {
    const safeX = THREE.MathUtils.clamp(origin.x - 0.75, 11.4, 17.6);
    const safeZ = THREE.MathUtils.clamp(origin.z + 0.55, -27.0, -19.8);
    _tmpDropPos.set(safeX, 0, safeZ);
    const drop = new TitanSwordDropEntity(
      this.nextTitanDropId++,
      _tmpDropPos.clone(),
      this.isSoftwareGl,
    );
    this.activeTitanDrops.push(drop);
    this.scene.add(drop.group);
    this.dropBanner = 'MYTHIC DROP: RAW TITAN SWORD (500 DMG)!';
    this.dropBannerTimer = 5.4;
    this.sound.playSwordUpgradeForge();
  }

  private handleGuardianDefeated(overrideRoll?: GuardianRollResult): void {
    if (this.rewardedSpawnIds.has(this.activeGuardianSpawnId)) {
      return;
    }
    this.rewardedSpawnIds.add(this.activeGuardianSpawnId);

    this.cinematicActive = false;
    this.guardianEngagedInFight = false;
    this.dramaticLightBoost = 0;
    this.sound.stopBattleMusic();
    this.controller.setCinematicFocus(null);
    this.controller.setEnabled(this.started && !this.externalPaused);
    this.clearMinions();

    this.guardianRespawnTimer = GUARDIAN_RESPAWN_DELAY_SECONDS;
    this.guardianDefeatsCount += 1;

    const roll = overrideRoll ?? rollGuardianBonusDrops(Math.random);

    const xpMult = this.activePotions.xpDoubleRemaining > 0 ? 2 : 1;
    const moneyMult = this.activePotions.moneyDoubleRemaining > 0 ? 2 : 1;

    const xpAwarded = GUARDIAN_REWARD_CONFIG.xpPerDefeat * xpMult;
    const guaranteedCoins = roll.guaranteedCoins * moneyMult;
    const bonusCoins = roll.bonusCoins * moneyMult;
    const coinsAwarded = guaranteedCoins + bonusCoins;

    const prevLevel = this.level;
    this.applyTotalXp(this.totalXp + xpAwarded);
    const leveledUp = this.level > prevLevel;
    this.coins += coinsAwarded;

    // Collectible stackable boss materials
    const nextResources = { ...this.resourceQuantities };
    const droppedParts: string[] = [];
    if (roll.shadowShards > 0) {
      nextResources.RES_SHADOW_SHARD = (nextResources.RES_SHADOW_SHARD ?? 0) + roll.shadowShards;
      droppedParts.push(`${roll.shadowShards}x ${RESOURCE_CATALOG.RES_SHADOW_SHARD.name}`);
    }
    if (roll.damascusSteel > 0) {
      nextResources.RES_DAMASCUS_STEEL =
        (nextResources.RES_DAMASCUS_STEEL ?? 0) + roll.damascusSteel;
      droppedParts.push(`${roll.damascusSteel}x ${RESOURCE_CATALOG.RES_DAMASCUS_STEEL.name}`);
    }
    this.resourceQuantities = nextResources;

    // 10% Special Sword (60 exact damage)
    if (roll.droppedSpecialSword) {
      const rec: OwnedSwordRecord = {
        uid: `sword_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        swordId: roll.droppedSpecialSword.id,
        upgradeLevel: 1,
        obtainedAt: Date.now(),
        source: 'سقوط نادر من THE FIRST GUARDIAN (10%)',
      };
      this.ownedSwords = [...this.ownedSwords, rec];
      if (!this.equippedSwordId || this.equippedSwordId === 'SHOP_SWORD') {
        this.equippedSwordId = roll.droppedSpecialSword.id;
        this.equippedSwordUid = rec.uid;
        this.syncCharacterSword();
      }
    }

    // 2% Very Rare Mythic Drop: RAW TITAN SWORD (500 Damage) spawned physically as 3D pickup
    if (roll.droppedTitanSword) {
      this.spawnTitanSwordDropNear(this.guardian.position);
    }

    // 5% Rare Crown physical collectible drop inside the room
    if (roll.droppedCrown) {
      this.spawnCrownDropNear(this.guardian.position);
    }

    let unlockedHoodie: HoodieItem | null = null;
    const firstTimeHoodieReward =
      !this.claimedRewards.includes(GUARDIAN_REWARD_KEY) || !this.ownsSecondHoodie();

    if (firstTimeHoodieReward) {
      if (!this.claimedRewards.includes(GUARDIAN_REWARD_KEY)) {
        this.claimedRewards = [...this.claimedRewards, GUARDIAN_REWARD_KEY];
      }
      const secondHoodie = HOODIE_CATALOG[SECOND_HOODIE_ID];
      if (secondHoodie) {
        if (!this.ownedHoodies.some((h) => h.hoodieId === secondHoodie.id)) {
          this.ownedHoodies = [
            ...this.ownedHoodies,
            {
              hoodieId: secondHoodie.id,
              obtainedAt: Date.now(),
              source: 'هزيمة THE FIRST GUARDIAN — الغرفة السرية',
            },
          ];
        }
        this.equippedHoodieId = secondHoodie.id;
        this.character.setEquippedHoodie(secondHoodie);
        this.world.secretRoom.setHoodieDisplayed(false);
        unlockedHoodie = secondHoodie;
      }
      this.rewardToastTimer = 0;
      this.controller.exitPointerLock();
    } else {
      this.rewardToastTimer = 5.5;
    }

    this.rewardNotification = {
      title: 'GUARDIAN DEFEATED!',
      hoodie: unlockedHoodie,
      xpAwarded,
      coinsAwarded,
      guaranteedCoins,
      bonusCoins,
      droppedSpecialSword: roll.droppedSpecialSword,
      droppedTitanSword: roll.droppedTitanSword,
      droppedCrown: roll.droppedCrown,
      droppedResourceLabel: droppedParts.length > 0 ? droppedParts.join(' · ') : null,
      leveledUp,
      newLevel: this.level,
      isRepeatDefeat: !firstTimeHoodieReward,
    };

    this.sound.playChestOpen();
    if (leveledUp) {
      this.sound.playLevelUp();
    }

    this.persistState();
    this.emitSnapshot(true);
  }

  private respawnGuardian(): void {
    this.guardianRespawnTimer = 0;
    this.activeGuardianSpawnId += 1;
    this.guardianEngagedInFight = false;

    this.guardian.reset(this.world.secretRoom.guardianSpawnPos);
    this.combatEffects.spawnGuardianRespawnEffect(this.world.secretRoom.guardianSpawnPos);
    this.sound.playGuardianRespawn();
    this.world.secretRoom.setHoodieDisplayed(!this.ownsSecondHoodie());

    if (this.started && this.inSecretRoom) {
      this.startGuardianCinematic();
    } else {
      this.emitSnapshot(true);
    }
  }

  private applyIncomingPlayerDamage(
    rawDamage: number,
    attackerPos: THREE.Vector3,
    isBlocking: boolean,
    isInvulnerable: boolean,
  ): void {
    if (rawDamage <= 0 || !this.started || this.cinematicActive) return;

    if (isInvulnerable) {
      this.sound.playDodge();
      return;
    }

    const incoming = calculatePlayerIncomingDamage(rawDamage, {
      equippedArmorId: this.equippedArmorId,
      isBlocking,
    });

    if (isBlocking) {
      this.sound.playBlockClang();
      this.controller.triggerCameraShake(0.04, 0.12);
    } else {
      this.sound.playHitImpact(true, false);
      this.controller.triggerCameraShake(0.11, 0.2);
      _strikeDir
        .set(
          this.controller.position.x - attackerPos.x,
          0,
          this.controller.position.z - attackerPos.z,
        )
        .normalize();
      _hitPos.set(this.controller.position.x, 1.2, this.controller.position.z);
      this.combatEffects.spawnNormalHitImpact(_hitPos, _strikeDir);
    }

    this.health = Math.max(0, this.health - incoming);

    if (this.health <= 0) {
      this.health = this.maxHealth;
      this.cinematicActive = false;
      this.guardianEngagedInFight = false;
      this.dramaticLightBoost = 0;
      this.clearMinions();
      this.sound.stopBattleMusic();
      this.controller.setCinematicFocus(null);
      this.controller.setEnabled(this.started && !this.externalPaused);
      this.controller.position.set(14.5, 0, -13.5);
      this.guardian.reset(this.world.secretRoom.guardianSpawnPos);
    }
    this.emitSnapshot(true);
  }

  private getEquippedHoodie(): HoodieItem | null {
    if (!this.equippedHoodieId) return null;
    return HOODIE_CATALOG[this.equippedHoodieId] ?? null;
  }

  private persistState(): void {
    savePersistentState({
      chestOpened: this.chestOpened,
      guardianDefeated: this.guardianDefeatsCount > 0,
      guardianDefeatsCount: this.guardianDefeatsCount,
      claimedRewards: this.claimedRewards,
      coins: this.coins,
      crowns: this.crowns,
      totalXp: this.totalXp,
      level: this.level,
      unlockedSkills: this.unlockedSkills,
      swordLevel: this.swordLevel,
      destroyerSwordLevel: this.destroyerSwordLevel,
      ownedSwords: this.ownedSwords,
      equippedSwordUid: this.equippedSwordUid,
      equippedSwordId: this.equippedSwordId,
      ownedArmors: this.ownedArmors,
      equippedArmorId: this.equippedArmorId,
      potionQuantities: this.potionQuantities,
      activePotions: this.activePotions,
      resourceQuantities: this.resourceQuantities,
      ownedHoodies: this.ownedHoodies,
      equippedHoodieId: this.equippedHoodieId,
    });
  }

  // --- Developer-Only Test Mode Helpers ---
  public devGrantResources(coinsDelta: number, crownsDelta: number): void {
    this.coins = Math.max(0, this.coins + coinsDelta);
    this.crowns = Math.max(0, this.crowns + crownsDelta);
    this.persistState();
    this.emitSnapshot(true);
  }

  public devGrantXp(xpDelta: number): void {
    const prevLevel = this.level;
    this.applyTotalXp(this.totalXp + Math.max(0, Math.floor(xpDelta)), true);
    if (this.level > prevLevel) {
      this.sound.playLevelUp();
    }
    this.persistState();
    this.emitSnapshot(true);
  }

  public devDamageGuardian(amount: number, style: DamageNumberStyle = 'sword'): void {
    if (this.guardian.defeated || this.cinematicActive) return;
    _strikeDir.set(0, 0, -1);
    _hitPos.set(this.guardian.position.x, 1.35, this.guardian.position.z);
    this.damageGuardian(amount, style, _hitPos, _strikeDir, 0.35);
    this.combatEffects.spawnNormalHitImpact(_hitPos, _strikeDir, 3);
    this.emitSnapshot(true);
  }

  public devDefeatGuardianWithRoll(override?: Partial<GuardianRollResult>): void {
    if (this.guardian.defeated) return;
    if (this.cinematicActive) {
      this.finishGuardianCinematic(false);
    }
    const roll: GuardianRollResult = {
      guaranteedCoins: GUARDIAN_REWARD_CONFIG.coinsPerDefeat,
      bonusCoins: override?.bonusCoins ?? 0,
      droppedSpecialSword: override?.droppedSpecialSword ?? null,
      droppedTitanSword: override?.droppedTitanSword ?? null,
      droppedCrown: override?.droppedCrown ?? false,
      shadowShards: override?.shadowShards ?? 1,
      damascusSteel: override?.damascusSteel ?? 1,
    };
    const res = this.guardian.takeDamage(this.guardian.health, _strikeDir.set(0, 0, -1), 0.2);
    if (res.actualDamage > 0) {
      this.spawnFloatingDamageNumberAt(this.guardian.position, 2.24, res.actualDamage, 'crit');
    }
    this.handleGuardianDefeated(roll);
  }

  public devSpawnCrownDrop(): void {
    this.spawnCrownDropNear(this.controller.position);
    this.emitSnapshot(true);
  }

  public devSpawnTitanSwordDrop(): void {
    this.spawnTitanSwordDropNear(this.controller.position);
    this.emitSnapshot(true);
  }

  public devSpawnMinions(): void {
    if (this.guardian.defeated) return;
    this.clearMinions();
    this.spawnSingleMinion(-2.4, 1.5);
    this.spawnSingleMinion(2.4, 1.5);
    this.emitSnapshot(true);
  }

  private handleInteractKey = (e: KeyboardEvent) => {
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      this.interactAction();
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.onStateChange({
      ...this.buildSnapshot(),
      error: 'تم فقدان سياق الرسوميات ثلاثية الأبعاد (WebGL). جارٍ محاولة الاستعادة...',
    });
  };

  private handleContextRestored = () => {
    this.emitSnapshot(true);
    this.tick();
  };

  private updateObjectiveProximity(): void {
    const px = this.controller.position.x;
    const pz = this.controller.position.z;
    const cx = this.chest.position.x;
    const cz = this.chest.position.z;

    const chestDist = Math.hypot(cx - px, cz - pz);
    this.nearChest = !this.chestOpened && chestDist <= 2.6;
    this.nearShop = this.world.rawShop.isNearShop(px, pz);
    this.nearCrownDrop = this.activeCrownDrops.some(
      (drop) => !drop.collected && drop.isPlayerNear(px, pz, 2.4),
    );
    this.nearTitanDrop = this.activeTitanDrops.some(
      (drop) => !drop.collected && drop.isPlayerNear(px, pz, 2.5),
    );

    // Auto-collect Mythic Titan Sword or Crown if player walks directly over it (< 1.25m)
    if (this.started && !this.cinematicActive) {
      if (this.activeTitanDrops.some((d) => !d.collected && d.isPlayerNear(px, pz, 1.25))) {
        this.collectNearestTitanDrop();
      }
      if (this.activeCrownDrops.some((d) => !d.collected && d.isPlayerNear(px, pz, 1.15))) {
        this.collectNearestCrown();
      }
    }

    const targetX = !this.chestOpened
      ? cx
      : !this.guardian.defeated
        ? this.guardian.position.x
        : this.world.secretRoom.guardianSpawnPos.x;
    const targetZ = !this.chestOpened
      ? cz
      : !this.guardian.defeated
        ? this.guardian.position.z
        : this.world.secretRoom.guardianSpawnPos.z;

    const dx = targetX - px;
    const dz = targetZ - pz;
    this.distanceToChest = Math.hypot(dx, dz);

    const targetAngle = Math.atan2(dx, dz);
    const camForwardAngle = Math.atan2(
      -Math.sin(this.controller.cameraYaw),
      -Math.cos(this.controller.cameraYaw),
    );
    let diff = targetAngle - camForwardAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.bearingToChest = -diff;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.elapsedTime;

    if (this.specialCooldownRemaining > 0) {
      this.specialCooldownRemaining = Math.max(0, this.specialCooldownRemaining - delta);
    }
    if (this.surgeAnimTimer > 0) {
      this.surgeAnimTimer = Math.max(0, this.surgeAnimTimer - delta);
    }

    // Active Potion Countdown Timers
    let potionExpired = false;
    if (this.started && (
      this.activePotions.xpDoubleRemaining > 0 ||
      this.activePotions.moneyDoubleRemaining > 0 ||
      this.activePotions.damageDoubleRemaining > 0
    )) {
      const nextXp = Math.max(0, this.activePotions.xpDoubleRemaining - delta);
      const nextMoney = Math.max(0, this.activePotions.moneyDoubleRemaining - delta);
      const nextDmg = Math.max(0, this.activePotions.damageDoubleRemaining - delta);
      if (
        (this.activePotions.xpDoubleRemaining > 0 && nextXp === 0) ||
        (this.activePotions.moneyDoubleRemaining > 0 && nextMoney === 0) ||
        (this.activePotions.damageDoubleRemaining > 0 && nextDmg === 0)
      ) {
        potionExpired = true;
      }
      this.activePotions = {
        xpDoubleRemaining: nextXp,
        moneyDoubleRemaining: nextMoney,
        damageDoubleRemaining: nextDmg,
      };
    }

    if (this.rewardNotification?.isRepeatDefeat && this.rewardToastTimer > 0) {
      this.rewardToastTimer = Math.max(0, this.rewardToastTimer - delta);
      if (this.rewardToastTimer <= 0) {
        this.rewardNotification = null;
        this.emitSnapshot(true);
      }
    }

    if (this.shopNoticeTimer > 0) {
      this.shopNoticeTimer = Math.max(0, this.shopNoticeTimer - delta);
      if (this.shopNoticeTimer <= 0) {
        this.shopNotice = null;
        this.emitSnapshot(true);
      }
    }

    if (this.inventoryNoticeTimer > 0) {
      this.inventoryNoticeTimer = Math.max(0, this.inventoryNoticeTimer - delta);
      if (this.inventoryNoticeTimer <= 0) {
        this.inventoryNotice = null;
        this.emitSnapshot(true);
      }
    }

    if (this.dropBannerTimer > 0) {
      this.dropBannerTimer = Math.max(0, this.dropBannerTimer - delta);
      if (this.dropBannerTimer <= 0) {
        this.dropBanner = null;
        this.emitSnapshot(true);
      }
    }

    if (this.recentMinionRewardTimer > 0) {
      this.recentMinionRewardTimer = Math.max(0, this.recentMinionRewardTimer - delta);
      if (this.recentMinionRewardTimer <= 0) {
        this.recentMinionReward = null;
        this.emitSnapshot(true);
      }
    }

    if (this.exchangeCelebrationTimer > 0) {
      this.exchangeCelebrationTimer = Math.max(0, this.exchangeCelebrationTimer - delta);
      if (this.exchangeCelebrationTimer <= 0) {
        this.exchangeCelebration = null;
        this.emitSnapshot(true);
      }
    }

    if (this.cinematicBannerTimer > 0) {
      this.cinematicBannerTimer = Math.max(0, this.cinematicBannerTimer - delta);
      if (this.cinematicBannerTimer <= 0) {
        this.cinematicBanner = null;
        this.emitSnapshot(true);
      }
    }

    if (this.skillUnlockBannerTimer > 0) {
      this.skillUnlockBannerTimer = Math.max(0, this.skillUnlockBannerTimer - delta);
      if (this.skillUnlockBannerTimer <= 0) {
        this.skillUnlockBanner = null;
        this.emitSnapshot(true);
      }
    }

    if (this.dramaticLightBoost > 0) {
      this.dramaticLightBoost = Math.max(0, this.dramaticLightBoost - delta * 0.75);
    }
    this.world.secretRoom.setDramaticLighting(this.dramaticLightBoost);

    // Guardian Respawn Countdown
    if (this.guardian.defeated && this.guardianRespawnTimer > 0) {
      this.guardianRespawnTimer = Math.max(0, this.guardianRespawnTimer - delta);
      if (this.guardianRespawnTimer <= 0) {
        this.respawnGuardian();
      }
    }

    // Player & Camera Step
    const canSprint = !this.sprintExhausted && this.stamina > 0;
    if (this.cinematicActive) {
      this.controller.updateCinematicFocus(this.guardian.position);
    }
    const step = this.controller.update(delta, this.camera, canSprint);
    this.currentLocomotion = step.locomotion;
    this.isSprinting = step.isSprinting;
    this.isBlocking = step.isBlocking;
    this.playerGrounded = step.grounded;

    if (step.isShadowDashing) {
      this.shadowDashTrailTimer -= delta;
      if (this.shadowDashTrailTimer <= 0) {
        this.shadowDashTrailTimer = 0.032;
        this.combatEffects.spawnShadowDashTrail(
          step.position,
          step.shadowDashDirX,
          step.shadowDashDirZ,
        );
      }
    } else {
      this.shadowDashTrailTimer = 0;
    }

    if (step.isSprinting) {
      this.stamina = Math.max(0, this.stamina - 16 * delta);
      if (this.stamina <= 0) {
        this.sprintExhausted = true;
      }
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 24 * delta);
      if (this.sprintExhausted && this.stamina >= 18) {
        this.sprintExhausted = false;
      }
    }

    const activeWeapon = this.getCurrentWeaponInfo();
    this.character.group.position.copy(step.position);
    this.character.group.rotation.y = step.yaw;
    this.character.updateAnimation({
      locomotion: step.locomotion,
      horizontalSpeed: step.horizontalSpeed,
      verticalVelocity: step.verticalVelocity,
      grounded: step.grounded,
      isAttacking: step.isAttacking,
      attackProgress: step.attackProgress,
      comboStep: step.comboStep,
      swordLevel: activeWeapon.visualTier,
      isKicking: step.isKicking,
      kickProgress: step.kickProgress,
      isDodging: step.isDodging,
      isShadowDashing: step.isShadowDashing,
      shadowDashProgress: step.shadowDashProgress,
      isBlocking: step.isBlocking,
      isSpecialActive: this.surgeAnimTimer > 0,
      delta,
      elapsed,
    });

    this.contactShadow.position.set(step.position.x, 0.02, step.position.z);
    const shadowScale = Math.max(0.55, 1 - step.position.y * 0.28);
    this.contactShadow.scale.setScalar(shadowScale);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity =
      0.34 * shadowScale;

    if (step.justJumped) this.sound.playJump();
    if (step.justLanded) this.sound.playLand();
    this.sound.updateFootsteps(
      step.horizontalSpeed > 0.4,
      step.locomotion === 'run',
      step.grounded,
      delta,
    );

    this.world.update(elapsed);
    this.chest.update(delta, elapsed);
    for (let i = 0; i < this.activeCrownDrops.length; i++) {
      this.activeCrownDrops[i].update(elapsed);
    }
    for (let i = 0; i < this.activeTitanDrops.length; i++) {
      this.activeTitanDrops[i].update(elapsed);
    }
    this.combatEffects.update(delta);

    const prevNear = this.nearChest;
    const prevNearShop = this.nearShop;
    const prevNearCrown = this.nearCrownDrop;
    const prevNearTitan = this.nearTitanDrop;
    const prevZone = this.lastZoneName;
    const prevRoom = this.inSecretRoom;
    this.inSecretRoom = this.world.secretRoom.isInsideRoom(
      step.position.x,
      step.position.z,
    );

    // Trigger Cinematic Entrance + Transformation Sequence when player enters Guardian room for a fresh fight
    if (
      this.started &&
      this.inSecretRoom &&
      !this.guardian.defeated &&
      !this.cinematicActive &&
      !this.guardianEngagedInFight
    ) {
      this.startGuardianCinematic();
    } else if (prevRoom && !this.inSecretRoom) {
      if (this.cinematicActive) {
        this.finishGuardianCinematic(false);
      }
      this.guardianEngagedInFight = false;
      this.dramaticLightBoost = 0;
      this.clearMinions();
      this.sound.stopBattleMusic();
    }

    // Update THE FIRST GUARDIAN AI, Entrance, Transformation & Combat Variations
    const gEvents = this.guardian.update(
      delta,
      elapsed,
      step.position,
      this.started && this.inSecretRoom && !this.cinematicActive,
    );

    if (gEvents.emitDescentSmoke) {
      this.combatEffects.spawnSmokePuff(this.guardian.position);
    }
    if (gEvents.emitDescentWind) {
      this.vortexAngle += 1.35;
      this.combatEffects.spawnWindVortexPuff(this.guardian.position, this.vortexAngle);
    }
    if (gEvents.justRoaredAtGate) {
      this.sound.playGuardianScream();
      this.cinematicBanner = 'THE GUARDIAN HAS ARRIVED!';
      this.cinematicBannerTimer = 1.8;
      this.emitSnapshot(true);
    }
    if (gEvents.justLandedImpact) {
      this.combatEffects.spawnGuardianLandingImpact(this.guardian.position);
      this.sound.playGuardianLanding();
      this.controller.triggerCameraShake(0.22, 0.45);
      this.dramaticLightBoost = 2.1;
    }
    if (gEvents.justStartedTransform) {
      this.combatEffects.spawnTransformationBurst(this.guardian.position);
      this.sound.playGuardianTransform();
      this.controller.triggerCameraShake(0.24, 0.55);
      this.dramaticLightBoost = 2.6;
      this.cinematicBanner = 'THE GUARDIAN HAS TRANSFORMED!';
      this.cinematicBannerTimer = 2.4;
      this.emitSnapshot(true);
    }
    if (gEvents.justStartedAreaTelegraph) {
      this.combatEffects.spawnGuardianAreaTelegraph(this.guardian.position, 4.2);
    }
    if (gEvents.justTriggeredAreaExplosion) {
      this.combatEffects.spawnGuardianAreaExplosion(this.guardian.position);
      this.sound.playGuardianAreaBlast();
      this.controller.triggerCameraShake(0.2, 0.36);
    }
    if (gEvents.justFootstep) {
      const distToGuardian = Math.hypot(
        this.guardian.position.x - step.position.x,
        this.guardian.position.z - step.position.z,
      );
      this.sound.playGuardianFootstep(gEvents.footstepIsRunning, distToGuardian);
    }
    if (this.cinematicActive) {
      this.cinematicSafetyTimer -= Math.min(delta, 0.05);
      if (gEvents.justFinishedEntrance || this.cinematicSafetyTimer <= 0) {
        if (this.guardian.isEntranceActive()) {
          this.guardian.reset(this.world.secretRoom.guardianSpawnPos);
          this.guardian.transformed = true;
          this.guardian.model.setTransformed?.(true);
        }
        this.finishGuardianCinematic(true);
      }
    }

    // Update Bounded Boss Minion Wave (max 2 active)
    if (
      this.started &&
      this.inSecretRoom &&
      this.guardianEngagedInFight &&
      !this.guardian.defeated &&
      !this.cinematicActive
    ) {
      if (this.minions.length < MINION_REWARD_CONFIG.maxActive) {
        this.minionRespawnTimer -= delta;
        if (this.minionRespawnTimer <= 0) {
          this.minionRespawnTimer = MINION_REWARD_CONFIG.respawnDelaySeconds;
          const sideSign = this.minions.length % 2 === 0 ? -1 : 1;
          this.spawnSingleMinion(sideSign * 2.7, 1.5);
        }
      } else {
        this.minionRespawnTimer = MINION_REWARD_CONFIG.respawnDelaySeconds;
      }
    }

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      const mEvents = m.update(
        delta,
        elapsed,
        step.position,
        this.started && this.inSecretRoom && !this.cinematicActive,
      );
      if (mEvents.justAttacked) {
        this.sound.playAttackSwing(0, 0);
      }
      if (mEvents.dealtDamageToPlayer > 0) {
        this.applyIncomingPlayerDamage(
          mEvents.dealtDamageToPlayer,
          m.position,
          step.isBlocking,
          step.isInvulnerable,
        );
      }
      if (mEvents.readyToRemove) {
        this.scene.remove(m.model.group);
        m.dispose();
        this.minions.splice(i, 1);
      }
    }

    // Soft body separation from Guardian
    if (!this.guardian.defeated && !this.cinematicActive) {
      const sepDx = this.controller.position.x - this.guardian.position.x;
      const sepDz = this.controller.position.z - this.guardian.position.z;
      const sepDist = Math.hypot(sepDx, sepDz);
      const minSep = 0.88;
      if (sepDist < minSep && step.position.y < 1.6) {
        const nx = sepDist > 0.001 ? sepDx / sepDist : 0;
        const nz = sepDist > 0.001 ? sepDz / sepDist : 1;
        this.controller.resolveExternalPush(
          nx * (minSep - sepDist),
          nz * (minSep - sepDist),
        );
        this.character.group.position.copy(this.controller.position);
      }
    }

    this.guardianShadow.position.set(
      this.guardian.position.x,
      0.03,
      this.guardian.position.z,
    );
    const guardianShadowScale = Math.max(0.35, 1 - this.guardian.position.y * 0.045);
    this.guardianShadow.scale.setScalar(guardianShadowScale);
    (this.guardianShadow.material as THREE.MeshBasicMaterial).opacity =
      0.42 * guardianShadowScale;
    this.guardianShadow.visible = !this.guardian.defeated;

    if (gEvents.justStartedAttack) {
      if (gEvents.activeAttackType === 'fast') {
        this.sound.playGuardianFastSlash();
      } else if (gEvents.activeAttackType === 'heavy') {
        this.sound.playGuardianHeavySlam();
      } else {
        this.sound.playAttackSwing(1);
      }
    }
    if (gEvents.dealtDamageToPlayer > 0) {
      this.applyIncomingPlayerDamage(
        gEvents.dealtDamageToPlayer,
        this.guardian.position,
        step.isBlocking,
        step.isInvulnerable,
      );
    }

    // Update & project floating damage numbers
    const hadDamagePopups = this.activeDamagePopups.length > 0;
    for (let i = this.activeDamagePopups.length - 1; i >= 0; i--) {
      const popup = this.activeDamagePopups[i];
      popup.life -= delta;
      if (popup.life <= 0) {
        this.activeDamagePopups.splice(i, 1);
      } else {
        this.projectDamagePopup(popup);
      }
    }

    this.updateObjectiveProximity();
    this.lastZoneName = this.world.getZoneNameAt(step.position.x, step.position.z);

    if (!this.started) {
      this.controller.cameraYaw = Math.PI + Math.sin(elapsed * 0.25) * 0.25;
    }

    this.renderer.render(this.scene, this.camera);

    const hasActivePotionTimer =
      this.activePotions.xpDoubleRemaining > 0 ||
      this.activePotions.moneyDoubleRemaining > 0 ||
      this.activePotions.damageDoubleRemaining > 0;
    const hasActiveCooldownOrCombat =
      step.isShadowDashing ||
      step.shadowDashCooldownRemaining > 0 ||
      this.controller.getKickCooldownRemaining() > 0 ||
      this.specialCooldownRemaining > 0 ||
      step.isSprinting ||
      this.stamina < this.maxStamina ||
      this.guardian.defeated ||
      this.inSecretRoom;

    const hudInterval =
      hadDamagePopups || this.activeDamagePopups.length > 0
        ? 0.032
        : hasActiveCooldownOrCombat || hasActivePotionTimer
          ? 0.075
          : 0.22;

    if (
      potionExpired ||
      prevNear !== this.nearChest ||
      prevNearShop !== this.nearShop ||
      prevNearCrown !== this.nearCrownDrop ||
      prevNearTitan !== this.nearTitanDrop ||
      prevZone !== this.lastZoneName ||
      prevRoom !== this.inSecretRoom ||
      (hadDamagePopups && this.activeDamagePopups.length === 0) ||
      elapsed - this.lastHudEmitTime >= hudInterval
    ) {
      this.lastHudEmitTime = elapsed;
      this.emitSnapshot(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private buildSnapshot(): GameStateSnapshot {
    const equipped = this.getEquippedHoodie();
    const ability = equipped?.specialAbility ?? null;
    const weapon = this.getCurrentWeaponInfo();
    const armorDef = this.equippedArmorId ? ARMOR_CATALOG[this.equippedArmorId] ?? null : null;

    const damageNumbers: FloatingDamageNumber[] = this.activeDamagePopups
      .filter((p) => p.visible)
      .map((p) => ({
        id: p.id,
        amount: p.amount,
        style: p.style,
        screenX: p.screenX,
        screenY: p.screenY,
        progress: 1 - p.life / p.maxLife,
      }));

    const shadowDashCooldownRemaining = Number(
      this.controller.getShadowDashCooldownRemaining().toFixed(1),
    );
    const shadowDashActive = this.controller.isShadowDashActive();
    const skills: PlayerSkillState[] = SKILL_CATALOG.map((def) => {
      const unlocked =
        this.unlockedSkills.includes(def.id) || this.level >= def.unlockLevel;
      const isDash = def.id === SHADOW_DASH_SKILL_ID;
      const cd = isDash ? shadowDashCooldownRemaining : 0;
      const active = isDash ? shadowDashActive : false;
      return {
        id: def.id,
        name: def.name,
        arabicTitle: def.arabicTitle,
        description: def.description,
        unlockLevel: def.unlockLevel,
        cooldownSeconds: def.cooldownSeconds,
        durationSeconds: def.durationSeconds,
        invulnerabilityDuration: def.invulnerabilityDuration,
        keyHint: def.keyHint,
        unlocked,
        active,
        ready: unlocked && !active && cd <= 0,
        cooldownRemaining: cd,
      };
    });
    const dashSkillState = skills.find((s) => s.id === SHADOW_DASH_SKILL_ID);

    return {
      started: this.started,
      ready: true,
      error: null,
      health: this.health,
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      xp: this.xpIntoLevel,
      xpToNextLevel: this.xpForNextLevel,
      totalXp: this.totalXp,
      level: this.level,
      coins: this.coins,
      crowns: this.crowns,
      swordLevel: this.swordLevel,
      destroyerSwordLevel: this.destroyerSwordLevel,
      swordDamage: weapon.damage,
      equippedSwordUid: this.equippedSwordUid,
      equippedSwordId: this.equippedSwordId,
      equippedSwordName: weapon.displayName,
      ownedSwords: this.ownedSwords,
      ownedArmors: this.ownedArmors,
      equippedArmorId: this.equippedArmorId,
      armorDefensePercent: armorDef ? armorDef.defensePercent : 0,
      potionQuantities: this.potionQuantities,
      activePotions: this.activePotions,
      resourceQuantities: this.resourceQuantities,
      guardianDefeatsCount: this.guardianDefeatsCount,
      locomotion: this.currentLocomotion,
      isSprinting: this.isSprinting,
      touchSprintActive: this.controller.getTouchSprint(),
      isBlocking: this.isBlocking,
      kickCooldownRemaining: Number(this.controller.getKickCooldownRemaining().toFixed(1)),
      kickCooldownTotal: this.controller.getKickCooldownTotal(),
      specialCooldownRemaining: Number(this.specialCooldownRemaining.toFixed(1)),
      specialCooldownTotal: ability?.cooldownSeconds ?? 0,
      hasSpecialAbility: ability !== null,
      skills,
      shadowDash: {
        unlocked: dashSkillState?.unlocked ?? false,
        unlockLevel: SHADOW_DASH_CONFIG.unlockLevel,
        active: shadowDashActive,
        ready: dashSkillState?.ready ?? false,
        cooldownRemaining: shadowDashCooldownRemaining,
        cooldownTotal: SHADOW_DASH_CONFIG.cooldownSeconds,
      },
      skillUnlockBanner: this.skillUnlockBanner,
      chestOpened: this.chestOpened,
      nearChest: this.nearChest,
      nearShop: this.nearShop,
      nearCrownDrop: this.nearCrownDrop,
      nearTitanDrop: this.nearTitanDrop,
      dropBanner: this.dropBanner,
      distanceToChest: Math.round(this.distanceToChest),
      bearingToChest: this.bearingToChest,
      inSecretRoom: this.inSecretRoom,
      cinematicActive: this.cinematicActive,
      cinematicBanner: this.cinematicBanner,
      guardian: {
        visible:
          this.inSecretRoom ||
          (!this.guardian.defeated && this.guardian.health < this.guardian.maxHealth),
        name: this.guardian.name,
        health: this.guardian.health,
        maxHealth: this.guardian.maxHealth,
        defeated: this.guardian.defeated,
        transformed: this.guardian.transformed,
        state: this.guardian.animState,
        respawnRemaining: Number(this.guardianRespawnTimer.toFixed(1)),
        respawnTotal: GUARDIAN_RESPAWN_DELAY_SECONDS,
        objectiveBanner:
          this.inSecretRoom && !this.guardian.defeated && !this.ownsSecondHoodie()
            ? 'DEFEAT THE GUARDIAN TO CLAIM YOUR HOODIE'
            : null,
        attackTelegraph: this.guardian.attackTelegraph,
      },
      minions: {
        activeCount: this.minions.filter((m) => !m.defeated).length,
        maxCount: MINION_REWARD_CONFIG.maxActive,
        totalDefeated: this.totalMinionsDefeated,
        recentCoinReward: this.recentMinionReward,
      },
      damageNumbers,
      ownedHoodies: this.ownedHoodies,
      equippedHoodieId: this.equippedHoodieId,
      justUnlockedHoodie: this.justUnlockedHoodie,
      rewardNotification: this.rewardNotification,
      shopNotice: this.shopNotice,
      inventoryNotice: this.inventoryNotice,
      exchangeCelebration: this.exchangeCelebration,
      muted: this.sound.isMuted(),
      isTouchDevice: this.isTouchDevice,
      pointerLocked: this.controller.isPointerLocked(),
      zoneName:
        this.lastZoneName ||
        this.world.getZoneNameAt(
          this.controller.position.x,
          this.controller.position.z,
        ),
    };
  }

  private emitSnapshot(force: boolean): void {
    if (force) {
      this.lastHudEmitTime = this.clock.elapsedTime;
    }
    this.onStateChange(this.buildSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleInteractKey);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controller.exitPointerLock();
    this.controller.dispose();
    this.character.dispose();
    this.guardian.dispose();
    this.clearMinions();
    this.chest.dispose();
    for (const drop of this.activeCrownDrops) {
      this.scene.remove(drop.group);
      drop.dispose();
    }
    this.activeCrownDrops = [];
    for (const drop of this.activeTitanDrops) {
      this.scene.remove(drop.group);
      drop.dispose();
    }
    this.activeTitanDrops = [];
    this.world.dispose();
    this.combatEffects.dispose();
    this.sound.dispose();

    this.contactShadow.geometry.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    this.guardianShadow.geometry.dispose();
    (this.guardianShadow.material as THREE.Material).dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
