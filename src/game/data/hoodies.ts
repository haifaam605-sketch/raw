import {
  ActivePotionTimers,
  ArmorDefinition,
  DestroyerUpgradeStage,
  HoodieItem,
  OwnedArmorRecord,
  OwnedHoodieRecord,
  OwnedSwordRecord,
  PotionDefinition,
  ResourceDefinition,
  SkillDefinition,
  SpecialSwordDefinition,
  SwordUpgradeStage,
  SwordVisualConfig,
} from '../types';

export const SECOND_HOODIE_ID = 'RAW_PHANTOM';

/**
 * Configurable Guardian Respawn & Reward Tuning.
 */
export const GUARDIAN_RESPAWN_DELAY_SECONDS = 6.0;

export const GUARDIAN_REWARD_CONFIG = {
  xpPerDefeat: 120,
  coinsPerDefeat: 200, // Guaranteed 200 FREE COINS every valid Guardian defeat
  bonusCoinsAmount: 1000,
  bonusCoinsChance: 0.2, // 20% independent chance
  specialSwordChance: 0.1, // 10% independent chance (60 DMG Guardian Relic Blade)
  crownDropChance: 0.05, // 5% independent chance
  titanSwordChance: 0.02, // 2% very rare independent chance (500 DMG RAW TITAN SWORD)
  baseLevelXp: 100,
  xpStepPerLevel: 60,
};

export const MINION_REWARD_CONFIG = {
  maxActive: 2,
  maxHealth: 65,
  attackDamage: 7,
  coinsPerDefeat: 45,
  xpPerDefeat: 25,
  respawnDelaySeconds: 11.0,
  shadowShardChance: 0.5,
  damascusSteelChance: 0.25,
};

export const CROWNS_REQUIRED_FOR_SWORD = 2;

export const LEG_KICK_CONFIG = {
  damage: 38,
  range: 3.1,
  cooldownSeconds: 4.0,
};

export const SHADOW_DASH_SKILL_ID = 'SHADOW_DASH';

export const SHADOW_DASH_CONFIG: SkillDefinition = {
  id: SHADOW_DASH_SKILL_ID,
  name: 'SHADOW DASH',
  arabicTitle: 'اندفاع الظل',
  description:
    'يندفع اللاعب للأمام بسرعة فائقة تاركاً أثراً من طاقة الظل الداكنة، ويتفادى هجمات الأعداء مؤقتاً.',
  unlockLevel: 2,
  cooldownSeconds: 5,
  durationSeconds: 0.28,
  speed: 18,
  invulnerabilityDuration: 0.22,
  keyHint: 'R',
};

export const SKILL_CATALOG: readonly SkillDefinition[] = [SHADOW_DASH_CONFIG];

export function computeUnlockedSkills(
  level: number,
  existingUnlocked: readonly string[] = [],
): string[] {
  const validIds = new Set(SKILL_CATALOG.map((s) => s.id));
  const unlocked = new Set<string>();
  for (const id of existingUnlocked) {
    if (validIds.has(id)) unlocked.add(id);
  }
  for (const skill of SKILL_CATALOG) {
    if (level >= skill.unlockLevel) {
      unlocked.add(skill.id);
    }
  }
  return Array.from(unlocked);
}

export const GUARDIAN_REWARD_COINS = GUARDIAN_REWARD_CONFIG.coinsPerDefeat;
export const GUARDIAN_REWARD_KEY = 'reward_first_guardian_v1';

/**
 * Shop Health Elixir
 */
export const SHOP_HEALTH_RESTORE = {
  id: 'FULL_HEALTH_RESTORE',
  name: 'FULL HEALTH RESTORE',
  arabicTitle: 'استعادة الصحة بالكامل',
  price: 300,
  description: 'إكسير دمشقي نادر يعيد نقاط صحتك بالكامل إلى الحد الأقصى فوراً.',
};

export const BASE_UNARMED_DAMAGE = 24;
export const BASE_UNARMED_RANGE = 2.85;

/**
 * 3-Stage Standard Shop Upgradeable Sword
 */
export const SWORD_UPGRADES: readonly SwordUpgradeStage[] = [
  {
    level: 1,
    name: 'SWORD LEVEL 1',
    arabicTitle: 'نصل الفولاذ الدمشقي',
    price: 1500,
    damage: 34,
    range: 3.1,
    description: 'سيف حديدي مصقول يرفع ضرر الضربات إلى 34 ويفتح حركات القطع السريعة.',
    visualConfig: {
      bladeColor: 0xd6d3d1,
      guardColor: 0xb45309,
      edgeGlowColor: 0xfbbf24,
      variant: 'standard',
    },
  },
  {
    level: 2,
    name: 'SWORD LEVEL 2',
    arabicTitle: 'سيف الكسوف المنقوش',
    price: 2000,
    damage: 46,
    range: 3.35,
    description: 'نصل مطعّم بطاقة الظل البنفسجية يرفع الضرر إلى 46 ويزيد مدى الهجوم.',
    visualConfig: {
      bladeColor: 0x94a3b8,
      guardColor: 0x3b0764,
      edgeGlowColor: 0xc084fc,
      variant: 'standard',
    },
  },
  {
    level: 3,
    name: 'SWORD LEVEL 3',
    arabicTitle: 'سيف RAW السيادي',
    price: 2500,
    damage: 62,
    range: 3.6,
    description: 'نصل متوهج يوجه ضرراً بقوة 62 مع أثر قتالي ذهبي.',
    visualConfig: {
      bladeColor: 0x1e1b24,
      guardColor: 0xd97706,
      edgeGlowColor: 0xf59e0b,
      variant: 'standard',
    },
  },
];

/**
 * RAW DESTROYER SWORD (10,000 base purchase + 4 sequential upgrade levels)
 */
export const DESTROYER_SWORD_ID = 'RAW_DESTROYER_SWORD';

export const DESTROYER_SWORD_STAGES: readonly DestroyerUpgradeStage[] = [
  {
    level: 1,
    name: 'RAW DESTROYER SWORD · LVL 1',
    arabicTitle: 'سيف المدمر RAW (المستوى 1)',
    price: 10000,
    damage: 240,
    range: 3.75,
    lifestealPerHit: 0,
    description: 'نصل أوبسيديان قرمزي ثقيل يوجّه ضرراً مدمراً بقوة 240.',
    visualConfig: {
      bladeColor: 0x1f161b,
      guardColor: 0xb91c1c,
      edgeGlowColor: 0xef4444,
      variant: 'destroyer',
      upgradeLevel: 1,
    },
  },
  {
    level: 2,
    name: 'RAW DESTROYER SWORD · LVL 2',
    arabicTitle: 'سيف المدمر RAW (المستوى 2)',
    price: 6000,
    damage: 320,
    range: 3.9,
    lifestealPerHit: 0,
    description: 'تطوير النصل: حافة جمرية متوهجة ترفع الضرر إلى 320 وتزيد المدى.',
    visualConfig: {
      bladeColor: 0x2a1218,
      guardColor: 0xd97706,
      edgeGlowColor: 0xf97316,
      variant: 'destroyer',
      upgradeLevel: 2,
    },
  },
  {
    level: 3,
    name: 'RAW DESTROYER SWORD · LVL 3',
    arabicTitle: 'سيف المدمر RAW (المستوى 3)',
    price: 9000,
    damage: 410,
    range: 4.05,
    lifestealPerHit: 0,
    description: 'تطوير متقدم: رُونات طاقة مزدوجة وضرر هائل بقوة 410.',
    visualConfig: {
      bladeColor: 0x1e0f24,
      guardColor: 0xf59e0b,
      edgeGlowColor: 0xe879f9,
      variant: 'destroyer',
      upgradeLevel: 3,
    },
  },
  {
    level: 4,
    name: 'RAW DESTROYER SWORD · LVL 4',
    arabicTitle: 'سيف المدمر RAW الأسطوري (المستوى 4)',
    price: 14000,
    damage: 480,
    range: 4.25,
    lifestealPerHit: 8,
    description: 'التطوير الأقصى: ضرر 480 + استعادة +8 صحة مع كل ضربة ناجحة + هالة متفجرة.',
    visualConfig: {
      bladeColor: 0x0f0b17,
      guardColor: 0xfbbf24,
      edgeGlowColor: 0xf43f5e,
      variant: 'destroyer',
      upgradeLevel: 4,
    },
  },
];

/**
 * Special & Relic Swords
 */
export const SPECIAL_SWORD_CATALOG: Record<string, SpecialSwordDefinition> = {
  GUARDIAN_RELIC_SWORD: {
    id: 'GUARDIAN_RELIC_SWORD',
    name: 'GUARDIAN RELIC BLADE',
    arabicTitle: 'نصل الحارس السيادي',
    damage: 60,
    range: 3.55,
    rarity: 'rare',
    description:
      'سيف نادر يسقط من THE FIRST GUARDIAN بنسبة 10%، يوجّه ضرراً ثابتاً بقوة 60.',
    visualConfig: {
      bladeColor: 0x312e81,
      guardColor: 0xf59e0b,
      edgeGlowColor: 0xc084fc,
      variant: 'standard',
    },
  },
  CROWN_SOVEREIGN_SWORD: {
    id: 'CROWN_SOVEREIGN_SWORD',
    name: 'CROWN SOVEREIGN BLADE',
    arabicTitle: 'سيف التاج الملكي',
    damage: 150,
    range: 3.65,
    rarity: 'epic',
    description:
      'سيف ملكي مطوّر يُستبدل مقابل تاجين (2 CROWNS)، يوجّه ضرراً أساسياً دقيقاً بقوة 150.',
    visualConfig: {
      bladeColor: 0xfef3c7,
      guardColor: 0xd97706,
      edgeGlowColor: 0xfbbf24,
      variant: 'standard',
    },
  },
  RAW_TITAN_SWORD: {
    id: 'RAW_TITAN_SWORD',
    name: 'RAW TITAN SWORD',
    arabicTitle: 'سيف العمالقة الأسطوري RAW TITAN',
    damage: 500,
    range: 4.15,
    rarity: 'mythic',
    description:
      'أندر سلاح يسقط من الزعيم! يوجّه ضرراً أسطورياً ثابتاً بقوة 500 مع هالة طاقة ذهبية سماوية.',
    visualConfig: {
      bladeColor: 0xf8fafc,
      guardColor: 0xfbbf24,
      edgeGlowColor: 0x38bdf8,
      variant: 'titan',
      upgradeLevel: 4,
    },
  },
};

/**
 * Armor Database
 */
export const ARMOR_CATALOG: Record<string, ArmorDefinition> = {
  RAW_ARMOR: {
    id: 'RAW_ARMOR',
    name: 'RAW ARMOR',
    arabicTitle: 'درع RAW التكتيكي المدرّع',
    price: 2000,
    defensePercent: 35,
    rarity: 'epic',
    description:
      'درع أوبسيديان مدمج بزخارف ذهبية يقلص الضرر الوارد بنسبة 35% ويظهر على الشخصية مباشرة.',
    visualConfig: {
      plateColor: 0x1c1926,
      trimColor: 0xd97706,
      coreGlowColor: 0xa855f7,
    },
  },
};

/**
 * Potions Database (Stackable Consumables)
 */
export const POTION_CATALOG: Record<string, PotionDefinition> = {
  POTION_XP_DOUBLE: {
    id: 'POTION_XP_DOUBLE',
    name: 'XP DOUBLE POTION',
    arabicTitle: 'جرعة مضاعفة الخبرة (2x XP)',
    price: 1500,
    durationSeconds: 120,
    effectType: 'xp_double',
    rarity: 'rare',
    description: 'تضاعف نقاط الخبرة XP المكتسبة من الهزائم الصالحة لمدة دقيقتين (2:00).',
  },
  POTION_MONEY_DOUBLE: {
    id: 'POTION_MONEY_DOUBLE',
    name: 'MONEY DOUBLE POTION',
    arabicTitle: 'جرعة مضاعفة العملات (2x COINS)',
    price: 1500,
    durationSeconds: 120,
    effectType: 'money_double',
    rarity: 'rare',
    description: 'تضاعف عملات FREE COINS المكتسبة من الحارس والأتباع لمدة دقيقتين (2:00).',
  },
  POTION_DAMAGE_DOUBLE: {
    id: 'POTION_DAMAGE_DOUBLE',
    name: 'DAMAGE DOUBLE POTION',
    arabicTitle: 'جرعة مضاعفة الضرر (2x DMG)',
    price: 1500,
    durationSeconds: 60,
    effectType: 'damage_double',
    rarity: 'epic',
    description: 'تضاعف ضرر هجماتك القتالية مرتين (2x) لمدة دقيقة واحدة (1:00).',
  },
};

/**
 * Collectible Resources & Materials Database (Stackable)
 */
export const RESOURCE_CATALOG: Record<string, ResourceDefinition> = {
  RES_SHADOW_SHARD: {
    id: 'RES_SHADOW_SHARD',
    name: 'SHADOW SHARD',
    arabicTitle: 'شظية الظل الدمشقية',
    rarity: 'rare',
    description: 'مادة طاقة مظلمة تسقط من أتباع الحارس والزعيم وتُحفظ في مخزونك.',
  },
  RES_DAMASCUS_STEEL: {
    id: 'RES_DAMASCUS_STEEL',
    name: 'DAMASCUS STEEL',
    arabicTitle: 'فولاذ دمشقي خام',
    rarity: 'epic',
    description: 'معدن نادر للتصنيع والترقيات المستقبلية يسقط أثناء المعارك.',
  },
};

export interface GuardianRollResult {
  guaranteedCoins: number;
  bonusCoins: number;
  droppedSpecialSword: SpecialSwordDefinition | null;
  droppedTitanSword: SpecialSwordDefinition | null;
  droppedCrown: boolean;
  shadowShards: number;
  damascusSteel: number;
}

/**
 * Independently evaluates each Guardian defeat drop roll using pure rng().
 */
export function rollGuardianBonusDrops(rng: () => number = Math.random): GuardianRollResult {
  const guaranteedCoins = GUARDIAN_REWARD_CONFIG.coinsPerDefeat;
  const bonusCoins =
    rng() < GUARDIAN_REWARD_CONFIG.bonusCoinsChance
      ? GUARDIAN_REWARD_CONFIG.bonusCoinsAmount
      : 0;
  const droppedSpecialSword =
    rng() < GUARDIAN_REWARD_CONFIG.specialSwordChance
      ? SPECIAL_SWORD_CATALOG.GUARDIAN_RELIC_SWORD
      : null;
  const droppedTitanSword =
    rng() < GUARDIAN_REWARD_CONFIG.titanSwordChance
      ? SPECIAL_SWORD_CATALOG.RAW_TITAN_SWORD
      : null;
  const droppedCrown = rng() < GUARDIAN_REWARD_CONFIG.crownDropChance;
  const shadowShards = rng() < 0.75 ? 2 : 1;
  const damascusSteel = rng() < 0.4 ? 1 : 0;

  return {
    guaranteedCoins,
    bonusCoins,
    droppedSpecialSword,
    droppedTitanSword,
    droppedCrown,
    shadowShards,
    damascusSteel,
  };
}

export function getSwordStats(swordLevel: number): {
  damage: number;
  range: number;
  stage: SwordUpgradeStage | null;
} {
  const safeLevel = Math.max(0, Math.min(3, Math.floor(swordLevel)));
  if (safeLevel === 0) {
    return { damage: BASE_UNARMED_DAMAGE, range: BASE_UNARMED_RANGE, stage: null };
  }
  const stage = SWORD_UPGRADES[safeLevel - 1] ?? null;
  if (!stage) {
    return { damage: BASE_UNARMED_DAMAGE, range: BASE_UNARMED_RANGE, stage: null };
  }
  return { damage: stage.damage, range: stage.range, stage };
}

export function getDestroyerSwordStage(level: number): DestroyerUpgradeStage | null {
  const safeLevel = Math.max(0, Math.min(4, Math.floor(level)));
  if (safeLevel <= 0) return null;
  return DESTROYER_SWORD_STAGES[safeLevel - 1] ?? null;
}

export function getActiveSwordInfo(
  shopSwordLevel: number,
  destroyerSwordLevel: number,
  equippedSwordId: string | null,
  ownedSwords: OwnedSwordRecord[],
): {
  equippedId: string | null;
  displayName: string;
  damage: number;
  range: number;
  lifestealPerHit: number;
  visualTier: number;
  customVisual: SwordVisualConfig | null;
  isSword: boolean;
} {
  if (equippedSwordId === DESTROYER_SWORD_ID) {
    const ownsDestroyer =
      destroyerSwordLevel > 0 || ownedSwords.some((s) => s.swordId === DESTROYER_SWORD_ID);
    const effectiveLevel = Math.max(1, destroyerSwordLevel);
    const stage = ownsDestroyer ? getDestroyerSwordStage(effectiveLevel) : null;
    if (stage) {
      return {
        equippedId: DESTROYER_SWORD_ID,
        displayName: stage.name,
        damage: stage.damage,
        range: stage.range,
        lifestealPerHit: stage.lifestealPerHit,
        visualTier: 3,
        customVisual: stage.visualConfig,
        isSword: true,
      };
    }
  }

  if (equippedSwordId && SPECIAL_SWORD_CATALOG[equippedSwordId]) {
    const ownsSpecial = ownedSwords.some((s) => s.swordId === equippedSwordId);
    if (ownsSpecial) {
      const def = SPECIAL_SWORD_CATALOG[equippedSwordId];
      return {
        equippedId: def.id,
        displayName: def.name,
        damage: def.damage,
        range: def.range,
        lifestealPerHit: 0,
        visualTier: 3,
        customVisual: def.visualConfig,
        isSword: true,
      };
    }
  }

  if (equippedSwordId === 'SHOP_SWORD' && shopSwordLevel > 0) {
    const stats = getSwordStats(shopSwordLevel);
    return {
      equippedId: 'SHOP_SWORD',
      displayName: stats.stage?.name ?? `SWORD LEVEL ${shopSwordLevel}`,
      damage: stats.damage,
      range: stats.range,
      lifestealPerHit: 0,
      visualTier: shopSwordLevel,
      customVisual: stats.stage?.visualConfig ?? null,
      isSword: true,
    };
  }

  return {
    equippedId: null,
    displayName: 'قتال أعزل',
    damage: BASE_UNARMED_DAMAGE,
    range: BASE_UNARMED_RANGE,
    lifestealPerHit: 0,
    visualTier: 0,
    customVisual: null,
    isSword: false,
  };
}

/**
 * Single authoritative outgoing combat damage calculation.
 * Guarantees 2x Damage Potion applies at most once (never stacked above 2x).
 */
export function calculatePlayerOutgoingDamage(
  baseDamage: number,
  options: { isAirCrit?: boolean; damageDoubleActive: boolean },
): number {
  const critScaled = options.isAirCrit ? Math.round(baseDamage * 1.5) : baseDamage;
  const multiplier = options.damageDoubleActive ? 2 : 1;
  return Math.max(0, Math.round(critScaled * multiplier));
}

/**
 * Single authoritative incoming damage mitigation calculation.
 * Applies Armor defense percentage cleanly before/alongside block parry.
 */
export function calculatePlayerIncomingDamage(
  rawDamage: number,
  options: { equippedArmorId: string | null; isBlocking: boolean },
): number {
  const armor = options.equippedArmorId ? ARMOR_CATALOG[options.equippedArmorId] : null;
  const defenseFactor = armor ? 1 - Math.min(0.75, Math.max(0, armor.defensePercent / 100)) : 1;
  const afterArmor = rawDamage * defenseFactor;
  const afterBlock = options.isBlocking ? afterArmor * 0.2 : afterArmor;
  return Math.max(1, Math.round(afterBlock));
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  totalXp: number;
}

export function getXpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return (
    GUARDIAN_REWARD_CONFIG.baseLevelXp +
    (safeLevel - 1) * GUARDIAN_REWARD_CONFIG.xpStepPerLevel
  );
}

export function computeLevelProgress(totalXp: number): LevelProgress {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let required = getXpRequiredForLevel(level);

  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = getXpRequiredForLevel(level);
  }

  return {
    level,
    xpIntoLevel: remaining,
    xpForNextLevel: required,
    totalXp: Math.max(0, Math.floor(totalXp)),
  };
}

export const HOODIE_CATALOG: Record<string, HoodieItem> = {
  RAW_BASIC: {
    id: 'RAW_BASIC',
    name: 'RAW BASIC',
    arabicTitle: 'هودي RAW الأساسي',
    tier: 'basic',
    description:
      'أول هودي يُعثر عليه في أزقة دمشق القديمة. نسيج قطني ثقيل باللون الأسود الفحمي مع قلنسوة عميقة تخفي الملامح وشعار RAW النحاسي. لا يمنح قدرات قتالية خاصة.',
    specialAbility: null,
    visualConfig: {
      fabricColor: 0x1c1b1a,
      trimColor: 0xd97706,
      emblemColor: 0xf59e0b,
    },
  },
  [SECOND_HOODIE_ID]: {
    id: SECOND_HOODIE_ID,
    name: 'RAW ECLIPSE',
    arabicTitle: 'هودي كسوف RAW',
    tier: 'rare',
    description:
      'هودي قتالي مشبع بطاقة الظل البنفسجية من غرفة الحارس السرية. يفتح أول قدرة قتالية خاصة: موجة الظل (Shadow Surge).',
    specialAbility: {
      id: 'SHADOW_SURGE',
      name: 'SHADOW SURGE',
      arabicName: 'موجة الظل',
      description: 'انفجار طاقة بنفسجية يوجّه ضرراً قوياً للحارس والأتباع ويدفعهم للخلف.',
      cooldownSeconds: 6,
      damage: 45,
      range: 4.4,
    },
    visualConfig: {
      fabricColor: 0x110d18,
      trimColor: 0x9333ea,
      emblemColor: 0xc084fc,
      emissiveColor: 0x6b21a8,
    },
  },
};

const PERMANENT_STORAGE_KEY_V3 = 'raw_hoodie_permanent_save_v3';
const PERMANENT_STORAGE_KEY_V2 = 'raw_hoodie_permanent_save_v2';
const LEGACY_SESSION_KEY = 'raw_hoodie_session_v1';

export interface GameSaveData {
  chestOpened: boolean;
  guardianDefeated: boolean;
  guardianDefeatsCount: number;
  claimedRewards: string[];
  coins: number;
  crowns: number;
  swordLevel: number;
  destroyerSwordLevel: number;
  ownedSwords: OwnedSwordRecord[];
  equippedSwordUid: string | null;
  equippedSwordId: string | null;
  ownedArmors: OwnedArmorRecord[];
  equippedArmorId: string | null;
  potionQuantities: Record<string, number>;
  activePotions: ActivePotionTimers;
  resourceQuantities: Record<string, number>;
  totalXp: number;
  level: number;
  unlockedSkills: string[];
  ownedHoodies: OwnedHoodieRecord[];
  equippedHoodieId: string | null;
}

const DEFAULT_SAVE: GameSaveData = {
  chestOpened: false,
  guardianDefeated: false,
  guardianDefeatsCount: 0,
  claimedRewards: [],
  coins: 0,
  crowns: 0,
  swordLevel: 0,
  destroyerSwordLevel: 0,
  ownedSwords: [],
  equippedSwordUid: null,
  equippedSwordId: null,
  ownedArmors: [],
  equippedArmorId: null,
  potionQuantities: {},
  activePotions: {
    xpDoubleRemaining: 0,
    moneyDoubleRemaining: 0,
    damageDoubleRemaining: 0,
  },
  resourceQuantities: {},
  totalXp: 0,
  level: 1,
  unlockedSkills: [],
  ownedHoodies: [],
  equippedHoodieId: null,
};

function sanitizeOwnedSwords(raw: unknown): OwnedSwordRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnedSwordRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<OwnedSwordRecord>;
    if (typeof r.swordId !== 'string') continue;
    out.push({
      uid: typeof r.uid === 'string' ? r.uid : `sword_${out.length}_${r.swordId}`,
      swordId: r.swordId,
      upgradeLevel:
        typeof r.upgradeLevel === 'number' && Number.isFinite(r.upgradeLevel)
          ? Math.max(1, Math.floor(r.upgradeLevel))
          : 1,
      obtainedAt: typeof r.obtainedAt === 'number' ? r.obtainedAt : Date.now(),
      source: typeof r.source === 'string' ? r.source : 'مكافأة',
    });
  }
  return out;
}

function sanitizeNumberRecord(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

export function loadPersistentSave(): GameSaveData {
  try {
    const raw =
      window.localStorage.getItem(PERMANENT_STORAGE_KEY_V3) ??
      window.localStorage.getItem(PERMANENT_STORAGE_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSaveData>;
      const totalXp =
        typeof parsed.totalXp === 'number' && Number.isFinite(parsed.totalXp)
          ? Math.max(0, Math.floor(parsed.totalXp))
          : 0;
      const computed = computeLevelProgress(totalXp);
      const swordLevel =
        typeof parsed.swordLevel === 'number' && Number.isFinite(parsed.swordLevel)
          ? Math.max(0, Math.min(3, Math.floor(parsed.swordLevel)))
          : 0;
      const destroyerSwordLevel =
        typeof parsed.destroyerSwordLevel === 'number' &&
        Number.isFinite(parsed.destroyerSwordLevel)
          ? Math.max(0, Math.min(4, Math.floor(parsed.destroyerSwordLevel)))
          : 0;
      const ownedSwords = sanitizeOwnedSwords(parsed.ownedSwords);
      const ownedArmors = Array.isArray(parsed.ownedArmors) ? parsed.ownedArmors : [];
      const equippedSwordId =
        typeof parsed.equippedSwordId === 'string'
          ? parsed.equippedSwordId
          : swordLevel > 0
            ? 'SHOP_SWORD'
            : null;
      const equippedSwordUid =
        typeof parsed.equippedSwordUid === 'string'
          ? parsed.equippedSwordUid
          : equippedSwordId === 'SHOP_SWORD'
            ? 'SHOP_SWORD'
            : ownedSwords.find((s) => s.swordId === equippedSwordId)?.uid ?? null;

      const rawTimers = parsed.activePotions;
      const activePotions: ActivePotionTimers = {
        xpDoubleRemaining:
          typeof rawTimers?.xpDoubleRemaining === 'number' &&
          Number.isFinite(rawTimers.xpDoubleRemaining)
            ? Math.max(0, Math.min(POTION_CATALOG.POTION_XP_DOUBLE.durationSeconds, rawTimers.xpDoubleRemaining))
            : 0,
        moneyDoubleRemaining:
          typeof rawTimers?.moneyDoubleRemaining === 'number' &&
          Number.isFinite(rawTimers.moneyDoubleRemaining)
            ? Math.max(0, Math.min(POTION_CATALOG.POTION_MONEY_DOUBLE.durationSeconds, rawTimers.moneyDoubleRemaining))
            : 0,
        damageDoubleRemaining:
          typeof rawTimers?.damageDoubleRemaining === 'number' &&
          Number.isFinite(rawTimers.damageDoubleRemaining)
            ? Math.max(0, Math.min(POTION_CATALOG.POTION_DAMAGE_DOUBLE.durationSeconds, rawTimers.damageDoubleRemaining))
            : 0,
      };

      return {
        chestOpened: Boolean(parsed.chestOpened),
        guardianDefeated: Boolean(parsed.guardianDefeated),
        guardianDefeatsCount:
          typeof parsed.guardianDefeatsCount === 'number' &&
          Number.isFinite(parsed.guardianDefeatsCount)
            ? Math.max(0, Math.floor(parsed.guardianDefeatsCount))
            : parsed.guardianDefeated
              ? 1
              : 0,
        claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
        coins:
          typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
            ? Math.max(0, Math.floor(parsed.coins))
            : 0,
        crowns:
          typeof parsed.crowns === 'number' && Number.isFinite(parsed.crowns)
            ? Math.max(0, Math.floor(parsed.crowns))
            : 0,
        swordLevel,
        destroyerSwordLevel,
        ownedSwords,
        equippedSwordUid,
        equippedSwordId,
        ownedArmors,
        equippedArmorId:
          typeof parsed.equippedArmorId === 'string' &&
          ownedArmors.some((a) => a.armorId === parsed.equippedArmorId)
            ? parsed.equippedArmorId
            : null,
        potionQuantities: sanitizeNumberRecord(parsed.potionQuantities),
        activePotions,
        resourceQuantities: sanitizeNumberRecord(parsed.resourceQuantities),
        totalXp: computed.totalXp,
        level: computed.level,
        unlockedSkills: computeUnlockedSkills(
          computed.level,
          Array.isArray(parsed.unlockedSkills) ? parsed.unlockedSkills : [],
        ),
        ownedHoodies: Array.isArray(parsed.ownedHoodies) ? parsed.ownedHoodies : [],
        equippedHoodieId:
          typeof parsed.equippedHoodieId === 'string' ? parsed.equippedHoodieId : null,
      };
    }

    const legacyRaw = window.sessionStorage.getItem(LEGACY_SESSION_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<GameSaveData>;
      return {
        ...DEFAULT_SAVE,
        chestOpened: Boolean(parsed.chestOpened),
        unlockedSkills: [],
        ownedHoodies: Array.isArray(parsed.ownedHoodies) ? parsed.ownedHoodies : [],
        equippedHoodieId:
          typeof parsed.equippedHoodieId === 'string' ? parsed.equippedHoodieId : null,
      };
    }
  } catch {
    // Ignore storage access failures cleanly
  }
  return {
    ...DEFAULT_SAVE,
    claimedRewards: [],
    ownedSwords: [],
    ownedArmors: [],
    potionQuantities: {},
    activePotions: { xpDoubleRemaining: 0, moneyDoubleRemaining: 0, damageDoubleRemaining: 0 },
    resourceQuantities: {},
    unlockedSkills: [],
    ownedHoodies: [],
  };
}

export function savePersistentState(data: GameSaveData): void {
  try {
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(PERMANENT_STORAGE_KEY_V3, serialized);
    window.sessionStorage.setItem(LEGACY_SESSION_KEY, serialized);
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

export function clearPersistentState(): void {
  try {
    window.localStorage.removeItem(PERMANENT_STORAGE_KEY_V3);
    window.localStorage.removeItem(PERMANENT_STORAGE_KEY_V2);
    window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore
  }
}
