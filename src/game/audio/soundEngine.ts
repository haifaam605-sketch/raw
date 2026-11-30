/**
 * Procedural Web Audio synthesizer for:
 * - Stone footsteps (walk & sprint cadence + landing thump)
 * - Sword/unarmed combat swings & impacts
 * - Guardian scream at the gate with stone-sanctuary echo/reverb
 * - Guardian sky-landing seismic boom
 * - Intense dark battle soundtrack loop
 * - Shop purchases & level-up/chest reveals
 * Zero external MP3/WAV files -> zero 404 risk.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private muted = false;
  private stepTimer = 0;

  // Battle music loop state
  private musicTimerId: number | null = null;
  private musicPlaying = false;
  private musicStep = 0;
  private musicBus: GainNode | null = null;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
      this.initReverbBus();
    }
  }

  private initReverbBus(): void {
    if (!this.ctx || this.reverbNode) return;
    const duration = 0.85;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.4);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = impulse;
    this.reverbSendGain = this.ctx.createGain();
    this.reverbSendGain.gain.value = 0.45;
    this.reverbNode.connect(this.reverbSendGain);
    this.reverbSendGain.connect(this.ctx.destination);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateFootsteps(isMoving: boolean, isRunning: boolean, grounded: boolean, delta: number): void {
    if (!isMoving || !grounded) {
      this.stepTimer = 0.06;
      return;
    }
    const interval = isRunning ? 0.26 : 0.44;
    this.stepTimer -= delta;
    if (this.stepTimer <= 0) {
      this.stepTimer = interval;
      this.playStoneStep(isRunning);
    }
  }

  public playStoneStep(isRunning: boolean): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Stone heel impact thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    const baseFreq = isRunning ? 138 + Math.random() * 26 : 98 + Math.random() * 18;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.07);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isRunning ? 880 : 540, now);

    const vol = isRunning ? 0.13 : 0.08;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // 2. Subtle cobblestone grit crunch
    this.playNoiseBurst(
      isRunning ? 0.055 : 0.04,
      isRunning ? 1400 + Math.random() * 350 : 950 + Math.random() * 250,
      1.6,
      isRunning ? 0.06 : 0.035,
    );
  }

  public playJump(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playLand(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.12);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    this.playNoiseBurst(0.07, 720, 1.2, 0.065);
  }

  public playChestOpen(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const latchOsc = this.ctx.createOscillator();
    const latchGain = this.ctx.createGain();
    latchOsc.type = 'square';
    latchOsc.frequency.setValueAtTime(320, now);
    latchOsc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
    latchGain.gain.setValueAtTime(0.08, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    latchOsc.connect(latchGain);
    latchGain.connect(this.ctx.destination);
    latchOsc.start(now);
    latchOsc.stop(now + 0.1);

    const freqs = [220, 277.18, 329.63, 440, 554.37];
    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + 0.1 + idx * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }

  public playShopPurchase(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  private playNoiseBurst(
    duration: number,
    centerFreq: number,
    q: number,
    gainPeak: number,
    withReverb = false,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    if (withReverb && this.reverbNode) {
      gain.connect(this.reverbNode);
    }
    src.start(now);
  }

  public playAttackSwing(comboStep = 0, swordLevel = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const hasSword = swordLevel > 0;
    osc.type = hasSword ? 'triangle' : 'sine';
    const startFreq = hasSword
      ? (comboStep % 3 === 2 ? 560 : 440 + comboStep * 45)
      : comboStep % 2 === 0
        ? 295
        : 335;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(hasSword ? 130 : 84, now + 0.14);
    gain.gain.setValueAtTime(hasSword ? 0.13 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    this.playNoiseBurst(
      hasSword ? 0.14 : 0.11,
      hasSword ? 2100 + swordLevel * 250 : comboStep % 2 === 0 ? 1100 : 1350,
      hasSword ? 1.8 : 1.4,
      hasSword ? 0.12 : 0.09,
    );
  }

  public playHitImpact(heavy = false, isSpecial = false, swordLevel = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isSpecial ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isSpecial ? 155 : heavy ? 135 : 195 + swordLevel * 18, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (heavy || isSpecial ? 0.21 : 0.13));
    gain.gain.setValueAtTime(isSpecial ? 0.21 : heavy ? 0.19 : 0.16 + swordLevel * 0.015, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy || isSpecial ? 0.23 : 0.14));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    this.playNoiseBurst(
      isSpecial ? 0.14 : 0.075,
      isSpecial ? 1600 : swordLevel > 0 ? 2200 : 950,
      swordLevel > 0 ? 1.5 : 1.1,
      isSpecial ? 0.16 : 0.14,
    );

    if (isSpecial || swordLevel >= 2) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(isSpecial ? 440 : 620, now);
      shimmer.frequency.exponentialRampToValueAtTime(220, now + 0.24);
      sGain.gain.setValueAtTime(0.08, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      shimmer.connect(sGain);
      sGain.connect(this.ctx.destination);
      shimmer.start(now);
      shimmer.stop(now + 0.27);
    }
  }

  public playBlockClang(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playDodge(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSpecialSurge(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [110, 220, 330, 554.37].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.45);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  /**
   * Heavy seismic ground impact boom when THE FIRST GUARDIAN lands from the sky.
   */
  public playGuardianLanding(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(86, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    if (this.reverbNode) subGain.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 0.64);

    this.playNoiseBurst(0.35, 380, 0.85, 0.24, true);
  }

  /**
   * Loud intimidating monster scream synchronized with Guardian's gate entrance,
   * routed through stone sanctuary reverb + short echo tap.
   */
  public playGuardianScream(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.32, now + 0.08);
    master.gain.setValueAtTime(0.28, now + 0.55);
    master.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    // Direct + Echo tap + Reverb
    const delay = this.ctx.createDelay(0.5);
    delay.delayTime.value = 0.19;
    const delayGain = this.ctx.createGain();
    delayGain.gain.value = 0.36;

    master.connect(this.ctx.destination);
    master.connect(delay);
    delay.connect(delayGain);
    delayGain.connect(this.ctx.destination);
    if (this.reverbNode) {
      master.connect(this.reverbNode);
      delayGain.connect(this.reverbNode);
    }

    // Layer 1: Guttural bass roar
    const growl = this.ctx.createOscillator();
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(118, now);
    growl.frequency.linearRampToValueAtTime(142, now + 0.22);
    growl.frequency.exponentialRampToValueAtTime(52, now + 1.25);

    const growlFilter = this.ctx.createBiquadFilter();
    growlFilter.type = 'lowpass';
    growlFilter.frequency.setValueAtTime(680, now);
    growlFilter.frequency.exponentialRampToValueAtTime(220, now + 1.2);
    growl.connect(growlFilter);
    growlFilter.connect(master);
    growl.start(now);
    growl.stop(now + 1.3);

    // Layer 2: Piercing monster formant shriek
    const shriek = this.ctx.createOscillator();
    shriek.type = 'sawtooth';
    shriek.frequency.setValueAtTime(340, now);
    shriek.frequency.linearRampToValueAtTime(490, now + 0.18);
    shriek.frequency.exponentialRampToValueAtTime(150, now + 1.18);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(920, now);
    formant.frequency.exponentialRampToValueAtTime(420, now + 1.15);
    formant.Q.value = 3.2;

    const shriekGain = this.ctx.createGain();
    shriekGain.gain.value = 0.55;
    shriek.connect(formant);
    formant.connect(shriekGain);
    shriekGain.connect(master);
    shriek.start(now);
    shriek.stop(now + 1.22);

    // Layer 3: Breath rasp
    this.playNoiseBurst(0.9, 820, 1.5, 0.16, true);
  }

  /**
   * Deep dramatic cinematic intro swell played during the Guardian's sky-descent & roar,
   * before transitioning into the main battle loop.
   */
  public playGuardianCinematicIntro(): void {
    this.unlock();
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(0.24, now + 0.35);
    bus.gain.setValueAtTime(0.22, now + 2.1);
    bus.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    bus.connect(this.ctx.destination);
    if (this.reverbNode) bus.connect(this.reverbNode);

    // Sub-bass omen drone (D1 -> Eb1 tension)
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.linearRampToValueAtTime(73.42, now + 1.15);
    sub.frequency.setValueAtTime(77.78, now + 1.3);
    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(180, now);
    subFilter.frequency.linearRampToValueAtTime(520, now + 1.25);
    subFilter.frequency.exponentialRampToValueAtTime(210, now + 2.95);
    sub.connect(subFilter);
    subFilter.connect(bus);
    sub.start(now);
    sub.stop(now + 3.0);

    // Rising Hijaz dark brass chord
    [146.83, 185.0, 220.0, 311.13].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.94, now + idx * 0.14);
      osc.frequency.linearRampToValueAtTime(freq, now + 1.2);
      g.gain.setValueAtTime(0.001, now + idx * 0.14);
      g.gain.linearRampToValueAtTime(0.14, now + 0.95);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.85);
      osc.connect(g);
      g.connect(bus);
      osc.start(now + idx * 0.14);
      osc.stop(now + 2.9);
    });

    // Wind rush during descent
    this.playNoiseBurst(1.15, 620, 0.9, 0.14, true);
  }

  /**
   * Heavy armored Guardian footstep thump attenuated by distance from player.
   */
  public playGuardianFootstep(isRunning: boolean, distanceToPlayer: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (distanceToPlayer > 18) return;
    const attenuation = Math.max(0.12, 1 - distanceToPlayer / 18);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isRunning ? 84 : 66, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.12);

    const peak = (isRunning ? 0.2 : 0.12) * attenuation;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    if (this.reverbNode) gain.connect(this.reverbNode);
    osc.start(now);
    osc.stop(now + 0.15);

    this.playNoiseBurst(
      isRunning ? 0.08 : 0.055,
      isRunning ? 680 : 480,
      1.1,
      (isRunning ? 0.085 : 0.045) * attenuation,
      false,
    );
  }

  public playLegKickSwing(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);

    this.playNoiseBurst(0.16, 1550, 1.4, 0.11);
  }

  public playLegKickImpact(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(145, now);
    thud.frequency.exponentialRampToValueAtTime(30, now + 0.22);
    tGain.gain.setValueAtTime(0.24, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tGain);
    tGain.connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.25);

    this.playNoiseBurst(0.12, 1250, 1.1, 0.17, true);
  }

  public playCrownPickup(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  /**
   * Starts an intense procedural Hijaz-Phrygian dark battle soundtrack loop.
   */
  public startBattleMusic(): void {
    if (this.musicPlaying) return;
    this.unlock();
    if (!this.ctx) return;

    this.musicPlaying = true;
    this.musicStep = 0;

    if (!this.musicBus) {
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.muted ? 0 : 0.24;
      this.musicBus.connect(this.ctx.destination);
    } else {
      this.musicBus.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.12);
    }

    // 138 BPM 8th-note grid (~217ms per step)
    const bassPattern = [73.42, 73.42, 77.78, 73.42, 92.5, 77.78, 73.42, 65.41];
    const leadPattern = [293.66, 0, 311.13, 369.99, 392.0, 0, 369.99, 311.13];

    const scheduleStep = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicBus || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;

      // Kick / War drum on beats 0, 3, 4, 6
      if (step === 0 || step === 3 || step === 4 || step === 6) {
        const drum = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(step === 0 ? 110 : 88, now);
        drum.frequency.exponentialRampToValueAtTime(34, now + 0.14);
        dGain.gain.setValueAtTime(step === 0 ? 0.34 : 0.22, now);
        dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        drum.connect(dGain);
        dGain.connect(this.musicBus);
        drum.start(now);
        drum.stop(now + 0.17);
      }

      // Driving dark bass pulse
      const bassFreq = bassPattern[step];
      const bass = this.ctx.createOscillator();
      const bFilter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(step % 2 === 0 ? 320 : 220, now);
      bGain.gain.setValueAtTime(0.14, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      bass.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.musicBus);
      bass.start(now);
      bass.stop(now + 0.2);

      // Hijaz brass/synth accent
      const leadFreq = leadPattern[step];
      if (leadFreq > 0) {
        const lead = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(leadFreq, now);
        lGain.gain.setValueAtTime(0.001, now);
        lGain.gain.linearRampToValueAtTime(0.09, now + 0.02);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        lead.connect(lGain);
        lGain.connect(this.musicBus);
        lead.start(now);
        lead.stop(now + 0.21);
      }

      this.musicStep += 1;
    };

    scheduleStep();
    this.musicTimerId = window.setInterval(scheduleStep, 215);
  }

  public stopBattleMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
  }

  public playLevelUp(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [329.63, 440, 659.25].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.08;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.47);
    });
  }

  public playGuardianTransform(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(0.28, now + 0.14);
    bus.gain.setValueAtTime(0.24, now + 0.9);
    bus.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    bus.connect(this.ctx.destination);
    if (this.reverbNode) bus.connect(this.reverbNode);

    const surge = this.ctx.createOscillator();
    surge.type = 'sawtooth';
    surge.frequency.setValueAtTime(62, now);
    surge.frequency.exponentialRampToValueAtTime(185, now + 0.85);
    surge.frequency.exponentialRampToValueAtTime(92, now + 1.48);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.72);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.48);

    surge.connect(filter);
    filter.connect(bus);
    surge.start(now);
    surge.stop(now + 1.5);

    [220, 277.18, 369.99].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.25 + i * 0.09);
      g.gain.setValueAtTime(0.001, now + 0.25 + i * 0.09);
      g.gain.linearRampToValueAtTime(0.11, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(g);
      g.connect(bus);
      osc.start(now + 0.25 + i * 0.09);
      osc.stop(now + 1.45);
    });

    this.playNoiseBurst(0.75, 920, 1.3, 0.16, true);
  }

  public playGuardianHeavySlam(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(gain);
    gain.connect(this.ctx.destination);
    if (this.reverbNode) gain.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 0.4);
    this.playNoiseBurst(0.22, 540, 1.0, 0.2, true);
  }

  public playGuardianFastSlash(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
    this.playNoiseBurst(0.1, 2400, 1.8, 0.12);
  }

  public playGuardianAreaBlast(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.56);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(gain);
    gain.connect(this.ctx.destination);
    if (this.reverbNode) gain.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 0.62);
    this.playNoiseBurst(0.35, 760, 0.9, 0.24, true);
  }

  public playGuardianDefendClang(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [420, 690].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.18);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  public playPotionUse(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playSwordUpgradeForge(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [330, 660, 990].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.38);
      gain.gain.setValueAtTime(0.11 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.45);
    });
    this.playNoiseBurst(0.24, 2800, 1.4, 0.09, true);
  }

  public playMinionHit(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playMinionDeath(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.32);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
    this.playNoiseBurst(0.24, 980, 1.5, 0.11, true);
  }

  public playGuardianRespawn(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.exponentialRampToValueAtTime(148, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playShadowDash(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Deep dark phase shift bass
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(195, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    if (this.reverbNode) subGain.connect(this.reverbNode);
    sub.start(now);
    sub.stop(now + 0.28);

    // Ethereal shadow shimmer sweep
    const shimmer = this.ctx.createOscillator();
    const sFilter = this.ctx.createBiquadFilter();
    const sGain = this.ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(620, now);
    shimmer.frequency.exponentialRampToValueAtTime(260, now + 0.22);
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1100, now);
    sFilter.Q.value = 1.6;
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    shimmer.connect(sFilter);
    sFilter.connect(sGain);
    sGain.connect(this.ctx.destination);
    if (this.reverbNode) sGain.connect(this.reverbNode);
    shimmer.start(now);
    shimmer.stop(now + 0.25);

    // Crisp velocity air whoosh
    this.playNoiseBurst(0.24, 1550, 1.3, 0.16, true);
  }

  public dispose(): void {
    this.stopBattleMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.reverbNode = null;
    this.reverbSendGain = null;
    this.musicBus = null;
  }
}
