// Standards for bodyweight exercises, from strengthlevel.com community data.
// Points sit at the same percentiles as strengthStandards.ts (10/25/50/75/90).
export type StandardPoints = [number, number, number, number, number];

// Reps in one set. 0 = fewer than one rep.
export const REP_STANDARDS: Record<string, { male: StandardPoints; female: StandardPoints }> = {
  'push-up-bodyweight': { male: [5, 19, 39, 62, 87], female: [0, 7, 18, 31, 47] },
  'squat-bodyweight': { male: [2, 23, 54, 92, 138], female: [0, 12, 38, 72, 114] },
  'pull-up-bodyweight': { male: [0, 7, 13, 21, 30], female: [0, 0, 6, 12, 19] },
  'chin-up-bodyweight': { male: [1, 7, 13, 21, 30], female: [0, 1, 6, 11, 17] },
  'dip-bodyweight': { male: [3, 10, 20, 31, 43], female: [0, 1, 9, 18, 29] },
  'chest-dip-bodyweight': { male: [3, 10, 20, 31, 43], female: [0, 1, 9, 18, 29] },
  'tricep-dip-bodyweight': { male: [0, 13, 31, 51, 75], female: [0, 9, 19, 31, 45] },
  'inverted-row-bodyweight': { male: [0, 8, 19, 32, 46], female: [0, 6, 12, 21, 29] },
  'incline-push-up-bodyweight': { male: [0, 12, 30, 52, 77], female: [0, 6, 17, 30, 45] },
  'decline-push-up-bodyweight': { male: [3, 13, 28, 44, 62], female: [0, 7, 17, 28, 41] },
  'diamond-push-up-bodyweight': { male: [0, 10, 23, 38, 54], female: [0, 5, 13, 22, 33] },
  'pike-push-up-bodyweight': { male: [0, 7, 17, 29, 43], female: [0, 4, 10, 18, 27] },
  'handstand-push-up-bodyweight': { male: [0, 2, 10, 21, 33], female: [0, 1, 9, 17, 27] },
  'muscle-up-bodyweight': { male: [0, 1, 7, 11, 17], female: [0, 0, 4, 9, 13] },
  'pistol-squat-bodyweight': { male: [0, 4, 12, 23, 35], female: [0, 2, 9, 15, 24] },
  'sissy-squat-bodyweight': { male: [0, 8, 21, 37, 55], female: [0, 5, 15, 28, 42] },
  'calf-raise-bodyweight': { male: [6, 27, 57, 95, 140], female: [0, 16, 42, 74, 111] },
  'nordic-curl-bodyweight': { male: [0, 1, 9, 19, 30], female: [0, 4, 13, 25, 37] },
  'glute-ham-raise-bodyweight': { male: [0, 7, 19, 36, 54], female: [0, 7, 19, 34, 50] },
  'back-extension-bodyweight': { male: [4, 15, 29, 45, 63], female: [5, 13, 24, 36, 49] },
  'glute-bridge-bodyweight': { male: [0, 13, 38, 70, 107], female: [0, 10, 32, 60, 91] },
  'sit-up-bodyweight': { male: [5, 25, 54, 90, 133], female: [0, 15, 41, 76, 117] },
  'decline-sit-up-bodyweight': { male: [1, 14, 31, 51, 73], female: [0, 10, 24, 41, 59] },
  'crunch-bodyweight': { male: [1, 22, 50, 85, 126], female: [0, 14, 41, 75, 116] },
  'bicycle-crunch-bodyweight': { male: [0, 14, 39, 71, 110], female: [0, 13, 36, 66, 101] },
  'hanging-leg-raise-bodyweight': { male: [0, 8, 17, 28, 39], female: [0, 6, 14, 23, 33] },
  'hanging-knee-raise-bodyweight': { male: [0, 9, 20, 34, 50], female: [0, 7, 16, 27, 40] },
  'leg-raise-bodyweight': { male: [0, 11, 30, 52, 78], female: [0, 9, 26, 46, 69] },
  'russian-twist-bodyweight': { male: [0, 17, 41, 72, 108], female: [0, 12, 32, 57, 85] },
  'ab-wheel-rollout-bodyweight': { male: [0, 7, 20, 37, 55], female: [0, 5, 14, 26, 38] },
  'flutter-kick-bodyweight': { male: [0, 19, 51, 93, 145], female: [0, 12, 39, 75, 120] },
  'mountain-climber-bodyweight': { male: [0, 18, 47, 85, 131], female: [0, 14, 38, 70, 108] },
  'burpee-bodyweight': { male: [0, 10, 33, 61, 95], female: [0, 8, 27, 52, 81] },
};

// 1RM as a multiple of bodyweight, counting the body plus any added weight.
export const LOADED_BODYWEIGHT_STANDARDS: Record<string, { male: StandardPoints; female: StandardPoints }> = {
  'pull-up-bodyweight': { male: [0.97, 1.17, 1.4, 1.65, 1.91], female: [0.74, 0.92, 1.12, 1.35, 1.59] },
  'chin-up-bodyweight': { male: [0.99, 1.19, 1.41, 1.65, 1.9], female: [0.83, 0.98, 1.15, 1.33, 1.51] },
  'dip-bodyweight': { male: [1.06, 1.33, 1.64, 1.98, 2.34], female: [0.76, 0.99, 1.27, 1.58, 1.9] },
  'chest-dip-bodyweight': { male: [1.06, 1.33, 1.64, 1.98, 2.34], female: [0.76, 0.99, 1.27, 1.58, 1.9] },
  'muscle-up-bodyweight': { male: [0.88, 1.02, 1.17, 1.34, 1.51], female: [0.81, 0.95, 1.1, 1.26, 1.43] },
};
