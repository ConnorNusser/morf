import { Gender, MainLiftType, StrengthStandard, WeightUnit, convertWeight } from '@/types';

// Strength standards as body-weight multipliers, from drug-tested unequipped powerlifting data.
// Source: van den Hoek et al. 2024, "Normative data for the squat, bench press and deadlift" (809,986 entries).
export { StrengthStandard };

export const MALE_STANDARDS: Record<string, StrengthStandard> = {
  'squat-barbell': {
    beginner: 0.75,      // 10th percentile
    intermediate: 1.25,   // 25th percentile
    advanced: 1.5,       // 50th percentile
    elite: 2.2,          // 75th percentile
    god: 2.8,            // 90th percentile (from study)
  },
  'bench-press-barbell': {
    beginner: 0.671,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.201,       // 50th percentile
    elite: 1.532,          // 75th percentile
    god: 2.169,           // 90th percentile (from study)
  },
  'deadlift-barbell': {
    beginner: 1.069,       // 10th percentile
    intermediate: 1.415,   // 25th percentile
    advanced: 1.832,       // 50th percentile
    elite: 2.504,          // 75th percentile
    god: 3.227,           // 90th percentile (from study)
  },
  'overhead-press-barbell': {
    beginner: 0.414,       // 10th percentile
    intermediate: 0.580,   // 25th percentile
    advanced: 0.783,       // 50th percentile
    elite: 1.018,          // 75th percentile
    god: 1.463,            // 90th percentile (estimated)
  },
  'bench-press-dumbbells': {
    beginner: 0.225,       // 10th percentile
    intermediate: 0.348,   // 25th percentile
    advanced: 0.507,       // 50th percentile
    elite: .695,          // 75th percentile
    god: .904,            // 90th percentile (estimated)
  },
  'bicep-curl-dumbbells': {
    beginner: 0.091,       // 10th percentile
    intermediate: 0.175,   // 25th percentile
    advanced: 0.292,       // 50th percentile
    elite: 0.439,          // 75th percentile
    god: 0.699,            // 90th percentile (estimated)
  },
  'bicep-curl-barbell': {
    beginner: 0.108,       // 10th percentile
    intermediate: 0.213,   // 25th percentile
    advanced: 0.362,       // 50th percentile
    elite: 0.550,          // 75th percentile
    god: .884,            // 90th percentile (estimated)
  },
  'leg-press-machine': {
    beginner: 1.0,       // 10th percentile
    intermediate: 1.75,   // 25th percentile
    advanced: 2.75,       // 50th percentile
    elite: 4.0,          // 75th percentile
    god: 5.25,           // 90th percentile (estimated)
  },
  'row-barbell': {
    beginner: 0.5,       // 10th percentile
    intermediate: .75,   // 25th percentile
    advanced: 1.0,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 1.75,            // 90th percentile (estimated)
  },
  'incline-bench-press-barbell': {
    beginner: 0.5,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.0,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 1.75,           // 90th percentile (from study)
  },
  'lat-pulldown-cables': {
    beginner: 0.5,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.0,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 1.75,           // 90th percentile (from study)
  },
  'leg-extension-machine': {
    beginner: 0.5,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 1.75,          // 75th percentile
    god: 2.50,           // 90th percentile (from study)
  },
  'romanian-deadlift-barbell': {
    beginner: 0.75,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.50,       // 50th percentile
    elite: 2.00,          // 75th percentile
    god: 2.75,           // 90th percentile (from study)
  },
  'incline-bench-press-dumbbells': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.50,       // 50th percentile
    elite: 0.65,          // 75th percentile
    god: 0.85,           // 90th percentile (from study)
  },
  'shoulder-press-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.75,           // 90th percentile (from study)
  },
  'front-squat-barbell': {
    beginner: 0.75,       // 10th percentile
    intermediate: 1.0,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 1.75,          // 75th percentile
    god: 2.25,           // 90th percentile (from study)
  },
  'hip-thrust-barbell': {
    beginner: 0.5,       // 10th percentile
    intermediate: 1.0,   // 25th percentile
    advanced: 1.75,       // 50th percentile
    elite: 2.50,          // 75th percentile
    god: 3.50,           // 90th percentile (from study)
  },
  'lateral-raise-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.20,       // 50th percentile
    elite: 0.30,          // 75th percentile
    god: 0.45,           // 90th percentile (from study)
  },
  'row-cables': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,            // 90th percentile (estimated)
  },
  'hack-squat-machine': {
    beginner: 0.75,       // 10th percentile
    intermediate: 1.25,   // 25th percentile
    advanced: 2.00,       // 50th percentile
    elite: 2.75,          // 75th percentile
    god: 4.00,            // 90th percentile (estimated)
  },
  'preacher-curl-dumbbells': {
    beginner: 0.20,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.60,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.10,           // 90th percentile (from study)
  },
  'overhead-press-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.5,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,           // 90th percentile (from study)
  },
  // Additional exercises from strengthlevel.com
  'tricep-pushdown-cables': {
    beginner: 0.20,       // SL Beginner
    intermediate: 0.35,   // SL Novice
    advanced: 0.60,       // SL Intermediate
    elite: 0.90,          // SL Advanced
    god: 1.25,            // SL Elite
  },
  'hammer-curl-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.45,          // 75th percentile
    god: 0.60,            // 90th percentile
  },
  'bicep-curl-cables': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.65,       // 50th percentile
    elite: 1.05,          // 75th percentile
    god: 1.50,            // 90th percentile
  },
  'row-dumbbells': {
    beginner: 0.20,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.80,          // 75th percentile
    god: 1.05,            // 90th percentile
  },
  'seated-row-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,            // 90th percentile
  },
  'leg-curl-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,            // 90th percentile
  },
  'calf-raise-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.75,       // 50th percentile
    elite: 2.75,          // 75th percentile
    god: 4.00,            // 90th percentile
  },
  'chest-fly-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.50,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.35,            // 90th percentile
  },
  'flyes-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.50,          // 75th percentile
    god: 0.70,            // 90th percentile
  },
  'sumo-deadlift-barbell': {
    beginner: 1.25,       // 10th percentile
    intermediate: 1.50,   // 25th percentile
    advanced: 2.25,       // 50th percentile
    elite: 2.75,          // 75th percentile
    god: 3.50,            // 90th percentile
  },
  'bench-press-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 1.75,          // 75th percentile
    god: 2.25,            // 90th percentile
  },
  'bench-press-smith-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 1.75,          // 75th percentile
    god: 2.25,            // 90th percentile
  },
  'squat-smith-machine': {
    beginner: 0.75,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.50,       // 50th percentile
    elite: 2.25,          // 75th percentile
    god: 3.00,            // 90th percentile
  },
  'tricep-extension-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.65,       // 50th percentile
    elite: 1.00,          // 75th percentile
    god: 1.40,            // 90th percentile
  },
  'walking-lunge-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,            // 90th percentile
  },
  'lunges-barbell': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,            // 90th percentile
  },
  'romanian-deadlift-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.30,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.80,          // 75th percentile
    god: 1.10,            // 90th percentile
  },
  'goblet-squat-dumbbells': {
    beginner: 0.20,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.15,            // 90th percentile
  },
  'goblet-squat-kettlebell': {
    beginner: 0.20,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.15,            // 90th percentile
  },
  'bulgarian-split-squat-dumbbells': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 1.75,            // 90th percentile
  },
  'rear-delt-fly-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.25,       // 50th percentile
    elite: 0.40,          // 75th percentile
    god: 0.60,            // 90th percentile
  },
  'rear-delt-fly-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.25,       // 50th percentile
    elite: 0.40,          // 75th percentile
    god: 0.60,            // 90th percentile
  },
  'arnold-press-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.45,          // 75th percentile
    god: 0.65,            // 90th percentile
  },
  'lateral-raise-cables': {
    beginner: 0.00,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.25,       // 50th percentile
    elite: 0.45,          // 75th percentile
    god: 0.75,            // 90th percentile
  },
  'skull-crushers-dumbbells': {
    beginner: 0.20,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.80,          // 75th percentile
    god: 1.10,            // 90th percentile
  },
  'overhead-tricep-extension-cables': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.35,   // 25th percentile
    advanced: 0.65,       // 50th percentile
    elite: 1.00,          // 75th percentile
    god: 1.40,            // 90th percentile
  },
  'crossover-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.50,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.35,            // 90th percentile
  },
  'chest-fly-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.85,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 1.75,            // 90th percentile
  },
  'hip-thrust-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.75,       // 50th percentile
    elite: 2.50,          // 75th percentile
    god: 3.50,            // 90th percentile
  },
  // Source: strengthlevel.com community bodyweight-ratio standards (numbers only,
  // fetched 2026-11). SL Beginner/Novice/Intermediate/Advanced/Elite map onto
  // beginner/intermediate/advanced/elite/god. Dumbbell ratios are per dumbbell.
  'shrugs-barbell': { // strengthlevel.com: Barbell Shrug
    beginner:     0.50,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.00,      // SL Elite
  },
  'shrugs-dumbbells': { // strengthlevel.com: Dumbbell Shrug
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.10,      // SL Elite
  },
  'reverse-lunge-barbell': { // strengthlevel.com: Barbell Reverse Lunge
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'split-squat-dumbbells': { // strengthlevel.com: Dumbbell Split Squat
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.80,      // SL Elite
  },
  'split-squat-barbell': { // strengthlevel.com: Split Squat
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'good-morning-barbell': { // strengthlevel.com: Good Morning
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'glute-bridge-barbell': { // strengthlevel.com: Barbell Glute Bridge
    beginner:     0.50,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.50,      // SL Advanced
    god:          3.75,      // SL Elite
  },
  'hip-abduction-machine': { // strengthlevel.com: Hip Abduction
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'hip-adduction-machine': { // strengthlevel.com: Hip Adduction
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'calf-raise-dumbbells': { // strengthlevel.com: Dumbbell Calf Raise
    beginner:     0.10,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.10,      // SL Elite
  },
  'calf-raise-barbell': { // strengthlevel.com: Barbell Calf Raise
    beginner:     0.50,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'seated-calf-raise-machine': { // strengthlevel.com: Seated Calf Raise
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'calf-press-machine': { // strengthlevel.com: Sled Press Calf Raise
    beginner:     1.00,      // SL Beginner
    intermediate: 1.50,      // SL Novice
    advanced:     2.50,      // SL Intermediate
    elite:        3.75,      // SL Advanced
    god:          5.00,      // SL Elite
  },
  'box-squat-barbell': { // strengthlevel.com: Box Squat
    beginner:     1.00,      // SL Beginner
    intermediate: 1.50,      // SL Novice
    advanced:     2.00,      // SL Intermediate
    elite:        2.50,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'pause-squat-barbell': { // strengthlevel.com: Pause Squat
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          2.75,      // SL Elite
  },
  'belt-squat-machine': { // strengthlevel.com: Belt Squat
    beginner:     1.00,      // SL Beginner
    intermediate: 1.50,      // SL Novice
    advanced:     2.25,      // SL Intermediate
    elite:        3.25,      // SL Advanced
    god:          4.50,      // SL Elite
  },
  'rack-pull-barbell': { // strengthlevel.com: Rack Pull
    beginner:     1.25,      // SL Beginner
    intermediate: 1.75,      // SL Novice
    advanced:     2.25,      // SL Intermediate
    elite:        3.00,      // SL Advanced
    god:          3.75,      // SL Elite
  },
  'deficit-deadlift-barbell': { // strengthlevel.com: Deficit Deadlift
    beginner:     1.00,      // SL Beginner
    intermediate: 1.50,      // SL Novice
    advanced:     2.00,      // SL Intermediate
    elite:        2.50,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'stiff-leg-deadlift-barbell': { // strengthlevel.com: Stiff Leg Deadlift
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          2.75,      // SL Elite
  },
  'trap-bar-deadlift-barbell': { // strengthlevel.com: Hex Bar Deadlift
    beginner:     1.25,      // SL Beginner
    intermediate: 1.50,      // SL Novice
    advanced:     2.00,      // SL Intermediate
    elite:        2.75,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'pendlay-row-barbell': { // strengthlevel.com: Pendlay Row
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  't-bar-row-barbell': { // strengthlevel.com: T Bar Row
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'chest-supported-row-dumbbells': { // strengthlevel.com: Chest Supported Dumbbell Row
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.70,      // SL Advanced
    god:          0.95,      // SL Elite
  },
  'chest-supported-row-machine': { // strengthlevel.com: Machine Row (closest match)
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'single-arm-row-dumbbells': { // strengthlevel.com: Dumbbell Row
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.00,      // SL Elite
  },
  'meadows-row-barbell': { // strengthlevel.com: Meadows Row
    beginner:     0.20,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.45,      // SL Elite
  },
  'straight-arm-pulldown-cables': { // strengthlevel.com: Straight Arm Pulldown
    beginner:     0.25,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.65,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'face-pull-cables': { // strengthlevel.com: Face Pull
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.60,      // SL Intermediate
    elite:        0.90,      // SL Advanced
    god:          1.25,      // SL Elite
  },
  'pull-through-cables': { // strengthlevel.com: Cable Pull Through
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'close-grip-lat-pulldown-cables': { // strengthlevel.com: Close Grip Lat Pulldown
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'shrug-cables': { // strengthlevel.com: Cable Shrug
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'shrug-machine': { // strengthlevel.com: Machine Shrug
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.50,      // SL Advanced
    god:          3.50,      // SL Elite
  },
  'shrug-smith-machine': { // strengthlevel.com: Smith Machine Shrug
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          2.75,      // SL Elite
  },
  'decline-bench-press-barbell': { // strengthlevel.com: Decline Bench Press
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'decline-bench-press-dumbbells': { // strengthlevel.com: Decline Dumbbell Bench Press
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.90,      // SL Elite
  },
  'close-grip-bench-press-barbell': { // strengthlevel.com: Close Grip Bench Press
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'incline-fly-dumbbells': { // strengthlevel.com: Incline Dumbbell Fly
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'dumbbell-pullover-dumbbells': { // strengthlevel.com: Dumbbell Pullover
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'floor-press-barbell': { // strengthlevel.com: Floor Press
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'floor-press-dumbbells': { // strengthlevel.com: Dumbbell Floor Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'landmine-press-barbell': { // strengthlevel.com: Landmine Press
    beginner:     0.25,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.45,      // SL Elite
  },
  'front-raise-dumbbells': { // strengthlevel.com: Dumbbell Front Raise
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.50,      // SL Elite
  },
  'front-raise-barbell': { // strengthlevel.com: Barbell Front Raise
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.15,      // SL Elite
  },
  'upright-row-barbell': { // strengthlevel.com: Upright Row
    beginner:     0.25,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.45,      // SL Elite
  },
  'upright-row-dumbbells': { // strengthlevel.com: Dumbbell Upright Row
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'upright-row-cables': { // strengthlevel.com: Cable Upright Row
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'push-press-barbell': { // strengthlevel.com: Push Press
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'push-press-dumbbells': { // strengthlevel.com: Dumbbell Push Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.80,      // SL Elite
  },
  'machine-lateral-raise-machine': { // strengthlevel.com: Machine Lateral Raise
    beginner:     0.30,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.10,      // SL Advanced
    god:          1.45,      // SL Elite
  },
  'seated-overhead-press-dumbbells': { // strengthlevel.com: Seated Dumbbell Shoulder Press
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.55,      // SL Advanced
    god:          0.70,      // SL Elite
  },
  'seated-overhead-press-barbell': { // strengthlevel.com: Seated Shoulder Press
    beginner:     0.50,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'ez-bar-curl-barbell': { // strengthlevel.com: EZ Bar Curl
    beginner:     0.30,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.60,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.00,      // SL Elite
  },
  'incline-curl-dumbbells': { // strengthlevel.com: Incline Dumbbell Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.45,      // SL Elite
  },
  'concentration-curl-dumbbells': { // strengthlevel.com: Dumbbell Concentration Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.40,      // SL Advanced
    god:          0.50,      // SL Elite
  },
  'spider-curl-barbell': { // strengthlevel.com: Spider Curl
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.90,      // SL Elite
  },
  'reverse-curl-barbell': { // strengthlevel.com: Reverse Barbell Curl
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.50,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.00,      // SL Elite
  },
  'wrist-curl-dumbbells': { // strengthlevel.com: Dumbbell Wrist Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.55,      // SL Advanced
    god:          0.75,      // SL Elite
  },
  'machine-curl-machine': { // strengthlevel.com: Machine Bicep Curl
    beginner:     0.30,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'preacher-curl-barbell': { // strengthlevel.com: Preacher Curl
    beginner:     0.25,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.05,      // SL Elite
  },
  'skull-crushers-barbell': { // strengthlevel.com: Lying Tricep Extension
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.00,      // SL Elite
  },
  'tricep-kickback-dumbbells': { // strengthlevel.com: Dumbbell Tricep Kickback
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.50,      // SL Elite
  },
  'tricep-dip-machine': { // strengthlevel.com: Seated Dip Machine
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'jm-press-barbell': { // strengthlevel.com: JM Press
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'overhead-tricep-extension-dumbbells': { // strengthlevel.com: Dumbbell Tricep Extension
    beginner:     0.05,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.60,      // SL Elite
  },
  'cable-crunch-cables': { // strengthlevel.com: Cable Crunch
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'wood-chop-cables': { // strengthlevel.com: Cable Woodchopper
    beginner:     0.10,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.10,      // SL Elite
  },
  'power-clean-barbell': { // strengthlevel.com: Power Clean
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'hang-clean-barbell': { // strengthlevel.com: Hang Clean
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'clean-and-jerk-barbell': { // strengthlevel.com: Clean and Jerk
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'snatch-barbell': { // strengthlevel.com: Snatch
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'push-jerk-barbell': { // strengthlevel.com: Push Jerk
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'clean-and-press-barbell': { // strengthlevel.com: Clean and Press
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'thruster-barbell': { // strengthlevel.com: Thruster
    beginner:     0.50,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'thruster-dumbbells': { // strengthlevel.com: Dumbbell Thruster
    beginner:     0.05,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.70,      // SL Elite
  },
  'seated-leg-curl-machine': { // strengthlevel.com: Seated Leg Curl
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'lying-leg-curl-machine': { // strengthlevel.com: Lying Leg Curl
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'zercher-squat-barbell': { // strengthlevel.com: Zercher Squat
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'safety-bar-squat-barbell': { // strengthlevel.com: Safety Bar Squat
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.00,      // SL Elite
  },
  'overhead-squat-barbell': { // strengthlevel.com: Overhead Squat
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'squat-dumbbells': { // strengthlevel.com: Dumbbell Squat
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.90,      // SL Elite
  },
  'deadlift-dumbbells': { // strengthlevel.com: Dumbbell Deadlift
    beginner:     0.15,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.15,      // SL Elite
  },
  'snatch-grip-deadlift-barbell': { // strengthlevel.com: Snatch Deadlift
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.00,      // SL Elite
  },
  'reverse-grip-lat-pulldown-cables': { // strengthlevel.com: Reverse Grip Lat Pulldown
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'behind-the-neck-press-barbell': { // strengthlevel.com: Behind The Neck Press
    beginner:     0.35,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'z-press-barbell': { // strengthlevel.com: Z Press
    beginner:     0.35,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.25,      // SL Elite
  },
  'rope-hammer-curl-cables': { // strengthlevel.com: Cable Hammer Curl
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.80,      // SL Advanced
    god:          1.15,      // SL Elite
  },
  'zottman-curl-dumbbells': { // strengthlevel.com: Zottman Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.55,      // SL Elite
  },
  'machine-tricep-extension-machine': { // strengthlevel.com: Machine Tricep Extension
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'tate-press-dumbbells': { // strengthlevel.com: Tate Press
    beginner:     0.05,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.75,      // SL Elite
  },
  'reverse-wrist-curl-dumbbells': { // strengthlevel.com: Dumbbell Reverse Wrist Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.55,      // SL Elite
  },
  'side-bend-dumbbells': { // strengthlevel.com: Dumbbell Side Bend
    beginner:     0.10,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.70,      // SL Advanced
    god:          1.05,      // SL Elite
  },
  'snatch-dumbbells': { // strengthlevel.com: Dumbbell Snatch
    beginner:     0.10,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'reverse-curl-dumbbells': { // strengthlevel.com: Dumbbell Reverse Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.40,      // SL Advanced
    god:          0.60,      // SL Elite
  },
  'single-arm-lat-pulldown-cables': { // strengthlevel.com: One Arm Lat Pulldown
    beginner:     0.30,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  't-bar-row-machine': { // strengthlevel.com/strength-standards/t-bar-row
    beginner: 0.5,
    intermediate: 0.75,
    advanced: 1.0,
    elite: 1.5,
    god: 2.0,
  },
  'lat-pulldown-machine': { // strengthlevel.com/strength-standards/lat-pulldown
    beginner: 0.5,
    intermediate: 0.75,
    advanced: 1.0,
    elite: 1.5,
    god: 1.75,
  },
  'reverse-pec-deck-machine': { // strengthlevel.com/strength-standards/machine-reverse-fly
    beginner: 0.25,
    intermediate: 0.5,
    advanced: 0.75,
    elite: 1.25,
    god: 1.5,
  },
  'back-extension-machine': { // strengthlevel.com/strength-standards/machine-back-extension
    beginner: 0.5,
    intermediate: 1.0,
    advanced: 1.25,
    elite: 2.0,
    god: 2.5,
  },
  'crunch-machine': { // strengthlevel.com/strength-standards/machine-seated-crunch
    beginner: 0.25,
    intermediate: 0.5,
    advanced: 1.0,
    elite: 1.5,
    god: 2.0,
  },
  'machine-crunch-machine': { // strengthlevel.com/strength-standards/machine-seated-crunch
    beginner: 0.25,
    intermediate: 0.5,
    advanced: 1.0,
    elite: 1.5,
    god: 2.0,
  },
  'y-raise-dumbbells': { // strengthlevel.com/strength-standards/dumbbell-incline-y-raise
    beginner: 0.03,
    intermediate: 0.1,
    advanced: 0.2,
    elite: 0.4,
    god: 0.65,
  },
  'wrist-curl-barbell': { // strengthlevel.com/strength-standards/wrist-curl
    beginner: 0.1,
    intermediate: 0.25,
    advanced: 0.55,
    elite: 0.95,
    god: 1.45,
  },
  'reverse-wrist-curl-barbell': { // strengthlevel.com/strength-standards/reverse-wrist-curl
    beginner: 0.08,
    intermediate: 0.25,
    advanced: 0.5,
    elite: 1.0,
    god: 1.5,
  },
  'reverse-lunge-dumbbells': { // strengthlevel.com/strength-standards/dumbbell-lunge
    beginner: 0.1,
    intermediate: 0.2,
    advanced: 0.4,
    elite: 0.6,
    god: 0.8,
  },
  'single-leg-romanian-deadlift-dumbbells': { // strengthlevel.com/strength-standards/single-leg-dumbbell-deadlift
    beginner: 0.1,
    intermediate: 0.25,
    advanced: 0.45,
    elite: 0.7,
    god: 1.0,
  },
  'external-rotation-cables': { // strengthlevel.com/strength-standards/cable-external-rotation
    beginner: 0.03,
    intermediate: 0.1,
    advanced: 0.25,
    elite: 0.55,
    god: 0.9,
  },
  'vertical-leg-press-machine': { // strengthlevel.com/strength-standards/vertical-leg-press
    beginner: 1.0,
    intermediate: 1.75,
    advanced: 2.75,
    elite: 3.75,
    god: 5.0,
  },
  'seated-leg-press-machine': { // strengthlevel.com/strength-standards/horizontal-leg-press
    beginner: 0.75,
    intermediate: 1.5,
    advanced: 2.25,
    elite: 3.25,
    god: 4.25,
  },
  'single-leg-press-machine': { // strengthlevel.com/strength-standards/single-leg-press
    beginner: 0.5,
    intermediate: 1.0,
    advanced: 1.5,
    elite: 2.5,
    god: 3.25,
  },
  'standing-leg-curl-machine': { // strengthlevel.com/strength-standards/standing-leg-curl
    beginner: 0.1,
    intermediate: 0.3,
    advanced: 0.55,
    elite: 0.95,
    god: 1.35,
  },
  'viking-press-machine': { // strengthlevel.com/strength-standards/viking-press
    beginner: 0.5,
    intermediate: 0.75,
    advanced: 1.25,
    elite: 1.75,
    god: 2.25,
  },
  'single-arm-row-cables': { // strengthlevel.com/strength-standards/one-arm-seated-cable-row
    beginner: 0.25,
    intermediate: 0.5,
    advanced: 0.75,
    elite: 1.1,
    god: 1.45,
  },
  'overhead-curl-cables': { // strengthlevel.com/strength-standards/overhead-cable-curl
    beginner: 0.1,
    intermediate: 0.2,
    advanced: 0.45,
    elite: 0.7,
    god: 1.05,
  },
  'single-arm-curl-cables': { // strengthlevel.com/strength-standards/one-arm-cable-bicep-curl
    beginner: 0.1,
    intermediate: 0.2,
    advanced: 0.35,
    elite: 0.55,
    god: 0.75,
  },
  'leg-extension-cables': { // strengthlevel.com/strength-standards/cable-leg-extension
    beginner: 0.25,
    intermediate: 0.75,
    advanced: 1.0,
    elite: 1.75,
    god: 2.25,
  },
};

export const FEMALE_STANDARDS: Record<string, StrengthStandard> = {
  'squat-barbell': {
    beginner: 0.5,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.00,           // 90th percentile (from study)
  },
  'bench-press-barbell': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.5,   // 25th percentile
    advanced: 0.8,       // 50th percentile
    elite: 1.0,          // 75th percentile
    god: 1.50,           // 90th percentile (from study)
  },
  'deadlift-barbell': {
    beginner: 0.594,       // 10th percentile
    intermediate: .887,   // 25th percentile
    advanced: 1.261,       // 50th percentile
    elite: 1.698,          // 75th percentile
    god: 2.504,           // 90th percentile (from study)
  },
  'overhead-press-barbell': {
    beginner: 0.204,      // 10th percentile
    intermediate: 0.328,   // 25th percentile
    advanced: 0.490,       // 50th percentile
    elite: 0.686,          // 75th percentile
    god: 1.040,            // 90th percentile (estimated)
  },
  'bench-press-dumbbells': {
    beginner: 0.095,       // 10th percentile
    intermediate: 0.183,   // 25th percentile
    advanced: 0.305,       // 50th percentile
    elite: .461,          // 75th percentile
    god: .641,            // 90th percentile (estimated)
  },
  'bicep-curl-dumbbells': {
    beginner: 0.058,       // 10th percentile
    intermediate: 0.116,   // 25th percentile
    advanced: 0.200,       // 50th percentile
    elite: 0.306,          // 75th percentile
    god: 0.494,            // 90th percentile (estimated)
  },
  'bicep-curl-barbell': {
    beginner: 0.108,       // 10th percentile
    intermediate: 0.213,   // 25th percentile
    advanced: 0.362,       // 50th percentile
    elite: 0.550,          // 75th percentile
    god: .884,            // 90th percentile (estimated)
  },
  'leg-press-machine': {
    beginner: 0.5,       // 10th percentile
    intermediate: 1.25,   // 25th percentile
    advanced: 2.0,       // 50th percentile
    elite: 3.25,          // 75th percentile
    god: 4.5,            // 90th percentile (estimated)
  },
  'row-barbell': {
    beginner: 0.25,       // 10th percentile
    intermediate: .4,   // 25th percentile
    advanced: .65,       // 50th percentile
    elite: .9,          // 75th percentile
    god: 1.2,            // 90th percentile (estimated)
  },
  'incline-bench-press-barbell': {
    beginner: 0.2,       // 10th percentile
    intermediate: 0.4,   // 25th percentile
    advanced: 0.65,       // 50th percentile
    elite: 1.00,          // 75th percentile
    god: 1.40,           // 90th percentile (from study)
  },
  'lat-pulldown-cables': {
    beginner: 0.3,       // 10th percentile
    intermediate: 0.45,   // 25th percentile
    advanced: 0.70,       // 50th percentile
    elite: 0.95,          // 75th percentile
    god: 1.30,           // 90th percentile (from study)
  },
  'leg-extension-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 2.00,           // 90th percentile (from study)
  },
  'romanian-deadlift-barbell': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 1.75,           // 90th percentile (from study)
  },
  'incline-bench-press-dumbbells': {
    beginner: 0.1,       // 10th percentile
    intermediate: 0.2,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.45,          // 75th percentile
    god: 0.60,           // 90th percentile (from study)
  },
  'shoulder-press-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.25,       // 50th percentile
    elite: 0.35,          // 75th percentile
    god: 0.50,           // 90th percentile (from study)
  },
  'front-squat-barbell': {
    beginner: 0.50,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.0,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 1.50,           // 90th percentile (from study)
  },
  'hip-thrust-barbell': {
    beginner: 0.50,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.5,       // 50th percentile
    elite: 2.25,          // 75th percentile
    god: 3.00,           // 90th percentile (from study)
  },
  'lateral-raise-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.15,       // 50th percentile
    elite: 0.20,          // 75th percentile
    god: 0.30,           // 90th percentile (from study)
  },
  'row-cables': {
    beginner: 0.30,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.00,          // 75th percentile
    god: 1.35,            // 90th percentile (estimated)
  },
  'hack-squat-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.50,       // 50th percentile
    elite: 2.25,          // 75th percentile
    god: 3.25,            // 90th percentile (estimated)
  },
  'preacher-curl-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,           // 90th percentile (from study)
  },
  'overhead-press-machine': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.50,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.20,           // 90th percentile (from study)
  },
  // Additional exercises from strengthlevel.com
  'tricep-pushdown-cables': {
    beginner: 0.10,       // SL Beginner
    intermediate: 0.25,   // SL Novice
    advanced: 0.40,       // SL Intermediate
    elite: 0.60,          // SL Advanced
    god: 0.85,            // SL Elite
  },
  'hammer-curl-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.20,       // 50th percentile
    elite: 0.30,          // 75th percentile
    god: 0.40,            // 90th percentile
  },
  'bicep-curl-cables': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.70,          // 75th percentile
    god: 1.00,            // 90th percentile
  },
  'row-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.35,       // 50th percentile
    elite: 0.50,          // 75th percentile
    god: 0.65,            // 90th percentile
  },
  'seated-row-machine': {
    beginner: 0.30,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.00,          // 75th percentile
    god: 1.35,            // 90th percentile
  },
  'leg-curl-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.45,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.05,          // 75th percentile
    god: 1.45,            // 90th percentile
  },
  'calf-raise-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.25,       // 50th percentile
    elite: 2.25,          // 75th percentile
    god: 3.25,            // 90th percentile
  },
  'chest-fly-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.55,          // 75th percentile
    god: 0.80,            // 90th percentile
  },
  'flyes-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.20,       // 50th percentile
    elite: 0.30,          // 75th percentile
    god: 0.45,            // 90th percentile
  },
  'sumo-deadlift-barbell': {
    beginner: 0.75,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.50,       // 50th percentile
    elite: 2.00,          // 75th percentile
    god: 2.50,            // 90th percentile
  },
  'bench-press-machine': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.30,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.90,          // 75th percentile
    god: 1.25,            // 90th percentile
  },
  'bench-press-smith-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 1.50,            // 90th percentile
  },
  'squat-smith-machine': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.75,   // 25th percentile
    advanced: 1.00,       // 50th percentile
    elite: 1.50,          // 75th percentile
    god: 2.25,            // 90th percentile
  },
  'tricep-extension-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.35,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,            // 90th percentile
  },
  'walking-lunge-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.45,          // 75th percentile
    god: 0.65,            // 90th percentile
  },
  'lunges-barbell': {
    beginner: 0.25,       // 10th percentile
    intermediate: 0.50,   // 25th percentile
    advanced: 0.75,       // 50th percentile
    elite: 1.25,          // 75th percentile
    god: 1.50,            // 90th percentile
  },
  'romanian-deadlift-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.80,            // 90th percentile
  },
  'goblet-squat-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,            // 90th percentile
  },
  'goblet-squat-kettlebell': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.40,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,            // 90th percentile
  },
  'bulgarian-split-squat-dumbbells': {
    beginner: 0.15,       // 10th percentile
    intermediate: 0.30,   // 25th percentile
    advanced: 0.55,       // 50th percentile
    elite: 0.85,          // 75th percentile
    god: 1.25,            // 90th percentile
  },
  'rear-delt-fly-dumbbells': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.15,       // 50th percentile
    elite: 0.25,          // 75th percentile
    god: 0.40,            // 90th percentile
  },
  'rear-delt-fly-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.15,       // 50th percentile
    elite: 0.25,          // 75th percentile
    god: 0.40,            // 90th percentile
  },
  'arnold-press-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.20,       // 50th percentile
    elite: 0.30,          // 75th percentile
    god: 0.35,            // 90th percentile
  },
  'lateral-raise-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.10,   // 25th percentile
    advanced: 0.15,       // 50th percentile
    elite: 0.25,          // 75th percentile
    god: 0.35,            // 90th percentile
  },
  'skull-crushers-dumbbells': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.35,       // 50th percentile
    elite: 0.55,          // 75th percentile
    god: 0.75,            // 90th percentile
  },
  'overhead-tricep-extension-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.20,   // 25th percentile
    advanced: 0.35,       // 50th percentile
    elite: 0.60,          // 75th percentile
    god: 0.85,            // 90th percentile
  },
  'crossover-cables': {
    beginner: 0.05,       // 10th percentile
    intermediate: 0.15,   // 25th percentile
    advanced: 0.30,       // 50th percentile
    elite: 0.55,          // 75th percentile
    god: 0.80,            // 90th percentile
  },
  'chest-fly-machine': {
    beginner: 0.10,       // 10th percentile
    intermediate: 0.25,   // 25th percentile
    advanced: 0.50,       // 50th percentile
    elite: 0.80,          // 75th percentile
    god: 1.15,            // 90th percentile
  },
  'hip-thrust-machine': {
    beginner: 0.50,       // 10th percentile
    intermediate: 1.00,   // 25th percentile
    advanced: 1.50,       // 50th percentile
    elite: 2.25,          // 75th percentile
    god: 3.00,            // 90th percentile
  },
  // Source: strengthlevel.com community bodyweight-ratio standards (numbers only,
  // fetched 2026-11). SL Beginner/Novice/Intermediate/Advanced/Elite map onto
  // beginner/intermediate/advanced/elite/god. Dumbbell ratios are per dumbbell.
  'shrugs-barbell': { // strengthlevel.com: Barbell Shrug
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'shrugs-dumbbells': { // strengthlevel.com: Dumbbell Shrug
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'reverse-lunge-barbell': { // strengthlevel.com: Barbell Reverse Lunge
    beginner:     0.50,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'split-squat-dumbbells': { // strengthlevel.com: Dumbbell Split Squat
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.60,      // SL Elite
  },
  'split-squat-barbell': { // strengthlevel.com: Split Squat
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'good-morning-barbell': { // strengthlevel.com: Good Morning
    beginner:     0.25,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.40,      // SL Elite
  },
  'glute-bridge-barbell': { // strengthlevel.com: Barbell Glute Bridge
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'hip-abduction-machine': { // strengthlevel.com: Hip Abduction
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'hip-adduction-machine': { // strengthlevel.com: Hip Adduction
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'calf-raise-dumbbells': { // strengthlevel.com: Dumbbell Calf Raise
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.55,      // SL Advanced
    god:          0.80,      // SL Elite
  },
  'calf-raise-barbell': { // strengthlevel.com: Barbell Calf Raise
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'seated-calf-raise-machine': { // strengthlevel.com: Seated Calf Raise
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'calf-press-machine': { // strengthlevel.com: Sled Press Calf Raise
    beginner:     0.50,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     2.00,      // SL Intermediate
    elite:        3.00,      // SL Advanced
    god:          4.25,      // SL Elite
  },
  'box-squat-barbell': { // strengthlevel.com: Box Squat
    beginner:     0.50,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'pause-squat-barbell': { // strengthlevel.com: Pause Squat
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'belt-squat-machine': { // strengthlevel.com: Belt Squat
    beginner:     0.50,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.50,      // SL Advanced
    god:          3.50,      // SL Elite
  },
  'rack-pull-barbell': { // strengthlevel.com: Rack Pull
    beginner:     0.75,      // SL Beginner
    intermediate: 1.25,      // SL Novice
    advanced:     1.75,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.00,      // SL Elite
  },
  'deficit-deadlift-barbell': { // strengthlevel.com: Deficit Deadlift
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'stiff-leg-deadlift-barbell': { // strengthlevel.com: Stiff Leg Deadlift
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'trap-bar-deadlift-barbell': { // strengthlevel.com: Hex Bar Deadlift
    beginner:     0.75,      // SL Beginner
    intermediate: 1.00,      // SL Novice
    advanced:     1.50,      // SL Intermediate
    elite:        2.00,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'pendlay-row-barbell': { // strengthlevel.com: Pendlay Row
    beginner:     0.40,      // SL Beginner
    intermediate: 0.55,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  't-bar-row-barbell': { // strengthlevel.com: T Bar Row
    beginner:     0.25,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'chest-supported-row-dumbbells': { // strengthlevel.com: Chest Supported Dumbbell Row
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'chest-supported-row-machine': { // strengthlevel.com: Machine Row (closest match)
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'single-arm-row-dumbbells': { // strengthlevel.com: Dumbbell Row
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.60,      // SL Elite
  },
  'meadows-row-barbell': { // strengthlevel.com: Meadows Row
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'straight-arm-pulldown-cables': { // strengthlevel.com: Straight Arm Pulldown
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.70,      // SL Advanced
    god:          0.95,      // SL Elite
  },
  'face-pull-cables': { // strengthlevel.com: Face Pull
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.50,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.05,      // SL Elite
  },
  'pull-through-cables': { // strengthlevel.com: Cable Pull Through
    beginner:     0.15,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.65,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.45,      // SL Elite
  },
  'close-grip-lat-pulldown-cables': { // strengthlevel.com: Close Grip Lat Pulldown
    beginner:     0.40,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.30,      // SL Elite
  },
  'shrug-cables': { // strengthlevel.com: Cable Shrug
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'shrug-machine': { // strengthlevel.com: Machine Shrug
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        2.25,      // SL Advanced
    god:          3.25,      // SL Elite
  },
  'shrug-smith-machine': { // strengthlevel.com: Smith Machine Shrug
    beginner:     0.25,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.50,      // SL Elite
  },
  'decline-bench-press-barbell': { // strengthlevel.com: Decline Bench Press
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'decline-bench-press-dumbbells': { // strengthlevel.com: Decline Dumbbell Bench Press
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.70,      // SL Elite
  },
  'close-grip-bench-press-barbell': { // strengthlevel.com: Close Grip Bench Press
    beginner:     0.30,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'incline-fly-dumbbells': { // strengthlevel.com: Incline Dumbbell Fly
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.30,      // SL Advanced
    god:          0.40,      // SL Elite
  },
  'dumbbell-pullover-dumbbells': { // strengthlevel.com: Dumbbell Pullover
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.40,      // SL Advanced
    god:          0.55,      // SL Elite
  },
  'floor-press-barbell': { // strengthlevel.com: Floor Press
    beginner:     0.25,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.40,      // SL Elite
  },
  'floor-press-dumbbells': { // strengthlevel.com: Dumbbell Floor Press
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.40,      // SL Advanced
    god:          0.50,      // SL Elite
  },
  'landmine-press-barbell': { // strengthlevel.com: Landmine Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.90,      // SL Elite
  },
  'front-raise-dumbbells': { // strengthlevel.com: Dumbbell Front Raise
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.15,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.30,      // SL Elite
  },
  'front-raise-barbell': { // strengthlevel.com: Barbell Front Raise
    beginner:     0.05,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.70,      // SL Elite
  },
  'upright-row-barbell': { // strengthlevel.com: Upright Row
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.50,      // SL Intermediate
    elite:        0.70,      // SL Advanced
    god:          0.95,      // SL Elite
  },
  'upright-row-dumbbells': { // strengthlevel.com: Dumbbell Upright Row
    beginner:     0.10,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.30,      // SL Advanced
    god:          0.40,      // SL Elite
  },
  'upright-row-cables': { // strengthlevel.com: Cable Upright Row
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.85,      // SL Advanced
    god:          1.20,      // SL Elite
  },
  'push-press-barbell': { // strengthlevel.com: Push Press
    beginner:     0.35,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        0.90,      // SL Advanced
    god:          1.15,      // SL Elite
  },
  'push-press-dumbbells': { // strengthlevel.com: Dumbbell Push Press
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.45,      // SL Elite
  },
  'machine-lateral-raise-machine': { // strengthlevel.com: Machine Lateral Raise
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'seated-overhead-press-dumbbells': { // strengthlevel.com: Seated Dumbbell Shoulder Press
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.45,      // SL Elite
  },
  'seated-overhead-press-barbell': { // strengthlevel.com: Seated Shoulder Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.50,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.05,      // SL Elite
  },
  'ez-bar-curl-barbell': { // strengthlevel.com: EZ Bar Curl
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.55,      // SL Advanced
    god:          0.75,      // SL Elite
  },
  'incline-curl-dumbbells': { // strengthlevel.com: Incline Dumbbell Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.30,      // SL Elite
  },
  'concentration-curl-dumbbells': { // strengthlevel.com: Dumbbell Concentration Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.35,      // SL Elite
  },
  'spider-curl-barbell': { // strengthlevel.com: Spider Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'reverse-curl-barbell': { // strengthlevel.com: Reverse Barbell Curl
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'wrist-curl-dumbbells': { // strengthlevel.com: Dumbbell Wrist Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.40,      // SL Advanced
    god:          0.55,      // SL Elite
  },
  'machine-curl-machine': { // strengthlevel.com: Machine Bicep Curl
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.80,      // SL Elite
  },
  'preacher-curl-barbell': { // strengthlevel.com: Preacher Curl
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.55,      // SL Advanced
    god:          0.75,      // SL Elite
  },
  'skull-crushers-barbell': { // strengthlevel.com: Lying Tricep Extension
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'tricep-kickback-dumbbells': { // strengthlevel.com: Dumbbell Tricep Kickback
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.15,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.30,      // SL Elite
  },
  'tricep-dip-machine': { // strengthlevel.com: Seated Dip Machine
    beginner:     0.50,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'jm-press-barbell': { // strengthlevel.com: JM Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.85,      // SL Advanced
    god:          1.25,      // SL Elite
  },
  'overhead-tricep-extension-dumbbells': { // strengthlevel.com: Dumbbell Tricep Extension
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.30,      // SL Advanced
    god:          0.40,      // SL Elite
  },
  'cable-crunch-cables': { // strengthlevel.com: Cable Crunch
    beginner:     0.25,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.50,      // SL Elite
  },
  'wood-chop-cables': { // strengthlevel.com: Cable Woodchopper
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.65,      // SL Elite
  },
  'power-clean-barbell': { // strengthlevel.com: Power Clean
    beginner:     0.45,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'hang-clean-barbell': { // strengthlevel.com: Hang Clean
    beginner:     0.45,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.30,      // SL Elite
  },
  'clean-and-jerk-barbell': { // strengthlevel.com: Clean and Jerk
    beginner:     0.45,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.85,      // SL Intermediate
    elite:        1.10,      // SL Advanced
    god:          1.40,      // SL Elite
  },
  'snatch-barbell': { // strengthlevel.com: Snatch
    beginner:     0.35,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.65,      // SL Intermediate
    elite:        0.90,      // SL Advanced
    god:          1.10,      // SL Elite
  },
  'push-jerk-barbell': { // strengthlevel.com: Push Jerk
    beginner:     0.45,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.00,      // SL Advanced
    god:          1.20,      // SL Elite
  },
  'clean-and-press-barbell': { // strengthlevel.com: Clean and Press
    beginner:     0.25,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.60,      // SL Intermediate
    elite:        0.85,      // SL Advanced
    god:          1.15,      // SL Elite
  },
  'thruster-barbell': { // strengthlevel.com: Thruster
    beginner:     0.30,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        0.95,      // SL Advanced
    god:          1.20,      // SL Elite
  },
  'thruster-dumbbells': { // strengthlevel.com: Dumbbell Thruster
    beginner:     0.10,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.45,      // SL Elite
  },
  'seated-leg-curl-machine': { // strengthlevel.com: Seated Leg Curl
    beginner:     0.30,      // SL Beginner
    intermediate: 0.50,      // SL Novice
    advanced:     0.75,      // SL Intermediate
    elite:        1.05,      // SL Advanced
    god:          1.40,      // SL Elite
  },
  'lying-leg-curl-machine': { // strengthlevel.com: Lying Leg Curl
    beginner:     0.25,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.60,      // SL Intermediate
    elite:        0.85,      // SL Advanced
    god:          1.10,      // SL Elite
  },
  'zercher-squat-barbell': { // strengthlevel.com: Zercher Squat
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.00,      // SL Intermediate
    elite:        1.25,      // SL Advanced
    god:          1.75,      // SL Elite
  },
  'safety-bar-squat-barbell': { // strengthlevel.com: Safety Bar Squat
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.75,      // SL Advanced
    god:          2.25,      // SL Elite
  },
  'overhead-squat-barbell': { // strengthlevel.com: Overhead Squat
    beginner:     0.30,      // SL Beginner
    intermediate: 0.45,      // SL Novice
    advanced:     0.70,      // SL Intermediate
    elite:        0.95,      // SL Advanced
    god:          1.25,      // SL Elite
  },
  'squat-dumbbells': { // strengthlevel.com: Dumbbell Squat
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.35,      // SL Intermediate
    elite:        0.50,      // SL Advanced
    god:          0.70,      // SL Elite
  },
  'deadlift-dumbbells': { // strengthlevel.com: Dumbbell Deadlift
    beginner:     0.10,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'snatch-grip-deadlift-barbell': { // strengthlevel.com: Snatch Deadlift
    beginner:     0.50,      // SL Beginner
    intermediate: 0.75,      // SL Novice
    advanced:     1.25,      // SL Intermediate
    elite:        1.50,      // SL Advanced
    god:          2.00,      // SL Elite
  },
  'reverse-grip-lat-pulldown-cables': { // strengthlevel.com: Reverse Grip Lat Pulldown
    beginner:     0.40,      // SL Beginner
    intermediate: 0.60,      // SL Novice
    advanced:     0.80,      // SL Intermediate
    elite:        1.10,      // SL Advanced
    god:          1.35,      // SL Elite
  },
  'behind-the-neck-press-barbell': { // strengthlevel.com: Behind The Neck Press
    beginner:     0.20,      // SL Beginner
    intermediate: 0.35,      // SL Novice
    advanced:     0.55,      // SL Intermediate
    elite:        0.75,      // SL Advanced
    god:          1.00,      // SL Elite
  },
  'z-press-barbell': { // strengthlevel.com: Z Press
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.45,      // SL Intermediate
    elite:        0.65,      // SL Advanced
    god:          0.85,      // SL Elite
  },
  'rope-hammer-curl-cables': { // strengthlevel.com: Cable Hammer Curl
    beginner:     0.15,      // SL Beginner
    intermediate: 0.25,      // SL Novice
    advanced:     0.40,      // SL Intermediate
    elite:        0.60,      // SL Advanced
    god:          0.80,      // SL Elite
  },
  'zottman-curl-dumbbells': { // strengthlevel.com: Zottman Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.15,      // SL Intermediate
    elite:        0.20,      // SL Advanced
    god:          0.30,      // SL Elite
  },
  'machine-tricep-extension-machine': { // strengthlevel.com: Machine Tricep Extension
    beginner:     0.20,      // SL Beginner
    intermediate: 0.40,      // SL Novice
    advanced:     0.60,      // SL Intermediate
    elite:        0.90,      // SL Advanced
    god:          1.20,      // SL Elite
  },
  'tate-press-dumbbells': { // strengthlevel.com: Tate Press
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.20,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.35,      // SL Elite
  },
  'reverse-wrist-curl-dumbbells': { // strengthlevel.com: Dumbbell Reverse Wrist Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.15,      // SL Intermediate
    elite:        0.30,      // SL Advanced
    god:          0.40,      // SL Elite
  },
  'side-bend-dumbbells': { // strengthlevel.com: Dumbbell Side Bend
    beginner:     0.10,      // SL Beginner
    intermediate: 0.20,      // SL Novice
    advanced:     0.30,      // SL Intermediate
    elite:        0.45,      // SL Advanced
    god:          0.60,      // SL Elite
  },
  'snatch-dumbbells': { // strengthlevel.com: Dumbbell Snatch
    beginner:     0.10,      // SL Beginner
    intermediate: 0.15,      // SL Novice
    advanced:     0.25,      // SL Intermediate
    elite:        0.35,      // SL Advanced
    god:          0.50,      // SL Elite
  },
  'reverse-curl-dumbbells': { // strengthlevel.com: Dumbbell Reverse Curl
    beginner:     0.05,      // SL Beginner
    intermediate: 0.10,      // SL Novice
    advanced:     0.15,      // SL Intermediate
    elite:        0.25,      // SL Advanced
    god:          0.30,      // SL Elite
  },
  'single-arm-lat-pulldown-cables': { // strengthlevel.com: One Arm Lat Pulldown
    beginner:     0.20,      // SL Beginner
    intermediate: 0.30,      // SL Novice
    advanced:     0.50,      // SL Intermediate
    elite:        0.70,      // SL Advanced
    god:          0.95,      // SL Elite
  },
  't-bar-row-machine': { // strengthlevel.com/strength-standards/t-bar-row
    beginner: 0.25,
    intermediate: 0.4,
    advanced: 0.7,
    elite: 1.0,
    god: 1.35,
  },
  'lat-pulldown-machine': { // strengthlevel.com/strength-standards/lat-pulldown
    beginner: 0.35,
    intermediate: 0.5,
    advanced: 0.75,
    elite: 0.95,
    god: 1.25,
  },
  'reverse-pec-deck-machine': { // strengthlevel.com/strength-standards/machine-reverse-fly
    beginner: 0.15,
    intermediate: 0.3,
    advanced: 0.45,
    elite: 0.65,
    god: 0.9,
  },
  'back-extension-machine': { // strengthlevel.com/strength-standards/machine-back-extension
    beginner: 0.5,
    intermediate: 0.75,
    advanced: 1.0,
    elite: 1.5,
    god: 2.0,
  },
  'crunch-machine': { // strengthlevel.com/strength-standards/machine-seated-crunch
    beginner: 0.2,
    intermediate: 0.4,
    advanced: 0.65,
    elite: 0.95,
    god: 1.35,
  },
  'machine-crunch-machine': { // strengthlevel.com/strength-standards/machine-seated-crunch
    beginner: 0.2,
    intermediate: 0.4,
    advanced: 0.65,
    elite: 0.95,
    god: 1.35,
  },
  'y-raise-dumbbells': { // strengthlevel.com/strength-standards/dumbbell-incline-y-raise
    beginner: 0.02,
    intermediate: 0.05,
    advanced: 0.15,
    elite: 0.25,
    god: 0.4,
  },
  'wrist-curl-barbell': { // strengthlevel.com/strength-standards/wrist-curl
    beginner: 0.05,
    intermediate: 0.15,
    advanced: 0.35,
    elite: 0.7,
    god: 1.15,
  },
  'reverse-wrist-curl-barbell': { // strengthlevel.com/strength-standards/reverse-wrist-curl
    beginner: 0.05,
    intermediate: 0.15,
    advanced: 0.35,
    elite: 0.65,
    god: 1.05,
  },
  'reverse-lunge-dumbbells': { // strengthlevel.com/strength-standards/dumbbell-lunge
    beginner: 0.1,
    intermediate: 0.2,
    advanced: 0.3,
    elite: 0.45,
    god: 0.65,
  },
  'single-leg-romanian-deadlift-dumbbells': { // strengthlevel.com/strength-standards/single-leg-dumbbell-deadlift
    beginner: 0.15,
    intermediate: 0.2,
    advanced: 0.35,
    elite: 0.5,
    god: 0.7,
  },
  'external-rotation-cables': { // strengthlevel.com/strength-standards/cable-external-rotation
    beginner: 0.05,
    intermediate: 0.1,
    advanced: 0.2,
    elite: 0.4,
    god: 0.6,
  },
  'vertical-leg-press-machine': { // strengthlevel.com/strength-standards/vertical-leg-press
    beginner: 0.75,
    intermediate: 1.25,
    advanced: 2.0,
    elite: 3.0,
    god: 4.25,
  },
  'seated-leg-press-machine': { // strengthlevel.com/strength-standards/horizontal-leg-press
    beginner: 0.5,
    intermediate: 1.0,
    advanced: 1.75,
    elite: 2.5,
    god: 3.25,
  },
  'single-leg-press-machine': { // strengthlevel.com/strength-standards/single-leg-press
    beginner: 0.25,
    intermediate: 0.75,
    advanced: 1.25,
    elite: 1.75,
    god: 2.5,
  },
  'standing-leg-curl-machine': { // strengthlevel.com/strength-standards/standing-leg-curl
    beginner: 0.05,
    intermediate: 0.2,
    advanced: 0.45,
    elite: 0.85,
    god: 1.25,
  },
  'viking-press-machine': { // strengthlevel.com/strength-standards/viking-press
    beginner: 0.25,
    intermediate: 0.45,
    advanced: 0.7,
    elite: 1.0,
    god: 1.35,
  },
  'single-arm-row-cables': { // strengthlevel.com/strength-standards/one-arm-seated-cable-row
    beginner: 0.15,
    intermediate: 0.3,
    advanced: 0.5,
    elite: 0.7,
    god: 1.0,
  },
  'overhead-curl-cables': { // strengthlevel.com/strength-standards/overhead-cable-curl
    beginner: 0.05,
    intermediate: 0.15,
    advanced: 0.3,
    elite: 0.5,
    god: 0.8,
  },
  'single-arm-curl-cables': { // strengthlevel.com/strength-standards/one-arm-cable-bicep-curl
    beginner: 0.05,
    intermediate: 0.1,
    advanced: 0.2,
    elite: 0.35,
    god: 0.5,
  },
  'leg-extension-cables': { // strengthlevel.com/strength-standards/cable-leg-extension
    beginner: 0.08,
    intermediate: 0.25,
    advanced: 0.75,
    elite: 1.25,
    god: 1.75,
  },
};

// Age adjustment factors — strength peaks in 20s-30s, declines after (research-based)
export const AGE_ADJUSTMENT_FACTORS: Record<string, number> = {
  '18-25': 1.0,
  '26-35': 1.0,
  '36-45': 0.95,
  '46-55': 0.90,
  '56-65': 0.85,
  '65+': 0.80
};

export function getAgeCategory(age: number): string {
  if (age >= 18 && age <= 25) return '18-25';
  if (age >= 26 && age <= 35) return '26-35';
  if (age >= 36 && age <= 45) return '36-45';
  if (age >= 46 && age <= 55) return '46-55';
  if (age >= 56 && age <= 65) return '56-65';
  return '65+';
}

// Lifts with no data of their own, graded on their closest relative. These are
// always shown as estimates (lib/history/liftRank.ts).
export const BORROWED_STANDARDS: Record<string, string> = {
  'incline-chest-press-machine': 'bench-press-machine',
  'decline-chest-press-machine': 'bench-press-machine',
  'plate-loaded-chest-press-machine': 'bench-press-machine',
  'plate-loaded-incline-press-machine': 'bench-press-machine',
  'high-row-machine': 'seated-row-machine',
  'low-row-machine': 'seated-row-machine',
  'plate-loaded-row-machine': 'seated-row-machine',
  'plate-loaded-lat-pulldown-machine': 'lat-pulldown-machine',
  'plate-loaded-shoulder-press-machine': 'overhead-press-machine',
  'preacher-curl-machine': 'machine-curl-machine',
  'overhead-tricep-extension-machine': 'machine-tricep-extension-machine',
  'kneeling-leg-curl-machine': 'standing-leg-curl-machine',
  'donkey-calf-raise-machine': 'calf-raise-machine',
  'glute-bridge-machine': 'hip-thrust-machine',
  'landmine-row-barbell': 't-bar-row-barbell',
  'walking-lunge-barbell': 'lunges-barbell',
  'incline-bench-press-smith-machine': 'incline-bench-press-barbell',
  'decline-bench-press-smith-machine': 'decline-bench-press-barbell',
  'close-grip-bench-press-smith-machine': 'close-grip-bench-press-barbell',
  'overhead-press-smith-machine': 'overhead-press-barbell',
  'behind-the-neck-press-smith-machine': 'behind-the-neck-press-barbell',
  'jm-press-smith-machine': 'jm-press-barbell',
  'row-smith-machine': 'row-barbell',
  'upright-row-smith-machine': 'upright-row-barbell',
  'deadlift-smith-machine': 'deadlift-barbell',
  'rack-pull-smith-machine': 'rack-pull-barbell',
  'romanian-deadlift-smith-machine': 'romanian-deadlift-barbell',
  'good-morning-smith-machine': 'good-morning-barbell',
  'hip-thrust-smith-machine': 'hip-thrust-barbell',
  'front-squat-smith-machine': 'front-squat-barbell',
  'lunge-smith-machine': 'lunges-barbell',
  'reverse-lunge-smith-machine': 'reverse-lunge-barbell',
  'split-squat-smith-machine': 'split-squat-barbell',
  'bulgarian-split-squat-smith-machine': 'split-squat-barbell',
  'calf-raise-smith-machine': 'calf-raise-barbell',
};

export type StandardsSex = 'male' | 'female';

/** Which table a profile is graded on. */
export const standardsSex = (gender: Gender): StandardsSex => (gender === 'male' ? 'male' : 'female');

/** Bodyweight-ratio standards for a lift, its own or its closest relative's. */
export function standardFor(exerciseId: string, sex: StandardsSex): StrengthStandard | undefined {
  const table = sex === 'female' ? FEMALE_STANDARDS : MALE_STANDARDS;
  return table[exerciseId] ?? table[BORROWED_STANDARDS[exerciseId]];
}

export function calculateStrengthPercentile(
  liftWeight: number,
  bodyWeight: number,
  gender: Gender,
  exercise: MainLiftType | string,
  age?: number
): number {
  if (!bodyWeight || bodyWeight <= 0 || !liftWeight || liftWeight <= 0) {
    return 0;
  }

  const standards = standardFor(exercise, standardsSex(gender));

  if (!standards) {
    return 50; // exercises without standards (e.g. secondary lifts) default to 50th percentile
  }

  let ratio = liftWeight / bodyWeight;

  if (age) {
    const ageCategory = getAgeCategory(age);
    const ageFactor = AGE_ADJUSTMENT_FACTORS[ageCategory];
    ratio = ratio / ageFactor;
  }

  // Piecewise percentile mapping from the ratio distribution
  if (ratio <= standards.beginner) {
    // Below 10th percentile - linear interpolation from 0 to 10
    return Math.max(0, (ratio / standards.beginner) * 10);
  } else if (ratio <= standards.intermediate) {
    // 10th to 25th percentile
    const progress = (ratio - standards.beginner) / (standards.intermediate - standards.beginner);
    return 10 + (progress * 15);
  } else if (ratio <= standards.advanced) {
    // 25th to 50th percentile
    const progress = (ratio - standards.intermediate) / (standards.advanced - standards.intermediate);
    return 25 + (progress * 25);
  } else if (ratio <= standards.elite) {
    // 50th to 75th percentile
    const progress = (ratio - standards.advanced) / (standards.elite - standards.advanced);
    return 50 + (progress * 25);
  } else if (ratio <= standards.god) {
    // 75th to 90th percentile
    const progress = (ratio - standards.elite) / (standards.god - standards.elite);
    return 75 + (progress * 15);
  } else {
    // Above 90th percentile - cap at 99th percentile
    return Math.min(99, 90 + ((ratio - standards.god) / (standards.god * 0.2)) * 9);
  }
}

// Anime-style tier system (E -> S++) with plus/minus modifiers
export type StrengthTierBase = 'S' | 'A' | 'B' | 'C' | 'D' | 'E';
export type StrengthTier = 'S++' | 'S+' | 'S' | 'S-' | 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'C-' | 'D+' | 'D' | 'D-' | 'E+' | 'E' | 'E-';

// Tier colors (base color per tier)
export const TIER_COLORS: Record<StrengthTierBase, string> = {
  'S': '#FFD700', // Gold (Legendary)
  'A': '#9932CC', // Purple (Epic)
  'B': '#3558C0', // Deep Royal Blue (Rare)
  'C': '#2E8B57', // Sea Green (Uncommon)
  'D': '#A8744A', // Bronze
  'E': '#808080', // Gray
};

export function getBaseTier(tier: StrengthTier): StrengthTierBase {
  return tier.charAt(0) as StrengthTierBase;
}

// Percentile → tier (with +/- modifiers)
export function getStrengthTier(percentile: number): StrengthTier {
  // S tier: 85-100 (S++: 99-100, S+: 95-98, S: 90-94, S-: 85-89)
  if (percentile >= 99) return 'S++';
  if (percentile >= 95) return 'S+';
  if (percentile >= 90) return 'S';
  if (percentile >= 85) return 'S-';

  // A tier: 70-84 (A+: 80-84, A: 75-79, A-: 70-74)
  if (percentile >= 80) return 'A+';
  if (percentile >= 75) return 'A';
  if (percentile >= 70) return 'A-';

  // B tier: 47-69 (B+: 63-69, B: 55-62, B-: 47-54)
  if (percentile >= 63) return 'B+';
  if (percentile >= 55) return 'B';
  if (percentile >= 47) return 'B-';

  // C tier: 23-46 (C+: 39-46, C: 31-38, C-: 23-30)
  if (percentile >= 39) return 'C+';
  if (percentile >= 31) return 'C';
  if (percentile >= 23) return 'C-';

  // D tier: 6-22 (D+: 17-22, D: 11-16, D-: 6-10)
  if (percentile >= 17) return 'D+';
  if (percentile >= 11) return 'D';
  if (percentile >= 6) return 'D-';

  // E tier: 0-5 (E+: 3-5, E: 1-2, E-: 0)
  if (percentile >= 3) return 'E+';
  if (percentile >= 1) return 'E';
  return 'E-';
}

export function getTierColor(tier: StrengthTier): string {
  return TIER_COLORS[getBaseTier(tier)];
}

// Color for a raw percentile (strength tier → color), used by stat cards/modals.
export function getPercentileColor(percentile: number): string {
  return getTierColor(getStrengthTier(percentile));
}

// Radar-chart tier thresholds (base tiers only)
export const RADAR_TIER_THRESHOLDS: { label: StrengthTierBase; threshold: number }[] = [
  { label: 'E', threshold: 0 },
  { label: 'D', threshold: 6 },
  { label: 'C', threshold: 23 },
  { label: 'B', threshold: 47 },
  { label: 'A', threshold: 70 },
  { label: 'S', threshold: 85 },
];

// Full tier thresholds (exported for reuse)
export const TIER_THRESHOLDS: { label: StrengthTier; threshold: number }[] = [
  { label: 'E-', threshold: 0 },
  { label: 'E', threshold: 1 },
  { label: 'E+', threshold: 3 },
  { label: 'D-', threshold: 6 },
  { label: 'D', threshold: 11 },
  { label: 'D+', threshold: 17 },
  { label: 'C-', threshold: 23 },
  { label: 'C', threshold: 31 },
  { label: 'C+', threshold: 39 },
  { label: 'B-', threshold: 47 },
  { label: 'B', threshold: 55 },
  { label: 'B+', threshold: 63 },
  { label: 'A-', threshold: 70 },
  { label: 'A', threshold: 75 },
  { label: 'A+', threshold: 80 },
  { label: 'S-', threshold: 85 },
  { label: 'S', threshold: 90 },
  { label: 'S+', threshold: 95 },
  { label: 'S++', threshold: 99 },
];

// Lowest percentile of a tier letter (its "-" sub-tier): E 0, D 6, C 23, B 47, A 70, S 85.
// Unlock gates (themes, background gradients) use this so "shows as C-" always
// means "C unlocks are open".
export function tierFloorPercentile(base: StrengthTierBase): number {
  const label = base === 'E' ? 'E-' : `${base}-`;
  return TIER_THRESHOLDS.find(t => t.label === label)?.threshold ?? 0;
}

export function getNextTierInfo(percentile: number): {
  current: StrengthTier;
  next: StrengthTier | null;
  needed: number;
} {
  const current = getStrengthTier(percentile);
  const nextTier = TIER_THRESHOLDS.find(t => t.threshold > percentile);

  if (!nextTier) {
    return { current, next: null, needed: 0 };
  }

  return {
    current,
    next: nextTier.label,
    needed: nextTier.threshold - Math.floor(percentile),
  };
}


// 1RM estimation
// Unrounded Epley factor (1RM = weight × factor). The single home for the
// ratio — used raw here and for rep-count translation in progressiveOverload.
export const epleyFactor = (reps: number): number => 1 + reps / 30;

// Estimated 1RM in lbs from a set logged in ANY unit — the single
// convert-then-estimate path. (Shown to users as just "1RM".)
export const e1rmLbs = (weight: number, reps: number, unit: WeightUnit): number =>
  OneRMCalculator.estimate(unit === 'kg' ? convertWeight(weight, 'kg', 'lbs') : weight, reps);

export class OneRMCalculator {
  // Epley formula: 1RM = weight × (1 + reps/30)
  static epley(weight: number, reps: number): number {
    return Math.round(weight * epleyFactor(reps));
  }

  // Brzycki formula: 1RM = weight × (36 / (37 - reps))
  static brzycki(weight: number, reps: number): number {
    if (reps >= 37) return weight; // Formula breaks down at high reps
    return Math.round(weight * (36 / (37 - reps)));
  }

  // Lombardi formula: 1RM = weight × reps^0.1
  static lombardi(weight: number, reps: number): number {
    return Math.round(weight * Math.pow(reps, 0.1));
  }

  // Average of multiple formulas for better accuracy
  static estimate(weight: number, reps: number): number {
    if (reps <= 1) return weight;
    // Rep-max formulas lose accuracy past ~15 reps; past 15 each rep counts a quarter
    // (capped at effective 20) so high-rep sets keep nudging up without running away.
    const r = reps <= 15 ? reps : Math.min(20, 15 + (reps - 15) * 0.25);

    const epley = this.epley(weight, r);
    const brzycki = this.brzycki(weight, r);
    const lombardi = this.lombardi(weight, r);

    return Math.round((epley + brzycki + lombardi) / 3);
  }


} 