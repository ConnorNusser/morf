/** Drops a trailing "(Equipment)" so lift names fit on one line. */
export const shortExerciseName = (name: string): string => name.replace(/\s*\([^)]*\)\s*$/, '').trim();
