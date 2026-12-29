import { regionsInView } from '@/components/gamification/bodyGraphPaths';
import { ALL_BODY_REGIONS, BODY_REGIONS } from '@/lib/data/bodyRegions';
import {
  formatE1rm,
  formatGain,
  formatSetsPerWeek,
  formatTierUp,
  laggingLine,
  ordinal,
  regionFill,
  roundDelta,
  tierUpGraphStates,
} from '@/lib/gamification/bodyGraphDisplay';

describe('regionFill', () => {
  it('ranked regions use their tier, regardless of volume', () => {
    expect(regionFill({ tier: 'B+', training: 'none' })).toEqual({ kind: 'tier', tier: 'B+' });
  });
  it('unranked regions with volume are hatched, lighter when light', () => {
    const light = regionFill({ tier: null, training: 'light' });
    const high = regionFill({ tier: null, training: 'high' });
    expect(light.kind).toBe('volume');
    expect(high.kind).toBe('volume');
    if (light.kind === 'volume' && high.kind === 'volume') expect(light.intensity).toBeLessThan(high.intensity);
  });
  it('untrained or missing regions are neutral', () => {
    expect(regionFill({ tier: null, training: 'none' })).toEqual({ kind: 'untrained' });
    expect(regionFill(undefined)).toEqual({ kind: 'untrained' });
  });
});

describe('formatGain', () => {
  it('rounds up to whole lb, or 0.5 kg', () => {
    expect(formatGain('e1rm', 11.2, 'lbs')).toBe('12 lb');
    expect(formatGain('e1rm', 11.2, 'kg')).toBe('5.5 kg'); // 5.08 kg
  });
  it('counts reps for bodyweight lifts', () => {
    expect(formatGain('reps', 1, 'lbs')).toBe('1 rep');
  });
  it('never shows zero', () => {
    expect(roundDelta(0.1, 'lbs')).toBe(1);
    expect(roundDelta(0.1, 'kg')).toBe(0.5);
  });
});

describe('copy', () => {
  it('formats sets/week', () => {
    expect(formatSetsPerWeek(4)).toBe('4');
    expect(formatSetsPerWeek(4.5)).toBe('4.5');
    expect(formatSetsPerWeek(12.3)).toBe('12');
  });
  it('lagging line with verb agreement', () => {
    expect(laggingLine({ region: 'hamstrings', tier: 'C', setsPerWeek: 4 })).toBe(
      'Hamstrings are lagging · C tier · 4 sets/wk',
    );
    expect(laggingLine({ region: 'chest', tier: 'D+', setsPerWeek: 2.5 })).toBe(
      'Chest is lagging · D+ tier · 2.5 sets/wk',
    );
  });
  it('tier-up lines', () => {
    expect(formatTierUp({ region: 'chest', from: 'B', to: 'B+' })).toBe('Chest B → B+');
    expect(formatTierUp({ region: 'quads', from: null, to: 'C' })).toBe('Quads ranked: C');
  });
  it('ordinals and e1RM', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 62, 100].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '62nd', '100th',
    ]);
    expect(formatE1rm(225, 'lbs')).toBe('225 lb');
    expect(formatE1rm(225, 'kg')).toBe('102 kg');
  });
  it('tier-up graph states carry the new tier', () => {
    const [s] = tierUpGraphStates([{ region: 'chest', to: 'B+' }]);
    expect(s).toMatchObject({ region: 'chest', tier: 'B+', fresh: false });
  });
});

describe('body graph figures', () => {
  it.each(['male', 'female'] as const)('draws every muscle on the %s body, and nothing unknown', sex => {
    const front = regionsInView('front', sex);
    const back = regionsInView('back', sex);
    for (const meta of BODY_REGIONS) {
      if (meta.view !== 'back') expect(front).toContain(meta.id);
      if (meta.view !== 'front') expect(back).toContain(meta.id);
    }
    for (const r of [...front, ...back]) expect(ALL_BODY_REGIONS).toContain(r);
  });
});
