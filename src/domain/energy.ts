import { getActivityType } from './catalog';
import { getPrior7DayWindow, getRolling7DayWindow, isValidLocalDate } from './dates';
import type { Activity, EnergyLensResult, EnergyTypeStat } from './types';

export const MIN_ENERGY_COMPARISON_SAMPLES = 3;

/**
 * Computes descriptive self-reported post-activity energy statistics.
 * Category comparisons require >= 3 records per category.
 * Never infers causation or health scores.
 */
export function computeEnergyLens(
  activities: readonly Activity[],
  todayStr: string,
): EnergyLensResult {
  const valid = activities.filter(
    (a) =>
      isValidLocalDate(a.date) &&
      Number.isInteger(a.energy) &&
      a.energy >= 1 &&
      a.energy <= 5,
  );

  if (valid.length === 0) {
    return {
      overallMean: null,
      totalCount: 0,
      byType: [],
      comparableTypes: [],
      currentWeekMean: null,
      previousWeekMean: null,
      trendDelta: null,
    };
  }

  let totalSum = 0;
  const typeBuckets = new Map<string, { sum: number; count: number }>();

  const currentWindow = getRolling7DayWindow(todayStr);
  const previousWindow = getPrior7DayWindow(todayStr);
  let curSum = 0;
  let curCount = 0;
  let prevSum = 0;
  let prevCount = 0;

  for (const a of valid) {
    totalSum += a.energy;
    const bucket = typeBuckets.get(a.typeId);
    if (bucket) {
      bucket.sum += a.energy;
      bucket.count += 1;
    } else {
      typeBuckets.set(a.typeId, { sum: a.energy, count: 1 });
    }

    if (a.date >= currentWindow.start && a.date <= currentWindow.end) {
      curSum += a.energy;
      curCount += 1;
    } else if (a.date >= previousWindow.start && a.date <= previousWindow.end) {
      prevSum += a.energy;
      prevCount += 1;
    }
  }

  const byType: EnergyTypeStat[] = Array.from(typeBuckets.entries())
    .map(([typeId, b]) => ({
      typeId,
      label: getActivityType(typeId).label,
      meanEnergy: b.sum / b.count,
      count: b.count,
      eligibleForComparison: b.count >= MIN_ENERGY_COMPARISON_SAMPLES,
    }))
    .sort((a, b) => b.meanEnergy - a.meanEnergy || b.count - a.count);

  const comparableTypes = byType.filter((t) => t.eligibleForComparison);
  const currentWeekMean = curCount > 0 ? curSum / curCount : null;
  const previousWeekMean = prevCount > 0 ? prevSum / prevCount : null;
  const trendDelta =
    currentWeekMean !== null && previousWeekMean !== null
      ? currentWeekMean - previousWeekMean
      : null;

  return {
    overallMean: totalSum / valid.length,
    totalCount: valid.length,
    byType,
    comparableTypes,
    currentWeekMean,
    previousWeekMean,
    trendDelta,
  };
}
