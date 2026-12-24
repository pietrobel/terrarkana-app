import * as THREE from 'three';
import type { AnimationId } from '../types/character';

export interface CharacterAnimationMeta {
  id: AnimationId;
  clipName: string;
  label: string;
  description: string;
}

export const ANIMATION_PRESETS: CharacterAnimationMeta[] = [
  { id: 'idle', clipName: 'Idle', label: 'Idle', description: 'Posizione di riposo con respiro leggero.' },
  { id: 'walk', clipName: 'Walk', label: 'Walk', description: 'Ciclo di camminata naturale per l’esplorazione.' },
  { id: 'run', clipName: 'Run', label: 'Run', description: 'Corsa dinamica con oscillazione rapida.' },
  { id: 'talk', clipName: 'Talk', label: 'Talk', description: 'Gestualità espressiva durante il dialogo.' },
  { id: 'greeting', clipName: 'Greeting', label: 'Greeting', description: 'Saluto amichevole con la mano destra.' },
  { id: 'turn', clipName: 'Turn', label: 'Turn', description: 'Rotazione fluida del corpo sul posto.' },
];

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function quatTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of eulers) {
    _e.set(x, y, z, 'XYZ');
    _q.setFromEuler(_e);
    values.push(_q.x, _q.y, _q.z, _q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function posYTrack(
  nodeName: string,
  baseY: number,
  times: number[],
  offsets: number[],
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const dy of offsets) {
    values.push(0, baseY + dy, 0);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

export type PropHoldStyle =
  | 'none'
  | 'staff'
  | 'lantern'
  | 'map'
  | 'tool'
  | 'orb'
  | 'book'
  | 'oar';

export function buildCharacterAnimations(
  pelvisBaseY: number,
  poseStyle: 'neutral' | 'crouch' | 'open_arms' | 'stooped' | 'composed' = 'neutral',
  propHold: PropHoldStyle = 'none',
  hasSatchel = false,
): Record<AnimationId, THREE.AnimationClip> {
  const isOpen = poseStyle === 'open_arms';
  const isStoop = poseStyle === 'stooped';
  const isCrouch = poseStyle === 'crouch';
  const isComposed = poseStyle === 'composed';

  const baseSpineX = isStoop ? 0.16 : isCrouch ? 0.0 : isComposed ? -0.02 : 0;
  const baseHeadX = isStoop ? -0.14 : isCrouch ? 0.0 : 0;
  const satchelArmOffset = hasSatchel && !isCrouch ? 0.17 : 0;
  const baseArmZ = isCrouch ? 0.0 : isOpen ? 0.34 : isComposed ? 0.1 : 0.08 + satchelArmOffset;
  const baseForeX = isCrouch ? 0.0 : isOpen ? -0.22 : isComposed ? -0.2 : -0.1;
  const basePelvisY = pelvisBaseY;

  // Natural right-arm holding pose per prop type so the hand holds props clear of torso, robe & cloak
  const holdPose: { ax: number; az: number; fx: number; fz: number } = (() => {
    if (isCrouch || propHold === 'none') {
      return { ax: isCrouch ? 0 : -0.03, az: -baseArmZ, fx: baseForeX - (isCrouch ? 0 : 0.05), fz: 0 };
    }
    switch (propHold) {
      case 'staff':
        return { ax: -0.22, az: -0.28, fx: -0.58, fz: 0.08 };
      case 'lantern':
        return { ax: -0.34, az: -0.18, fx: -0.82, fz: 0.06 };
      case 'oar':
        return { ax: -0.18, az: -0.22, fx: -0.52, fz: 0.08 };
      case 'tool':
        return { ax: -0.24, az: -0.2, fx: -0.62, fz: 0.06 };
      case 'map':
        return { ax: -0.26, az: -0.18, fx: -0.76, fz: 0.12 };
      case 'orb':
        return { ax: -0.32, az: -0.22, fx: -0.68, fz: 0.16 };
      case 'book':
        return { ax: -0.28, az: -0.16, fx: -0.84, fz: 0.22 };
    }
  })();

  // 1. IDLE (2.4s smooth breathing loop)
  const idleTimes = [0, 0.6, 1.2, 1.8, 2.4];
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    posYTrack(
      'pelvis',
      basePelvisY,
      idleTimes,
      isCrouch ? [0, 0, 0, 0, 0] : [0, 0.012, 0.02, 0.01, 0],
    ),
    quatTrack('pelvis', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('spine', idleTimes, [
      [baseSpineX, 0, 0],
      [baseSpineX - (isCrouch ? 0.012 : 0.02), isCrouch ? 0.012 : 0.018, 0],
      [baseSpineX - (isCrouch ? 0.02 : 0.03), 0, 0],
      [baseSpineX - (isCrouch ? 0.01 : 0.016), isCrouch ? -0.012 : -0.018, 0],
      [baseSpineX, 0, 0],
    ]),
    quatTrack('head', idleTimes, [
      [baseHeadX, 0, 0],
      [baseHeadX + 0.02, 0.055, isCrouch ? 0.03 : 0],
      [baseHeadX + 0.025, 0, 0],
      [baseHeadX + 0.018, -0.055, isCrouch ? -0.03 : 0],
      [baseHeadX, 0, 0],
    ]),
    quatTrack(
      'leftArm',
      idleTimes,
      isCrouch
        ? [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
        : [
            [0.02, 0, baseArmZ],
            [0.01, 0, baseArmZ + 0.025],
            [0.02, 0, baseArmZ + 0.035],
            [0.03, 0, baseArmZ + 0.02],
            [0.02, 0, baseArmZ],
          ],
    ),
    quatTrack(
      'leftForearm',
      idleTimes,
      isCrouch
        ? [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
        : [
            [baseForeX, 0, 0],
            [baseForeX - 0.03, 0, 0],
            [baseForeX - 0.02, 0, 0],
            [baseForeX + 0.01, 0, 0],
            [baseForeX, 0, 0],
          ],
    ),
    quatTrack(
      'rightArm',
      idleTimes,
      isCrouch
        ? [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
        : [
            [holdPose.ax, 0, holdPose.az],
            [holdPose.ax - 0.015, 0, holdPose.az - 0.015],
            [holdPose.ax, 0, holdPose.az - 0.02],
            [holdPose.ax + 0.012, 0, holdPose.az - 0.01],
            [holdPose.ax, 0, holdPose.az],
          ],
    ),
    quatTrack(
      'rightForearm',
      idleTimes,
      isCrouch
        ? [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
        : [
            [holdPose.fx, 0, holdPose.fz],
            [holdPose.fx - 0.02, 0, holdPose.fz],
            [holdPose.fx - 0.01, 0, holdPose.fz],
            [holdPose.fx + 0.01, 0, holdPose.fz],
            [holdPose.fx, 0, holdPose.fz],
          ],
    ),
    quatTrack(
      'capePivot',
      idleTimes,
      isCrouch
        ? [
            [0.04, -0.26, 0],
            [0.08, 0.26, 0],
            [0.05, -0.3, 0],
            [0.08, 0.28, 0],
            [0.04, -0.26, 0],
          ]
        : [
            [0.06, 0, 0],
            [0.11, 0, 0],
            [0.09, 0, 0],
            [0.12, 0, 0],
            [0.06, 0, 0],
          ],
    ),
    quatTrack('leftLeg', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('rightLeg', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('leftShin', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    quatTrack('rightShin', idleTimes, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
  ]);

  // 2. WALK (1.0s loop)
  const walkTimes = [0, 0.25, 0.5, 0.75, 1.0];
  const walk = new THREE.AnimationClip('Walk', 1.0, [
    posYTrack('pelvis', pelvisBaseY, walkTimes, [0, 0.032, -0.008, 0.032, 0]),
    quatTrack('pelvis', walkTimes, [
      [0, -0.08, 0],
      [0, 0, 0.025],
      [0, 0.08, 0],
      [0, 0, -0.025],
      [0, -0.08, 0],
    ]),
    quatTrack('spine', walkTimes, [
      [0.05, 0.08, 0],
      [0.03, 0, -0.02],
      [0.05, -0.08, 0],
      [0.03, 0, 0.02],
      [0.05, 0.08, 0],
    ]),
    quatTrack('head', walkTimes, [
      [-0.03, -0.04, 0],
      [-0.02, 0, 0],
      [-0.03, 0.04, 0],
      [-0.02, 0, 0],
      [-0.03, -0.04, 0],
    ]),
    quatTrack('leftLeg', walkTimes, [
      [-0.48, 0, 0],
      [0.04, 0, 0],
      [0.45, 0, 0],
      [0.02, 0, 0],
      [-0.48, 0, 0],
    ]),
    quatTrack('leftShin', walkTimes, [
      [0.08, 0, 0],
      [0.2, 0, 0],
      [0.52, 0, 0],
      [0.36, 0, 0],
      [0.08, 0, 0],
    ]),
    quatTrack('rightLeg', walkTimes, [
      [0.45, 0, 0],
      [0.02, 0, 0],
      [-0.48, 0, 0],
      [0.04, 0, 0],
      [0.45, 0, 0],
    ]),
    quatTrack('rightShin', walkTimes, [
      [0.52, 0, 0],
      [0.36, 0, 0],
      [0.08, 0, 0],
      [0.2, 0, 0],
      [0.52, 0, 0],
    ]),
    quatTrack('leftArm', walkTimes, [
      [0.42, 0, 0.12 + satchelArmOffset],
      [0, 0, 0.12 + satchelArmOffset],
      [-0.42, 0, 0.12 + satchelArmOffset],
      [0, 0, 0.12 + satchelArmOffset],
      [0.42, 0, 0.12 + satchelArmOffset],
    ]),
    quatTrack('leftForearm', walkTimes, [
      [-0.22, 0, 0],
      [-0.36, 0, 0],
      [-0.48, 0, 0],
      [-0.3, 0, 0],
      [-0.22, 0, 0],
    ]),
    quatTrack('rightArm', walkTimes, [
      [-0.38, 0, -0.14],
      [-0.08, 0, -0.14],
      [0.28, 0, -0.14],
      [-0.08, 0, -0.14],
      [-0.38, 0, -0.14],
    ]),
    quatTrack('rightForearm', walkTimes, [
      [-0.42, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
      [-0.32, 0, 0],
      [-0.42, 0, 0],
    ]),
    quatTrack('capePivot', walkTimes, [
      [0.24, 0, 0.03],
      [0.32, 0, 0],
      [0.24, 0, -0.03],
      [0.34, 0, 0],
      [0.24, 0, 0.03],
    ]),
  ]);

  // 3. RUN (0.64s energetic loop)
  const runTimes = [0, 0.16, 0.32, 0.48, 0.64];
  const run = new THREE.AnimationClip('Run', 0.64, [
    posYTrack('pelvis', pelvisBaseY, runTimes, [-0.03, 0.08, -0.03, 0.08, -0.03]),
    quatTrack('pelvis', runTimes, [
      [0.08, -0.14, 0],
      [0.12, 0, 0.04],
      [0.08, 0.14, 0],
      [0.12, 0, -0.04],
      [0.08, -0.14, 0],
    ]),
    quatTrack('spine', runTimes, [
      [0.2, 0.14, 0],
      [0.22, 0, -0.03],
      [0.2, -0.14, 0],
      [0.22, 0, 0.03],
      [0.2, 0.14, 0],
    ]),
    quatTrack('head', runTimes, [
      [-0.22, -0.06, 0],
      [-0.2, 0, 0],
      [-0.22, 0.06, 0],
      [-0.2, 0, 0],
      [-0.22, -0.06, 0],
    ]),
    quatTrack('leftLeg', runTimes, [
      [-0.85, 0, 0],
      [0.05, 0, 0],
      [0.72, 0, 0],
      [-0.1, 0, 0],
      [-0.85, 0, 0],
    ]),
    quatTrack('leftShin', runTimes, [
      [0.18, 0, 0],
      [0.55, 0, 0],
      [1.08, 0, 0],
      [0.72, 0, 0],
      [0.18, 0, 0],
    ]),
    quatTrack('rightLeg', runTimes, [
      [0.72, 0, 0],
      [-0.1, 0, 0],
      [-0.85, 0, 0],
      [0.05, 0, 0],
      [0.72, 0, 0],
    ]),
    quatTrack('rightShin', runTimes, [
      [1.08, 0, 0],
      [0.72, 0, 0],
      [0.18, 0, 0],
      [0.55, 0, 0],
      [1.08, 0, 0],
    ]),
    quatTrack('leftArm', runTimes, [
      [0.78, 0, 0.15 + satchelArmOffset],
      [0, 0, 0.16 + satchelArmOffset],
      [-0.82, 0, 0.14 + satchelArmOffset],
      [0, 0, 0.16 + satchelArmOffset],
      [0.78, 0, 0.15 + satchelArmOffset],
    ]),
    quatTrack('leftForearm', runTimes, [
      [-0.95, 0, 0],
      [-1.08, 0, 0],
      [-1.18, 0, 0],
      [-1.05, 0, 0],
      [-0.95, 0, 0],
    ]),
    quatTrack('rightArm', runTimes, [
      [-0.72, 0, -0.18],
      [-0.1, 0, -0.18],
      [0.58, 0, -0.18],
      [-0.1, 0, -0.18],
      [-0.72, 0, -0.18],
    ]),
    quatTrack('rightForearm', runTimes, [
      [-0.92, 0, 0],
      [-0.85, 0, 0],
      [-0.78, 0, 0],
      [-0.88, 0, 0],
      [-0.92, 0, 0],
    ]),
    quatTrack('capePivot', runTimes, [
      [0.58, 0, 0.05],
      [0.76, 0, 0],
      [0.62, 0, -0.05],
      [0.78, 0, 0],
      [0.58, 0, 0.05],
    ]),
  ]);

  // 4. TALK (2.4s expressive dialogue gestures)
  const talkTimes = [0, 0.5, 1.0, 1.45, 1.95, 2.4];
  const talk = new THREE.AnimationClip('Talk', 2.4, [
    posYTrack('pelvis', pelvisBaseY, talkTimes, [0, 0.015, 0.008, 0.02, 0.01, 0]),
    quatTrack('pelvis', talkTimes, [[0, 0, 0], [0, 0.04, 0], [0, -0.04, 0], [0, 0.03, 0], [0, -0.02, 0], [0, 0, 0]]),
    quatTrack('spine', talkTimes, [
      [0.02, 0, 0],
      [0.06, 0.07, -0.03],
      [0.02, -0.08, 0.02],
      [0.07, 0.05, 0.03],
      [0.03, -0.04, 0],
      [0.02, 0, 0],
    ]),
    quatTrack('head', talkTimes, [
      [0, 0, 0],
      [-0.06, 0.12, 0.05],
      [0.08, -0.1, -0.04],
      [-0.08, 0.08, 0.04],
      [0.05, -0.06, 0],
      [0, 0, 0],
    ]),
    quatTrack('leftArm', talkTimes, [
      [0.04, 0, 0.14],
      [-0.65, 0.25, 0.35],
      [-0.4, 0.15, 0.28],
      [-0.82, 0.3, 0.42],
      [-0.35, 0.1, 0.24],
      [0.04, 0, 0.14],
    ]),
    quatTrack('leftForearm', talkTimes, [
      [-0.14, 0, 0],
      [-0.95, 0, 0.12],
      [-0.65, 0, -0.05],
      [-1.12, 0, 0.18],
      [-0.58, 0, 0],
      [-0.14, 0, 0],
    ]),
    quatTrack('rightArm', talkTimes, [
      [-0.06, 0, -0.15],
      [-0.48, -0.18, -0.32],
      [-0.78, -0.26, -0.4],
      [-0.42, -0.12, -0.28],
      [-0.68, -0.22, -0.36],
      [-0.06, 0, -0.15],
    ]),
    quatTrack('rightForearm', talkTimes, [
      [-0.22, 0, 0],
      [-0.7, 0, -0.1],
      [-1.05, 0, -0.18],
      [-0.62, 0, 0],
      [-0.92, 0, -0.12],
      [-0.22, 0, 0],
    ]),
    quatTrack('capePivot', talkTimes, [
      [0.08, 0, 0],
      [0.14, 0, 0.03],
      [0.11, 0, -0.03],
      [0.15, 0, 0.02],
      [0.11, 0, -0.02],
      [0.08, 0, 0],
    ]),
  ]);

  // 5. GREETING (2.2s friendly RPG wave)
  const greetTimes = [0, 0.45, 0.75, 1.05, 1.35, 1.65, 2.2];
  const greeting = new THREE.AnimationClip('Greeting', 2.2, [
    posYTrack('pelvis', pelvisBaseY, greetTimes, [0, 0.02, 0.03, 0.02, 0.03, 0.02, 0]),
    quatTrack('spine', greetTimes, [
      [0, 0, 0],
      [-0.04, 0.06, -0.04],
      [-0.05, 0.08, -0.05],
      [-0.05, 0.08, -0.04],
      [-0.05, 0.08, -0.05],
      [-0.04, 0.05, -0.03],
      [0, 0, 0],
    ]),
    quatTrack('head', greetTimes, [
      [0, 0, 0],
      [-0.04, -0.08, 0.05],
      [-0.05, -0.1, 0.06],
      [-0.05, -0.1, 0.04],
      [-0.05, -0.1, 0.06],
      [-0.04, -0.05, 0.03],
      [0, 0, 0],
    ]),
    quatTrack('leftArm', greetTimes, [
      [0.04, 0, 0.14],
      [-0.1, 0, 0.25],
      [-0.1, 0, 0.25],
      [-0.1, 0, 0.25],
      [-0.1, 0, 0.25],
      [-0.04, 0, 0.18],
      [0.04, 0, 0.14],
    ]),
    quatTrack('rightArm', greetTimes, [
      [-0.06, 0, -0.15],
      [-0.45, -0.15, -2.3],
      [-0.45, -0.15, -2.55],
      [-0.45, -0.15, -2.15],
      [-0.45, -0.15, -2.55],
      [-0.35, -0.1, -1.85],
      [-0.06, 0, -0.15],
    ]),
    quatTrack('rightForearm', greetTimes, [
      [-0.22, 0, 0],
      [-0.55, 0, -0.25],
      [-0.3, 0, 0.3],
      [-0.55, 0, -0.28],
      [-0.3, 0, 0.3],
      [-0.4, 0, -0.1],
      [-0.22, 0, 0],
    ]),
    quatTrack('capePivot', greetTimes, [
      [0.08, 0, 0],
      [0.14, 0, -0.04],
      [0.16, 0, -0.05],
      [0.14, 0, -0.03],
      [0.16, 0, -0.05],
      [0.12, 0, -0.02],
      [0.08, 0, 0],
    ]),
    quatTrack('leftLeg', greetTimes, [[0, 0, 0], [0, 0, 0.04], [0, 0, 0.04], [0, 0, 0.04], [0, 0, 0.04], [0, 0, 0.02], [0, 0, 0]]),
    quatTrack('rightLeg', greetTimes, [[0, 0, 0], [0, 0, -0.04], [0, 0, -0.04], [0, 0, -0.04], [0, 0, -0.04], [0, 0, -0.02], [0, 0, 0]]),
  ]);

  // 6. TURN (2.4s smooth full body pivot turn with stepping feet)
  const turnTimes = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4];
  const turn = new THREE.AnimationClip('Turn', 2.4, [
    posYTrack('pelvis', pelvisBaseY, turnTimes, [0, 0.025, 0, 0.025, 0, 0.025, 0]),
    quatTrack('pelvis', turnTimes, [
      [0, 0, 0],
      [0, Math.PI * 0.32, 0],
      [0, Math.PI * 0.66, 0],
      [0, Math.PI, 0],
      [0, Math.PI * 1.33, 0],
      [0, Math.PI * 1.68, 0],
      [0, Math.PI * 2, 0],
    ]),
    quatTrack('spine', turnTimes, [
      [0, 0, 0],
      [0.04, 0.14, 0],
      [0.02, 0.06, 0],
      [0.04, 0.12, 0],
      [0.02, 0.05, 0],
      [0.04, 0.1, 0],
      [0, 0, 0],
    ]),
    quatTrack('head', turnTimes, [
      [0, 0, 0],
      [0, 0.18, 0],
      [0, 0.08, 0],
      [0, 0.14, 0],
      [0, 0.06, 0],
      [0, 0.08, 0],
      [0, 0, 0],
    ]),
    quatTrack('leftLeg', turnTimes, [
      [0, 0, 0],
      [-0.28, 0, 0],
      [0.14, 0, 0],
      [-0.28, 0, 0],
      [0.14, 0, 0],
      [-0.24, 0, 0],
      [0, 0, 0],
    ]),
    quatTrack('rightLeg', turnTimes, [
      [0, 0, 0],
      [0.14, 0, 0],
      [-0.28, 0, 0],
      [0.14, 0, 0],
      [-0.28, 0, 0],
      [0.12, 0, 0],
      [0, 0, 0],
    ]),
    quatTrack('leftArm', turnTimes, [
      [0.02, 0, 0.12 + satchelArmOffset],
      [0.14, 0, 0.16 + satchelArmOffset],
      [-0.1, 0, 0.15 + satchelArmOffset],
      [0.14, 0, 0.16 + satchelArmOffset],
      [-0.1, 0, 0.15 + satchelArmOffset],
      [0.1, 0, 0.14 + satchelArmOffset],
      [0.02, 0, 0.12 + satchelArmOffset],
    ]),
    quatTrack('rightArm', turnTimes, [
      [-0.02, 0, -0.12],
      [-0.12, 0, -0.16],
      [0.08, 0, -0.14],
      [-0.12, 0, -0.16],
      [0.08, 0, -0.14],
      [-0.08, 0, -0.14],
      [-0.02, 0, -0.12],
    ]),
    quatTrack('capePivot', turnTimes, [
      [0.08, 0, 0],
      [0.28, -0.18, -0.1],
      [0.32, -0.22, -0.12],
      [0.3, -0.2, -0.1],
      [0.28, -0.16, -0.08],
      [0.22, -0.1, -0.04],
      [0.08, 0, 0],
    ]),
  ]);

  return { idle, walk, run, talk, greeting, turn };
}
