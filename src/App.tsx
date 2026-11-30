import { useCallback, useEffect, useRef, useState } from 'react';
import { DevTestPanel } from './components/DevTestPanel';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { ShopModal } from './components/ShopModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TouchControls } from './components/TouchControls';
import { RawHoodieGameEngine } from './game/core/gameEngine';
import { LEG_KICK_CONFIG, SHADOW_DASH_CONFIG, SKILL_CATALOG } from './game/data/hoodies';
import { GameStateSnapshot } from './game/types';

const INITIAL_SNAPSHOT: GameStateSnapshot = {
  started: false,
  ready: false,
  error: null,
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  xp: 0,
  xpToNextLevel: 100,
  totalXp: 0,
  level: 1,
  coins: 0,
  crowns: 0,
  swordLevel: 0,
  destroyerSwordLevel: 0,
  swordDamage: 24,
  equippedSwordUid: null,
  equippedSwordId: null,
  equippedSwordName: 'قتال أعزل',
  ownedSwords: [],
  ownedArmors: [],
  equippedArmorId: null,
  armorDefensePercent: 0,
  potionQuantities: {},
  activePotions: {
    xpDoubleRemaining: 0,
    moneyDoubleRemaining: 0,
    damageDoubleRemaining: 0,
  },
  resourceQuantities: {},
  guardianDefeatsCount: 0,
  locomotion: 'idle',
  isSprinting: false,
  touchSprintActive: false,
  isBlocking: false,
  kickCooldownRemaining: 0,
  kickCooldownTotal: LEG_KICK_CONFIG.cooldownSeconds,
  specialCooldownRemaining: 0,
  specialCooldownTotal: 0,
  hasSpecialAbility: false,
  skills: SKILL_CATALOG.map((s) => ({
    id: s.id,
    name: s.name,
    arabicTitle: s.arabicTitle,
    description: s.description,
    unlockLevel: s.unlockLevel,
    cooldownSeconds: s.cooldownSeconds,
    durationSeconds: s.durationSeconds,
    invulnerabilityDuration: s.invulnerabilityDuration,
    keyHint: s.keyHint,
    unlocked: false,
    active: false,
    ready: false,
    cooldownRemaining: 0,
  })),
  shadowDash: {
    unlocked: false,
    unlockLevel: SHADOW_DASH_CONFIG.unlockLevel,
    active: false,
    ready: false,
    cooldownRemaining: 0,
    cooldownTotal: SHADOW_DASH_CONFIG.cooldownSeconds,
  },
  skillUnlockBanner: null,
  chestOpened: false,
  nearChest: false,
  nearShop: false,
  nearCrownDrop: false,
  nearTitanDrop: false,
  dropBanner: null,
  distanceToChest: 0,
  bearingToChest: 0,
  inSecretRoom: false,
  cinematicActive: false,
  cinematicBanner: null,
  guardian: {
    visible: false,
    name: 'THE FIRST GUARDIAN',
    health: 280,
    maxHealth: 280,
    defeated: false,
    transformed: false,
    state: 'idle',
    respawnRemaining: 0,
    respawnTotal: 6,
    objectiveBanner: null,
    attackTelegraph: null,
  },
  minions: {
    activeCount: 0,
    maxCount: 2,
    totalDefeated: 0,
    recentCoinReward: null,
  },
  damageNumbers: [],
  ownedHoodies: [],
  equippedHoodieId: null,
  justUnlockedHoodie: null,
  rewardNotification: null,
  shopNotice: null,
  inventoryNotice: null,
  exchangeCelebration: null,
  muted: false,
  isTouchDevice: false,
  pointerLocked: false,
  zoneName: 'أزقة دمشق القديمة',
};

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RawHoodieGameEngine | null>(null);

  const [gameState, setGameState] = useState<GameStateSnapshot>(INITIAL_SNAPSHOT);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);
  const [devModeOpen, setDevModeOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('dev') === '1';
    } catch {
      return false;
    }
  });
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    try {
      const engine = new RawHoodieGameEngine(
        container,
        (snapshot) => {
          setGameState(snapshot);
        },
        () => {
          setInventoryOpen(false);
          setSkillTreeOpen(false);
          setShopOpen(true);
        },
      );
      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'تعذر تهيئة محرك الرسوميات ثلاثية الأبعاد (WebGL).';
      setInitError(message);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.pauseControls(inventoryOpen || shopOpen || skillTreeOpen);
  }, [inventoryOpen, shopOpen, skillTreeOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F9' && e.shiftKey) {
        e.preventDefault();
        setDevModeOpen((prev) => !prev);
        return;
      }
      if (!gameState.started) return;
      if (e.code === 'KeyI') {
        e.preventDefault();
        setShopOpen(false);
        setSkillTreeOpen(false);
        setInventoryOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        if (shopOpen) setShopOpen(false);
        if (inventoryOpen) setInventoryOpen(false);
        if (skillTreeOpen) setSkillTreeOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState.started, inventoryOpen, shopOpen, skillTreeOpen]);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleToggleInventory = useCallback(() => {
    setShopOpen(false);
    setSkillTreeOpen(false);
    setInventoryOpen((prev) => !prev);
  }, []);

  const handleToggleSkillTree = useCallback(() => {
    setShopOpen(false);
    setInventoryOpen(false);
    setSkillTreeOpen((prev) => !prev);
  }, []);

  const handleOpenShop = useCallback(() => {
    setInventoryOpen(false);
    setSkillTreeOpen(false);
    setShopOpen(true);
  }, []);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
  }, []);

  const handleBuyHealthRestore = useCallback(() => {
    return engineRef.current?.buyHealthRestore() ?? false;
  }, []);

  const handleBuyNextSwordUpgrade = useCallback(() => {
    return engineRef.current?.buyNextSwordUpgrade() ?? false;
  }, []);

  const handleBuyOrUpgradeDestroyer = useCallback(() => {
    return engineRef.current?.buyOrUpgradeDestroyerSword() ?? false;
  }, []);

  const handleBuyArmor = useCallback((armorId: string) => {
    return engineRef.current?.buyArmor(armorId) ?? false;
  }, []);

  const handleBuyPotion = useCallback((potionId: string) => {
    return engineRef.current?.buyPotion(potionId) ?? false;
  }, []);

  const handleUsePotion = useCallback((potionId: string) => {
    return engineRef.current?.usePotion(potionId) ?? false;
  }, []);

  const handleClearShopNotice = useCallback(() => {
    engineRef.current?.clearShopNotice();
  }, []);

  const handleInteractChest = useCallback(() => {
    engineRef.current?.interactWithChest();
  }, []);

  const handleCollectCrown = useCallback(() => {
    engineRef.current?.collectNearestCrown();
  }, []);

  const handleCollectTitanDrop = useCallback(() => {
    engineRef.current?.collectNearestTitanDrop();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleEquip = useCallback((hoodieId: string) => {
    engineRef.current?.toggleEquipHoodie(hoodieId);
  }, []);

  const handleToggleEquipSword = useCallback((swordUidOrId: string) => {
    engineRef.current?.toggleEquipSword(swordUidOrId);
  }, []);

  const handleToggleEquipArmor = useCallback((armorId: string) => {
    engineRef.current?.toggleEquipArmor(armorId);
  }, []);

  const handleExchangeCrowns = useCallback(() => {
    return engineRef.current?.exchangeCrownsForSword() ?? false;
  }, []);

  const handleResetSession = useCallback(() => {
    engineRef.current?.resetSession();
  }, []);

  const handleDismissUnlock = useCallback(() => {
    engineRef.current?.dismissUnlockBanner();
  }, []);

  const handleToggleTouchOverride = useCallback(() => {
    engineRef.current?.setTouchModeOverride(!gameState.isTouchDevice);
  }, [gameState.isTouchDevice]);

  const handleAttack = useCallback(() => {
    engineRef.current?.triggerAttack();
  }, []);

  const handleLegKick = useCallback(() => {
    engineRef.current?.triggerLegKick();
  }, []);

  const handleDodge = useCallback(() => {
    engineRef.current?.triggerDodge();
  }, []);

  const handleShadowDash = useCallback(() => {
    engineRef.current?.triggerShadowDash();
  }, []);

  const handleBlockChange = useCallback((active: boolean) => {
    engineRef.current?.setTouchBlock(active);
  }, []);

  const handleSpecial = useCallback(() => {
    engineRef.current?.triggerSpecialAbility();
  }, []);

  const displayError = initError || gameState.error;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-950">
      <div
        ref={canvasContainerRef}
        className="fixed inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {displayError && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6 text-center"
          dir="rtl"
        >
          <div className="max-w-md rounded-xl border border-rose-500/40 bg-stone-900 p-6">
            <h2 className="text-lg font-bold text-rose-400">تنبيه التشغيل ثلاثي الأبعاد</h2>
            <p className="mt-2 text-sm text-stone-300">{displayError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      )}

      {!gameState.started && !displayError && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-700/90 bg-stone-950/90 p-7 text-center shadow-2xl">
            <div className="font-brand text-4xl font-extrabold tracking-wider text-amber-400 sm:text-5xl">
              RAW HOODIE
            </div>
            <div className="font-brand mt-1 text-sm font-bold tracking-[0.25em] text-stone-400">
              RISE OF THE HOOD
            </div>

            <p className="mt-5 text-sm leading-relaxed text-stone-200">
              استكشف أزقة دمشق القديمة، اعثر على صندوق{' '}
              <span className="font-brand font-bold text-amber-400">RAW</span> المخفي، ثم ادخل الغرفة السرية واهزم{' '}
              <span className="font-brand font-bold text-purple-300">THE FIRST GUARDIAN</span> لفتح الهودي الثاني.
            </p>

            <div className="mt-5 rounded-lg border border-stone-800 bg-stone-900/80 p-3 text-xs text-stone-300">
              {gameState.isTouchDevice
                ? 'الهاتف: عصا الحركة يساراً · الكاميرا يميناً · أزرار الهجوم والركلة واندفاع الظل والدفاع والقفز'
                : 'الكمبيوتر: WASD حركة · Space قفز · J هجوم · K ركلة · C دفاع · Q مراوغة · R اندفاع الظل · X قدرة خاصة'}
            </div>

            <button
              type="button"
              onClick={handleStart}
              disabled={!gameState.ready}
              className="mt-6 w-full rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-stone-950 shadow-lg transition-colors hover:bg-amber-400 disabled:opacity-50"
            >
              {gameState.ready ? 'ابدأ الاستكشاف' : 'جارٍ تجهيز العالم...'}
            </button>
          </div>
        </div>
      )}

      {gameState.started && !displayError && (
        <>
          <GameHud
            state={gameState}
            inventoryOpen={inventoryOpen}
            shopOpen={shopOpen}
            skillTreeOpen={skillTreeOpen}
            onToggleInventory={handleToggleInventory}
            onToggleSkillTree={handleToggleSkillTree}
            onOpenShop={handleOpenShop}
            onToggleMute={handleToggleMute}
            onInteractChest={handleInteractChest}
            onCollectCrown={handleCollectCrown}
            onCollectTitanDrop={handleCollectTitanDrop}
            onDismissUnlock={handleDismissUnlock}
            onToggleTouchOverride={handleToggleTouchOverride}
            onAttack={handleAttack}
            onLegKick={handleLegKick}
            onDodge={handleDodge}
            onShadowDash={handleShadowDash}
            onBlockChange={handleBlockChange}
            onSpecial={handleSpecial}
          />

          {gameState.isTouchDevice &&
            !inventoryOpen &&
            !shopOpen &&
            !skillTreeOpen &&
            !gameState.cinematicActive && (
              <TouchControls
                nearChest={gameState.nearChest && !gameState.chestOpened}
                nearShop={gameState.nearShop}
                nearCrownDrop={gameState.nearCrownDrop}
                nearTitanDrop={gameState.nearTitanDrop}
                hasSpecialAbility={gameState.hasSpecialAbility}
                specialCooldownRemaining={gameState.specialCooldownRemaining}
                kickCooldownRemaining={gameState.kickCooldownRemaining}
                shadowDashUnlocked={gameState.shadowDash.unlocked}
                shadowDashUnlockLevel={gameState.shadowDash.unlockLevel}
                shadowDashCooldownRemaining={gameState.shadowDash.cooldownRemaining}
                isBlocking={gameState.isBlocking}
                sprintActive={gameState.touchSprintActive}
                isSprinting={gameState.isSprinting}
                onJoystickMove={(x, y) => engineRef.current?.setJoystickInput(x, y)}
                onCameraDrag={(dx, dy) => engineRef.current?.addCameraDelta(dx, dy)}
                onJump={() => engineRef.current?.triggerJump()}
                onSprintToggle={(active) => engineRef.current?.setTouchSprint(active)}
                onInteract={handleInteractChest}
                onCollectCrown={handleCollectCrown}
                onCollectTitanDrop={handleCollectTitanDrop}
                onOpenShop={handleOpenShop}
                onAttack={handleAttack}
                onLegKick={handleLegKick}
                onDodge={handleDodge}
                onShadowDash={handleShadowDash}
                onBlockChange={handleBlockChange}
                onSpecial={handleSpecial}
              />
            )}

          <InventoryModal
            open={inventoryOpen}
            coins={gameState.coins}
            crowns={gameState.crowns}
            level={gameState.level}
            totalXp={gameState.totalXp}
            swordLevel={gameState.swordLevel}
            destroyerSwordLevel={gameState.destroyerSwordLevel}
            ownedSwords={gameState.ownedSwords}
            equippedSwordUid={gameState.equippedSwordUid}
            equippedSwordId={gameState.equippedSwordId}
            ownedArmors={gameState.ownedArmors}
            equippedArmorId={gameState.equippedArmorId}
            potionQuantities={gameState.potionQuantities}
            activePotions={gameState.activePotions}
            resourceQuantities={gameState.resourceQuantities}
            ownedHoodies={gameState.ownedHoodies}
            equippedHoodieId={gameState.equippedHoodieId}
            exchangeCelebration={gameState.exchangeCelebration}
            inventoryNotice={gameState.inventoryNotice}
            onClose={() => setInventoryOpen(false)}
            onToggleEquip={handleToggleEquip}
            onToggleEquipSword={handleToggleEquipSword}
            onToggleEquipArmor={handleToggleEquipArmor}
            onUsePotion={handleUsePotion}
            onExchangeCrowns={handleExchangeCrowns}
            onResetSession={handleResetSession}
          />

          <ShopModal
            open={shopOpen}
            coins={gameState.coins}
            health={gameState.health}
            maxHealth={gameState.maxHealth}
            swordLevel={gameState.swordLevel}
            destroyerSwordLevel={gameState.destroyerSwordLevel}
            equippedSwordName={gameState.equippedSwordName}
            swordDamage={gameState.swordDamage}
            ownedArmors={gameState.ownedArmors}
            potionQuantities={gameState.potionQuantities}
            shopNotice={gameState.shopNotice}
            onClose={handleCloseShop}
            onBuyHealthRestore={handleBuyHealthRestore}
            onBuyNextSwordUpgrade={handleBuyNextSwordUpgrade}
            onBuyOrUpgradeDestroyer={handleBuyOrUpgradeDestroyer}
            onBuyArmor={handleBuyArmor}
            onBuyPotion={handleBuyPotion}
            onClearNotice={handleClearShopNotice}
          />

          <SkillTreeModal
            open={skillTreeOpen}
            level={gameState.level}
            xp={gameState.xp}
            xpToNextLevel={gameState.xpToNextLevel}
            skills={gameState.skills}
            onClose={() => setSkillTreeOpen(false)}
          />

          <DevTestPanel
            open={devModeOpen}
            engine={engineRef.current}
            onClose={() => setDevModeOpen(false)}
          />
        </>
      )}
    </main>
  );
}
