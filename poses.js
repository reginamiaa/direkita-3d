/* Curated 3D yoga postures, anatomical joint angles, and practice metadata */
(function (root) {
  'use strict';

  const JOINT_NAMES = [
    'pelvis', 'spineLower', 'spineUpper', 'neck', 'head',
    'shoulderL', 'upperArmL', 'forearmL', 'handL',
    'shoulderR', 'upperArmR', 'forearmR', 'handR',
    'thighL', 'shinL', 'footL',
    'thighR', 'shinR', 'footR'
  ];

  function zeroJoints() {
    const map = {};
    for (let i = 0; i < JOINT_NAMES.length; i++) {
      map[JOINT_NAMES[i]] = [0, 0, 0];
    }
    return map;
  }

  function makePose(overrides) {
    const base = zeroJoints();
    const keys = Object.keys(overrides);
    for (let i = 0; i < keys.length; i++) {
      base[keys[i]] = overrides[keys[i]];
    }
    return base;
  }

  const POSES = [
    {
      id: 'tree',
      name: 'Tree Pose',
      sanskrit: 'Vrikshasana',
      category: 'balance',
      level: 'Beginner',
      durationSec: 30,
      breath: { inhale: 4, hold: 2, exhale: 4 },
      focusArea: 'Ankles, Core & Inner Thighs',
      chakraColor: [0.38, 0.56, 0.48],
      auraHeight: 1.08,
      cameraPreset: { yaw: 0.28, pitch: 0.14, dist: 3.1, targetY: 0.96 },
      tagline: 'Rooted stillness meets lifted grace.',
      cues: [
        'Press standing foot evenly across all four corners.',
        'Draw lifted knee gently outward while keeping hips level.',
        'Soften shoulders away from ears as fingertips meet.'
      ],
      joints: makePose({
        pelvis: [0, 0, 0],
        spineLower: [0, 0, 0],
        spineUpper: [0, 0, 0],
        neck: [0, 0, 0],
        head: [2, 0, 0],
        shoulderL: [0, 0, 8],
        upperArmL: [-4, 0, 166],
        forearmL: [-8, 0, 44],
        handL: [0, 0, -14],
        shoulderR: [0, 0, -8],
        upperArmR: [-4, 0, -166],
        forearmR: [-8, 0, -44],
        handR: [0, 0, 14],
        thighL: [0, 0, -2],
        shinL: [2, 0, 2],
        footL: [0, 0, 0],
        thighR: [-14, -14, -84],
        shinR: [12, 0, 146],
        footR: [20, 0, -28]
      })
    },
    {
      id: 'warrior2',
      name: 'Warrior II',
      sanskrit: 'Virabhadrasana II',
      category: 'standing',
      level: 'Beginner',
      durationSec: 40,
      breath: { inhale: 4, hold: 1, exhale: 5 },
      focusArea: 'Quads, Hips & Shoulders',
      chakraColor: [0.79, 0.48, 0.35],
      auraHeight: 0.84,
      cameraPreset: { yaw: 0.22, pitch: 0.14, dist: 3.15, targetY: 0.78 },
      tagline: 'Expansive strength anchored across the horizon.',
      cues: [
        'Stack front knee directly above the ankle at 90 degrees.',
        'Anchor outer edge of the back foot firmly into the mat.',
        'Reach evenly through both fingertips and gaze over the front hand.'
      ],
      joints: makePose({
        pelvis: [0, 0, 0],
        spineLower: [0, 0, 0],
        spineUpper: [0, 0, 0],
        neck: [0, 32, 0],
        head: [0, 38, 0],
        shoulderL: [0, 0, 4],
        upperArmL: [0, 0, 88],
        forearmL: [0, 0, 2],
        handL: [0, 0, -4],
        shoulderR: [0, 0, -4],
        upperArmR: [0, 0, -88],
        forearmR: [0, 0, -2],
        handR: [0, 0, 4],
        thighL: [0, 0, 72],
        shinL: [0, 0, -72],
        footL: [0, 82, 0],
        thighR: [0, 0, -47],
        shinR: [0, 0, 3],
        footR: [0, -12, 42]
      })
    },
    {
      id: 'downdog',
      name: 'Downward Dog',
      sanskrit: 'Adho Mukha Svanasana',
      category: 'floor',
      level: 'All Levels',
      durationSec: 45,
      breath: { inhale: 4, hold: 1, exhale: 5 },
      focusArea: 'Hamstrings, Spine & Shoulders',
      chakraColor: [0.43, 0.56, 0.62],
      auraHeight: 0.62,
      cameraPreset: { yaw: 1.24, pitch: 0.16, dist: 2.95, targetY: 0.52 },
      tagline: 'Full-body decompression in an inverted triangle.',
      cues: [
        'Spread palms wide and lengthen evenly from wrists to sitting bones.',
        'Lift hips high and back to decompress the lower spine.',
        'Relax the crown of the head softly between the upper arms.'
      ],
      joints: makePose({
        pelvis: [122, 0, 0],
        spineLower: [2, 0, 0],
        spineUpper: [0, 0, 0],
        neck: [4, 0, 0],
        head: [4, 0, 0],
        shoulderL: [0, 0, 4],
        upperArmL: [-174, 0, 5],
        forearmL: [-4, 0, -2],
        handL: [-34, 0, 0],
        shoulderR: [0, 0, -4],
        upperArmR: [-174, 0, -5],
        forearmR: [-4, 0, 2],
        handR: [-34, 0, 0],
        thighL: [-72, 0, 3],
        shinL: [4, 0, -2],
        footL: [-52, 0, 0],
        thighR: [-72, 0, -3],
        shinR: [4, 0, 2],
        footR: [-52, 0, 0]
      })
    },
    {
      id: 'chair',
      name: 'Chair Pose',
      sanskrit: 'Utkatasana',
      category: 'core',
      level: 'Intermediate',
      durationSec: 30,
      breath: { inhale: 4, hold: 1, exhale: 4 },
      focusArea: 'Glutes, Quads & Deep Core',
      chakraColor: [0.82, 0.58, 0.32],
      auraHeight: 0.85,
      cameraPreset: { yaw: 1.05, pitch: 0.14, dist: 3.05, targetY: 0.84 },
      tagline: 'Fierce grounded heat rising through the spine.',
      cues: [
        'Shift weight back into the heels so toes feel light.',
        'Draw lower ribs gently inward to support the lumbar spine.',
        'Reach arms diagonally along the line of the ears.'
      ],
      joints: makePose({
        pelvis: [24, 0, 0],
        spineLower: [4, 0, 0],
        spineUpper: [-6, 0, 0],
        neck: [-4, 0, 0],
        head: [-6, 0, 0],
        shoulderL: [0, 0, 6],
        upperArmL: [-168, 0, 10],
        forearmL: [-4, 0, -4],
        handL: [0, 0, 0],
        shoulderR: [0, 0, -6],
        upperArmR: [-168, 0, -10],
        forearmR: [-4, 0, 4],
        handR: [0, 0, 0],
        thighL: [-82, 0, 2],
        shinL: [78, 0, -2],
        footL: [-20, 0, 0],
        thighR: [-82, 0, -2],
        shinR: [78, 0, 2],
        footR: [-20, 0, 0]
      })
    },
    {
      id: 'triangle',
      name: 'Extended Triangle',
      sanskrit: 'Trikonasana',
      category: 'standing',
      level: 'Beginner',
      durationSec: 35,
      breath: { inhale: 4, hold: 2, exhale: 4 },
      focusArea: 'Side Body, Hamstrings & Spine',
      chakraColor: [0.47, 0.62, 0.44],
      auraHeight: 0.88,
      cameraPreset: { yaw: 0.18, pitch: 0.14, dist: 3.15, targetY: 0.82 },
      tagline: 'Open lateral geometry from earth to sky.',
      cues: [
        'Keep both sides of the waist equally long as you hinge.',
        'Stack top shoulder cleanly over bottom shoulder in one plane.',
        'Rest lower hand lightly on the shin without collapsing weight.'
      ],
      joints: makePose({
        pelvis: [0, 0, -58],
        spineLower: [0, 0, -14],
        spineUpper: [0, 0, -10],
        neck: [0, -18, 18],
        head: [0, -22, 16],
        shoulderL: [0, 0, 4],
        upperArmL: [0, 0, 80],
        forearmL: [0, 0, 2],
        handL: [0, 0, 0],
        shoulderR: [0, 0, -4],
        upperArmR: [0, 0, -96],
        forearmR: [0, 0, -2],
        handR: [0, 0, 0],
        thighL: [0, 0, 92],
        shinL: [0, 0, 2],
        footL: [0, 75, -34],
        thighR: [0, 0, 24],
        shinR: [0, 0, 0],
        footR: [0, -10, 34]
      })
    },
    {
      id: 'cobra',
      name: 'Cobra Pose',
      sanskrit: 'Bhujangasana',
      category: 'floor',
      level: 'Beginner',
      durationSec: 30,
      breath: { inhale: 5, hold: 1, exhale: 5 },
      focusArea: 'Chest, Upper Back & Spine',
      chakraColor: [0.81, 0.50, 0.42],
      auraHeight: 0.36,
      cameraPreset: { yaw: 1.15, pitch: 0.20, dist: 2.75, targetY: 0.34 },
      tagline: 'Heart-opening thoracic lift powered by back strength.',
      cues: [
        'Press the tops of both feet softly down into the mat.',
        'Hug elbows close to the ribcage and broaden across the collarbones.',
        'Lift the sternum forward and up rather than compressing the neck.'
      ],
      joints: makePose({
        pelvis: [84, 0, 0],
        spineLower: [-22, 0, 0],
        spineUpper: [-30, 0, 0],
        neck: [-14, 0, 0],
        head: [-10, 0, 0],
        shoulderL: [0, 0, 6],
        upperArmL: [24, 0, 12],
        forearmL: [-74, 0, -10],
        handL: [-72, 0, 0],
        shoulderR: [0, 0, -6],
        upperArmR: [24, 0, -12],
        forearmR: [-74, 0, 10],
        handR: [-72, 0, 0],
        thighL: [4, 0, 2],
        shinL: [4, 0, -1],
        footL: [84, 0, 0],
        thighR: [4, 0, -2],
        shinR: [4, 0, 1],
        footR: [84, 0, 0]
      })
    },
    {
      id: 'lotus',
      name: 'Lotus Meditation',
      sanskrit: 'Padmasana',
      category: 'balance',
      level: 'All Levels',
      durationSec: 60,
      breath: { inhale: 4, hold: 4, exhale: 6 },
      focusArea: 'Hips, Posture & Calm Focus',
      chakraColor: [0.54, 0.48, 0.70],
      auraHeight: 0.56,
      cameraPreset: { yaw: 0.34, pitch: 0.18, dist: 2.55, targetY: 0.48 },
      tagline: 'Quiet vertical alignment for steady breath.',
      cues: [
        'Ground evenly through both sitting bones with a tall neutral spine.',
        'Allow the knees to drop softly toward the mat without strain.',
        'Rest wrists lightly on the knees with palms open upward.'
      ],
      joints: makePose({
        pelvis: [0, 0, 0],
        spineLower: [-2, 0, 0],
        spineUpper: [2, 0, 0],
        neck: [0, 0, 0],
        head: [5, 0, 0],
        shoulderL: [0, 0, 4],
        upperArmL: [-14, 0, 22],
        forearmL: [-28, 0, 12],
        handL: [-22, 0, 0],
        shoulderR: [0, 0, -4],
        upperArmR: [-14, 0, -22],
        forearmR: [-28, 0, -12],
        handR: [-22, 0, 0],
        thighL: [0, -38, 84],
        shinL: [-130, 0, 0],
        footL: [18, 0, 0],
        thighR: [0, 38, -80],
        shinR: [-126, 0, 0],
        footR: [18, 0, 0]
      })
    }
  ];

  const MATERIALS = {
    alabaster: {
      label: 'Alabaster',
      base: [0.92, 0.89, 0.84],
      accent: [0.80, 0.74, 0.67],
      rim: [0.99, 0.95, 0.88],
      spec: 0.24,
      rough: 0.42
    },
    terracotta: {
      label: 'Terracotta',
      base: [0.77, 0.47, 0.36],
      accent: [0.63, 0.35, 0.26],
      rim: [0.98, 0.77, 0.62],
      spec: 0.20,
      rough: 0.50
    },
    jade: {
      label: 'Sage Jade',
      base: [0.49, 0.62, 0.55],
      accent: [0.35, 0.47, 0.42],
      rim: [0.80, 0.94, 0.86],
      spec: 0.42,
      rough: 0.26
    },
    obsidian: {
      label: 'Obsidian',
      base: [0.19, 0.21, 0.23],
      accent: [0.76, 0.62, 0.40],
      rim: [0.90, 0.78, 0.56],
      spec: 0.55,
      rough: 0.22
    }
  };

  root.PranaPoses = {
    JOINT_NAMES,
    POSES,
    MATERIALS
  };
})(window);
