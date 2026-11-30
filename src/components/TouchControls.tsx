import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Crown,
  Flame,
  Footprints,
  Lock,
  PackageOpen,
  Shield,
  Sparkles,
  Store,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';

interface TouchControlsProps {
  nearChest: boolean;
  nearShop: boolean;
  nearCrownDrop: boolean;
  nearTitanDrop: boolean;
  hasSpecialAbility: boolean;
  specialCooldownRemaining: number;
  kickCooldownRemaining: number;
  shadowDashUnlocked: boolean;
  shadowDashUnlockLevel: number;
  shadowDashCooldownRemaining: number;
  isBlocking: boolean;
  sprintActive: boolean;
  isSprinting: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onSprintToggle: (active: boolean) => void;
  onInteract: () => void;
  onCollectCrown: () => void;
  onCollectTitanDrop: () => void;
  onOpenShop: () => void;
  onAttack: () => void;
  onLegKick: () => void;
  onDodge: () => void;
  onShadowDash: () => void;
  onBlockChange: (active: boolean) => void;
  onSpecial: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  nearChest,
  nearShop,
  nearCrownDrop,
  nearTitanDrop,
  hasSpecialAbility,
  specialCooldownRemaining,
  kickCooldownRemaining,
  shadowDashUnlocked,
  shadowDashUnlockLevel,
  shadowDashCooldownRemaining,
  isBlocking,
  sprintActive,
  isSprinting,
  onJoystickMove,
  onCameraDrag,
  onJump,
  onSprintToggle,
  onInteract,
  onCollectCrown,
  onCollectTitanDrop,
  onOpenShop,
  onAttack,
  onLegKick,
  onDodge,
  onShadowDash,
  onBlockChange,
  onSpecial,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  const maxRadius = 42;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = Math.cos(angle) * clampedDist;
    const ny = Math.sin(angle) * clampedDist;
    setKnobOffset({ x: nx, y: ny });
    onJoystickMove(nx / maxRadius, -ny / maxRadius);
  };

  const handleCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    camPointerId.current = e.pointerId;
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    const dx = e.clientX - camLast.current.x;
    const dy = e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
    onCameraDrag(dx * 1.35, dy * 1.15);
  };

  const handleCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    camPointerId.current = null;
  };

  const toggleSprint = () => {
    onSprintToggle(!sprintActive);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20" dir="ltr">
      {/* Right-half touch pad for smooth camera rotation */}
      <div
        className="pointer-events-auto absolute top-16 right-0 bottom-0 w-1/2 touch-none"
        onPointerDown={handleCamDown}
        onPointerMove={handleCamMove}
        onPointerUp={handleCamUp}
        onPointerCancel={handleCamUp}
        aria-label="منطقة تحريك الكاميرا"
      />

      {/* Left-bottom Virtual Joystick */}
      <div
        className="pointer-events-auto absolute bottom-6 left-5 flex h-28 w-28 touch-none items-center justify-center rounded-full border border-stone-500/45 bg-stone-950/60"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="عصا التحكم بالحركة"
      >
        <div className="h-16 w-16 rounded-full border border-stone-600/35" />
        <div
          className="absolute h-12 w-12 rounded-full border border-amber-400/70 bg-amber-500/80 shadow-lg"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right-bottom Combat & Movement Action Pad */}
      <div className="pointer-events-auto absolute right-5 bottom-5 flex flex-col items-end gap-2.5">
        {nearTitanDrop && (
          <button
            type="button"
            onClick={onCollectTitanDrop}
            className="flex h-12 items-center gap-2 rounded-xl border border-cyan-300 bg-cyan-500 px-4 text-xs font-bold text-stone-950 shadow-lg active:scale-95"
          >
            <Flame className="h-4 w-4" />
            <span>التقاط RAW TITAN SWORD</span>
          </button>
        )}

        {nearCrownDrop && (
          <button
            type="button"
            onClick={onCollectCrown}
            className="flex h-12 items-center gap-2 rounded-xl border border-amber-300 bg-amber-500 px-4 text-xs font-bold text-stone-950 shadow-lg active:scale-95"
          >
            <Crown className="h-4 w-4" />
            <span>التقاط التاج</span>
          </button>
        )}

        {nearChest && (
          <button
            type="button"
            onClick={onInteract}
            className="flex h-12 items-center gap-2 rounded-xl border border-amber-400 bg-amber-600 px-4 text-xs font-bold text-stone-950 shadow-lg active:scale-95"
          >
            <PackageOpen className="h-4 w-4" />
            <span>فتح الصندوق</span>
          </button>
        )}

        {nearShop && (
          <button
            type="button"
            onClick={onOpenShop}
            className="flex h-12 items-center gap-2 rounded-xl border border-amber-400 bg-amber-500 px-4 text-xs font-bold text-stone-950 shadow-lg active:scale-95"
          >
            <Store className="h-4 w-4" />
            <span>متجر RAW SHOP</span>
          </button>
        )}

        {/* Top Combat Row: Special, Leg Kick, Dodge, Block */}
        <div className="flex items-center gap-2">
          {hasSpecialAbility && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSpecial();
              }}
              disabled={specialCooldownRemaining > 0}
              className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold shadow-lg active:scale-95 ${
                specialCooldownRemaining > 0
                  ? 'border-purple-800/50 bg-stone-950/80 text-purple-400/70'
                  : 'border-purple-400 bg-purple-600 text-white'
              }`}
              aria-label="قدرة خاصة"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {specialCooldownRemaining > 0 ? `${specialCooldownRemaining}s` : 'ظل'}
              </span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onShadowDash();
            }}
            disabled={!shadowDashUnlocked || shadowDashCooldownRemaining > 0}
            className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold tabular-nums shadow-lg active:scale-95 ${
              !shadowDashUnlocked
                ? 'border-stone-700/60 bg-stone-950/75 text-stone-500'
                : shadowDashCooldownRemaining > 0
                  ? 'border-purple-900/60 bg-stone-950/80 text-purple-300/70'
                  : 'border-purple-400 bg-indigo-600 text-white'
            }`}
            aria-label="SHADOW DASH"
          >
            {shadowDashUnlocked ? (
              <Zap className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4 text-amber-400" />
            )}
            <span>
              {!shadowDashUnlocked
                ? `LVL ${shadowDashUnlockLevel}`
                : shadowDashCooldownRemaining > 0
                  ? `${shadowDashCooldownRemaining}s`
                  : 'اندفاع'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onLegKick();
            }}
            disabled={kickCooldownRemaining > 0}
            className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold tabular-nums shadow-lg active:scale-95 ${
              kickCooldownRemaining > 0
                ? 'border-emerald-900/50 bg-stone-950/80 text-emerald-400/60'
                : 'border-emerald-400 bg-emerald-600 text-white'
            }`}
            aria-label="ركلة"
          >
            <Footprints className="h-4 w-4" />
            <span>
              {kickCooldownRemaining > 0 ? `${kickCooldownRemaining}s` : 'ركلة'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDodge();
            }}
            className="flex h-13 w-13 flex-col items-center justify-center rounded-full border border-stone-500/55 bg-stone-950/80 text-[10px] font-bold text-stone-100 shadow-lg active:scale-95"
            aria-label="مراوغة"
          >
            <Wind className="h-4 w-4 text-sky-300" />
            <span>مراوغة</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onBlockChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onBlockChange(false);
            }}
            onPointerCancel={() => onBlockChange(false)}
            onPointerLeave={() => onBlockChange(false)}
            className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-bold shadow-lg active:scale-95 ${
              isBlocking
                ? 'border-amber-400 bg-amber-600 text-stone-950'
                : 'border-stone-500/55 bg-stone-950/80 text-stone-100'
            }`}
            aria-label="دفاع"
          >
            <Shield className="h-4 w-4" />
            <span>دفاع</span>
          </button>
        </div>

        {/* Bottom Primary Row: Sprint, Jump, Attack */}
        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={toggleSprint}
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border text-[10px] font-bold transition-colors active:scale-95 ${
              isSprinting
                ? 'border-amber-300 bg-amber-500 text-stone-950 shadow-lg'
                : sprintActive
                  ? 'border-amber-400 bg-amber-600 text-stone-950'
                  : 'border-stone-500/50 bg-stone-950/80 text-stone-200'
            }`}
            aria-label="تبديل الركض"
          >
            <Footprints className="h-4 w-4" />
            <span>ركض</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border border-stone-400/60 bg-stone-900/85 text-[11px] font-bold text-stone-100 shadow-lg active:scale-95"
            aria-label="قفز"
          >
            <ArrowUp className="h-4 w-4" />
            <span>قفز</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAttack();
            }}
            className="flex h-16 w-16 flex-col items-center justify-center rounded-full border border-rose-400/80 bg-rose-700/90 text-xs font-bold text-white shadow-lg active:scale-95"
            aria-label="هجوم"
          >
            <Swords className="h-5 w-5" />
            <span>هجوم</span>
          </button>
        </div>
      </div>
    </div>
  );
};
