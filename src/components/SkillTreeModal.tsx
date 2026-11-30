import React from 'react';
import { CheckCircle2, Lock, Sparkles, Timer, Wind, X, Zap } from 'lucide-react';
import { PlayerSkillState } from '../game/types';

interface SkillTreeModalProps {
  open: boolean;
  level: number;
  xp: number;
  xpToNextLevel: number;
  skills: PlayerSkillState[];
  onClose: () => void;
}

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({
  open,
  level,
  xp,
  xpToNextLevel,
  skills,
  onClose,
}) => {
  if (!open) return null;

  const xpPct = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNextLevel)) * 100));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="شجرة المهارات"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-700 bg-stone-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-500/50 bg-purple-950/60 text-purple-300">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-brand text-lg font-extrabold tracking-wider text-amber-400">
                SKILL TREE · شجرة المهارات
              </h2>
              <p className="text-xs text-stone-400">
                تُفتح المهارات القتالية والحركية تلقائياً عند التقدم في المستوى
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-brand rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-extrabold tracking-wider text-sky-300 tabular-nums">
              LVL {level}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-700 bg-stone-900 p-2 text-stone-300 hover:border-amber-500/60 hover:text-white"
              aria-label="إغلاق شجرة المهارات"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* XP Progress Banner */}
        <div className="border-b border-stone-800/80 bg-stone-900/60 px-6 py-3">
          <div className="flex items-center justify-between text-xs text-stone-300 tabular-nums">
            <span className="font-semibold">تقدّم الخبرة للمستوى التالي</span>
            <span className="font-bold text-sky-300">
              {xp} / {xpToNextLevel} XP
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-stone-800">
            <div
              className="h-full bg-sky-400 transition-all duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        {/* Skill Tree Nodes */}
        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-6">
          {skills.map((skill) => (
            <div
              key={skill.id}
              className={`rounded-xl border p-5 transition-colors ${
                skill.unlocked
                  ? 'border-purple-500/65 bg-purple-950/25'
                  : 'border-stone-800 bg-stone-900/70'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
                      skill.unlocked
                        ? 'border-purple-400 bg-purple-700/40 text-purple-200'
                        : 'border-stone-700 bg-stone-900 text-stone-500'
                    }`}
                  >
                    <Wind className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-brand text-base font-extrabold tracking-wider text-white">
                        {skill.name}
                      </h3>
                      <span className="text-xs font-bold text-purple-300">
                        · {skill.arabicTitle}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-stone-400">
                      متطلب الفتح:{' '}
                      <span className="font-brand font-bold text-sky-300 tabular-nums">
                        LEVEL {skill.unlockLevel}
                      </span>
                    </div>
                  </div>
                </div>

                {skill.unlocked ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3 py-1 text-xs font-bold text-emerald-300 whitespace-nowrap">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>مفتوحة · جاهزة للاستخدام</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-1 text-xs font-bold text-stone-400 whitespace-nowrap tabular-nums">
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                    <span>مقفلة (تُفتح عند LVL {skill.unlockLevel})</span>
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-stone-300">
                {skill.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                <span className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1 text-stone-200">
                  <Timer className="h-3.5 w-3.5 text-purple-400" />
                  <span>التهدئة: {skill.cooldownSeconds}ث</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1 text-stone-200">
                  <Zap className="h-3.5 w-3.5 text-sky-400" />
                  <span>المدة: {skill.durationSeconds}ث</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1 text-stone-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>حماية من الضرر: {skill.invulnerabilityDuration}ث</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-purple-500/40 bg-purple-950/40 px-2.5 py-1 text-purple-200">
                  <span>الكمبيوتر: [{skill.keyHint}] · الهاتف: زر SHADOW DASH</span>
                </span>
              </div>
            </div>
          ))}

          {/* Extensible Future Branches Notice */}
          <div className="rounded-xl border border-dashed border-stone-800 bg-stone-900/40 px-4 py-3 text-center text-xs text-stone-500">
            تم تجهيز بنية شجرة المهارات لإضافة مهارات قتالية جديدة في التحديثات القادمة.
          </div>
        </div>
      </div>
    </div>
  );
};
