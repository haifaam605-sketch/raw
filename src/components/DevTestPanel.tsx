import React, { useState } from 'react';
import { Crown, Flame, FlaskConical, Play, Skull, Sparkles, Swords, Users, X } from 'lucide-react';
import {
  GUARDIAN_REWARD_CONFIG,
  rollGuardianBonusDrops,
  SPECIAL_SWORD_CATALOG,
} from '../game/data/hoodies';
import type { RawHoodieGameEngine } from '../game/core/gameEngine';

interface DevTestPanelProps {
  open: boolean;
  engine: RawHoodieGameEngine | null;
  onClose: () => void;
}

interface StatisticalAuditResult {
  trials: number;
  guaranteedCoinsOk: boolean;
  bonusCoinsRate: string;
  specialSwordRate: string;
  titanSwordRate: string;
  crownDropRate: string;
}

export const DevTestPanel: React.FC<DevTestPanelProps> = ({ open, engine, onClose }) => {
  const [audit, setAudit] = useState<StatisticalAuditResult | null>(null);

  if (!open) return null;

  const runProbabilityAudit = () => {
    const trials = 10000;
    let guaranteedOk = true;
    let bonusCount = 0;
    let swordCount = 0;
    let titanCount = 0;
    let crownCount = 0;

    for (let i = 0; i < trials; i++) {
      const roll = rollGuardianBonusDrops(Math.random);
      if (roll.guaranteedCoins !== GUARDIAN_REWARD_CONFIG.coinsPerDefeat) {
        guaranteedOk = false;
      }
      if (roll.bonusCoins === GUARDIAN_REWARD_CONFIG.bonusCoinsAmount) bonusCount++;
      if (roll.droppedSpecialSword?.damage === 60) swordCount++;
      if (roll.droppedTitanSword?.damage === 500) titanCount++;
      if (roll.droppedCrown) crownCount++;
    }

    setAudit({
      trials,
      guaranteedCoinsOk: guaranteedOk,
      bonusCoinsRate: ((bonusCount / trials) * 100).toFixed(2),
      specialSwordRate: ((swordCount / trials) * 100).toFixed(2),
      titanSwordRate: ((titanCount / trials) * 100).toFixed(2),
      crownDropRate: ((crownCount / trials) * 100).toFixed(2),
    });
  };

  return (
    <div
      className="fixed bottom-4 left-4 z-50 w-84 max-w-[calc(100vw-2rem)] rounded-2xl border border-amber-500/45 bg-stone-950/95 p-4 text-xs text-stone-200 shadow-2xl"
      dir="ltr"
    >
      <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-amber-400" />
          <span className="font-brand font-bold tracking-wider text-amber-300">
            DEV TEST MODE
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-stone-900 p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
          aria-label="Close Dev Test Mode"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-stone-400">
        Optional QA utilities (?dev=1 or Shift+F9). Normal gameplay always uses pure{' '}
        <code className="text-amber-300">Math.random()</code>.
      </p>

      <div className="mt-3 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Damage Popups (Above Guardian)
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => engine?.devDamageGuardian(24, 'normal')}
            className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1.5 font-semibold text-white hover:bg-stone-800"
          >
            Normal (24)
          </button>
          <button
            type="button"
            onClick={() => engine?.devDamageGuardian(150, 'sword')}
            className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 font-semibold text-sky-300 hover:bg-sky-900/60"
          >
            Crown Sword (150)
          </button>
          <button
            type="button"
            onClick={() => engine?.devDamageGuardian(38, 'kick')}
            className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-900/60"
          >
            Leg Kick (38)
          </button>
          <button
            type="button"
            onClick={() => engine?.devDamageGuardian(500, 'titan')}
            className="rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-2.5 py-1.5 font-semibold text-cyan-300 hover:bg-cyan-900/60"
          >
            Titan (500)
          </button>
        </div>

        <div className="pt-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Forced Drops & Boss Wave
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => engine?.devDefeatGuardianWithRoll({ bonusCoins: 1000 })}
            className="flex items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-stone-900 px-2 py-1.5 font-semibold text-amber-300 hover:bg-stone-800"
          >
            <Skull className="h-3.5 w-3.5" /> +1000 Coins
          </button>
          <button
            type="button"
            onClick={() =>
              engine?.devDefeatGuardianWithRoll({
                droppedSpecialSword: SPECIAL_SWORD_CATALOG.GUARDIAN_RELIC_SWORD,
              })
            }
            className="flex items-center justify-center gap-1 rounded-lg border border-purple-500/40 bg-stone-900 px-2 py-1.5 font-semibold text-purple-300 hover:bg-stone-800"
          >
            <Swords className="h-3.5 w-3.5" /> 60-Dmg Sword
          </button>
          <button
            type="button"
            onClick={() =>
              engine?.devDefeatGuardianWithRoll({
                droppedTitanSword: SPECIAL_SWORD_CATALOG.RAW_TITAN_SWORD,
              })
            }
            className="flex items-center justify-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-2 py-1.5 font-semibold text-cyan-300 hover:bg-cyan-900/50"
          >
            <Flame className="h-3.5 w-3.5" /> Defeat + Titan
          </button>
          <button
            type="button"
            onClick={() => engine?.devSpawnTitanSwordDrop()}
            className="flex items-center justify-center gap-1 rounded-lg border border-cyan-400/50 bg-stone-900 px-2 py-1.5 font-semibold text-cyan-200 hover:bg-stone-800"
          >
            <Flame className="h-3.5 w-3.5" /> Spawn Titan
          </button>
          <button
            type="button"
            onClick={() => engine?.devDefeatGuardianWithRoll({ droppedCrown: true })}
            className="flex items-center justify-center gap-1 rounded-lg border border-yellow-500/40 bg-stone-900 px-2 py-1.5 font-semibold text-yellow-300 hover:bg-stone-800"
          >
            <Crown className="h-3.5 w-3.5" /> Defeat + Crown
          </button>
          <button
            type="button"
            onClick={() => engine?.devSpawnCrownDrop()}
            className="flex items-center justify-center gap-1 rounded-lg border border-yellow-500/40 bg-yellow-950/40 px-2 py-1.5 font-semibold text-yellow-200 hover:bg-yellow-900/50"
          >
            <Sparkles className="h-3.5 w-3.5" /> Spawn Crown
          </button>
        </div>

        <div className="pt-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Resources, Minions & Drop Audit
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => engine?.devGrantResources(20000, 2)}
            className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1.5 font-semibold text-amber-300 hover:bg-stone-800"
          >
            +20k Coins & +2 Crowns
          </button>
          <button
            type="button"
            onClick={() => engine?.devGrantXp(120)}
            className="rounded-lg border border-sky-500/40 bg-sky-950/40 px-2.5 py-1.5 font-semibold text-sky-300 hover:bg-sky-900/50"
          >
            +120 XP (Unlock Skill)
          </button>
          <button
            type="button"
            onClick={() => engine?.devSpawnMinions()}
            className="col-span-2 flex items-center justify-center gap-1 rounded-lg border border-purple-500/40 bg-purple-950/40 px-2.5 py-1.5 font-semibold text-purple-200 hover:bg-purple-900/50"
          >
            <Users className="h-3.5 w-3.5" /> Spawn Minions
          </button>
          <button
            type="button"
            onClick={runProbabilityAudit}
            className="col-span-2 flex items-center justify-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-900/60"
          >
            <Play className="h-3 w-3" /> 10k Independent RNG Drop Audit
          </button>
        </div>

        {audit && (
          <div className="rounded-lg border border-stone-800 bg-stone-900/90 p-2.5 text-[11px] leading-relaxed tabular-nums">
            <div className="font-bold text-emerald-300">
              {audit.trials.toLocaleString()} Independent Trials:
            </div>
            <div>Guaranteed 200 Coins: {audit.guaranteedCoinsOk ? '100% OK' : 'FAIL'}</div>
            <div>+1,000 Bonus (~20%): {audit.bonusCoinsRate}%</div>
            <div>60-Dmg Sword (~10%): {audit.specialSwordRate}%</div>
            <div>RAW TITAN SWORD 500 DMG (~2%): {audit.titanSwordRate}%</div>
            <div>Rare Crown (~5%): {audit.crownDropRate}%</div>
          </div>
        )}
      </div>
    </div>
  );
};
