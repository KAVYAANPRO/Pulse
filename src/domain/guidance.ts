export interface AgeGuidance {
  ageGroupLabel: string;
  recommendedMin: number;
  upperAdvisoryMin: number;
  summary: string;
}

export interface AgeAdvisory {
  level: 'info' | 'caution';
  title: string;
  message: string;
}

/**
 * General public-health reference ranges from WHO / CDC Physical Activity Guidelines.
 * Informational only — never medical advice.
 */
export function getAgeGuidance(age: number | undefined): AgeGuidance | null {
  if (age === undefined || !Number.isFinite(age) || age < 5 || age > 120) {
    return null;
  }

  if (age < 18) {
    return {
      ageGroupLabel: 'Youth (5–17 yrs)',
      recommendedMin: 420,
      upperAdvisoryMin: 600,
      summary:
        'WHO/CDC general reference: ~60 min/day (~420 min/week) of moderate-to-vigorous movement, with rest days as needed.',
    };
  }

  if (age < 65) {
    return {
      ageGroupLabel: 'Adults (18–64 yrs)',
      recommendedMin: 150,
      upperAdvisoryMin: 300,
      summary:
        'WHO/CDC general reference: 150–300 min/week of moderate-intensity activity (such as brisk walking), plus 2+ strength days.',
    };
  }

  if (age < 70) {
    return {
      ageGroupLabel: 'Older Adults (65–69 yrs)',
      recommendedMin: 150,
      upperAdvisoryMin: 250,
      summary:
        'WHO/CDC general reference: ~150 min/week of moderate-intensity walking (e.g. 30 min × 5 days) with balance & strength work.',
    };
  }

  return {
    ageGroupLabel: 'Older Adults (70+ yrs)',
    recommendedMin: 150,
    upperAdvisoryMin: 150,
    summary:
      'WHO/CDC general reference: 150 min/week baseline of moderate-intensity walking (or shorter 10-min bouts), progressing gradually.',
  };
}

/**
 * Evaluates weekly goal or logged minutes against general WHO/CDC age-group reference.
 * Returns a non-blocking, non-medical advisory when exceeding the age reference.
 */
export function evaluateAgeAdvisory(
  age: number | undefined,
  weeklyMinutesToCheck: number,
  context: 'goal' | 'logged',
): AgeAdvisory | null {
  const guidance = getAgeGuidance(age);
  if (!guidance || !Number.isFinite(weeklyMinutesToCheck) || weeklyMinutesToCheck <= 0) {
    return null;
  }

  if (weeklyMinutesToCheck > guidance.upperAdvisoryMin) {
    const noun = context === 'goal' ? 'weekly goal' : 'logged weekly total';
    return {
      level: 'caution',
      title: `Above ${guidance.ageGroupLabel} reference (${guidance.recommendedMin} min/wk)`,
      message: `Your ${noun} (${Math.round(weeklyMinutesToCheck)} min) is above the ${guidance.upperAdvisoryMin} min/week general reference for ${guidance.ageGroupLabel}. Overexertion or sudden jumps aren't recommended without clinician guidance — listen to your body and rest when needed. (General WHO/CDC reference only, not medical advice.)`,
    };
  }

  return {
    level: 'info',
    title: `${guidance.ageGroupLabel} reference`,
    message: guidance.summary,
  };
}
