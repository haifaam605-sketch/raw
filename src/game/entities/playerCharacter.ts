import * as THREE from 'three';
import { SWORD_UPGRADES } from '../data/hoodies';
import {
  ArmorDefinition,
  CharacterAnimationInput,
  HoodieItem,
  ICharacterModel,
  SwordVisualConfig,
} from '../types';

/**
 * Articulated procedural human character (~1.78m tall, bottom-center pivot at y = 0).
 * Represents a mysterious young man (23–27) in modern streetwear without a hoodie at start,
 * with modular hoodie and 3-stage upgradeable sword layers that equip live.
 * Implements ICharacterModel so it can be swapped for a GLTF/Mixamo model later.
 */
export class ProceduralPlayerCharacter implements ICharacterModel {
  public readonly group: THREE.Group;

  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private chest: THREE.Group;
  private neck: THREE.Group;
  private head: THREE.Group;

  private leftShoulder: THREE.Group;
  private leftElbow: THREE.Group;
  private rightShoulder: THREE.Group;
  private rightElbow: THREE.Group;

  private leftHip: THREE.Group;
  private leftKnee: THREE.Group;
  private rightHip: THREE.Group;
  private rightKnee: THREE.Group;

  private hoodieTorsoGroup: THREE.Group;
  private hoodieLeftSleeve: THREE.Mesh;
  private hoodieRightSleeve: THREE.Mesh;
  private hoodieHeadGroup: THREE.Group;
  private leftStrikeArc: THREE.Mesh;
  private rightStrikeArc: THREE.Mesh;
  private strikeArcMat: THREE.MeshBasicMaterial;
  private kickStrikeArc: THREE.Mesh;
  private kickStrikeArcMat: THREE.MeshBasicMaterial;
  private shadowDashAuraMesh: THREE.Mesh;
  private shadowDashAuraMat: THREE.MeshBasicMaterial;

  // 3-Stage Upgradeable, Destroyer & Titan Sword Rig attached to right hand
  private swordGroup: THREE.Group;
  private swordBladeMesh: THREE.Mesh;
  private swordTipMesh: THREE.Mesh;
  private swordEdgeGlowMesh: THREE.Mesh;
  private swordRuneGroup: THREE.Group;
  private swordWingGroup: THREE.Group;
  private swordBladeMat: THREE.MeshStandardMaterial;
  private swordGuardMat: THREE.MeshStandardMaterial;
  private swordEdgeGlowMat: THREE.MeshStandardMaterial;
  private swordSlashArc: THREE.Mesh;
  private swordSlashArcMat: THREE.MeshBasicMaterial;
  private equippedSwordLevel = 0;

  // Modular 3D Armor Overlay (RAW ARMOR)
  private armorChestGroup: THREE.Group;
  private armorLeftPauldron: THREE.Group;
  private armorRightPauldron: THREE.Group;
  private armorLeftBracer: THREE.Mesh;
  private armorRightBracer: THREE.Mesh;
  private armorLeftGreave: THREE.Mesh;
  private armorRightGreave: THREE.Mesh;
  private armorPlateMat: THREE.MeshStandardMaterial;
  private armorTrimMat: THREE.MeshStandardMaterial;
  private armorGlowMat: THREE.MeshStandardMaterial;

  private hoodieFabricMat: THREE.MeshStandardMaterial;
  private hoodieTrimMat: THREE.MeshStandardMaterial;
  private hoodieEmblemMat: THREE.MeshStandardMaterial;

  private walkPhase = 0;
  private currentIdleBlend = 1;
  private currentWalkBlend = 0;
  private currentRunBlend = 0;
  private currentAirBlend = 0;

  private disposables: Array<{ dispose(): void }> = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'PlayerCharacterRoot';

    // Materials (varied roughness & subtle contrast)
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xb88b6d,
      roughness: 0.72,
      metalness: 0.02,
    });
    // Shadowed mysterious face tone (subtle dark visor-like shadow under brow)
    const shadowFaceMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d26,
      roughness: 0.88,
      metalness: 0.04,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x171412,
      roughness: 0.85,
      metalness: 0.05,
    });
    // Initial casual streetwear (no hoodie): dark olive-slate tee + charcoal overshirt collar/wrap
    const teeMat = new THREE.MeshStandardMaterial({
      color: 0x37413c,
      roughness: 0.86,
      metalness: 0.02,
    });
    const undershirtMat = new THREE.MeshStandardMaterial({
      color: 0x202224,
      roughness: 0.88,
      metalness: 0.03,
    });
    const neckWrapMat = new THREE.MeshStandardMaterial({
      color: 0x1d1c1b,
      roughness: 0.92,
      metalness: 0.02,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x242629,
      roughness: 0.84,
      metalness: 0.04,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x141210,
      roughness: 0.45,
      metalness: 0.25,
    });
    const shoeUpperMat = new THREE.MeshStandardMaterial({
      color: 0x1b1b1d,
      roughness: 0.62,
      metalness: 0.08,
    });
    const shoeSoleMat = new THREE.MeshStandardMaterial({
      color: 0xd6d1c7,
      roughness: 0.78,
      metalness: 0.02,
    });

    this.hoodieFabricMat = new THREE.MeshStandardMaterial({
      color: 0x1c1b1a,
      roughness: 0.9,
      metalness: 0.03,
    });
    this.hoodieTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.55,
      metalness: 0.25,
    });
    this.hoodieEmblemMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.65,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
    });
    this.strikeArcMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.swordBladeMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.22,
      metalness: 0.92,
    });
    this.swordGuardMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.34,
      metalness: 0.85,
    });
    this.swordEdgeGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      roughness: 0.25,
      metalness: 0.5,
    });
    this.swordSlashArcMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.kickStrikeArcMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shadowDashAuraMat = new THREE.MeshBasicMaterial({
      color: 0x7e22ce,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.armorPlateMat = new THREE.MeshStandardMaterial({
      color: 0x1c1926,
      roughness: 0.34,
      metalness: 0.72,
    });
    this.armorTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.26,
      metalness: 0.88,
    });
    this.armorGlowMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    this.disposables.push(
      skinMat,
      shadowFaceMat,
      hairMat,
      teeMat,
      undershirtMat,
      neckWrapMat,
      pantsMat,
      beltMat,
      shoeUpperMat,
      shoeSoleMat,
      this.hoodieFabricMat,
      this.hoodieTrimMat,
      this.hoodieEmblemMat,
      this.strikeArcMat,
      this.swordBladeMat,
      this.swordGuardMat,
      this.swordEdgeGlowMat,
      this.swordSlashArcMat,
      this.kickStrikeArcMat,
      this.shadowDashAuraMat,
      this.armorPlateMat,
      this.armorTrimMat,
      this.armorGlowMat,
    );

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };

    // --- Pelvis (hip center at y = 0.95m) ---
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.95, 0);
    this.group.add(this.pelvis);

    const pelvisMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.2)),
      pantsMat,
    );
    pelvisMesh.position.y = -0.02;
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    this.pelvis.add(pelvisMesh);

    const beltMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.33, 0.045, 0.21)),
      beltMat,
    );
    beltMesh.position.y = 0.055;
    beltMesh.castShadow = true;
    this.pelvis.add(beltMesh);

    // --- Torso & Chest ---
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.07, 0);
    this.pelvis.add(this.torso);

    const waistMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.165, 0.15, 0.24, 12)),
      teeMat,
    );
    waistMesh.scale.set(1.06, 1, 0.68);
    waistMesh.position.y = 0.12;
    waistMesh.castShadow = true;
    waistMesh.receiveShadow = true;
    this.torso.add(waistMesh);

    this.chest = new THREE.Group();
    this.chest.position.set(0, 0.23, 0);
    this.torso.add(this.chest);

    const chestMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.195, 0.165, 0.27, 12)),
      teeMat,
    );
    chestMesh.scale.set(1.12, 1, 0.68);
    chestMesh.position.y = 0.135;
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    this.chest.add(chestMesh);

    // Subtle open jacket / overshirt flaps (gives modern layered streetwear look without hoodie)
    const flapGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.44, 0.03));
    const leftFlap = new THREE.Mesh(flapGeo, undershirtMat);
    leftFlap.position.set(0.105, -0.02, 0.118);
    leftFlap.castShadow = true;
    this.chest.add(leftFlap);

    const rightFlap = new THREE.Mesh(flapGeo, undershirtMat);
    rightFlap.position.set(-0.105, -0.02, 0.118);
    rightFlap.castShadow = true;
    this.chest.add(rightFlap);

    // --- Hoodie Torso Overlay (hidden until RAW BASIC equipped) ---
    this.hoodieTorsoGroup = new THREE.Group();
    this.hoodieTorsoGroup.visible = false;
    this.chest.add(this.hoodieTorsoGroup);

    // Pre-allocated Shadow Dash dark energy sheath (hidden unless SHADOW DASH is active)
    this.shadowDashAuraMesh = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.36, 1.05, 14, 1, true)),
      this.shadowDashAuraMat,
    );
    this.shadowDashAuraMesh.rotation.x = Math.PI * 0.52;
    this.shadowDashAuraMesh.position.set(0, 0.14, 0.12);
    this.shadowDashAuraMesh.visible = false;
    this.torso.add(this.shadowDashAuraMesh);

    const hoodieBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.21, 0.185, 0.52, 14)),
      this.hoodieFabricMat,
    );
    hoodieBody.scale.set(1.14, 1, 0.76);
    hoodieBody.position.y = 0.01;
    hoodieBody.castShadow = true;
    hoodieBody.receiveShadow = true;
    this.hoodieTorsoGroup.add(hoodieBody);

    // Front Kangaroo Pocket
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.14, 0.05)),
      this.hoodieFabricMat,
    );
    pocket.position.set(0, -0.11, 0.145);
    pocket.castShadow = true;
    this.hoodieTorsoGroup.add(pocket);

    // Drawstrings
    const cordGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 6));
    const leftCord = new THREE.Mesh(cordGeo, this.hoodieTrimMat);
    leftCord.position.set(0.055, 0.16, 0.155);
    leftCord.rotation.z = 0.06;
    this.hoodieTorsoGroup.add(leftCord);

    const rightCord = new THREE.Mesh(cordGeo, this.hoodieTrimMat);
    rightCord.position.set(-0.055, 0.16, 0.155);
    rightCord.rotation.z = -0.06;
    this.hoodieTorsoGroup.add(rightCord);

    // RAW Chest Emblem (clean minimal geometric mark)
    const emblemPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.028, 0.014)),
      this.hoodieEmblemMat,
    );
    emblemPlate.position.set(0.085, 0.12, 0.152);
    this.hoodieTorsoGroup.add(emblemPlate);

    // --- Modular Chest Armor Overlay (RAW ARMOR) ---
    this.armorChestGroup = new THREE.Group();
    this.armorChestGroup.visible = false;
    this.chest.add(this.armorChestGroup);

    const cuirass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.3)),
      this.armorPlateMat,
    );
    cuirass.position.set(0, 0.08, 0.015);
    cuirass.castShadow = true;
    this.armorChestGroup.add(cuirass);

    const chestTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.32)),
      this.armorTrimMat,
    );
    chestTrim.position.set(0, 0.21, 0.015);
    this.armorChestGroup.add(chestTrim);

    const chestCore = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.048, 0)),
      this.armorGlowMat,
    );
    chestCore.position.set(0, 0.11, 0.175);
    this.armorChestGroup.add(chestCore);

    const backCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.22, 0.03)),
      this.armorTrimMat,
    );
    backCore.position.set(0, 0.08, -0.15);
    this.armorChestGroup.add(backCore);

    // --- Neck & Mysterious Head ---
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.275, 0);
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.054, 0.062, 0.1, 10)),
      skinMat,
    );
    neckMesh.position.y = 0.04;
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    // High dark collar / neck gaiter partially veiling lower jaw for mystery
    const collarWrap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.084, 0.095, 0.085, 12)),
      neckWrapMat,
    );
    collarWrap.position.y = 0.05;
    collarWrap.castShadow = true;
    this.neck.add(collarWrap);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.095, 0);
    this.neck.add(this.head);

    // Cranium + Jaw (sculpted silhouette, obscured eyes/face)
    const skullMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.108, 14, 12)),
      skinMat,
    );
    skullMesh.scale.set(0.92, 1.12, 1.0);
    skullMesh.position.y = 0.11;
    skullMesh.castShadow = true;
    this.head.add(skullMesh);

    // Shadowed upper-face mask/brow shadow so identity remains ambiguous
    const faceShadow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.155, 0.075, 0.085)),
      shadowFaceMat,
    );
    faceShadow.position.set(0, 0.108, 0.068);
    this.head.add(faceShadow);

    // Subtle nose bridge silhouette
    const noseBridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.022, 0.042, 0.028)),
      skinMat,
    );
    noseBridge.position.set(0, 0.092, 0.106);
    this.head.add(noseBridge);

    // Modern short textured dark hair
    const hairTop = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.114, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      hairMat,
    );
    hairTop.scale.set(0.95, 1.05, 1.04);
    hairTop.position.set(0, 0.125, -0.012);
    hairTop.castShadow = true;
    this.head.add(hairTop);

    // Front fringe casting shadow over brow
    const hairFringe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.17, 0.048, 0.075)),
      hairMat,
    );
    hairFringe.position.set(0, 0.165, 0.072);
    hairFringe.rotation.x = 0.25;
    hairFringe.castShadow = true;
    this.head.add(hairFringe);

    // --- Raised Hoodie Hood (attached to head, visible when RAW BASIC equipped) ---
    this.hoodieHeadGroup = new THREE.Group();
    this.hoodieHeadGroup.visible = false;
    this.head.add(this.hoodieHeadGroup);

    const hoodShell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.148, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72)),
      this.hoodieFabricMat,
    );
    hoodShell.scale.set(1.0, 1.12, 1.15);
    hoodShell.position.set(0, 0.115, -0.025);
    hoodShell.rotation.x = -0.18;
    hoodShell.castShadow = true;
    this.hoodieHeadGroup.add(hoodShell);

    const hoodRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.122, 0.022, 8, 18, Math.PI * 1.35)),
      this.hoodieFabricMat,
    );
    hoodRim.position.set(0, 0.11, 0.078);
    hoodRim.rotation.z = -Math.PI * 0.175;
    hoodRim.rotation.x = 0.22;
    hoodRim.castShadow = true;
    this.hoodieHeadGroup.add(hoodRim);

    // --- Arms ---
    const createArm = (side: 1 | -1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.245, 0.225, 0);
      this.chest.add(shoulder);

      // Short sleeve tee cap
      const sleeve = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.058, 0.052, 0.15, 10)),
        teeMat,
      );
      sleeve.position.y = -0.065;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      // Hoodie long upper sleeve (hidden initially)
      const hoodieSleeve = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.066, 0.056, 0.27, 10)),
        this.hoodieFabricMat,
      );
      hoodieSleeve.position.y = -0.125;
      hoodieSleeve.castShadow = true;
      hoodieSleeve.visible = false;
      shoulder.add(hoodieSleeve);

      const upperArm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.044, 0.039, 0.25, 10)),
        skinMat,
      );
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      // Armor Pauldron + Bracer
      const pauldron = new THREE.Group();
      pauldron.position.set(side * 0.02, 0.01, 0);
      pauldron.visible = false;
      shoulder.add(pauldron);

      const pauldronShell = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.082, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)),
        this.armorPlateMat,
      );
      pauldronShell.rotation.z = side * -0.35;
      pauldronShell.castShadow = true;
      pauldron.add(pauldronShell);

      const pauldronTrim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.095, 0.022, 0.11)),
        this.armorTrimMat,
      );
      pauldronTrim.position.set(side * 0.01, -0.02, 0);
      pauldronTrim.rotation.z = side * -0.35;
      pauldron.add(pauldronTrim);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.27, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.038, 0.031, 0.24, 10)),
        skinMat,
      );
      forearm.position.y = -0.12;
      forearm.castShadow = true;
      elbow.add(forearm);

      const armorBracer = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.046, 0.039, 0.18, 10)),
        this.armorPlateMat,
      );
      armorBracer.position.y = -0.13;
      armorBracer.visible = false;
      elbow.add(armorBracer);

      const hand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.048, 0.085, 0.062)),
        skinMat,
      );
      hand.position.y = -0.265;
      hand.castShadow = true;
      elbow.add(hand);

      const strikeArc = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(0.075, 0.145, 16, 1, -0.5, Math.PI * 0.95)),
        this.strikeArcMat,
      );
      strikeArc.position.set(0, -0.27, 0.04);
      strikeArc.rotation.y = Math.PI / 2;
      strikeArc.visible = false;
      elbow.add(strikeArc);

      return { shoulder, elbow, hoodieSleeve, strikeArc, pauldron, armorBracer };
    };

    const leftArm = createArm(1);
    this.leftShoulder = leftArm.shoulder;
    this.leftElbow = leftArm.elbow;
    this.hoodieLeftSleeve = leftArm.hoodieSleeve;
    this.leftStrikeArc = leftArm.strikeArc;
    this.armorLeftPauldron = leftArm.pauldron;
    this.armorLeftBracer = leftArm.armorBracer;

    const rightArm = createArm(-1);
    this.rightShoulder = rightArm.shoulder;
    this.rightElbow = rightArm.elbow;
    this.hoodieRightSleeve = rightArm.hoodieSleeve;
    this.rightStrikeArc = rightArm.strikeArc;
    this.armorRightPauldron = rightArm.pauldron;
    this.armorRightBracer = rightArm.armorBracer;

    // --- 3-Stage Upgradeable Sword mounted in Right Hand ---
    this.swordGroup = new THREE.Group();
    this.swordGroup.position.set(0, -0.275, 0.03);
    // Point blade forward (+Z) from gripped fist
    this.swordGroup.rotation.x = Math.PI * 0.48;
    this.swordGroup.visible = false;
    this.rightElbow.add(this.swordGroup);

    const grip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 8)),
      beltMat,
    );
    grip.position.y = -0.02;
    this.swordGroup.add(grip);

    const pommel = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.032, 0)),
      this.swordGuardMat,
    );
    pommel.position.y = -0.13;
    this.swordGroup.add(pommel);

    const crossGuard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.21, 0.036, 0.048)),
      this.swordGuardMat,
    );
    crossGuard.position.y = 0.085;
    crossGuard.castShadow = true;
    this.swordGroup.add(crossGuard);

    this.swordBladeMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.052, 0.72, 0.015)),
      this.swordBladeMat,
    );
    this.swordBladeMesh.position.y = 0.46;
    this.swordBladeMesh.castShadow = true;
    this.swordGroup.add(this.swordBladeMesh);

    this.swordTipMesh = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.036, 0.14, 4)),
      this.swordBladeMat,
    );
    this.swordTipMesh.rotation.y = Math.PI / 4;
    this.swordTipMesh.position.y = 0.89;
    this.swordGroup.add(this.swordTipMesh);

    this.swordEdgeGlowMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.68, 0.007)),
      this.swordEdgeGlowMat,
    );
    this.swordEdgeGlowMesh.position.y = 0.45;
    this.swordGroup.add(this.swordEdgeGlowMesh);

    // Extra Wings & Floating Runes for Destroyer Lv3-4 & RAW TITAN SWORD
    this.swordWingGroup = new THREE.Group();
    this.swordWingGroup.visible = false;
    this.swordGroup.add(this.swordWingGroup);

    const wingGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.025));
    const wingL = new THREE.Mesh(wingGeo, this.swordGuardMat);
    wingL.position.set(0.12, 0.14, 0);
    wingL.rotation.z = 0.55;
    const wingR = new THREE.Mesh(wingGeo, this.swordGuardMat);
    wingR.position.set(-0.12, 0.14, 0);
    wingR.rotation.z = -0.55;
    const coreCrystal = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.042, 0)),
      this.swordEdgeGlowMat,
    );
    coreCrystal.position.set(0, 0.09, 0.032);
    this.swordWingGroup.add(wingL, wingR, coreCrystal);

    this.swordRuneGroup = new THREE.Group();
    this.swordRuneGroup.visible = false;
    this.swordGroup.add(this.swordRuneGroup);

    const runeGeo = trackGeo(new THREE.OctahedronGeometry(0.025, 0));
    for (let r = 0; r < 3; r++) {
      const rune = new THREE.Mesh(runeGeo, this.swordEdgeGlowMat);
      rune.position.set(r % 2 === 0 ? 0.062 : -0.062, 0.28 + r * 0.2, 0);
      this.swordRuneGroup.add(rune);
    }

    this.swordSlashArc = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.32, 0.78, 22, 1, -0.35, Math.PI * 1.1)),
      this.swordSlashArcMat,
    );
    this.swordSlashArc.position.set(0, 0.48, 0);
    this.swordSlashArc.rotation.y = Math.PI / 2;
    this.swordSlashArc.visible = false;
    this.swordGroup.add(this.swordSlashArc);

    // --- Legs ---
    const createLeg = (side: 1 | -1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.1, -0.05, 0);
      this.pelvis.add(hip);

      const thigh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.082, 0.066, 0.43, 10)),
        pantsMat,
      );
      thigh.position.y = -0.215;
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.062, 0.048, 0.41, 10)),
        pantsMat,
      );
      shin.position.y = -0.205;
      shin.castShadow = true;
      shin.receiveShadow = true;
      knee.add(shin);

      const greave = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.088, 0.24, 0.065)),
        this.armorPlateMat,
      );
      greave.position.set(0, -0.18, 0.036);
      greave.visible = false;
      knee.add(greave);

      // Sneaker (upper + contrast sole, grounded cleanly at y = 0)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.425, 0.032);
      knee.add(shoeGroup);

      const shoeUpper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.096, 0.062, 0.215)),
        shoeUpperMat,
      );
      shoeUpper.position.y = 0.015;
      shoeUpper.castShadow = true;
      shoeGroup.add(shoeUpper);

      const shoeSole = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.102, 0.024, 0.222)),
        shoeSoleMat,
      );
      shoeSole.position.y = -0.028;
      shoeSole.castShadow = true;
      shoeGroup.add(shoeSole);

      return { hip, knee, shoeGroup, greave };
    };

    const leftLeg = createLeg(1);
    this.leftHip = leftLeg.hip;
    this.leftKnee = leftLeg.knee;
    this.armorLeftGreave = leftLeg.greave;

    const rightLeg = createLeg(-1);
    this.rightHip = rightLeg.hip;
    this.rightKnee = rightLeg.knee;
    this.armorRightGreave = rightLeg.greave;

    // Kick strike arc attached to right shin/foot
    this.kickStrikeArc = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.18, 0.36, 18, 1, -0.4, Math.PI * 0.95)),
      this.kickStrikeArcMat,
    );
    this.kickStrikeArc.position.set(0, -0.38, 0.14);
    this.kickStrikeArc.rotation.y = Math.PI / 2;
    this.kickStrikeArc.visible = false;
    this.rightKnee.add(this.kickStrikeArc);
  }

  public setEquippedHoodie(hoodie: HoodieItem | null): void {
    const equipped = hoodie !== null;
    this.hoodieTorsoGroup.visible = equipped;
    this.hoodieHeadGroup.visible = equipped;
    this.hoodieLeftSleeve.visible = equipped;
    this.hoodieRightSleeve.visible = equipped;

    if (hoodie) {
      this.hoodieFabricMat.color.setHex(hoodie.visualConfig.fabricColor);
      this.hoodieTrimMat.color.setHex(hoodie.visualConfig.trimColor);
      this.hoodieEmblemMat.color.setHex(hoodie.visualConfig.emblemColor);
      const emissiveHex = hoodie.visualConfig.emissiveColor ?? 0x78350f;
      this.hoodieEmblemMat.emissive.setHex(emissiveHex);
      this.hoodieEmblemMat.emissiveIntensity = hoodie.visualConfig.emissiveColor ? 1.2 : 0.35;
      this.strikeArcMat.color.setHex(hoodie.specialAbility ? 0xd8b4fe : 0xfef08a);
    } else {
      this.strikeArcMat.color.setHex(0xfef08a);
    }
  }

  public setEquippedArmor(armor: ArmorDefinition | null): void {
    const equipped = armor !== null;
    this.armorChestGroup.visible = equipped;
    this.armorLeftPauldron.visible = equipped;
    this.armorRightPauldron.visible = equipped;
    this.armorLeftBracer.visible = equipped;
    this.armorRightBracer.visible = equipped;
    this.armorLeftGreave.visible = equipped;
    this.armorRightGreave.visible = equipped;

    if (armor) {
      this.armorPlateMat.color.setHex(armor.visualConfig.plateColor);
      this.armorTrimMat.color.setHex(armor.visualConfig.trimColor);
      this.armorGlowMat.color.setHex(armor.visualConfig.coreGlowColor);
      this.armorGlowMat.emissive.setHex(armor.visualConfig.coreGlowColor);
    }
  }

  public setSwordLevel(level: number, customVisual?: SwordVisualConfig | null): void {
    const safeLevel = Math.max(0, Math.min(3, Math.floor(level)));
    this.equippedSwordLevel = safeLevel;
    this.swordGroup.visible = safeLevel > 0 || Boolean(customVisual);
    if (!this.swordGroup.visible) {
      this.swordWingGroup.visible = false;
      this.swordRuneGroup.visible = false;
      return;
    }

    const stage = safeLevel > 0 ? SWORD_UPGRADES[safeLevel - 1] : null;
    const visual = customVisual ?? stage?.visualConfig;
    if (visual) {
      this.swordBladeMat.color.setHex(visual.bladeColor);
      this.swordGuardMat.color.setHex(visual.guardColor);
      this.swordEdgeGlowMat.color.setHex(visual.edgeGlowColor);
      this.swordEdgeGlowMat.emissive.setHex(visual.edgeGlowColor);
      this.swordSlashArcMat.color.setHex(visual.edgeGlowColor);

      const variant = visual.variant ?? 'standard';
      const upgLevel = visual.upgradeLevel ?? (customVisual ? 3 : safeLevel);

      this.swordEdgeGlowMat.emissiveIntensity =
        variant === 'titan'
          ? 2.4
          : variant === 'destroyer'
            ? 1.25 + upgLevel * 0.45
            : 0.85 + Math.max(1, safeLevel) * 0.45;

      this.swordWingGroup.visible =
        variant === 'titan' || (variant === 'destroyer' && upgLevel >= 2);
      this.swordRuneGroup.visible =
        variant === 'titan' || (variant === 'destroyer' && upgLevel >= 3);

      if (variant === 'titan') {
        this.swordGroup.scale.set(1.36, 1.48, 1.25);
      } else if (variant === 'destroyer') {
        const s = 1.12 + upgLevel * 0.08;
        this.swordGroup.scale.set(1.1 + upgLevel * 0.06, s, 1.1);
      } else {
        const tier = customVisual ? 3 : safeLevel;
        const scaleFactor = 1 + (tier - 1) * 0.14;
        this.swordGroup.scale.set(1 + (tier - 1) * 0.08, scaleFactor, 1);
      }
    }
  }

  public updateAnimation(input: CharacterAnimationInput): void {
    const {
      locomotion,
      horizontalSpeed,
      verticalVelocity,
      grounded,
      isAttacking,
      attackProgress,
      comboStep = 0,
      swordLevel = this.equippedSwordLevel,
      isKicking = false,
      kickProgress = 0,
      isDodging,
      isShadowDashing = false,
      shadowDashProgress = 0,
      isBlocking,
      isSpecialActive,
      delta,
      elapsed,
    } = input;
    const dt = Math.min(delta, 0.05);

    const targetIdle =
      locomotion === 'idle' && grounded && !isAttacking && !isKicking && !isShadowDashing ? 1 : 0;
    const targetWalk =
      locomotion === 'walk' && grounded && !isAttacking && !isKicking && !isShadowDashing ? 1 : 0;
    const targetRun =
      locomotion === 'run' && grounded && !isAttacking && !isKicking && !isShadowDashing ? 1 : 0;
    const targetAir = !grounded && !isShadowDashing ? 1 : 0;

    this.currentIdleBlend = THREE.MathUtils.damp(this.currentIdleBlend, targetIdle, 10, dt);
    this.currentWalkBlend = THREE.MathUtils.damp(this.currentWalkBlend, targetWalk, 10, dt);
    this.currentRunBlend = THREE.MathUtils.damp(this.currentRunBlend, targetRun, 10, dt);
    this.currentAirBlend = THREE.MathUtils.damp(this.currentAirBlend, targetAir, 12, dt);

    // Advance stride phase proportional to movement speed
    const strideFreq =
      locomotion === 'run' ? 11.8 : locomotion === 'walk' ? 7.2 : 0;
    this.walkPhase += dt * strideFreq * (0.45 + Math.min(horizontalSpeed / 4.5, 1.15));

    const sinP = Math.sin(this.walkPhase);
    const cosP = Math.cos(this.walkPhase);

    // Leg swing amplitudes
    const walkLegAmp = 0.52;
    const runLegAmp = 0.92;
    const legSwing =
      sinP * (walkLegAmp * this.currentWalkBlend + runLegAmp * this.currentRunBlend);

    // Airborne tuck
    const airHipPitch = this.currentAirBlend * (verticalVelocity > 0 ? -0.35 : -0.18);
    const airKneeBend = this.currentAirBlend * (verticalVelocity > 0 ? 0.65 : 0.35);

    let leftHipX = legSwing + airHipPitch * 0.8;
    let rightHipX = -legSwing + airHipPitch * 1.15;

    const leftKneeSwing = Math.max(0, -cosP) * (0.65 * this.currentWalkBlend + 1.08 * this.currentRunBlend);
    const rightKneeSwing = Math.max(0, cosP) * (0.65 * this.currentWalkBlend + 1.08 * this.currentRunBlend);
    let leftKneeX = leftKneeSwing + airKneeBend;
    let rightKneeX = rightKneeSwing + airKneeBend * 0.65;

    // Base arm swing
    const armAmp = 0.45 * this.currentWalkBlend + 0.9 * this.currentRunBlend;
    const idleArmSway = Math.sin(elapsed * 1.8) * 0.03 * this.currentIdleBlend;

    let leftShoulderX = -sinP * armAmp + idleArmSway - this.currentAirBlend * 0.45;
    let rightShoulderX = sinP * armAmp - idleArmSway - this.currentAirBlend * 0.45;
    let leftShoulderZ = 0.08 + this.currentAirBlend * 0.25;
    let rightShoulderZ = -0.08 - this.currentAirBlend * 0.25;
    let leftElbowX =
      -0.18 * this.currentIdleBlend -
      0.38 * this.currentWalkBlend -
      0.95 * this.currentRunBlend -
      0.35 * this.currentAirBlend;
    let rightElbowX = leftElbowX;

    let torsoTwistY = sinP * (0.06 * this.currentWalkBlend + 0.12 * this.currentRunBlend);
    let forwardLean = 0.04 * this.currentWalkBlend + 0.22 * this.currentRunBlend;

    // Reset strike trail arcs unless active in strike apex
    this.leftStrikeArc.visible = false;
    this.rightStrikeArc.visible = false;
    this.strikeArcMat.opacity = 0;
    this.swordSlashArc.visible = false;
    this.swordSlashArcMat.opacity = 0;
    this.kickStrikeArc.visible = false;
    this.kickStrikeArcMat.opacity = 0;
    this.shadowDashAuraMesh.visible = false;
    this.shadowDashAuraMat.opacity = 0;

    // Combat Pose Overrides (Shadow Dash / Kick / Attack / Special / Block / Dodge)
    const hasSword = swordLevel > 0 || this.swordGroup.visible;

    if (isShadowDashing) {
      // Sleek forward phantom lunge with swept arms & driving stride
      const pulse = Math.sin(THREE.MathUtils.clamp(shadowDashProgress, 0, 1) * Math.PI);
      forwardLean = 0.62;
      torsoTwistY = -0.18;
      leftShoulderX = 0.94;
      rightShoulderX = 0.98;
      leftShoulderZ = 0.24;
      rightShoulderZ = -0.24;
      leftElbowX = -0.42;
      rightElbowX = -0.42;
      leftHipX = -0.56;
      leftKneeX = 0.88;
      rightHipX = 0.62;
      rightKneeX = 0.38;

      this.shadowDashAuraMesh.visible = true;
      this.shadowDashAuraMat.opacity = 0.18 + pulse * 0.56;
      this.shadowDashAuraMesh.scale.set(0.9 + pulse * 0.25, 1 + pulse * 0.35, 0.9 + pulse * 0.25);
    } else if (isKicking) {
      // High Martial-Arts Front Snap Kick
      if (kickProgress < 0.24) {
        const c = kickProgress / 0.24;
        rightHipX = -0.95 * c;
        rightKneeX = 1.25 * c;
        leftHipX = 0.14 * c;
        leftKneeX = 0.18 * c;
        forwardLean = -0.1 * c;
        torsoTwistY = -0.22 * c;
      } else if (kickProgress < 0.56) {
        const s = (kickProgress - 0.24) / 0.32;
        const snap = Math.sin(Math.min(1, s * 1.25) * Math.PI * 0.5);
        rightHipX = -0.95 - 0.68 * snap;
        rightKneeX = 1.25 * (1 - snap) + 0.05;
        leftHipX = 0.16;
        leftKneeX = 0.2;
        forwardLean = -0.24;
        torsoTwistY = 0.28 * snap;
      } else {
        const r = (kickProgress - 0.56) / 0.44;
        rightHipX = -1.63 * (1 - r);
        rightKneeX = 0.05 * (1 - r);
        leftHipX = 0.16 * (1 - r);
        leftKneeX = 0.2 * (1 - r);
        forwardLean = -0.24 * (1 - r);
        torsoTwistY = 0.28 * (1 - r);
      }

      leftShoulderX = -0.82;
      rightShoulderX = -0.62;
      leftShoulderZ = -0.22;
      rightShoulderZ = 0.22;
      leftElbowX = -1.25;
      rightElbowX = -1.15;

      if (kickProgress >= 0.28 && kickProgress <= 0.64) {
        const arcFade = Math.sin(((kickProgress - 0.28) / 0.36) * Math.PI);
        this.kickStrikeArc.visible = true;
        this.kickStrikeArcMat.opacity = arcFade * 0.85;
        this.kickStrikeArc.scale.setScalar(0.9 + arcFade * 0.45);
      }
    } else if (isDodging) {
      forwardLean = 0.42;
      leftShoulderX = 0.45;
      rightShoulderX = 0.45;
      leftElbowX = -0.7;
      rightElbowX = -0.7;
    } else if (isSpecialActive && !isAttacking) {
      // Shadow Surge power-release pose
      forwardLean = -0.1;
      leftShoulderX = -1.2;
      rightShoulderX = -1.2;
      leftShoulderZ = 0.85;
      rightShoulderZ = -0.85;
      leftElbowX = -0.25;
      rightElbowX = -0.25;
    } else if (isAttacking && hasSword) {
      // 3-Hit Sword Combat Combo:
      // 0: Wide Horizontal Slash | 1: Diagonal Backhand Cleave | 2: Heavy Overhead Slam
      const stepIdx = comboStep % 3;
      const inSlashWindow = attackProgress >= 0.22 && attackProgress <= 0.68;
      if (stepIdx === 0) {
        // Horizontal Forehand Slash
        let sweep = 0;
        if (attackProgress < 0.28) {
          sweep = -(attackProgress / 0.28);
        } else if (attackProgress < 0.56) {
          sweep = -1 + ((attackProgress - 0.28) / 0.28) * 2.1;
        } else {
          sweep = 1.1 * (1 - (attackProgress - 0.56) / 0.44);
        }
        rightShoulderX = -1.18;
        rightShoulderZ = -0.55 + sweep * 1.15;
        rightElbowX = -0.25;
        leftShoulderX = 0.25;
        leftElbowX = -0.85;
        torsoTwistY = sweep * 0.52;
        forwardLean = 0.22;
      } else if (stepIdx === 1) {
        // Diagonal Upward Backhand Cleave
        let cleave = 0;
        if (attackProgress < 0.26) {
          cleave = -(attackProgress / 0.26);
        } else if (attackProgress < 0.55) {
          cleave = -1 + ((attackProgress - 0.26) / 0.29) * 2.0;
        } else {
          cleave = 1.0 * (1 - (attackProgress - 0.55) / 0.45);
        }
        rightShoulderX = -0.85 - cleave * 0.95;
        rightShoulderZ = 0.48 - cleave * 1.05;
        rightElbowX = -0.2;
        leftShoulderX = -0.35;
        leftElbowX = -0.9;
        torsoTwistY = -cleave * 0.46;
        forwardLean = 0.18;
      } else {
        // Heavy Overhead Cleave
        if (attackProgress < 0.3) {
          const w = attackProgress / 0.3;
          rightShoulderX = -2.45 * w;
          rightShoulderZ = -0.15;
          rightElbowX = -0.45;
          leftShoulderX = -1.3 * w;
          leftElbowX = -0.7;
          forwardLean = -0.14 * w;
        } else if (attackProgress < 0.56) {
          const s = (attackProgress - 0.3) / 0.26;
          rightShoulderX = -2.45 + s * 2.75;
          rightShoulderZ = -0.15;
          rightElbowX = -0.15;
          leftShoulderX = -1.3 + s * 1.65;
          leftElbowX = -0.85;
          forwardLean = -0.14 + s * 0.52;
        } else {
          const r = (attackProgress - 0.56) / 0.44;
          rightShoulderX = 0.3 * (1 - r);
          rightShoulderZ = -0.12;
          rightElbowX = -0.3;
          forwardLean = 0.38 * (1 - r);
        }
        torsoTwistY = 0.14;
      }

      if (inSlashWindow) {
        const arcFade = Math.sin(((attackProgress - 0.22) / 0.46) * Math.PI);
        this.swordSlashArc.visible = true;
        this.swordSlashArcMat.opacity = arcFade * 0.82;
        this.swordSlashArc.scale.setScalar(0.95 + arcFade * 0.35);
      }
    } else if (isAttacking) {
      // Unarmed 3-Hit Combo: Right Cross -> Left Hook -> Heavy Lunge Uppercut
      let thrust = 0;
      if (attackProgress < 0.28) {
        thrust = -(attackProgress / 0.28) * 0.65;
      } else if (attackProgress < 0.52) {
        const s = (attackProgress - 0.28) / 0.24;
        thrust = -0.65 + s * 2.15;
      } else {
        const r = (attackProgress - 0.52) / 0.48;
        thrust = 1.5 * (1 - r);
      }

      const stepIdx = comboStep % 3;
      const useLeft = stepIdx === 1;
      if (stepIdx === 2) {
        // Heavy lunging right uppercut-hook
        rightShoulderX = -1.55 - thrust * 0.55;
        rightShoulderZ = -0.18;
        rightElbowX = attackProgress >= 0.28 && attackProgress <= 0.62 ? -0.35 : -1.1;
        leftShoulderX = 0.45;
        leftElbowX = -0.9;
        torsoTwistY = thrust * 0.48;
        forwardLean = 0.3;
      } else if (useLeft) {
        leftShoulderX = -1.35 - thrust * 0.35;
        leftShoulderZ = 0.28 - thrust * 0.22;
        leftElbowX = attackProgress >= 0.28 && attackProgress <= 0.62 ? -0.15 : -0.95;
        rightShoulderX = 0.35;
        rightElbowX = -0.8;
        torsoTwistY = -thrust * 0.38;
        forwardLean = 0.24;
      } else {
        rightShoulderX = -1.35 - thrust * 0.35;
        rightShoulderZ = -0.28 + thrust * 0.22;
        rightElbowX = attackProgress >= 0.28 && attackProgress <= 0.62 ? -0.15 : -0.95;
        leftShoulderX = 0.35;
        leftElbowX = -0.8;
        torsoTwistY = thrust * 0.38;
        forwardLean = 0.24;
      }

      if (attackProgress >= 0.25 && attackProgress <= 0.66) {
        const arcFade = Math.sin(((attackProgress - 0.25) / 0.41) * Math.PI);
        this.strikeArcMat.opacity = arcFade * 0.72;
        if (useLeft) {
          this.leftStrikeArc.visible = true;
          this.leftStrikeArc.scale.setScalar(0.95 + arcFade * 0.45);
        } else {
          this.rightStrikeArc.visible = true;
          this.rightStrikeArc.scale.setScalar(0.95 + arcFade * 0.45);
        }
      }
    } else if (isBlocking) {
      if (hasSword) {
        // Sword Guard / Parry stance
        rightShoulderX = -1.08;
        rightShoulderZ = 0.42;
        rightElbowX = -0.92;
        leftShoulderX = -0.85;
        leftShoulderZ = -0.25;
        leftElbowX = -1.15;
        torsoTwistY = -0.22;
        forwardLean = 0.14;
      } else {
        leftShoulderX = -1.05;
        rightShoulderX = -1.05;
        leftShoulderZ = -0.35;
        rightShoulderZ = 0.35;
        leftElbowX = -1.35;
        rightElbowX = -1.35;
        forwardLean = 0.1;
      }
    }

    const legDamp = isShadowDashing ? 28 : isKicking ? 24 : 18;
    const armDamp = isShadowDashing ? 28 : 20;
    this.leftHip.rotation.x = THREE.MathUtils.damp(this.leftHip.rotation.x, leftHipX, legDamp, dt);
    this.rightHip.rotation.x = THREE.MathUtils.damp(this.rightHip.rotation.x, rightHipX, legDamp, dt);
    this.leftKnee.rotation.x = THREE.MathUtils.damp(this.leftKnee.rotation.x, leftKneeX, legDamp, dt);
    this.rightKnee.rotation.x = THREE.MathUtils.damp(this.rightKnee.rotation.x, rightKneeX, legDamp, dt);

    this.leftShoulder.rotation.x = THREE.MathUtils.damp(this.leftShoulder.rotation.x, leftShoulderX, armDamp, dt);
    this.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rightShoulder.rotation.x, rightShoulderX, armDamp, dt);
    this.leftShoulder.rotation.z = THREE.MathUtils.damp(this.leftShoulder.rotation.z, leftShoulderZ, 18, dt);
    this.rightShoulder.rotation.z = THREE.MathUtils.damp(this.rightShoulder.rotation.z, rightShoulderZ, 18, dt);
    this.leftElbow.rotation.x = THREE.MathUtils.damp(this.leftElbow.rotation.x, leftElbowX, armDamp, dt);
    this.rightElbow.rotation.x = THREE.MathUtils.damp(this.rightElbow.rotation.x, rightElbowX, armDamp, dt);

    // Pelvis vertical bob & torso forward lean
    const bob =
      (isShadowDashing ? -0.18 : isDodging ? -0.14 : 0) +
      Math.abs(sinP) * (0.025 * this.currentWalkBlend + 0.06 * this.currentRunBlend) +
      Math.sin(elapsed * 2.1) * 0.008 * this.currentIdleBlend;
    this.pelvis.position.y = THREE.MathUtils.damp(this.pelvis.position.y, 0.95 + bob, 18, dt);

    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, forwardLean, isShadowDashing ? 24 : 14, dt);
    this.chest.rotation.y = THREE.MathUtils.damp(this.chest.rotation.y, torsoTwistY, 18, dt);
    this.head.rotation.y = -this.chest.rotation.y * 0.5;
    this.head.rotation.x = -forwardLean * 0.45 + Math.sin(elapsed * 1.4) * 0.015 * this.currentIdleBlend;
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
