import * as THREE from 'three';
import { SHADOW_DASH_CONFIG } from '../data/hoodies';
import { ColliderBox, LocomotionState } from '../types';

// Pre-allocated math helpers to keep zero GC allocations inside the per-frame update loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export interface ControllerStepResult {
  position: THREE.Vector3;
  yaw: number;
  cameraYaw: number;
  horizontalSpeed: number;
  verticalVelocity: number;
  grounded: boolean;
  locomotion: LocomotionState;
  justJumped: boolean;
  justLanded: boolean;
  isAttacking: boolean;
  attackProgress: number;
  comboStep: number;
  isKicking: boolean;
  kickProgress: number;
  isDodging: boolean;
  isShadowDashing: boolean;
  shadowDashProgress: number;
  shadowDashCooldownRemaining: number;
  shadowDashCooldownTotal: number;
  shadowDashDirX: number;
  shadowDashDirZ: number;
  isBlocking: boolean;
  isSprinting: boolean;
  isInvulnerable: boolean;
}

export class ThirdPersonController {
  public readonly position = new THREE.Vector3();
  public characterYaw = Math.PI;
  public cameraYaw = 0; // Orbit angle around Y (0 = camera sits at +Z looking toward -Z)
  public cameraPitch = 0.24; // Slight downward angle behind character
  public cameraDesiredDistance = 4.2;

  private currentCameraDistance = 4.2;
  private velocityY = 0;
  private velocityX = 0;
  private velocityZ = 0;
  private currentMoveSpeedCap = 3.6;
  private grounded = true;

  private readonly playerRadius = 0.38;
  private readonly playerHeight = 1.78;
  private readonly walkSpeed = 3.6;
  private readonly sprintSpeed = 9.2;
  private readonly jumpVelocity = 7.4;
  private readonly gravity = 19.5;

  private keys = new Set<string>();
  private joystickX = 0;
  private joystickY = 0;
  private touchSprint = false;
  private touchBlock = false;
  private jumpQueued = false;
  private attackTimer = 0;
  private attackDuration = 0.46;
  private attackHitTriggered = false;
  private comboStep = -1;
  private kickTimer = 0;
  private readonly kickDuration = 0.44;
  private kickCooldown = 0;
  private readonly kickCooldownTotal = 4.0;
  private kickHitTriggered = false;
  private dodgeTimer = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  private dodgeCooldown = 0;

  private shadowDashUnlocked = false;
  private shadowDashTimer = 0;
  private shadowDashInvulnTimer = 0;
  private shadowDashCooldown = 0;
  private shadowDashDirX = 0;
  private shadowDashDirZ = 1;

  private shakeTimer = 0;
  private shakeDuration = 0.2;
  private shakeIntensity = 0;
  private cinematicTarget: THREE.Vector3 | null = null;
  private cinematicElapsed = 0;

  private isDraggingMouse = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private enabled = false;

  private raycaster = new THREE.Raycaster();
  private colliders: ColliderBox[];
  private cameraOccluders: THREE.Object3D[];
  private domElement: HTMLElement;
  private onPointerLockChange?: (locked: boolean) => void;
  private onUserInteraction?: () => void;
  private onAttackStart?: (comboStep: number) => void;
  private onAttackStrike?: (comboStep: number) => void;
  private onKickStart?: () => void;
  private onKickStrike?: () => void;
  private onDodgeStart?: () => void;
  private onShadowDashStart?: (dirX: number, dirZ: number) => void;
  private onSpecialTrigger?: () => void;

  constructor(
    spawnPos: THREE.Vector3,
    spawnYaw: number,
    colliders: ColliderBox[],
    cameraOccluders: THREE.Object3D[],
    domElement: HTMLElement,
    callbacks?: {
      onPointerLockChange?: (locked: boolean) => void;
      onUserInteraction?: () => void;
      onAttackStart?: (comboStep: number) => void;
      onAttackStrike?: (comboStep: number) => void;
      onKickStart?: () => void;
      onKickStrike?: () => void;
      onDodgeStart?: () => void;
      onShadowDashStart?: (dirX: number, dirZ: number) => void;
      onSpecialTrigger?: () => void;
    },
  ) {
    this.position.copy(spawnPos);
    this.characterYaw = spawnYaw;
    // Place camera behind player's initial facing direction
    this.cameraYaw = spawnYaw + Math.PI;
    this.colliders = colliders;
    this.cameraOccluders = cameraOccluders;
    this.domElement = domElement;
    this.onPointerLockChange = callbacks?.onPointerLockChange;
    this.onUserInteraction = callbacks?.onUserInteraction;
    this.onAttackStart = callbacks?.onAttackStart;
    this.onAttackStrike = callbacks?.onAttackStrike;
    this.onKickStart = callbacks?.onKickStart;
    this.onKickStrike = callbacks?.onKickStrike;
    this.onDodgeStart = callbacks?.onDodgeStart;
    this.onShadowDashStart = callbacks?.onShadowDashStart;
    this.onSpecialTrigger = callbacks?.onSpecialTrigger;

    this.bindEvents();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.joystickX = 0;
      this.joystickY = 0;
      this.touchBlock = false;
      this.isDraggingMouse = false;
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.domElement) {
        const res = this.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Gracefully ignore if browser/iframe blocks pointer lock — drag orbit still works
          });
        }
      }
    } catch {
      // Fallback drag orbit remains active
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickX = THREE.MathUtils.clamp(x, -1, 1);
    this.joystickY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public getTouchSprint(): boolean {
    return this.touchSprint;
  }

  public setTouchBlock(active: boolean): void {
    this.touchBlock = active;
  }

  public triggerCameraShake(intensity: number, duration = 0.18): void {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = Math.min(0.24, intensity);
      this.shakeDuration = Math.max(0.06, duration);
      this.shakeTimer = this.shakeDuration;
    }
  }

  public resolveExternalPush(pushX: number, pushZ: number): void {
    this.position.x += pushX;
    this.resolveHorizontalCollisions('x');
    this.position.z += pushZ;
    this.resolveHorizontalCollisions('z');
  }

  public setCinematicFocus(target: THREE.Vector3 | null): void {
    if (target) {
      if (!this.cinematicTarget) {
        this.cinematicElapsed = 0;
      }
      this.cinematicTarget = target.clone();
    } else {
      this.cinematicTarget = null;
      this.cinematicElapsed = 0;
    }
  }

  public updateCinematicFocus(target: THREE.Vector3): void {
    if (this.cinematicTarget) {
      this.cinematicTarget.copy(target);
    }
  }

  public triggerJump(): void {
    if (this.enabled) {
      this.jumpQueued = true;
    }
  }

  public triggerAttack(): void {
    if (
      !this.enabled ||
      this.attackTimer > 0 ||
      this.kickTimer > 0 ||
      this.dodgeTimer > 0 ||
      this.shadowDashTimer > 0
    ) {
      return;
    }
    this.comboStep = (this.comboStep + 1) % 3;
    this.attackTimer = this.attackDuration;
    this.attackHitTriggered = false;
    this.onAttackStart?.(this.comboStep);
  }

  public triggerLegKick(): boolean {
    if (
      !this.enabled ||
      this.kickCooldown > 0 ||
      this.kickTimer > 0 ||
      this.attackTimer > 0 ||
      this.dodgeTimer > 0 ||
      this.shadowDashTimer > 0
    ) {
      return false;
    }
    this.kickTimer = this.kickDuration;
    this.kickCooldown = this.kickCooldownTotal;
    this.kickHitTriggered = false;
    this.onKickStart?.();
    return true;
  }

  public getKickCooldownRemaining(): number {
    return this.kickCooldown;
  }

  public getKickCooldownTotal(): number {
    return this.kickCooldownTotal;
  }

  public resetKickCooldown(): void {
    this.kickCooldown = 0;
    this.kickTimer = 0;
  }

  public setShadowDashUnlocked(unlocked: boolean): void {
    this.shadowDashUnlocked = unlocked;
  }

  public getShadowDashCooldownRemaining(): number {
    return this.shadowDashCooldown;
  }

  public getShadowDashCooldownTotal(): number {
    return SHADOW_DASH_CONFIG.cooldownSeconds;
  }

  public isShadowDashActive(): boolean {
    return this.shadowDashTimer > 0;
  }

  public resetShadowDash(): void {
    this.shadowDashTimer = 0;
    this.shadowDashInvulnTimer = 0;
    this.shadowDashCooldown = 0;
  }

  public triggerShadowDash(): boolean {
    if (
      !this.enabled ||
      !this.shadowDashUnlocked ||
      this.shadowDashTimer > 0 ||
      this.shadowDashCooldown > 0
    ) {
      return false;
    }

    // Interrupt active attack/kick/dodge cleanly so animations never become stuck
    this.attackTimer = 0;
    this.attackHitTriggered = false;
    this.kickTimer = 0;
    this.kickHitTriggered = false;
    this.dodgeTimer = 0;

    // Compute live movement direction from active keys/joystick, or fallback to facing direction
    let inputForward = 0;
    let inputRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;
    inputRight += this.joystickX;
    inputForward += this.joystickY;

    let dx = Math.sin(this.characterYaw);
    let dz = Math.cos(this.characterYaw);
    if (Math.hypot(inputForward, inputRight) > 0.08) {
      _forward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
      _right.crossVectors(_forward, _up).normalize();
      _moveDir.set(0, 0, 0);
      _moveDir.addScaledVector(_forward, inputForward);
      _moveDir.addScaledVector(_right, inputRight);
      if (_moveDir.lengthSq() > 0.0001) {
        _moveDir.normalize();
        dx = _moveDir.x;
        dz = _moveDir.z;
      }
    }

    const len = Math.hypot(dx, dz) || 1;
    this.shadowDashDirX = dx / len;
    this.shadowDashDirZ = dz / len;
    this.characterYaw = Math.atan2(this.shadowDashDirX, this.shadowDashDirZ);

    this.shadowDashTimer = SHADOW_DASH_CONFIG.durationSeconds;
    this.shadowDashInvulnTimer = SHADOW_DASH_CONFIG.invulnerabilityDuration;
    this.shadowDashCooldown = SHADOW_DASH_CONFIG.cooldownSeconds;

    this.onShadowDashStart?.(this.shadowDashDirX, this.shadowDashDirZ);
    return true;
  }

  public triggerDodge(): void {
    if (!this.enabled || this.dodgeTimer > 0 || this.dodgeCooldown > 0 || this.shadowDashTimer > 0) {
      return;
    }
    this.dodgeTimer = 0.32;
    this.dodgeCooldown = 0.65;
    // Dash in current input direction or character forward
    let dx = Math.sin(this.characterYaw);
    let dz = Math.cos(this.characterYaw);
    if (_moveDir.lengthSq() > 0.05) {
      dx = _moveDir.x;
      dz = _moveDir.z;
    }
    const len = Math.hypot(dx, dz) || 1;
    this.dodgeDirX = dx / len;
    this.dodgeDirZ = dz / len;
    this.onDodgeStart?.();
  }

  public triggerSpecial(): void {
    if (!this.enabled) return;
    this.onSpecialTrigger?.();
  }

  public addCameraDelta(dx: number, dy: number): void {
    if (!this.enabled) return;
    const sensitivity = 0.0042;
    this.cameraYaw -= dx * sensitivity;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch + dy * sensitivity,
      -0.25,
      1.05,
    );
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.jumpQueued = true;
    } else if (e.code === 'KeyJ') {
      this.triggerAttack();
    } else if (e.code === 'KeyK') {
      this.triggerLegKick();
    } else if (e.code === 'KeyQ') {
      this.triggerDodge();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      this.triggerShadowDash();
    } else if (e.code === 'KeyX' || e.code === 'Digit1') {
      this.triggerSpecial();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (!this.enabled) return;
    this.onUserInteraction?.();
    if (this.pointerLocked && e.button === 0) {
      this.triggerAttack();
      return;
    }
    if (e.button === 0 || e.button === 2) {
      this.isDraggingMouse = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handleMouseUp = () => {
    this.isDraggingMouse = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.enabled) return;
    if (this.pointerLocked) {
      this.addCameraDelta(e.movementX, e.movementY);
    } else if (this.isDraggingMouse) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.addCameraDelta(dx, dy);
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.enabled) return;
    this.cameraDesiredDistance = THREE.MathUtils.clamp(
      this.cameraDesiredDistance + e.deltaY * 0.003,
      2.6,
      6.4,
    );
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    this.onPointerLockChange?.(this.pointerLocked);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.isDraggingMouse = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.domElement.addEventListener('mousedown', this.handleMouseDown);
    this.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  public update(delta: number, camera: THREE.PerspectiveCamera, hasStamina: boolean): ControllerStepResult {
    const dt = Math.min(delta, 0.05);

    // 1. Gather movement intent (keyboard + virtual joystick)
    let inputForward = 0;
    let inputRight = 0;

    if (this.enabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;

      inputRight += this.joystickX;
      inputForward += this.joystickY;
    }

    const inputLen = Math.hypot(inputForward, inputRight);
    if (inputLen > 1) {
      inputForward /= inputLen;
      inputRight /= inputLen;
    }

    // Combat & Skill timers (centralized frame-loop driven, zero setTimeout)
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    this.shadowDashCooldown = Math.max(0, this.shadowDashCooldown - dt);
    this.shadowDashInvulnTimer = Math.max(0, this.shadowDashInvulnTimer - dt);
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    }
    let shadowDashProgress = 0;
    if (this.shadowDashTimer > 0) {
      this.shadowDashTimer = Math.max(0, this.shadowDashTimer - dt);
      shadowDashProgress =
        1 - this.shadowDashTimer / Math.max(0.01, SHADOW_DASH_CONFIG.durationSeconds);
    }

    let attackProgress = 0;
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      attackProgress = 1 - this.attackTimer / this.attackDuration;
      // Trigger hit right at full fist extension (0.42 of punch cycle)
      if (!this.attackHitTriggered && attackProgress >= 0.42) {
        this.attackHitTriggered = true;
        this.onAttackStrike?.(this.comboStep);
      }
    }

    let kickProgress = 0;
    if (this.kickTimer > 0) {
      this.kickTimer = Math.max(0, this.kickTimer - dt);
      kickProgress = 1 - this.kickTimer / this.kickDuration;
      if (!this.kickHitTriggered && kickProgress >= 0.40) {
        this.kickHitTriggered = true;
        this.onKickStrike?.();
      }
    }

    const isShadowDashing = this.shadowDashTimer > 0;
    const isAttacking = this.attackTimer > 0;
    const isKicking = this.kickTimer > 0;
    const isDodging = this.dodgeTimer > 0;
    const isBlocking =
      !isShadowDashing &&
      !isAttacking &&
      !isKicking &&
      !isDodging &&
      this.enabled &&
      (this.keys.has('KeyC') || this.touchBlock);

    const sprintInputHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const isMoving = inputLen > 0.08;
    const isSprinting =
      sprintInputHeld &&
      hasStamina &&
      isMoving &&
      !isShadowDashing &&
      !isBlocking &&
      !isDodging &&
      !isAttacking &&
      !isKicking;

    // Smooth acceleration/deceleration speed cap so sprinting ramps smoothly and preserves air momentum
    let desiredCap = this.walkSpeed;
    if (isBlocking) {
      desiredCap = this.walkSpeed * 0.55;
    } else if (isAttacking || isKicking) {
      desiredCap = this.walkSpeed * 0.78;
    } else if (sprintInputHeld && hasStamina && isMoving) {
      desiredCap = this.sprintSpeed;
    } else if (!this.grounded && this.currentMoveSpeedCap > this.walkSpeed) {
      desiredCap = this.currentMoveSpeedCap;
    }

    const capRate = desiredCap > this.currentMoveSpeedCap ? 6.5 : 8.5;
    this.currentMoveSpeedCap = THREE.MathUtils.damp(
      this.currentMoveSpeedCap,
      desiredCap,
      capRate,
      dt,
    );

    const targetSpeed = isMoving ? this.currentMoveSpeedCap * Math.min(inputLen, 1) : 0;

    // Camera-relative horizontal basis vectors
    _forward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    _right.crossVectors(_forward, _up).normalize();

    _moveDir.set(0, 0, 0);
    if (isMoving) {
      _moveDir.addScaledVector(_forward, inputForward);
      _moveDir.addScaledVector(_right, inputRight);
      if (_moveDir.lengthSq() > 0.0001) {
        _moveDir.normalize();
      }
    }

    if (isShadowDashing) {
      this.velocityX = this.shadowDashDirX * SHADOW_DASH_CONFIG.speed;
      this.velocityZ = this.shadowDashDirZ * SHADOW_DASH_CONFIG.speed;
    } else if (isDodging) {
      this.velocityX = this.dodgeDirX * 10.6;
      this.velocityZ = this.dodgeDirZ * 10.6;
    } else if (isAttacking && attackProgress >= 0.25 && attackProgress <= 0.48) {
      // Crisp forward combat lunge into punch extension
      const lungeSpeed = 3.2;
      this.velocityX = THREE.MathUtils.damp(
        this.velocityX,
        Math.sin(this.characterYaw) * lungeSpeed,
        16,
        dt,
      );
      this.velocityZ = THREE.MathUtils.damp(
        this.velocityZ,
        Math.cos(this.characterYaw) * lungeSpeed,
        16,
        dt,
      );
    } else if (isKicking && kickProgress >= 0.18 && kickProgress <= 0.52) {
      // Snappy forward snap-kick momentum
      const kickLunge = 2.6;
      this.velocityX = THREE.MathUtils.damp(
        this.velocityX,
        Math.sin(this.characterYaw) * kickLunge,
        14,
        dt,
      );
      this.velocityZ = THREE.MathUtils.damp(
        this.velocityZ,
        Math.cos(this.characterYaw) * kickLunge,
        14,
        dt,
      );
    } else {
      const accel = !this.grounded ? 5.5 : isMoving ? 10.5 : 13.0;
      this.velocityX = THREE.MathUtils.damp(this.velocityX, _moveDir.x * targetSpeed, accel, dt);
      this.velocityZ = THREE.MathUtils.damp(this.velocityZ, _moveDir.z * targetSpeed, accel, dt);
    }

    // 2. Jump & Gravity (works seamlessly while walking or sprinting)
    let justJumped = false;
    if (this.jumpQueued && this.grounded && !isShadowDashing) {
      this.velocityY = this.jumpVelocity;
      this.grounded = false;
      justJumped = true;
    }
    this.jumpQueued = false;

    const wasGrounded = this.grounded;
    this.velocityY -= this.gravity * dt;

    // 3. Apply X & Z movement with sub-stepped sliding AABB collision (prevents wall tunneling at 18 m/s dash)
    const dispX = this.velocityX * dt;
    const dispZ = this.velocityZ * dt;
    const subSteps = Math.max(1, Math.ceil(Math.hypot(dispX, dispZ) / 0.22));
    const stepX = dispX / subSteps;
    const stepZ = dispZ / subSteps;

    for (let s = 0; s < subSteps; s++) {
      this.position.x += stepX;
      this.resolveHorizontalCollisions('x');
      this.position.z += stepZ;
      this.resolveHorizontalCollisions('z');
    }

    // 4. Vertical ground resolution (floor at y = 0)
    this.position.y += this.velocityY * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocityY = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    const justLanded = !wasGrounded && this.grounded;

    // 5. Smooth character facing toward movement vector (or dash vector)
    const horizontalSpeed = Math.hypot(this.velocityX, this.velocityZ);
    if (isShadowDashing) {
      const targetYaw = Math.atan2(this.shadowDashDirX, this.shadowDashDirZ);
      let diff = targetYaw - this.characterYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.characterYaw += diff * (1 - Math.exp(-24 * dt));
    } else if (horizontalSpeed > 0.25 && _moveDir.lengthSq() > 0.01 && !isAttacking && !isKicking) {
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.characterYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.characterYaw += diff * (1 - Math.exp(-12 * dt));
    }

    // 6. Third-Person Camera Orbit + Dynamic Dash & Cinematic Choreography + Wall Occlusion
    const sprintSpeedRatio = THREE.MathUtils.clamp(
      (horizontalSpeed - this.walkSpeed) / Math.max(0.1, this.sprintSpeed - this.walkSpeed),
      0,
      1,
    );
    const dashCurve = isShadowDashing ? Math.sin(shadowDashProgress * Math.PI) : 0;
    let targetFov = 58 + sprintSpeedRatio * 5.0 + dashCurve * 9.5;
    let activePitch = this.cameraPitch;
    let desiredDist = this.cameraDesiredDistance + dashCurve * 0.36;

    if (this.cinematicTarget) {
      this.cinematicElapsed += dt;
      if (this.cinematicElapsed < 1.25) {
        // Phase 1: Look upward at sky-descent & widen FOV dramatically
        targetFov = 66;
        activePitch = -0.14;
        desiredDist = 4.6;
        const lookX = THREE.MathUtils.lerp(this.position.x, this.cinematicTarget.x, 0.82);
        const lookY = Math.max(1.6, this.cinematicTarget.y * 0.72 + 1.35);
        const lookZ = THREE.MathUtils.lerp(this.position.z, this.cinematicTarget.z, 0.82);
        _camTarget.set(lookX, lookY, lookZ);

        const targetCamYaw = Math.atan2(
          this.position.x - this.cinematicTarget.x,
          this.position.z - this.cinematicTarget.z,
        );
        let yawDiff = targetCamYaw - this.cameraYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.cameraYaw += yawDiff * (1 - Math.exp(-5.5 * dt));
      } else {
        // Phase 2: Dramatic low-angle push-in orbit during Guardian landing & roar
        const roarT = Math.min(1, (this.cinematicElapsed - 1.25) / 1.5);
        targetFov = 64 - roarT * 8;
        activePitch = 0.08;
        desiredDist = 4.2 - roarT * 0.95;
        const lookX = THREE.MathUtils.lerp(this.position.x, this.cinematicTarget.x, 0.88);
        const lookY = 1.48;
        const lookZ = THREE.MathUtils.lerp(this.position.z, this.cinematicTarget.z, 0.88);
        _camTarget.set(lookX, lookY, lookZ);
        this.cameraYaw += 0.24 * dt;
      }
    } else {
      _camTarget.set(this.position.x, this.position.y + 1.46, this.position.z);
    }

    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, isShadowDashing ? 12 : 6, dt);
      camera.updateProjectionMatrix();
    }

    const cosPitch = Math.cos(activePitch);
    const sinPitch = Math.sin(activePitch);
    const offsetX = Math.sin(this.cameraYaw) * cosPitch;
    const offsetY = sinPitch;
    const offsetZ = Math.cos(this.cameraYaw) * cosPitch;

    _rayDir.set(offsetX, offsetY, offsetZ).normalize();
    this.raycaster.set(_camTarget, _rayDir);
    this.raycaster.near = 0.2;
    this.raycaster.far = desiredDist + 0.35;

    let maxSafeDistance = desiredDist;
    const hits = this.raycaster.intersectObjects(this.cameraOccluders, false);
    if (hits.length > 0) {
      maxSafeDistance = Math.max(0.85, hits[0].distance - 0.35);
    }

    if (maxSafeDistance < this.currentCameraDistance) {
      this.currentCameraDistance = maxSafeDistance;
    } else {
      this.currentCameraDistance = THREE.MathUtils.damp(
        this.currentCameraDistance,
        maxSafeDistance,
        8,
        dt,
      );
    }

    _desiredCamPos
      .copy(_camTarget)
      .addScaledVector(_rayDir, this.currentCameraDistance);

    if (_desiredCamPos.y < 0.45) {
      _desiredCamPos.y = 0.45;
    }

    // Subtle damped camera shake applied safely after occlusion
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / this.shakeDuration;
      const amp = this.shakeIntensity * decay * decay;
      const sx = (Math.random() * 2 - 1) * amp;
      const sy = (Math.random() * 2 - 1) * amp * 0.75;
      _desiredCamPos.x += sx;
      _desiredCamPos.y = Math.max(0.45, _desiredCamPos.y + sy);
      _camTarget.x += sx * 0.4;
      _camTarget.y += sy * 0.4;
    }

    camera.position.copy(_desiredCamPos);
    camera.lookAt(_camTarget);

    let locomotion: LocomotionState = 'idle';
    if (isShadowDashing) {
      locomotion = 'shadow_dash';
    } else if (isDodging) {
      locomotion = 'dodge';
    } else if (isAttacking || isKicking) {
      locomotion = 'attack';
    } else if (isBlocking) {
      locomotion = 'block';
    } else if (!this.grounded) {
      locomotion = 'jump';
    } else if (horizontalSpeed > 4.6) {
      locomotion = 'run';
    } else if (horizontalSpeed > 0.35) {
      locomotion = 'walk';
    }

    return {
      position: this.position,
      yaw: this.characterYaw,
      cameraYaw: this.cameraYaw,
      horizontalSpeed,
      verticalVelocity: this.velocityY,
      grounded: this.grounded,
      locomotion,
      justJumped,
      justLanded,
      isAttacking,
      attackProgress,
      comboStep: this.comboStep,
      isKicking,
      kickProgress,
      isDodging,
      isShadowDashing,
      shadowDashProgress,
      shadowDashCooldownRemaining: this.shadowDashCooldown,
      shadowDashCooldownTotal: SHADOW_DASH_CONFIG.cooldownSeconds,
      shadowDashDirX: this.shadowDashDirX,
      shadowDashDirZ: this.shadowDashDirZ,
      isBlocking,
      isSprinting,
      isInvulnerable: isDodging || this.shadowDashInvulnTimer > 0,
    };
  }

  private resolveHorizontalCollisions(axis: 'x' | 'z'): void {
    const r = this.playerRadius;
    const pyMin = this.position.y;
    const pyMax = this.position.y + this.playerHeight;

    for (let i = 0; i < this.colliders.length; i++) {
      const box = this.colliders[i];
      if (pyMax <= box.minY || pyMin >= box.maxY) continue;

      if (
        this.position.x + r > box.minX &&
        this.position.x - r < box.maxX &&
        this.position.z + r > box.minZ &&
        this.position.z - r < box.maxZ
      ) {
        if (axis === 'x') {
          const overlapLeft = this.position.x + r - box.minX;
          const overlapRight = box.maxX - (this.position.x - r);
          if (overlapLeft < overlapRight) {
            this.position.x = box.minX - r;
          } else {
            this.position.x = box.maxX + r;
          }
          this.velocityX = 0;
        } else {
          const overlapFront = this.position.z + r - box.minZ;
          const overlapBack = box.maxZ - (this.position.z - r);
          if (overlapFront < overlapBack) {
            this.position.z = box.minZ - r;
          } else {
            this.position.z = box.maxZ + r;
          }
          this.velocityZ = 0;
        }
      }
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.domElement.removeEventListener('mousedown', this.handleMouseDown);
    this.domElement.removeEventListener('wheel', this.handleWheel);
  }
}
