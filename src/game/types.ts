import * as THREE from 'three';

export type DeviceMode = 'desktop' | 'touch';

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'attack'
  | 'dodge'
  | 'shadow_dash'
  | 'block';

export type GuardianAttackType = 'normal' | 'heavy' | 'fast' | 'jump' | 'area';

export type EnemyAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'chase'
  | 'attack'
  | 'attack_heavy'
  | 'attack_fast'
  | 'attack_jump'
  | 'attack_area'
  | 'defend'
  | 'evade'
  | 'recover'
  | 'hit'
  | 'death'
  | 'entrance_descend'
  | 'entrance_roar'
  | 'transform';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type InventoryCategory =
  | 'all'
  | 'weapons'
  | 'armor'
  | 'potions'
  | 'resources'
  | 'hoodies';

export type HoodieTier = 'basic' | 'rare' | 'legendary';

export interface HoodieAbility {
  id: string;
  name: string;
  arabicName: string;
  description: string;
  cooldownSeconds: number;
  damage: number;
  range: number;
}

export interface HoodieItem {
  id: string;
  name: string;
  arabicTitle: string;
  tier: HoodieTier;
  description: string;
  specialAbility: HoodieAbility | null;
  visualConfig: {
    fabricColor: number;
    trimColor: number;
    emblemColor: number;
    emissiveColor?: number;
  };
}

export type SwordVisualVariant = 'standard' | 'titan' | 'destroyer';

export interface SwordVisualConfig {
  bladeColor: number;
  guardColor: number;
  edgeGlowColor: number;
  variant?: SwordVisualVariant;
  upgradeLevel?: number;
}

export interface SwordUpgradeStage {
  level: 1 | 2 | 3;
  name: string;
  arabicTitle: string;
  price: number;
  damage: number;
  range: number;
  description: string;
  visualConfig: SwordVisualConfig;
}

export interface DestroyerUpgradeStage {
  level: 1 | 2 | 3 | 4;
  name: string;
  arabicTitle: string;
  price: number;
  damage: number;
  range: number;
  lifestealPerHit: number;
  description: string;
  visualConfig: SwordVisualConfig;
}

export interface SpecialSwordDefinition {
  id: string;
  name: string;
  arabicTitle: string;
  damage: number;
  range: number;
  rarity: ItemRarity;
  description: string;
  visualConfig: SwordVisualConfig;
}

export interface ArmorDefinition {
  id: string;
  name: string;
  arabicTitle: string;
  price: number;
  defensePercent: number;
  rarity: ItemRarity;
  description: string;
  visualConfig: {
    plateColor: number;
    trimColor: number;
    coreGlowColor: number;
  };
}

export type PotionEffectType = 'xp_double' | 'money_double' | 'damage_double';

export interface PotionDefinition {
  id: string;
  name: string;
  arabicTitle: string;
  price: number;
  durationSeconds: number;
  effectType: PotionEffectType;
  rarity: ItemRarity;
  description: string;
}

export interface ResourceDefinition {
  id: string;
  name: string;
  arabicTitle: string;
  rarity: ItemRarity;
  description: string;
}

export interface OwnedSwordRecord {
  uid: string;
  swordId: string;
  upgradeLevel: number;
  obtainedAt: number;
  source: string;
}

export interface OwnedArmorRecord {
  uid: string;
  armorId: string;
  obtainedAt: number;
  source: string;
}

export interface OwnedHoodieRecord {
  hoodieId: string;
  obtainedAt: number;
  source: string;
}

export interface ActivePotionTimers {
  xpDoubleRemaining: number;
  moneyDoubleRemaining: number;
  damageDoubleRemaining: number;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  tag?: 'building' | 'prop' | 'boundary';
}

export interface CharacterAnimationInput {
  locomotion: LocomotionState;
  horizontalSpeed: number;
  verticalVelocity: number;
  grounded: boolean;
  isAttacking: boolean;
  attackProgress: number;
  comboStep?: number;
  swordLevel?: number;
  isKicking?: boolean;
  kickProgress?: number;
  isDodging: boolean;
  isShadowDashing?: boolean;
  shadowDashProgress?: number;
  isBlocking: boolean;
  isSpecialActive: boolean;
  delta: number;
  elapsed: number;
}

export interface ICharacterModel {
  readonly group: THREE.Group;
  updateAnimation(input: CharacterAnimationInput): void;
  setEquippedHoodie(hoodie: HoodieItem | null): void;
  setSwordLevel(level: number, customVisual?: SwordVisualConfig | null): void;
  setEquippedArmor(armor: ArmorDefinition | null): void;
  dispose(): void;
}

export interface IEnemyCharacterModel {
  readonly group: THREE.Group;
  updateAnimation(state: EnemyAnimationState, stateTime: number, delta: number, elapsed: number): void;
  setHitFlash(amount: number): void;
  setTransformed?(transformed: boolean): void;
  resetPose(): void;
  dispose(): void;
}

export interface GuardianHudState {
  visible: boolean;
  name: string;
  health: number;
  maxHealth: number;
  defeated: boolean;
  transformed: boolean;
  state: EnemyAnimationState;
  respawnRemaining: number;
  respawnTotal: number;
  objectiveBanner: string | null;
  attackTelegraph: string | null;
}

export interface MinionHudSummary {
  activeCount: number;
  maxCount: number;
  totalDefeated: number;
  recentCoinReward: { amount: number; label: string } | null;
}

export type DamageNumberStyle = 'normal' | 'crit' | 'sword' | 'kick' | 'titan' | 'blocked';

export interface FloatingDamageNumber {
  id: number;
  amount: number;
  style: DamageNumberStyle;
  screenX: number;
  screenY: number;
  progress: number;
}

export interface RewardNotification {
  title: string;
  hoodie: HoodieItem | null;
  xpAwarded: number;
  coinsAwarded: number;
  guaranteedCoins: number;
  bonusCoins: number;
  droppedSpecialSword: SpecialSwordDefinition | null;
  droppedTitanSword: SpecialSwordDefinition | null;
  droppedCrown: boolean;
  droppedResourceLabel: string | null;
  leveledUp: boolean;
  newLevel: number;
  isRepeatDefeat: boolean;
}

export interface ShopNotice {
  message: string;
  isError: boolean;
}

export interface SkillDefinition {
  id: string;
  name: string;
  arabicTitle: string;
  description: string;
  unlockLevel: number;
  cooldownSeconds: number;
  durationSeconds: number;
  speed: number;
  invulnerabilityDuration: number;
  keyHint: string;
}

export interface PlayerSkillState {
  id: string;
  name: string;
  arabicTitle: string;
  description: string;
  unlockLevel: number;
  cooldownSeconds: number;
  durationSeconds: number;
  invulnerabilityDuration: number;
  keyHint: string;
  unlocked: boolean;
  active: boolean;
  ready: boolean;
  cooldownRemaining: number;
}

export interface ShadowDashHudState {
  unlocked: boolean;
  unlockLevel: number;
  active: boolean;
  ready: boolean;
  cooldownRemaining: number;
  cooldownTotal: number;
}

export interface GameStateSnapshot {
  started: boolean;
  ready: boolean;
  error: string | null;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  xp: number;
  xpToNextLevel: number;
  totalXp: number;
  level: number;
  coins: number;
  crowns: number;
  swordLevel: number;
  destroyerSwordLevel: number;
  swordDamage: number;
  equippedSwordUid: string | null;
  equippedSwordId: string | null;
  equippedSwordName: string;
  ownedSwords: OwnedSwordRecord[];
  ownedArmors: OwnedArmorRecord[];
  equippedArmorId: string | null;
  armorDefensePercent: number;
  potionQuantities: Record<string, number>;
  activePotions: ActivePotionTimers;
  resourceQuantities: Record<string, number>;
  guardianDefeatsCount: number;
  locomotion: LocomotionState;
  isSprinting: boolean;
  touchSprintActive: boolean;
  isBlocking: boolean;
  kickCooldownRemaining: number;
  kickCooldownTotal: number;
  specialCooldownRemaining: number;
  specialCooldownTotal: number;
  hasSpecialAbility: boolean;
  skills: PlayerSkillState[];
  shadowDash: ShadowDashHudState;
  skillUnlockBanner: string | null;
  chestOpened: boolean;
  nearChest: boolean;
  nearShop: boolean;
  nearCrownDrop: boolean;
  nearTitanDrop: boolean;
  dropBanner: string | null;
  distanceToChest: number;
  bearingToChest: number;
  inSecretRoom: boolean;
  cinematicActive: boolean;
  cinematicBanner: string | null;
  guardian: GuardianHudState;
  minions: MinionHudSummary;
  damageNumbers: FloatingDamageNumber[];
  ownedHoodies: OwnedHoodieRecord[];
  equippedHoodieId: string | null;
  justUnlockedHoodie: HoodieItem | null;
  rewardNotification: RewardNotification | null;
  shopNotice: ShopNotice | null;
  inventoryNotice: ShopNotice | null;
  exchangeCelebration: string | null;
  muted: boolean;
  isTouchDevice: boolean;
  pointerLocked: boolean;
  zoneName: string;
}

export interface INetworkSyncAdapter {
  connect(playerId: string): Promise<void>;
  disconnect(): void;
  broadcastTransform(pos: THREE.Vector3, yaw: number, state: LocomotionState): void;
}

export interface IQuestDefinition {
  id: string;
  title: string;
  objectiveText: string;
  completed: boolean;
}
