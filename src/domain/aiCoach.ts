import { ACTIVITY_CATALOG, getActivityType } from './catalog';
import { getAgeGuidance } from './guidance';
import { computeEnergyLens } from './energy';
import { computeWeeklySummary, formatMinutesDisplay } from './metrics';
import { formatDistance } from './routeMath';
import type { Activity, UnitSystem } from './types';

export interface CoachContext {
  userName?: string;
  age?: number;
  goalMinutes: number;
  todayStr: string;
  units: UnitSystem;
  activities: readonly Activity[];
}

export interface CoachSource {
  title: string;
  url: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  sources?: CoachSource[];
}

const EXERCISE_KNOWLEDGE: Array<{ keywords: string[]; answer: string }> = [
  {
    keywords: ['walk', 'walking', 'steps'],
    answer:
      'Brisk walking is the most accessible moderate-intensity aerobic activity. You can split it into 10–15 minute campus or neighborhood bouts and still count every minute toward your weekly target.',
  },
  {
    keywords: ['run', 'running', 'jog', 'pace', 'stamina', 'cardio', 'endurance'],
    answer:
      'For stamina and cardio, build up gradually: pair 2–3 easy conversational runs or brisk walks per week with 1–2 low-impact days (cycling or swimming) so your joints adapt safely.',
  },
  {
    keywords: ['cycl', 'bike', 'biking'],
    answer:
      'Outdoor and indoor cycling build leg endurance with low joint impact. Keep your eyes on the road while riding outdoors, and note that cycling does not count toward step totals.',
  },
  {
    keywords: ['swim', 'pool', 'water'],
    answer:
      'Swimming is full-body, low-impact movement. For device safety, PULSE keeps swimming as manual log only — log your pool or open-water minutes afterward.',
  },
  {
    keywords: ['yoga', 'stretch', 'mobility', 'flexibility', 'back', 'posture'],
    answer:
      'Yoga and mobility work support flexibility, posture after long study sessions, and calm recovery. Even 10–15 minutes between classes helps break up sitting time.',
  },
  {
    keywords: ['strength', 'weight training', 'muscle', 'circuit', 'gym'],
    answer:
      'WHO and CDC guidelines recommend muscle-strengthening activities (weights, resistance bands, or bodyweight circuits) on 2 or more days per week alongside aerobic movement.',
  },
];

function buildContextSummary(ctx: CoachContext) {
  const currentYear = ctx.todayStr.slice(0, 4);
  const yearActivities = ctx.activities.filter((a) => a.date.startsWith(currentYear));
  const yearMinutes = yearActivities.reduce((sum, a) => sum + a.durationSeconds / 60, 0);
  const yearDistanceM = yearActivities.reduce((sum, a) => sum + (a.distanceM ?? 0), 0);
  const allTimeMinutes = ctx.activities.reduce((sum, a) => sum + a.durationSeconds / 60, 0);
  const weekly = computeWeeklySummary(ctx.activities, ctx.goalMinutes, ctx.todayStr);
  const energy = computeEnergyLens(ctx.activities, ctx.todayStr);
  const ageGuide = getAgeGuidance(ctx.age);

  const typeCounts = new Map<string, number>();
  for (const a of ctx.activities) {
    typeCounts.set(a.typeId, (typeCounts.get(a.typeId) ?? 0) + a.durationSeconds);
  }
  const topTypeEntry = Array.from(typeCounts.entries()).sort((a, b) => b[1] - a[1])[0];
  const topTypeLabel = topTypeEntry ? getActivityType(topTypeEntry[0]).label : null;

  return {
    currentYear,
    yearActivities,
    yearMinutes,
    yearDistanceM,
    allTimeMinutes,
    weekly,
    energy,
    ageGuide,
    topTypeLabel,
  };
}

/**
 * Smart local multi-intent coach grounded in user's full history, Energy Lens, and WHO/CDC guidelines.
 */
export function generateCoachReply(query: string, ctx: CoachContext): string {
  const q = query.trim().toLowerCase();
  const greetingName = ctx.userName ? ctx.userName : 'there';
  const stats = buildContextSummary(ctx);

  // 1. Weight / fat-loss / body-composition questions (checked BEFORE generic "how much")
  if (
    q.includes('kg') ||
    q.includes('lb') ||
    q.includes('lose weight') ||
    q.includes('weight loss') ||
    q.includes('reduce weight') ||
    q.includes('reduced my weight') ||
    q.includes('fat') ||
    q.includes('slim') ||
    (q.includes('weight') && (q.includes('aim') || q.includes('goal') || q.includes('month')))
  ) {
    const favLine = stats.topTypeLabel
      ? `Since you already log **${stats.topTypeLabel}**, you can anchor your routine around it.`
      : 'Brisk walking, cycling, and circuit training are great low-barrier starting points.';
    return `Hi ${greetingName}! A few honest, sustainable points on your question:\n\n• **Pace & Safety**: Dropping 10 kg in 2 months (~1.25 kg/week) is faster than typical public-health guidance (0.5–1 kg/week) and usually depends mostly on nutrition rather than over-exercising. Check with a doctor or registered dietitian before aiming for rapid weight loss.\n• **How Much to Exercise**: WHO/CDC guidelines suggest building up to **150–300 min/week** of moderate aerobic movement (e.g., **30–45 min/day** of brisk walking, cycling, or swimming) plus **2 days/week** of strength/circuit training to preserve muscle.\n• **Best Mix for You**: ${favLine} Combine 4–5 days of moderate cardio (Walking, Running, Cycling, or Swimming) with 2 short **Circuit/Weight Training** sessions and 1 rest/yoga day.\n\nRight now your 7-day total is **${formatMinutesDisplay(stats.weekly.totalMinutes)} min** (goal: **${formatMinutesDisplay(stats.weekly.goalMinutes)} min**). *(PULSE focuses on sustainable movement and energy, not medical or diet prescriptions.)*`;
  }

  // 2. Schedule / routine / "which exercise should I perform" / plan queries
  if (
    q.includes('which exercise') ||
    q.includes('what exercise') ||
    q.includes('routine') ||
    q.includes('schedule') ||
    q.includes('plan') ||
    q.includes('week')
  ) {
    if (q.includes('how much') && (q.includes('year') || q.includes('total') || q.includes('exercised'))) {
      // Fall through to yearly summary below
    } else {
      const targetMin = stats.ageGuide?.recommendedMin ?? 150;
      const fav = stats.topTypeLabel ?? 'Walking';
      return `Hi ${greetingName}! Here is a balanced weekly structure aligned with WHO/CDC guidelines (~${targetMin} min/week):\n\n• **3–4 days Aerobic** (${fav}, Running, Cycling, or Swimming): 30–45 min at a conversational pace.\n• **2 days Strength** (Weight Training or Circuit Training): 20–30 min covering major muscle groups.\n• **1–2 days Recovery** (Yoga & Mobility or a light 15-min walk).\n\nYou've logged **${formatMinutesDisplay(stats.weekly.totalMinutes)} min** across **${stats.weekly.activeDays} active days** this week. Pick activities that leave your Energy Lens rating at 4–5/5!`;
    }
  }

  // 3. Year / All-time / "how much have I exercised" queries
  if (
    q.includes('year') ||
    q.includes('all time') ||
    q.includes('all-time') ||
    q.includes('how much have i') ||
    q.includes('summary') ||
    q.includes('my data') ||
    q.includes('stats')
  ) {
    const distPart =
      stats.yearDistanceM > 0 ? ` covering ${formatDistance(stats.yearDistanceM, ctx.units)}` : '';
    const topPart = stats.topTypeLabel ? ` Your most-logged activity is **${stats.topTypeLabel}**.` : '';
    const energyPart =
      stats.energy.overallMean !== null
        ? ` Your average post-session energy is **${stats.energy.overallMean.toFixed(1)}/5** across ${stats.energy.totalCount} sessions.`
        : '';

    return `Hi ${greetingName}! Here is your personal activity summary:\n\n• **This year (${stats.currentYear})**: **${formatMinutesDisplay(stats.yearMinutes)} min** across **${stats.yearActivities.length} sessions**${distPart}.\n• **All-time logged**: **${formatMinutesDisplay(stats.allTimeMinutes)} min** (${ctx.activities.length} sessions).\n• **Last 7 days**: **${formatMinutesDisplay(stats.weekly.totalMinutes)} / ${formatMinutesDisplay(stats.weekly.goalMinutes)} min** (${stats.weekly.activeDays} active days).${topPart}${energyPart}`;
  }

  // 4. Age / daily walking recommendation queries
  if (
    q.includes('age') ||
    q.includes('per day') ||
    q.includes('daily') ||
    q.includes('recommend') ||
    q.includes('70') ||
    q.includes('65')
  ) {
    if (stats.ageGuide && ctx.age !== undefined) {
      const dailyMin = Math.round(stats.ageGuide.recommendedMin / 7);
      const fiveDayMin = Math.round(stats.ageGuide.recommendedMin / 5);
      const cautionNote =
        ctx.age >= 70
          ? ` Since you entered age **${ctx.age}**, avoid sudden jumps above **150 min/week** without checking with a doctor, and include gentle balance/strength work 2–3 days a week.`
          : '';
      return `Hi ${greetingName}! For **${stats.ageGuide.ageGroupLabel}** (age ${ctx.age}), the WHO/CDC general reference is **${stats.ageGuide.recommendedMin} min/week** of moderate walking — which works out to about **${dailyMin} min/day** (or **${fiveDayMin} min × 5 days/week**).\n\nRight now your 7-day total is **${formatMinutesDisplay(stats.weekly.totalMinutes)} min** against your **${formatMinutesDisplay(stats.weekly.goalMinutes)} min** goal.${cautionNote}\n\n*(General public-health reference only, not medical advice.)*`;
    }
    return `Hi ${greetingName}! For most adults (18–64) and older adults (65+), WHO/CDC guidelines recommend **150 minutes/week** of moderate-intensity walking (~22 min/day or 30 min × 5 days). Add your age in **Settings** if you want tailored age-group references! *(Not medical advice.)*`;
  }

  // 5. Energy Lens queries
  if (q.includes('energy') || q.includes('feel') || q.includes('mood') || q.includes('tired')) {
    if (stats.energy.overallMean === null) {
      return `You haven't logged any sessions with energy ratings yet, ${greetingName}. Log a few activities to unlock your personal Energy Lens insights!`;
    }
    const best = stats.energy.comparableTypes[0];
    const bestLine = best
      ? ` Among activities with 3+ sessions, **${best.label}** has your highest average energy at **${best.meanEnergy.toFixed(1)}/5** (${best.count} sessions).`
      : ' Log at least 3 sessions of an activity type to compare averages across categories.';
    return `Your overall post-activity energy averages **${stats.energy.overallMean.toFixed(1)}/5** across ${stats.energy.totalCount} sessions, ${greetingName}.${bestLine}`;
  }

  // 6. Goal / progress queries
  if (q.includes('goal') || q.includes('target') || q.includes('left') || q.includes('remaining')) {
    return stats.weekly.goalMet
      ? `Nice work, ${greetingName}! You've already reached your **${formatMinutesDisplay(stats.weekly.goalMinutes)} min** weekly target with **${formatMinutesDisplay(stats.weekly.totalMinutes)} min** across ${stats.weekly.activeDays} active days.`
      : `You have **${formatMinutesDisplay(stats.weekly.remainingMinutes)} min** remaining to reach your **${formatMinutesDisplay(stats.weekly.goalMinutes)} min** weekly goal (${formatMinutesDisplay(stats.weekly.totalMinutes)} min logged across ${stats.weekly.activeDays} active days).`;
  }

  // 7. Activity-specific knowledge base match
  for (const item of EXERCISE_KNOWLEDGE) {
    if (item.keywords.some((kw) => q.includes(kw))) {
      return `${item.answer}\n\nYour current 7-day total is **${formatMinutesDisplay(stats.weekly.totalMinutes)} min**.`;
    }
  }

  // 8. Helpful fallback
  const catalogNames = ACTIVITY_CATALOG.slice(0, 6)
    .map((a) => a.label)
    .join(', ');
  return `Hi ${greetingName}! I have access to your **${ctx.activities.length} logged sessions** (${formatMinutesDisplay(stats.yearMinutes)} min in ${stats.currentYear}) and WHO/CDC movement guidelines.\n\nAsk me specific questions like:\n• *"How much have I exercised this year?"*\n• *"Which exercise should I do for stamina or strength?"*\n• *"How much should I walk per day for my age?"*\n• *"Which activity gives me the highest energy?"*\n\nSupported activities include ${catalogNames}, and 10 more.`;
}

/**
 * Zero-API-key live web topic lookup using Wikipedia's CORS-enabled API (origin=*)
 * plus a direct Google Search link so users get real web summaries without any API key.
 */
async function searchWebZeroKey(
  query: string,
): Promise<{ extract: string; sources: CoachSource[] } | null> {
  try {
    const cleanQuery = query.replace(/[?!.]/g, '').trim();
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=3&format=json&origin=*`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return null;

    const searchJson = (await searchRes.json()) as {
      query?: { search?: Array<{ title: string; snippet: string }> };
    };
    const hits = searchJson.query?.search ?? [];
    if (hits.length === 0) return null;

    const topTitle = hits[0]!.title;
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/ /g, '_'))}`;
    const sumRes = await fetch(summaryUrl);
    let extract = '';
    if (sumRes.ok) {
      const sumJson = (await sumRes.json()) as { extract?: string };
      extract = sumJson.extract?.trim() ?? '';
    }
    if (!extract) {
      extract = hits[0]!.snippet.replace(/<[^>]+>/g, '');
    }

    const sources: CoachSource[] = hits.slice(0, 3).map((h) => ({
      title: `${h.title} (Wikipedia)`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
    }));
    sources.push({
      title: `Search "${cleanQuery.slice(0, 28)}" on Google`,
      url: `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`,
    });

    return { extract, sources };
  } catch {
    return null;
  }
}

/**
 * Answers via Gemini + Google Search if VITE_GEMINI_API_KEY is set; otherwise uses
 * PULSE's personal local coach + zero-key live web lookup for topic/search queries.
 */
export async function askPulseCoach(
  query: string,
  ctx: CoachContext,
): Promise<{ text: string; provider: 'gemini' | 'web' | 'local'; sources?: CoachSource[] }> {
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (!apiKey) {
    const localReply = generateCoachReply(query, ctx);
    const q = query.trim().toLowerCase();
    const isPersonalOnly =
      q.includes('my year') ||
      q.includes('how much have i') ||
      q.includes('my data') ||
      q.includes('my goal') ||
      q.includes('highest energy');

    if (!isPersonalOnly && typeof navigator !== 'undefined' && navigator.onLine) {
      const webHit = await searchWebZeroKey(query);
      if (webHit && webHit.extract) {
        const stats = buildContextSummary(ctx);
        const combined = `${webHit.extract}\n\nYour PULSE context: ${formatMinutesDisplay(stats.weekly.totalMinutes)} min logged in the last 7 days (goal: ${formatMinutesDisplay(stats.weekly.goalMinutes)} min).`;
        return {
          text: combined,
          provider: 'web',
          sources: webHit.sources,
        };
      }
    }

    return {
      text: localReply,
      provider: 'local',
      sources: [
        {
          title: 'Search this on Google',
          url: `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`,
        },
      ],
    };
  }

  const stats = buildContextSummary(ctx);
  const systemContext = [
    `You are PULSE AI Coach, a helpful, concise, non-medical student fitness & movement assistant.`,
    `Format replies with clean short paragraphs or simple "- " bullets; avoid raw markdown asterisks or tables.`,
    `Use Google Search grounding when the user asks for current guidelines, external facts, or website references.`,
    `Never give medical diagnoses or dangerous rapid weight-loss prescriptions; remind users to consult a clinician for medical/diet plans.`,
    `User profile: name=${ctx.userName ?? 'Student'}, age=${ctx.age ?? 'unspecified'}, weeklyGoal=${ctx.goalMinutes} min.`,
    `User stats: ${stats.currentYear} total=${Math.round(stats.yearMinutes)} min (${stats.yearActivities.length} sessions), allTime=${Math.round(stats.allTimeMinutes)} min (${ctx.activities.length} sessions), last7Days=${Math.round(stats.weekly.totalMinutes)} min across ${stats.weekly.activeDays} active days, topActivity=${stats.topTypeLabel ?? 'none'}, avgEnergy=${stats.energy.overallMean?.toFixed(1) ?? 'N/A'}/5.`,
  ].join(' ');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemContext}\n\nUser question: ${query}` }],
            },
          ],
          tools: [{ google_search: {} }],
        }),
      },
    );
    if (!res.ok) {
      return { text: generateCoachReply(query, ctx), provider: 'local' };
    }
    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
        };
      }>;
    };
    const candidate = json.candidates?.[0];
    const reply = candidate?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      return { text: generateCoachReply(query, ctx), provider: 'local' };
    }
    const rawChunks = candidate?.groundingMetadata?.groundingChunks ?? [];
    const seenUrls = new Set<string>();
    const sources: CoachSource[] = [];
    for (const chunk of rawChunks) {
      const uri = chunk.web?.uri;
      if (uri && !seenUrls.has(uri)) {
        seenUrls.add(uri);
        sources.push({
          title: chunk.web?.title || new URL(uri).hostname,
          url: uri,
        });
      }
    }
    return {
      text: reply,
      provider: 'gemini',
      sources: sources.length > 0 ? sources.slice(0, 5) : undefined,
    };
  } catch {
    return { text: generateCoachReply(query, ctx), provider: 'local' };
  }
}
