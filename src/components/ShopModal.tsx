import React, { useState } from 'react';
import {
  Check,
  Coins,
  Flame,
  FlaskConical,
  Heart,
  Lock,
  Shield,
  ShieldAlert,
  Store,
  Swords,
  X,
} from 'lucide-react';
import {
  ARMOR_CATALOG,
  DESTROYER_SWORD_STAGES,
  POTION_CATALOG,
  SHOP_HEALTH_RESTORE,
  SWORD_UPGRADES,
} from '../game/data/hoodies';
import { OwnedArmorRecord, ShopNotice } from '../game/types';

interface ShopModalProps {
  open: boolean;
  coins: number;
  health: number;
  maxHealth: number;
  swordLevel: number;
  destroyerSwordLevel: number;
  equippedSwordName: string;
  swordDamage: number;
  ownedArmors: OwnedArmorRecord[];
  potionQuantities: Record<string, number>;
  shopNotice: ShopNotice | null;
  onClose: () => void;
  onBuyHealthRestore: () => boolean;
  onBuyNextSwordUpgrade: () => boolean;
  onBuyOrUpgradeDestroyer: () => boolean;
  onBuyArmor: (armorId: string) => boolean;
  onBuyPotion: (potionId: string) => boolean;
  onClearNotice: () => void;
}

type ShopTab = 'all' | 'weapons' | 'gear_potions';

interface PendingConfirm {
  title: string;
  price: number;
  summary: string;
  onConfirm: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  coins,
  health,
  maxHealth,
  swordLevel,
  destroyerSwordLevel,
  equippedSwordName,
  swordDamage,
  ownedArmors,
  potionQuantities,
  shopNotice,
  onClose,
  onBuyHealthRestore,
  onBuyNextSwordUpgrade,
  onBuyOrUpgradeDestroyer,
  onBuyArmor,
  onBuyPotion,
  onClearNotice,
}) => {
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ShopTab>('all');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  if (!open) return null;

  const isFullHealth = health >= maxHealth;
  const canAffordHealth = coins >= SHOP_HEALTH_RESTORE.price;
  const nextSwordStage = swordLevel < 3 ? SWORD_UPGRADES[swordLevel] : null;
  const canAffordNextSword = nextSwordStage ? coins >= nextSwordStage.price : false;
  const nextDestroyerStage =
    destroyerSwordLevel < 4 ? DESTROYER_SWORD_STAGES[destroyerSwordLevel] : null;
  const canAffordDestroyer = nextDestroyerStage ? coins >= nextDestroyerStage.price : false;

  const rawArmor = ARMOR_CATALOG.RAW_ARMOR;
  const ownsRawArmor = ownedArmors.some((a) => a.armorId === rawArmor.id);
  const canAffordArmor = coins >= rawArmor.price;

  const executeSafely = (fn: () => boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      fn();
    } finally {
      setBusy(false);
    }
  };

  const requestOrRunPurchase = (
    title: string,
    price: number,
    summary: string,
    canAfford: boolean,
    fn: () => boolean,
  ) => {
    if (!canAfford) {
      // Trigger authoritative engine purchase check so "NOT ENOUGH FREE COINS" notice shows cleanly
      executeSafely(fn);
      return;
    }
    if (price >= 2000) {
      setPendingConfirm({
        title,
        price,
        summary,
        onConfirm: () => {
          setPendingConfirm(null);
          executeSafely(fn);
        },
      });
      return;
    }
    executeSafely(fn);
  };

  const potionList = Object.values(POTION_CATALOG);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="متجر RAW SHOP"
    >
      <div className="relative w-full max-w-3xl rounded-xl border border-amber-600/40 bg-stone-900 p-4 text-stone-100 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-brand text-xl font-extrabold tracking-wider text-amber-400">
                  RAW SHOP
                </h2>
                <span className="text-stone-600">·</span>
                <span className="text-sm font-bold text-stone-200">متجر سوق دمشق</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-stone-400">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-400 tabular-nums">
                  <Coins className="h-3.5 w-3.5" />
                  <span>{coins.toLocaleString()} FREE COINS</span>
                </span>
                <span className="text-stone-600">·</span>
                <span className="tabular-nums">
                  السلاح المجهز:{' '}
                  <strong className="text-stone-200">
                    {equippedSwordName} ({swordDamage} DMG)
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPendingConfirm(null);
              onClearNotice();
              onClose();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white"
            aria-label="إغلاق المتجر"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-b border-stone-800 pb-3">
          {(
            [
              { id: 'all', label: 'جميع المعروضات' },
              { id: 'weapons', label: 'السيوف والترقيات' },
              { id: 'gear_potions', label: 'الدروع والجرعات والإكسير' },
            ] as Array<{ id: ShopTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Purchase Notice Banner */}
        {shopNotice && (
          <div
            role="status"
            className={`mt-3 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-bold ${
              shopNotice.isError
                ? 'border-rose-500/50 bg-rose-950/60 text-rose-200'
                : 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {shopNotice.isError ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{shopNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={onClearNotice}
              className="rounded p-1 text-stone-400 hover:text-white"
              aria-label="إغلاق التنبيه"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Shop Items */}
        <div className="mt-4 max-h-[54vh] space-y-4 overflow-y-auto pl-1">
          {/* RAW DESTROYER SWORD (10,000 + 4 Sequential Upgrades) */}
          {(tab === 'all' || tab === 'weapons') && (
            <div className="rounded-xl border border-rose-500/50 bg-stone-950/90 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Flame className="h-4 w-4 text-rose-400" />
                    <span className="font-brand text-sm font-extrabold tracking-wider text-rose-300">
                      RAW DESTROYER SWORD
                    </span>
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                      4 مستويات تطوير متسلسلة
                    </span>
                  </div>
                  <p className="text-xs text-stone-400">
                    سيف أوبسيديان قرمزي أسطوري بقوة تصل إلى <strong className="text-rose-300">480 ضرر</strong> واستعادة <strong className="text-emerald-300">+8 صحة/ضربة</strong> عند المستوى 4.
                  </p>
                </div>

                {nextDestroyerStage ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      requestOrRunPurchase(
                        nextDestroyerStage.name,
                        nextDestroyerStage.price,
                        `${nextDestroyerStage.arabicTitle} · ضرر ${nextDestroyerStage.damage}${
                          nextDestroyerStage.lifestealPerHit > 0
                            ? ` + استعادة +${nextDestroyerStage.lifestealPerHit} HP`
                            : ''
                        }`,
                        canAffordDestroyer,
                        onBuyOrUpgradeDestroyer,
                      )
                    }
                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                      canAffordDestroyer
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'border border-stone-700 bg-stone-800 text-stone-400 hover:border-rose-500/50'
                    }`}
                  >
                    <Flame className="h-4 w-4" />
                    <span>
                      {destroyerSwordLevel === 0
                        ? `شراء (${nextDestroyerStage.price.toLocaleString()})`
                        : `ترقية LVL ${nextDestroyerStage.level} (${nextDestroyerStage.price.toLocaleString()})`}
                    </span>
                  </button>
                ) : (
                  <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 whitespace-nowrap">
                    <Check className="h-4 w-4" />
                    <span>الحد الأقصى (LVL 4)</span>
                  </div>
                )}
              </div>

              <div className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {DESTROYER_SWORD_STAGES.map((stage) => {
                  const isOwned = destroyerSwordLevel >= stage.level;
                  const isCurrent = destroyerSwordLevel === stage.level;
                  const isNext = destroyerSwordLevel + 1 === stage.level;

                  return (
                    <div
                      key={stage.level}
                      className={`rounded-lg border p-2.5 transition-colors ${
                        isCurrent
                          ? 'border-rose-400 bg-rose-500/10'
                          : isOwned
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : isNext
                              ? 'border-stone-600 bg-stone-900'
                              : 'border-stone-800 bg-stone-900/50 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="font-brand text-stone-100">LVL {stage.level}</span>
                        {isOwned ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : isNext ? (
                          <Coins className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-stone-500" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-bold text-rose-300">{stage.damage} DMG</span>
                        <span className="font-brand font-bold text-amber-400">
                          {isOwned ? 'مُفعّل' : `${stage.price.toLocaleString()}`}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-stone-400">
                        {stage.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Standard UPGRADEABLE SWORD (3 Sequential Levels) */}
          {(tab === 'all' || tab === 'weapons') && (
            <div className="rounded-xl border border-amber-500/35 bg-stone-950/80 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Swords className="h-4 w-4 text-amber-400" />
                    <span className="font-brand text-sm font-extrabold tracking-wider text-amber-300">
                      UPGRADEABLE SWORD
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="text-xs font-bold text-stone-200">
                      سيف قابل للتطوير (3 مراحل)
                    </span>
                  </div>
                  <p className="text-xs text-stone-400">
                    سيف البداية القابل للتطوير عبر 3 مستويات متدرجة.
                  </p>
                </div>

                {nextSwordStage ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      requestOrRunPurchase(
                        nextSwordStage.name,
                        nextSwordStage.price,
                        `${nextSwordStage.arabicTitle} · ضرر ${nextSwordStage.damage}`,
                        canAffordNextSword,
                        onBuyNextSwordUpgrade,
                      )
                    }
                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                      canAffordNextSword
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        : 'border border-stone-700 bg-stone-800 text-stone-400 hover:border-amber-500/40'
                    }`}
                  >
                    <Swords className="h-4 w-4" />
                    <span>
                      {swordLevel === 0
                        ? `شراء المستوى 1 (${nextSwordStage.price.toLocaleString()})`
                        : `ترقية للمستوى ${nextSwordStage.level} (${nextSwordStage.price.toLocaleString()})`}
                    </span>
                  </button>
                ) : (
                  <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 whitespace-nowrap">
                    <Check className="h-4 w-4" />
                    <span>الحد الأقصى (المستوى 3)</span>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                {SWORD_UPGRADES.map((stage) => {
                  const isOwned = swordLevel >= stage.level;
                  const isCurrent = swordLevel === stage.level;
                  const isNext = swordLevel + 1 === stage.level;

                  return (
                    <div
                      key={stage.level}
                      className={`rounded-lg border p-3 transition-colors ${
                        isCurrent
                          ? 'border-amber-400 bg-amber-500/10'
                          : isOwned
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : isNext
                              ? 'border-stone-600 bg-stone-900'
                              : 'border-stone-800 bg-stone-900/50 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="font-brand text-stone-100">{stage.name}</span>
                        {isOwned ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : isNext ? (
                          <Coins className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-stone-500" />
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-stone-300">
                        {stage.arabicTitle}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-bold text-rose-300">الضرر: {stage.damage}</span>
                        <span className="font-brand font-bold text-amber-400">
                          {isOwned ? 'مملوك' : `${stage.price.toLocaleString()} COINS`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* RAW ARMOR */}
          {(tab === 'all' || tab === 'gear_potions') && (
            <div className="flex flex-col gap-4 rounded-xl border border-purple-500/45 bg-stone-950/85 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Shield className="h-4 w-4 text-purple-400" />
                  <span className="font-brand text-sm font-extrabold tracking-wider text-purple-300">
                    {rawArmor.name}
                  </span>
                  <span className="text-stone-600">·</span>
                  <span className="text-xs font-bold text-stone-200">{rawArmor.arabicTitle}</span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                    تقليص ضرر -{rawArmor.defensePercent}%
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-stone-400">{rawArmor.description}</p>
                <div className="text-xs font-brand font-bold text-amber-400 tabular-nums">
                  {rawArmor.price.toLocaleString()} FREE COINS
                </div>
              </div>

              {ownsRawArmor ? (
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                  <Check className="h-4 w-4" />
                  <span>مملوك في المخزون</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    requestOrRunPurchase(
                      rawArmor.name,
                      rawArmor.price,
                      `${rawArmor.arabicTitle} · تقليص الضرر الوارد بنسبة ${rawArmor.defensePercent}%`,
                      canAffordArmor,
                      () => onBuyArmor(rawArmor.id),
                    )
                  }
                  className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    canAffordArmor
                      ? 'bg-purple-600 text-white hover:bg-purple-500'
                      : 'border border-stone-700 bg-stone-800 text-stone-400 hover:border-purple-500/40'
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  <span>شراء ({rawArmor.price.toLocaleString()})</span>
                </button>
              )}
            </div>
          )}

          {/* Stackable Potions */}
          {(tab === 'all' || tab === 'gear_potions') && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-300">
                <FlaskConical className="h-4 w-4 text-sky-400" />
                <span>الجرعات القابلة للتكديس (تُستخدم من المخزون)</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {potionList.map((potion) => {
                  const canAfford = coins >= potion.price;
                  const ownedQty = potionQuantities[potion.id] ?? 0;
                  return (
                    <div
                      key={potion.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-sky-500/35 bg-stone-950/80 p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-brand text-xs font-extrabold text-sky-300">
                            {potion.name}
                          </span>
                          {ownedQty > 0 && (
                            <span className="font-brand rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                              x{ownedQty}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-stone-200">
                          {potion.arabicTitle}
                        </div>
                        <p className="text-[11px] leading-snug text-stone-400">
                          {potion.description}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="font-brand text-xs font-bold text-amber-400 tabular-nums">
                          {potion.price.toLocaleString()} FREE COINS
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => executeSafely(() => onBuyPotion(potion.id))}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                            canAfford
                              ? 'bg-sky-500 text-stone-950 hover:bg-sky-400'
                              : 'border border-stone-700 bg-stone-800 text-stone-400 hover:border-sky-500/40'
                          }`}
                        >
                          <FlaskConical className="h-3.5 w-3.5" />
                          <span>شراء ({potion.price.toLocaleString()})</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* FULL HEALTH RESTORE */}
          {(tab === 'all' || tab === 'gear_potions') && (
            <div className="flex flex-col gap-4 rounded-xl border border-rose-500/35 bg-stone-950/80 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-rose-400" />
                  <span className="font-brand text-sm font-extrabold tracking-wider text-rose-300">
                    {SHOP_HEALTH_RESTORE.name}
                  </span>
                  <span className="text-stone-600">·</span>
                  <span className="text-xs font-bold text-stone-200">
                    {SHOP_HEALTH_RESTORE.arabicTitle}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-stone-400">
                  {SHOP_HEALTH_RESTORE.description}
                </p>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span className="font-bold text-stone-300">
                    صحتك الآن: {health} / {maxHealth}
                  </span>
                  <span className="text-stone-600">·</span>
                  <span className="font-brand font-bold text-amber-400">
                    {SHOP_HEALTH_RESTORE.price} FREE COINS
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || isFullHealth}
                onClick={() => executeSafely(onBuyHealthRestore)}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  isFullHealth
                    ? 'cursor-not-allowed border border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
                    : canAffordHealth
                      ? 'bg-rose-600 text-white hover:bg-rose-500'
                      : 'border border-stone-700 bg-stone-800 text-stone-400 hover:border-rose-500/40'
                }`}
              >
                <Heart className="h-4 w-4" />
                <span>
                  {isFullHealth
                    ? 'الصحة ممتلئة'
                    : `شراء (${SHOP_HEALTH_RESTORE.price})`}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Expensive Purchase Confirmation Modal Step (>= 2,000 COINS) */}
        {pendingConfirm && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-xl border border-amber-500/60 bg-stone-900 p-5 shadow-2xl">
              <h3 className="text-base font-bold text-amber-300">تأكيد عملية الشراء</h3>
              <div className="mt-2 font-brand text-sm font-extrabold text-white">
                {pendingConfirm.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                {pendingConfirm.summary}
              </p>
              <div className="mt-3 rounded-lg border border-stone-800 bg-stone-950 p-3 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-stone-400">التكلفة:</span>
                  <span className="font-brand font-bold text-amber-400">
                    {pendingConfirm.price.toLocaleString()} FREE COINS
                  </span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-stone-400">الرصيد المتبقي بعد الشراء:</span>
                  <span className="font-brand font-bold text-emerald-300">
                    {(coins - pendingConfirm.price).toLocaleString()} FREE COINS
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-stone-700"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={pendingConfirm.onConfirm}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
                >
                  تأكيد الشراء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-5 flex items-center justify-between border-t border-stone-800 pt-4">
          <span className="text-[11px] text-stone-400">
            يتم حفظ جميع المشتريات والجرعات والترقيات تلقائياً في جهازك.
          </span>
          <button
            type="button"
            onClick={() => {
              setPendingConfirm(null);
              onClearNotice();
              onClose();
            }}
            className="rounded-lg bg-stone-100 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-white"
          >
            متابعة اللعب
          </button>
        </div>
      </div>
    </div>
  );
};
