import React, { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  FlaskConical,
  Gem,
  RotateCcw,
  Shield,
  Shirt,
  Sparkles,
  Swords,
  Timer,
  X,
} from 'lucide-react';
import {
  ARMOR_CATALOG,
  CROWNS_REQUIRED_FOR_SWORD,
  DESTROYER_SWORD_ID,
  getDestroyerSwordStage,
  getSwordStats,
  HOODIE_CATALOG,
  POTION_CATALOG,
  RESOURCE_CATALOG,
  SPECIAL_SWORD_CATALOG,
} from '../game/data/hoodies';
import {
  ActivePotionTimers,
  InventoryCategory,
  ItemRarity,
  OwnedArmorRecord,
  OwnedHoodieRecord,
  OwnedSwordRecord,
  ShopNotice,
} from '../game/types';

interface InventoryModalProps {
  open: boolean;
  coins: number;
  crowns: number;
  level: number;
  totalXp: number;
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
  ownedHoodies: OwnedHoodieRecord[];
  equippedHoodieId: string | null;
  exchangeCelebration: string | null;
  inventoryNotice: ShopNotice | null;
  onClose: () => void;
  onToggleEquip: (hoodieId: string) => void;
  onToggleEquipSword: (swordUidOrId: string) => void;
  onToggleEquipArmor: (armorId: string) => void;
  onUsePotion: (potionId: string) => boolean;
  onExchangeCrowns: () => boolean;
  onResetSession: () => void;
}

type SortMode = 'power' | 'recent' | 'name';

const RARITY_STYLES: Record<ItemRarity, { label: string; cls: string }> = {
  common: { label: 'عادي', cls: 'border-stone-600 bg-stone-800 text-stone-300' },
  rare: { label: 'نادر', cls: 'border-sky-500/50 bg-sky-950/70 text-sky-300' },
  epic: { label: 'ملحمي', cls: 'border-purple-500/50 bg-purple-950/70 text-purple-300' },
  legendary: { label: 'أسطوري', cls: 'border-amber-500/60 bg-amber-950/70 text-amber-300' },
  mythic: { label: 'خرافي', cls: 'border-rose-500/70 bg-rose-950/75 text-rose-200' },
};

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  open,
  coins,
  crowns,
  level,
  totalXp,
  swordLevel,
  destroyerSwordLevel,
  ownedSwords,
  equippedSwordUid,
  equippedSwordId,
  ownedArmors,
  equippedArmorId,
  potionQuantities,
  activePotions,
  resourceQuantities,
  ownedHoodies,
  equippedHoodieId,
  exchangeCelebration,
  inventoryNotice,
  onClose,
  onToggleEquip,
  onToggleEquipSword,
  onToggleEquipArmor,
  onUsePotion,
  onExchangeCrowns,
  onResetSession,
}) => {
  const [category, setCategory] = useState<InventoryCategory>('all');
  const [sortBy, setSortBy] = useState<SortMode>('power');

  const swordEntries = useMemo(() => {
    const list: Array<{
      key: string;
      toggleKey: string;
      name: string;
      arabicTitle: string;
      damage: number;
      upgradeLevel: number;
      maxUpgrade?: number;
      lifestealPerHit: number;
      rarity: ItemRarity;
      description: string;
      source: string;
      obtainedAt: number;
      isEquipped: boolean;
    }> = [];

    if (swordLevel > 0) {
      const shopStats = getSwordStats(swordLevel);
      if (shopStats.stage) {
        list.push({
          key: 'SHOP_SWORD',
          toggleKey: 'SHOP_SWORD',
          name: shopStats.stage.name,
          arabicTitle: shopStats.stage.arabicTitle,
          damage: shopStats.damage,
          upgradeLevel: shopStats.stage.level,
          maxUpgrade: 3,
          lifestealPerHit: 0,
          rarity: shopStats.stage.level === 3 ? 'epic' : 'rare',
          description: shopStats.stage.description,
          source: 'متجر RAW SHOP',
          obtainedAt: 1,
          isEquipped: equippedSwordUid === 'SHOP_SWORD' || equippedSwordId === 'SHOP_SWORD',
        });
      }
    }

    for (const record of ownedSwords) {
      if (record.swordId === DESTROYER_SWORD_ID) {
        const effLvl = Math.max(1, destroyerSwordLevel || record.upgradeLevel);
        const stage = getDestroyerSwordStage(effLvl);
        if (!stage) continue;
        list.push({
          key: record.uid,
          toggleKey: record.uid,
          name: stage.name,
          arabicTitle: stage.arabicTitle,
          damage: stage.damage,
          upgradeLevel: effLvl,
          maxUpgrade: 4,
          lifestealPerHit: stage.lifestealPerHit,
          rarity: effLvl >= 4 ? 'mythic' : 'legendary',
          description: stage.description,
          source: record.source,
          obtainedAt: record.obtainedAt,
          isEquipped:
            equippedSwordUid === record.uid ||
            (equippedSwordId === DESTROYER_SWORD_ID && !equippedSwordUid),
        });
      } else {
        const def = SPECIAL_SWORD_CATALOG[record.swordId];
        if (!def) continue;
        list.push({
          key: record.uid,
          toggleKey: record.uid,
          name: def.name,
          arabicTitle: def.arabicTitle,
          damage: def.damage,
          upgradeLevel: record.upgradeLevel || 1,
          lifestealPerHit: 0,
          rarity: def.rarity,
          description: def.description,
          source: record.source,
          obtainedAt: record.obtainedAt,
          isEquipped:
            equippedSwordUid === record.uid ||
            (equippedSwordId === record.swordId && !equippedSwordUid),
        });
      }
    }

    if (sortBy === 'power') {
      list.sort((a, b) => b.damage - a.damage);
    } else if (sortBy === 'recent') {
      list.sort((a, b) => b.obtainedAt - a.obtainedAt);
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [swordLevel, destroyerSwordLevel, ownedSwords, equippedSwordUid, equippedSwordId, sortBy]);

  if (!open) return null;

  const canExchange = crowns >= CROWNS_REQUIRED_FOR_SWORD;
  const crownProgress = Math.min(crowns, CROWNS_REQUIRED_FOR_SWORD);
  const crownProgressPct = (crownProgress / CROWNS_REQUIRED_FOR_SWORD) * 100;

  const ownedPotionIds = Object.keys(POTION_CATALOG).filter(
    (id) => (potionQuantities[id] ?? 0) > 0,
  );
  const ownedResourceIds = Object.keys(RESOURCE_CATALOG).filter(
    (id) => (resourceQuantities[id] ?? 0) > 0,
  );

  const showSection = (sec: Exclude<InventoryCategory, 'all'>) =>
    category === 'all' || category === sec;

  const categories: Array<{ id: InventoryCategory; label: string; count: number }> = [
    { id: 'all', label: 'الكل', count: swordEntries.length + ownedArmors.length + ownedPotionIds.length + ownedHoodies.length + ownedResourceIds.length },
    { id: 'weapons', label: 'الأسلحة', count: swordEntries.length },
    { id: 'armor', label: 'الدروع', count: ownedArmors.length },
    { id: 'potions', label: 'الجرعات', count: ownedPotionIds.reduce((s, id) => s + (potionQuantities[id] ?? 0), 0) },
    { id: 'resources', label: 'الموارد', count: ownedResourceIds.length + (crowns > 0 ? 1 : 0) },
    { id: 'hoodies', label: 'الهوديز', count: ownedHoodies.length },
  ];

  const getActivePotionRemaining = (effectType: 'xp_double' | 'money_double' | 'damage_double') => {
    if (effectType === 'xp_double') return activePotions.xpDoubleRemaining;
    if (effectType === 'money_double') return activePotions.moneyDoubleRemaining;
    return activePotions.damageDoubleRemaining;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="المخزون والتجهيزات"
    >
      <div className="w-full max-w-3xl rounded-xl border border-stone-700 bg-stone-900 p-4 text-stone-100 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-stone-100">المخزون الكامل والتجهيزات</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-stone-400">
              <span className="font-brand font-bold text-sky-300 tabular-nums">
                LVL {level} · {totalXp} XP
              </span>
              <span className="text-stone-600">·</span>
              <span className="inline-flex items-center gap-1 font-bold text-amber-400 tabular-nums">
                <Coins className="h-3.5 w-3.5" />
                {coins.toLocaleString()} FREE COINS
              </span>
              <span className="text-stone-600">·</span>
              <span className="inline-flex items-center gap-1 font-bold text-yellow-300 tabular-nums">
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                {crowns} CROWNS
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white"
            aria-label="إغلاق المخزون"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs & Sorting */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  category === cat.id
                    ? 'bg-amber-500 text-stone-950'
                    : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-stone-400">ترتيب:</span>
            {(['power', 'recent', 'name'] as SortMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortBy(mode)}
                className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                  sortBy === mode
                    ? 'border border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border border-stone-700 bg-stone-800 text-stone-400 hover:text-white'
                }`}
              >
                {mode === 'power' ? 'الأقوى' : mode === 'recent' ? 'الأحدث' : 'الاسم'}
              </button>
            ))}
          </div>
        </div>

        {inventoryNotice && (
          <div
            role="status"
            className="mt-3 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-200"
          >
            {inventoryNotice.message}
          </div>
        )}

        <div className="mt-4 max-h-[54vh] space-y-5 overflow-y-auto pl-1">
          {/* Crown-to-Sword Exchange Panel (Visible in All / Resources / Weapons) */}
          {(category === 'all' || category === 'resources' || category === 'weapons') && (
            <div className="rounded-xl border border-amber-500/45 bg-stone-950/90 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-400" />
                    <span className="font-brand text-sm font-extrabold tracking-wider text-amber-300">
                      2 CROWNS = 150 DMG CROWN SWORD
                    </span>
                  </div>
                  <p className="text-xs text-stone-400">
                    استبدل تاجين (2 CROWNS) للحصول على سيف{' '}
                    <strong className="font-brand text-amber-300">CROWN SOVEREIGN BLADE</strong>{' '}
                    بقوة أساسية <strong className="text-rose-300">150 ضرر</strong>.
                  </p>
                  <div className="mt-2 flex items-center gap-2.5 text-xs tabular-nums">
                    <div className="h-2 w-36 overflow-hidden rounded-sm bg-stone-800">
                      <div
                        className="h-full bg-amber-400 transition-all duration-200"
                        style={{ width: `${crownProgressPct}%` }}
                      />
                    </div>
                    <span className="font-bold text-amber-300">
                      {crownProgress} / {CROWNS_REQUIRED_FOR_SWORD} (الرصيد: {crowns})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canExchange}
                  onClick={onExchangeCrowns}
                  className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    canExchange
                      ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                      : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                  }`}
                >
                  <Crown className="h-4 w-4" />
                  <span>
                    {canExchange ? 'استبدال 2 تاج بسيف 150 ضرر' : `تحتاج ${CROWNS_REQUIRED_FOR_SWORD - crownProgress} تاج`}
                  </span>
                </button>
              </div>

              {exchangeCelebration && (
                <div
                  role="status"
                  className="mt-3 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3 py-2 text-xs font-bold text-emerald-200"
                >
                  {exchangeCelebration}
                </div>
              )}
            </div>
          )}

          {/* Weapons Section (Each Sword Listed Separately - Never Stacked!) */}
          {showSection('weapons') && (
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-stone-200">
                <Swords className="h-4 w-4 text-amber-400" />
                <span>السيوف والأسلحة ({swordEntries.length})</span>
              </h3>

              {swordEntries.length === 0 ? (
                <div className="rounded-lg border border-stone-800 bg-stone-950/60 p-4 text-center text-xs text-stone-400">
                  لا تمتلك أي سيف بعد. يمكنك شراء أسلحة من متجر RAW SHOP أو إسقاط السيوف النادرة من الحارس.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {swordEntries.map((sword) => {
                    const rarityStyle = RARITY_STYLES[sword.rarity];
                    return (
                      <div
                        key={sword.key}
                        className={`flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                          sword.isEquipped
                            ? 'border-amber-400/75 bg-amber-950/20'
                            : 'border-stone-700 bg-stone-950/75'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                            <span className="font-brand text-amber-300">{sword.name}</span>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${rarityStyle.cls}`}>
                              {rarityStyle.label}
                            </span>
                            {sword.maxUpgrade && (
                              <span className="font-brand rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-sky-300 tabular-nums">
                                LVL {sword.upgradeLevel}/{sword.maxUpgrade}
                              </span>
                            )}
                            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300 tabular-nums">
                              {sword.damage} DMG
                            </span>
                            {sword.lifestealPerHit > 0 && (
                              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                                +{sword.lifestealPerHit} HP/HIT
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-stone-300">{sword.arabicTitle}</div>
                          <p className="text-xs text-stone-400">{sword.description}</p>
                          <p className="text-[11px] text-stone-500">المصدر: {sword.source}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleEquipSword(sword.toggleKey)}
                          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                            sword.isEquipped
                              ? 'border border-amber-500/60 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                              : 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                          }`}
                        >
                          {sword.isEquipped && <Check className="h-4 w-4" />}
                          <span>{sword.isEquipped ? 'مُجهّز (إلغاء)' : 'تجهيز السلاح'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Armor Section */}
          {showSection('armor') && (
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-stone-200">
                <Shield className="h-4 w-4 text-purple-400" />
                <span>الدروع ({ownedArmors.length})</span>
              </h3>

              {ownedArmors.length === 0 ? (
                <div className="rounded-lg border border-stone-800 bg-stone-950/60 p-4 text-center text-xs text-stone-400">
                  لا تمتلك دروعاً بعد. يمكنك شراء <span className="font-brand text-purple-300">RAW ARMOR</span> من متجر RAW SHOP.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ownedArmors.map((record) => {
                    const def = ARMOR_CATALOG[record.armorId];
                    if (!def) return null;
                    const isEquipped = equippedArmorId === def.id;
                    const rarityStyle = RARITY_STYLES[def.rarity];
                    return (
                      <div
                        key={record.uid}
                        className={`flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                          isEquipped
                            ? 'border-purple-400/75 bg-purple-950/25'
                            : 'border-stone-700 bg-stone-950/75'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                            <span className="font-brand text-purple-300">{def.name}</span>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${rarityStyle.cls}`}>
                              {rarityStyle.label}
                            </span>
                            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                              دفاع -{def.defensePercent}% ضرر
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-stone-300">{def.arabicTitle}</div>
                          <p className="text-xs text-stone-400">{def.description}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleEquipArmor(def.id)}
                          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                            isEquipped
                              ? 'border border-purple-400/60 bg-purple-500/25 text-purple-200 hover:bg-purple-500/35'
                              : 'bg-purple-600 text-white hover:bg-purple-500'
                          }`}
                        >
                          {isEquipped && <Check className="h-4 w-4" />}
                          <span>{isEquipped ? 'مُجهّز (خلع)' : 'تجهيز الدرع'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Potions Section (Stacked with Quantity & Use Button) */}
          {showSection('potions') && (
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-stone-200">
                <FlaskConical className="h-4 w-4 text-sky-400" />
                <span>الجرعات القابلة للتكديس</span>
              </h3>

              {ownedPotionIds.length === 0 ? (
                <div className="rounded-lg border border-stone-800 bg-stone-950/60 p-4 text-center text-xs text-stone-400">
                  لا تمتلك جرعات حالياً. يمكنك شراء جرعات الخبرة والمال والضرر من متجر RAW SHOP.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ownedPotionIds.map((potionId) => {
                    const def = POTION_CATALOG[potionId];
                    if (!def) return null;
                    const qty = potionQuantities[potionId] ?? 0;
                    const activeRemaining = getActivePotionRemaining(def.effectType);
                    const rarityStyle = RARITY_STYLES[def.rarity];

                    return (
                      <div
                        key={potionId}
                        className="flex flex-col gap-3 rounded-lg border border-sky-500/35 bg-stone-950/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                            <span className="font-brand text-sky-300">{def.name}</span>
                            <span className="font-brand rounded bg-stone-800 px-2 py-0.5 text-xs text-amber-300 tabular-nums">
                              x{qty}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${rarityStyle.cls}`}>
                              {rarityStyle.label}
                            </span>
                            <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] text-stone-300 tabular-nums">
                              المدة: {formatSeconds(def.durationSeconds)}
                            </span>
                            {activeRemaining > 0 && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                                <Timer className="h-3 w-3" />
                                نشط ({formatSeconds(activeRemaining)})
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-stone-300">{def.arabicTitle}</div>
                          <p className="text-xs text-stone-400">{def.description}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onUsePotion(potionId)}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-stone-950 whitespace-nowrap hover:bg-sky-400"
                        >
                          <FlaskConical className="h-4 w-4" />
                          <span>استخدام الجرعة</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Resources & Currencies Section (Stacked Materials) */}
          {showSection('resources') && (
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-stone-200">
                <Gem className="h-4 w-4 text-emerald-400" />
                <span>الموارد والعملات والمقتنيات</span>
              </h3>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-stone-700 bg-stone-950/75 p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="font-brand text-amber-400">FREE COINS</span>
                    <span className="font-brand text-amber-300 tabular-nums">
                      x{coins.toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    العملة الرسمية للشراء والترقية في متجر RAW SHOP.
                  </p>
                </div>

                <div className="rounded-lg border border-stone-700 bg-stone-950/75 p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="font-brand text-yellow-300">ROYAL CROWNS</span>
                    <span className="font-brand text-yellow-200 tabular-nums">x{crowns}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    تيجان ملكية نادرة تُستبدل بسيف 150 ضرر (2 CROWNS).
                  </p>
                </div>

                {ownedResourceIds.map((resId) => {
                  const def = RESOURCE_CATALOG[resId];
                  if (!def) return null;
                  const qty = resourceQuantities[resId] ?? 0;
                  const rarityStyle = RARITY_STYLES[def.rarity];
                  return (
                    <div
                      key={resId}
                      className="rounded-lg border border-emerald-500/35 bg-stone-950/75 p-3"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="font-brand text-emerald-300">{def.name}</span>
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] ${rarityStyle.cls}`}>
                            {rarityStyle.label}
                          </span>
                        </div>
                        <span className="font-brand text-emerald-200 tabular-nums">x{qty}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-stone-300">
                        {def.arabicTitle}
                      </div>
                      <p className="mt-1 text-[11px] text-stone-400">{def.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Owned Hoodies Section */}
          {showSection('hoodies') && (
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-stone-200">
                <Shirt className="h-4 w-4 text-amber-400" />
                <span>الهوديز المملوكة ({ownedHoodies.length})</span>
              </h3>

              {ownedHoodies.length === 0 ? (
                <div className="rounded-lg border border-stone-800 bg-stone-950/60 p-5 text-center">
                  <Shirt className="mx-auto h-8 w-8 text-stone-600" />
                  <p className="mt-2.5 text-sm font-semibold text-stone-200">
                    لا تمتلك أي هودي بعد
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    استكشف أزقة دمشق القديمة واتبع مؤشر البوصلة للعثور على صندوق RAW المخفي، ثم ادخل غرفة الحارس السرية.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {ownedHoodies.map((record) => {
                    const item = HOODIE_CATALOG[record.hoodieId];
                    if (!item) return null;
                    const isEquipped = equippedHoodieId === item.id;
                    const isRare = item.tier !== 'basic';

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${
                          isRare
                            ? 'border-purple-500/45 bg-purple-950/25'
                            : 'border-stone-700 bg-stone-950/75'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <span
                              className={`font-brand tracking-wider ${
                                isRare ? 'text-purple-300' : 'text-amber-400'
                              }`}
                            >
                              {item.name}
                            </span>
                            <span className="text-stone-500">·</span>
                            <span className="text-stone-200">{item.arabicTitle}</span>
                          </div>

                          <p className="text-xs leading-relaxed text-stone-400">
                            {item.description}
                          </p>

                          {item.specialAbility ? (
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                قدرة خاصة: {item.specialAbility.arabicName} ({item.specialAbility.name})
                              </span>
                            </div>
                          ) : (
                            <div className="text-[11px] text-stone-500">
                              بدون قدرات قتالية خاصة
                            </div>
                          )}

                          <p className="text-[11px] text-stone-500">
                            المصدر: {record.source}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleEquip(item.id)}
                          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                            isEquipped
                              ? isRare
                                ? 'border border-purple-400/60 bg-purple-500/25 text-purple-200 hover:bg-purple-500/35'
                                : 'border border-amber-500/60 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                              : isRare
                                ? 'bg-purple-600 text-white hover:bg-purple-500'
                                : 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                          }`}
                        >
                          {isEquipped && <Check className="h-4 w-4" />}
                          <span>{isEquipped ? 'مُرتدى (خلع)' : 'ارتداء الهودي'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 pt-4">
          <button
            type="button"
            onClick={() => {
              onResetSession();
              onClose();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-700 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>إعادة ضبط التقدم</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-stone-100 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-white"
          >
            متابعة اللعب
          </button>
        </div>
      </div>
    </div>
  );
};
