import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Flame,
  FlaskConical,
  Footprints,
  Heart,
  Lock,
  PackageOpen,
  RotateCw,
  Shield,
  Shirt,
  Skull,
  Smartphone,
  Sparkles,
  Store,
  Swords,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { GameStateSnapshot } from '../game/types';

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

interface GameHudProps {
  state: GameStateSnapshot;
  inventoryOpen: boolean;
  shopOpen: boolean;
  skillTreeOpen: boolean;
  onToggleInventory: () => void;
  onToggleSkillTree: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
  onInteractChest: () => void;
  onCollectCrown: () => void;
  onCollectTitanDrop: () => void;
  onDismissUnlock: () => void;
  onToggleTouchOverride: () => void;
  onAttack: () => void;
  onLegKick: () => void;
  onDodge: () => void;
  onShadowDash: () => void;
  onBlockChange: (active: boolean) => void;
  onSpecial: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  inventoryOpen,
  shopOpen,
  skillTreeOpen,
  onToggleInventory,
  onToggleSkillTree,
  onOpenShop,
  onToggleMute,
  onInteractChest,
  onCollectCrown,
  onCollectTitanDrop,
  onDismissUnlock,
  onToggleTouchOverride,
  onAttack,
  onLegKick,
  onDodge,
  onShadowDash,
  onBlockChange,
  onSpecial,
}) => {
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const healthPct = Math.max(0, Math.min(100, (state.health / state.maxHealth) * 100));
  const staminaPct = Math.max(0, Math.min(100, (state.stamina / state.maxStamina) * 100));
  const xpPct = Math.max(
    0,
    Math.min(100, (state.xp / Math.max(1, state.xpToNextLevel)) * 100),
  );
  const guardianPct = Math.max(
    0,
    Math.min(100, (state.guardian.health / Math.max(1, state.guardian.maxHealth)) * 100),
  );
  const respawnPct =
    state.guardian.defeated && state.guardian.respawnTotal > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((state.guardian.respawnTotal - state.guardian.respawnRemaining) /
              state.guardian.respawnTotal) *
              100,
          ),
        )
      : 0;
  const bearingDeg = (state.bearingToChest * 180) / Math.PI;

  const objectiveLabel = !state.chestOpened
    ? 'مؤشر صندوق RAW'
    : !state.guardian.defeated
      ? 'غرفة الحارس السرية'
      : 'عودة الحارس السرية';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5"
      dir="rtl"
    >
      {/* Floating Guardian Damage Numbers Overlay */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" dir="ltr">
        {state.damageNumbers.map((dn) => {
          const opacity = Math.max(0, 1 - Math.pow(dn.progress, 1.85));
          const popScale =
            dn.progress < 0.16 ? 0.8 + (dn.progress / 0.16) * 0.35 : 1.15 - dn.progress * 0.2;

          let styleClasses =
            'text-xl sm:text-2xl text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]';
          let tag: string | null = null;

          if (dn.style === 'titan') {
            styleClasses =
              'text-3xl sm:text-4xl text-cyan-300 drop-shadow-[0_2px_12px_rgba(34,211,238,0.95)]';
            tag = 'TITAN 500!';
          } else if (dn.style === 'blocked') {
            styleClasses =
              'text-lg sm:text-xl text-stone-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]';
            tag = 'GUARDED';
          } else if (dn.style === 'crit') {
            styleClasses =
              'text-2xl sm:text-3xl text-amber-300 drop-shadow-[0_2px_10px_rgba(245,158,11,0.95)]';
            tag = 'CRIT!';
          } else if (dn.style === 'sword') {
            styleClasses =
              'text-xl sm:text-2xl text-sky-300 drop-shadow-[0_2px_8px_rgba(56,189,248,0.85)]';
            tag = 'SWORD';
          } else if (dn.style === 'kick') {
            styleClasses =
              'text-2xl sm:text-3xl text-emerald-300 drop-shadow-[0_2px_8px_rgba(52,211,153,0.9)]';
            tag = 'KICK';
          }

          return (
            <div
              key={dn.id}
              className="pointer-events-none absolute flex flex-col items-center select-none"
              style={{
                left: `${dn.screenX}%`,
                top: `${dn.screenY}%`,
                opacity,
                transform: `translate(-50%, -50%) scale(${popScale.toFixed(2)})`,
              }}
            >
              {tag && (
                <span className="font-brand text-[10px] font-extrabold tracking-widest text-white/90">
                  {tag}
                </span>
              )}
              <span className={`font-brand font-black tabular-nums leading-none ${styleClasses}`}>
                {dn.style === 'blocked' ? `${dn.amount}` : `-${dn.amount}`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Cinematic Entrance Letterbox Bars */}
      {state.cinematicActive && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-10 bg-black/85 transition-all duration-300" />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-12 bg-black/85 transition-all duration-300" />
        </>
      )}

      {/* Top HUD Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Right (RTL Start): Brand, Level/XP, Health, Stamina & FREE COINS */}
        <div className="pointer-events-auto rounded-xl border border-stone-700/80 bg-stone-950/85 px-4 py-3 shadow-lg">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h1 className="font-brand text-xl font-extrabold tracking-wider text-amber-400">
                RAW HOODIE
              </h1>
              <span className="text-xs text-stone-500">·</span>
              <span className="text-xs font-semibold text-stone-300">{state.zoneName}</span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="font-brand rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold tracking-wider text-sky-300 tabular-nums">
                LVL {state.level}
              </span>
              <div className="flex items-center gap-1 text-xs font-bold text-amber-400 tabular-nums">
                <Coins className="h-3.5 w-3.5" />
                <span>{state.coins.toLocaleString()}</span>
              </div>
              <div
                className="flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/10 px-1.5 py-0.5 text-xs font-bold text-amber-300 tabular-nums"
                title="التيجان النادرة (CROWNS)"
              >
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                <span>{state.crowns}</span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2.5">
            <Heart className="h-4 w-4 shrink-0 text-rose-500" />
            <div className="h-2.5 w-36 overflow-hidden rounded-sm bg-stone-800 sm:w-44">
              <div
                className="h-full bg-rose-600 transition-all duration-150"
                style={{ width: `${healthPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-stone-200 tabular-nums">
              {state.health}/{state.maxHealth}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2.5">
            <span className="w-4 text-center text-[10px] font-bold text-amber-400">طاقة</span>
            <div className="h-1.5 w-36 overflow-hidden rounded-sm bg-stone-800 sm:w-44">
              <div
                className={`h-full transition-colors ${
                  state.isSprinting ? 'bg-amber-300' : 'bg-amber-500'
                }`}
                style={{ width: `${staminaPct}%` }}
              />
            </div>
            <span className="text-[11px] text-stone-400 tabular-nums">
              {state.isSprinting ? `${state.stamina}% · ركض` : `${state.stamina}%`}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2.5">
            <span className="font-brand w-4 text-center text-[10px] font-bold text-sky-400">
              XP
            </span>
            <div className="h-1.5 w-36 overflow-hidden rounded-sm bg-stone-800 sm:w-44">
              <div
                className="h-full bg-sky-400 transition-all duration-200"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="text-[11px] text-sky-300 tabular-nums">
              {state.xp}/{state.xpToNextLevel}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-800/90 pt-1.5 text-[11px] text-stone-300 tabular-nums">
            <Swords className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-semibold">{state.equippedSwordName}</span>
            <span className="text-stone-600">·</span>
            <span className="font-bold text-rose-300">ضرر {state.swordDamage}</span>
            {state.equippedArmorId && state.armorDefensePercent > 0 && (
              <>
                <span className="text-stone-600">·</span>
                <span className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-950/60 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                  <Shield className="h-3 w-3" />
                  RAW ARMOR -{state.armorDefensePercent}%
                </span>
              </>
            )}
          </div>

          {(state.activePotions.xpDoubleRemaining > 0 ||
            state.activePotions.moneyDoubleRemaining > 0 ||
            state.activePotions.damageDoubleRemaining > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-stone-800/80 pt-1.5 text-[10px] font-bold tabular-nums">
              {state.activePotions.xpDoubleRemaining > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-sky-500/50 bg-sky-950/70 px-2 py-0.5 text-sky-300">
                  <Timer className="h-3 w-3" />
                  2x XP {formatCountdown(state.activePotions.xpDoubleRemaining)}
                </span>
              )}
              {state.activePotions.moneyDoubleRemaining > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-950/70 px-2 py-0.5 text-amber-300">
                  <Timer className="h-3 w-3" />
                  2x COINS {formatCountdown(state.activePotions.moneyDoubleRemaining)}
                </span>
              )}
              {state.activePotions.damageDoubleRemaining > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-950/70 px-2 py-0.5 text-rose-300">
                  <FlaskConical className="h-3 w-3" />
                  2x DMG {formatCountdown(state.activePotions.damageDoubleRemaining)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Objective Compass + Boss Health / Respawn Bar */}
        <div className="mx-auto flex flex-col items-center gap-2.5">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-stone-700/80 bg-stone-950/85 px-4 py-2 shadow-lg">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-amber-500/40 bg-stone-900">
              {state.guardian.defeated && state.inSecretRoom ? (
                <RotateCw className="h-4 w-4 text-purple-400" />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center"
                  style={{ transform: `rotate(${bearingDeg}deg)` }}
                  aria-hidden="true"
                >
                  <div
                    className={`h-0 w-0 border-x-[5px] border-b-[12px] border-x-transparent ${
                      state.chestOpened ? 'border-b-purple-400' : 'border-b-amber-400'
                    }`}
                  />
                </div>
              )}
            </div>
            <div>
              <div className="text-xs font-bold text-stone-100">{objectiveLabel}</div>
              <div className="text-[11px] text-stone-400 tabular-nums">
                {state.guardian.defeated && state.inSecretRoom
                  ? `يعود خلال ${state.guardian.respawnRemaining.toFixed(1)}ث`
                  : `المسافة: ${state.distanceToChest} متر`}
              </div>
            </div>
          </div>

          {/* THE FIRST GUARDIAN Boss Health Bar & Respawn Status */}
          {state.guardian.visible && (
            <div className="pointer-events-auto w-72 rounded-xl border border-purple-500/50 bg-stone-950/90 px-4 py-2.5 shadow-xl sm:w-96">
              {state.guardian.objectiveBanner && !state.guardian.defeated && (
                <div className="font-brand mb-1.5 text-center text-xs font-bold tracking-wider text-purple-300">
                  {state.guardian.objectiveBanner}
                </div>
              )}
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-brand flex items-center gap-1.5 tracking-wider text-purple-200">
                  <Skull className="h-3.5 w-3.5 text-purple-400" />
                  <span>{state.guardian.name}</span>
                  {state.guardian.transformed && !state.guardian.defeated && (
                    <span className="rounded border border-rose-500/60 bg-rose-950/80 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
                      TRANSFORMED
                    </span>
                  )}
                </span>
                <span className="text-stone-300 tabular-nums">
                  {state.guardian.defeated
                    ? `يعود خلال ${state.guardian.respawnRemaining.toFixed(1)}ث`
                    : `${state.guardian.health} / ${state.guardian.maxHealth}`}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-sm bg-stone-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    state.guardian.defeated
                      ? 'bg-amber-500/80'
                      : state.guardian.transformed
                        ? 'bg-rose-600'
                        : 'bg-purple-600'
                  }`}
                  style={{
                    width: `${state.guardian.defeated ? respawnPct : guardianPct}%`,
                  }}
                />
              </div>

              {state.guardian.attackTelegraph && !state.guardian.defeated && (
                <div className="mt-1.5 rounded border border-rose-500/50 bg-rose-950/75 px-2.5 py-1 text-center text-[11px] font-extrabold text-rose-200">
                  {state.guardian.attackTelegraph}
                </div>
              )}

              {state.inSecretRoom && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-400 tabular-nums">
                  <span>
                    أتباع الظل: {state.minions.activeCount}/{state.minions.maxCount}
                  </span>
                  {state.minions.recentCoinReward && (
                    <span className="font-bold text-amber-300">
                      {state.minions.recentCoinReward.label}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Non-blocking Repeat Defeat Reward Banner (Guaranteed vs Random Bonus) */}
          {state.rewardNotification && state.rewardNotification.isRepeatDefeat && (
            <div
              className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-500/70 bg-stone-950/95 px-4 py-2.5 shadow-2xl"
              role="status"
            >
              <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="font-brand tracking-wider text-white">
                  {state.rewardNotification.title}
                </span>
                <span className="font-brand rounded bg-sky-500/20 px-2 py-0.5 text-sky-300 tabular-nums">
                  +{state.rewardNotification.xpAwarded} XP
                </span>
                <span className="font-brand rounded bg-amber-500/20 px-2 py-0.5 text-amber-300 tabular-nums">
                  +{state.rewardNotification.guaranteedCoins} FREE COINS (مضمون)
                </span>
                {state.rewardNotification.bonusCoins > 0 && (
                  <span className="font-brand rounded bg-yellow-400/25 px-2 py-0.5 text-yellow-200 tabular-nums">
                    +{state.rewardNotification.bonusCoins.toLocaleString()} BONUS COINS!
                  </span>
                )}
                {state.rewardNotification.droppedSpecialSword && (
                  <span className="font-brand rounded bg-purple-500/30 px-2 py-0.5 text-purple-200">
                    +{state.rewardNotification.droppedSpecialSword.name} (60 DMG)
                  </span>
                )}
                {state.rewardNotification.droppedTitanSword && (
                  <span className="font-brand rounded bg-cyan-500/30 px-2 py-0.5 text-cyan-200">
                    +{state.rewardNotification.droppedTitanSword.name} (500 DMG)
                  </span>
                )}
                {state.rewardNotification.droppedCrown && (
                  <span className="font-brand rounded bg-amber-400/30 px-2 py-0.5 text-amber-200">
                    +RARE CROWN DROPPED!
                  </span>
                )}
                {state.rewardNotification.droppedResourceLabel && (
                  <span className="font-brand rounded bg-stone-800 px-2 py-0.5 text-stone-200">
                    +{state.rewardNotification.droppedResourceLabel}
                  </span>
                )}
                {state.rewardNotification.leveledUp && (
                  <span className="font-brand rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300 tabular-nums">
                    LEVEL UP! LVL {state.rewardNotification.newLevel}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onDismissUnlock}
                className="mr-1 rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
                aria-label="إغلاق إشعار المكافأة"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Top-Left (RTL End): Skills, Inventory, Touch Mode & Mute */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSkillTree}
            className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold shadow-lg ${
              skillTreeOpen
                ? 'border-purple-400 bg-purple-900/80 text-white'
                : 'border-stone-700/80 bg-stone-950/85 text-stone-100 hover:border-purple-400/70 hover:text-purple-200'
            }`}
          >
            <Zap className="h-4 w-4 text-purple-400" />
            <span className="whitespace-nowrap">
              المهارات ({state.skills.filter((s) => s.unlocked).length}/{state.skills.length})
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleInventory}
            className="flex h-11 items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-950/85 px-3.5 text-xs font-bold text-stone-100 shadow-lg hover:border-amber-500/60 hover:text-amber-300"
          >
            <Shirt className="h-4 w-4 text-amber-400" />
            <span className="whitespace-nowrap">
              المخزون ({state.ownedHoodies.length})
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTouchOverride}
            title="تبديل أزرار التحكم باللمس"
            className={`flex h-11 w-11 items-center justify-center rounded-xl border shadow-lg ${
              state.isTouchDevice
                ? 'border-amber-500/70 bg-amber-600/20 text-amber-300'
                : 'border-stone-700/80 bg-stone-950/85 text-stone-300 hover:text-white'
            }`}
            aria-label="تبديل أزرار اللمس"
          >
            <Smartphone className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-700/80 bg-stone-950/85 text-stone-300 shadow-lg hover:text-white"
            aria-label={state.muted ? 'تفعيل الصوت' : 'كتم الصوت'}
          >
            {state.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Center Interactive Prompts, Drop Banner, Cinematic Banner & Unlock Cards */}
      <div className="flex flex-col items-center justify-center gap-4">
        {state.skillUnlockBanner && (
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-purple-400 bg-stone-950/95 px-5 py-2.5 text-center shadow-2xl"
          >
            <Zap className="h-5 w-5 text-purple-400" />
            <span className="font-brand text-sm font-extrabold tracking-wider text-purple-200 sm:text-base">
              {state.skillUnlockBanner}
            </span>
            <button
              type="button"
              onClick={onDismissUnlock}
              className="rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
              aria-label="إغلاق إشعار المهارة"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {state.dropBanner && (
          <div
            role="status"
            className="pointer-events-none flex items-center gap-2.5 rounded-xl border border-amber-400 bg-stone-950/95 px-6 py-2.5 text-center shadow-2xl"
          >
            <Crown className="h-5 w-5 text-amber-400" />
            <span className="font-brand text-base font-extrabold tracking-widest text-amber-300 sm:text-lg">
              {state.dropBanner}
            </span>
          </div>
        )}

        {state.cinematicBanner && (
          <div
            role="status"
            className="pointer-events-none rounded-xl border border-purple-500/80 bg-stone-950/90 px-7 py-3.5 text-center shadow-2xl"
          >
            <div className="text-[11px] font-bold tracking-widest text-purple-300">
              المعركة الحاسمة
            </div>
            <div className="font-brand mt-1 text-2xl font-extrabold tracking-widest text-white sm:text-3xl">
              {state.cinematicBanner}
            </div>
          </div>
        )}

        {state.rewardNotification && !state.rewardNotification.isRepeatDefeat && (
          <div
            className="pointer-events-auto w-full max-w-md rounded-xl border border-purple-500/80 bg-stone-950/95 p-5 text-center shadow-2xl"
            role="status"
          >
            <div className="text-xs font-bold text-purple-400">مكافأة النصر</div>
            <h2 className="font-brand mt-1 text-xl font-extrabold tracking-wider text-white">
              {state.rewardNotification.title}
            </h2>

            {state.rewardNotification.hoodie && (
              <>
                <p className="mt-2 text-sm font-bold text-purple-300">
                  تم فتح الهودي الثاني:{' '}
                  <span className="font-brand tracking-wider">
                    {state.rewardNotification.hoodie.name}
                  </span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-300">
                  {state.rewardNotification.hoodie.description}
                </p>
              </>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 tabular-nums">
                <Zap className="h-4 w-4" />
                <span className="font-brand">+{state.rewardNotification.xpAwarded} XP</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 tabular-nums">
                <Coins className="h-4 w-4" />
                <span className="font-brand">
                  +{state.rewardNotification.guaranteedCoins} FREE COINS (مضمون)
                </span>
              </div>
              {state.rewardNotification.bonusCoins > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-400/60 bg-yellow-500/20 px-3 py-1.5 text-xs font-bold text-yellow-200 tabular-nums">
                  <Coins className="h-4 w-4" />
                  <span className="font-brand">
                    +{state.rewardNotification.bonusCoins.toLocaleString()} BONUS!
                  </span>
                </div>
              )}
              {state.rewardNotification.droppedSpecialSword && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/70 bg-purple-500/25 px-3 py-1.5 text-xs font-bold text-purple-200">
                  <Swords className="h-4 w-4" />
                  <span className="font-brand">
                    {state.rewardNotification.droppedSpecialSword.name} (60 DMG)
                  </span>
                </div>
              )}
              {state.rewardNotification.droppedTitanSword && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/80 bg-cyan-500/25 px-3 py-1.5 text-xs font-bold text-cyan-200">
                  <Flame className="h-4 w-4" />
                  <span className="font-brand">
                    {state.rewardNotification.droppedTitanSword.name} (500 DMG!)
                  </span>
                </div>
              )}
              {state.rewardNotification.droppedCrown && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-200">
                  <Crown className="h-4 w-4" />
                  <span className="font-brand">RARE CROWN DROPPED!</span>
                </div>
              )}
              {state.rewardNotification.droppedResourceLabel && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-600 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200">
                  <span className="font-brand">
                    +{state.rewardNotification.droppedResourceLabel}
                  </span>
                </div>
              )}
              {state.rewardNotification.leveledUp && (
                <div className="font-brand inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 tabular-nums">
                  LEVEL UP · LVL {state.rewardNotification.newLevel}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onDismissUnlock}
                className="rounded-lg bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500"
              >
                متابعة اللعب
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismissUnlock();
                  onToggleInventory();
                }}
                className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 hover:bg-stone-700"
              >
                عرض المخزون
              </button>
            </div>
          </div>
        )}

        {state.justUnlockedHoodie && !state.rewardNotification && (
          <div
            className="pointer-events-auto w-full max-w-md rounded-xl border border-amber-500/70 bg-stone-950/95 p-5 text-center shadow-2xl"
            role="status"
          >
            <div className="text-xs font-bold text-amber-400">اكتشاف جديد</div>
            <h2 className="mt-1 text-xl font-extrabold text-white">
              حصلت على أول هودي:{' '}
              <span className="font-brand text-amber-400">{state.justUnlockedHoodie.name}</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              {state.justUnlockedHoodie.description}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onDismissUnlock}
                className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                متابعة الاستكشاف
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismissUnlock();
                  onToggleInventory();
                }}
                className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 hover:bg-stone-700"
              >
                عرض المخزون
              </button>
            </div>
          </div>
        )}

        {state.nearTitanDrop &&
          !inventoryOpen &&
          !shopOpen &&
          !skillTreeOpen &&
          !state.isTouchDevice &&
          !state.cinematicActive && (
            <button
              type="button"
              onClick={onCollectTitanDrop}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-cyan-400 bg-stone-950/95 px-5 py-3 text-sm font-bold text-cyan-200 shadow-xl hover:bg-cyan-500 hover:text-stone-950"
            >
              <Flame className="h-5 w-5" />
              <span>اضغط [E] أو انقر لالتقاط RAW TITAN SWORD (500 DMG)</span>
            </button>
          )}

        {state.nearCrownDrop &&
          !inventoryOpen &&
          !shopOpen &&
          !skillTreeOpen &&
          !state.isTouchDevice &&
          !state.cinematicActive && (
            <button
              type="button"
              onClick={onCollectCrown}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-amber-400 bg-stone-950/95 px-5 py-3 text-sm font-bold text-amber-300 shadow-xl hover:bg-amber-500 hover:text-stone-950"
            >
              <Crown className="h-5 w-5" />
              <span>اضغط [E] أو انقر لالتقاط التاج الملكي (CROWN)</span>
            </button>
          )}

        {state.nearChest &&
          !state.chestOpened &&
          !inventoryOpen &&
          !shopOpen &&
          !skillTreeOpen &&
          !state.isTouchDevice &&
          !state.cinematicActive && (
            <button
              type="button"
              onClick={onInteractChest}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-amber-400 bg-stone-950/90 px-5 py-3 text-sm font-bold text-amber-300 shadow-xl hover:bg-amber-500 hover:text-stone-950"
            >
              <PackageOpen className="h-5 w-5" />
              <span>اضغط [E] أو انقر لفتح صندوق RAW</span>
            </button>
          )}

        {state.nearShop &&
          !inventoryOpen &&
          !shopOpen &&
          !skillTreeOpen &&
          !state.isTouchDevice &&
          !state.cinematicActive && (
            <button
              type="button"
              onClick={onOpenShop}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-amber-400 bg-stone-950/90 px-5 py-3 text-sm font-bold text-amber-300 shadow-xl hover:bg-amber-500 hover:text-stone-950"
            >
              <Store className="h-5 w-5" />
              <span>اضغط [E] أو انقر لدخول متجر RAW SHOP</span>
            </button>
          )}
      </div>

      {/* Bottom Desktop Combat & Controls Dock */}
      {!state.isTouchDevice && !state.cinematicActive ? (
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => setControlsCollapsed((c) => !c)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-stone-700/80 bg-stone-950/85 px-3 py-1 text-[11px] font-semibold text-stone-300 hover:text-white"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>إظهار أزرار القتال والتحكم</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>إخفاء التحكم</span>
              </>
            )}
          </button>

          {!controlsCollapsed && (
            <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-950/85 px-4 py-2.5 shadow-lg">
              {/* Clickable Combat Action Strip */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onAttack}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-800/70 whitespace-nowrap"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>هجوم [J]</span>
                </button>

                <button
                  type="button"
                  onClick={onLegKick}
                  disabled={state.kickCooldownRemaining > 0}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums whitespace-nowrap ${
                    state.kickCooldownRemaining > 0
                      ? 'cursor-not-allowed border-emerald-900/50 bg-emerald-950/40 text-emerald-300/60'
                      : 'border-emerald-400/70 bg-emerald-700/80 text-white hover:bg-emerald-600'
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5" />
                  <span>
                    {state.kickCooldownRemaining > 0
                      ? `ركلة (${state.kickCooldownRemaining}ث)`
                      : 'ركلة [K] · LEG KICK'}
                  </span>
                </button>

                <button
                  type="button"
                  onMouseDown={() => onBlockChange(true)}
                  onMouseUp={() => onBlockChange(false)}
                  onMouseLeave={() => onBlockChange(false)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                    state.isBlocking
                      ? 'border-amber-400 bg-amber-500 text-stone-950'
                      : 'border-stone-600 bg-stone-900 text-stone-200 hover:border-amber-500/50'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>دفاع [C]</span>
                </button>

                <button
                  type="button"
                  onClick={onDodge}
                  className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-900/60 whitespace-nowrap"
                >
                  <Wind className="h-3.5 w-3.5" />
                  <span>مراوغة [Q]</span>
                </button>

                <button
                  type="button"
                  onClick={onShadowDash}
                  disabled={!state.shadowDash.unlocked || state.shadowDash.cooldownRemaining > 0}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums whitespace-nowrap ${
                    !state.shadowDash.unlocked
                      ? 'cursor-not-allowed border-stone-800 bg-stone-900/60 text-stone-500'
                      : state.shadowDash.cooldownRemaining > 0
                        ? 'cursor-not-allowed border-purple-900/60 bg-purple-950/45 text-purple-300/75'
                        : 'border-purple-400 bg-indigo-700 text-white hover:bg-indigo-600'
                  }`}
                >
                  {state.shadowDash.unlocked ? (
                    <Zap className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>
                    {!state.shadowDash.unlocked
                      ? `SHADOW DASH (LVL ${state.shadowDash.unlockLevel})`
                      : state.shadowDash.cooldownRemaining > 0
                        ? `SHADOW DASH (${state.shadowDash.cooldownRemaining}ث)`
                        : 'SHADOW DASH [R]'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onSpecial}
                  disabled={!state.hasSpecialAbility || state.specialCooldownRemaining > 0}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums whitespace-nowrap ${
                    !state.hasSpecialAbility
                      ? 'cursor-not-allowed border-stone-800 bg-stone-900/50 text-stone-500'
                      : state.specialCooldownRemaining > 0
                        ? 'border-purple-800/50 bg-purple-950/40 text-purple-300'
                        : 'border-purple-400 bg-purple-700 text-white hover:bg-purple-600'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {!state.hasSpecialAbility
                      ? 'قدرة خاصة (مقفلة)'
                      : state.specialCooldownRemaining > 0
                        ? `موجة الظل (${state.specialCooldownRemaining}ث)`
                        : 'موجة الظل [X]'}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-stone-400">
                <span>
                  <strong className="text-amber-400">WASD</strong> حركة
                </span>
                <span className="text-stone-600">·</span>
                <span>
                  <strong className="text-amber-400">Shift</strong> ركض سريع
                </span>
                <span className="text-stone-600">·</span>
                <span>
                  <strong className="text-amber-400">Space</strong> قفز
                </span>
                <span className="text-stone-600">·</span>
                <span>
                  <strong className="text-amber-400">الماوس / السحب</strong> كاميرا
                </span>
                <span className="text-stone-600">·</span>
                <span>
                  <strong className="text-amber-400">E</strong> تفاعل
                </span>
                <span className="text-stone-600">·</span>
                <span>
                  <strong className="text-amber-400">I</strong> المخزون
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="h-4" />
      )}
    </div>
  );
};
