import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  Flame,
  Footprints,
  HelpCircle,
  Layers,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Sparkles,
  Timer,
  Waves,
} from 'lucide-react';
import { PulseLogo } from '../../components/PulseLogo';
import { ScrollReveal } from '../../components/ScrollReveal';

interface LandingViewProps {
  onEnterApp: () => void;
  onEnterDemo: () => void;
  onStartGuidedDemo: () => void;
  onOpenLogin: () => void;
}

export function LandingView({
  onEnterApp,
  onEnterDemo,
  onStartGuidedDemo,
  onOpenLogin,
}: LandingViewProps) {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 text-left no-underline">
            <PulseLogo className="h-10 w-10" />
            <span className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              PULSE
            </span>
          </a>

          <nav
            aria-label="Landing sections"
            className="order-3 flex w-full gap-1 overflow-x-auto pb-1 sm:order-2 sm:w-auto sm:pb-0"
          >
            {[
              { id: 'features', label: 'Features' },
              { id: 'how-it-works', label: 'How It Works' },
              { id: 'catalog', label: 'Catalog' },
              { id: 'architecture', label: 'Privacy & Stack' },
              { id: 'faq', label: 'FAQ' },
            ].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollTo(link.id)}
                className="min-h-10 shrink-0 rounded-xl px-3 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] sm:text-sm"
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold hover:bg-[var(--bg-elevated)] sm:text-sm"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onEnterApp}
              className="min-h-10 rounded-xl bg-[var(--btn-primary-bg)] px-3.5 text-xs font-semibold text-[var(--btn-primary-text)] hover:opacity-90 sm:text-sm"
            >
              Open journal
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl space-y-24 px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        {/* 1. HERO SECTION */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="pulse-fade-up inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-neon)]" aria-hidden="true" />
              IAIB 2026 FitStreak · Student-First · Local-First
            </div>

            <h1 className="pulse-fade-up pulse-delay-1 text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              Move. Understand.{' '}
              <span className="text-[var(--accent-neon)]">Thrive.</span>
            </h1>

            <p className="pulse-fade-up pulse-delay-2 max-w-xl text-base text-[var(--text-muted)] sm:text-lg">
              PULSE is a calm, privacy-first activity journal built for students. Log daily
              movement, track your rolling 7-day goal, visualize routes, and discover how different
              activities affect your post-session energy — with zero calorie pressure or mandatory
              logins.
            </p>

            <div className="pulse-fade-up pulse-delay-3 flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={onStartGuidedDemo}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-6 py-3 text-sm font-bold text-[var(--btn-primary-text)] shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Try Pulse Demo
              </button>

              <button
                type="button"
                onClick={onEnterApp}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold hover:bg-[var(--bg-elevated)]"
              >
                Start journaling (No login)
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onEnterDemo}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
              >
                <Play className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
                Demo Workspace
              </button>
            </div>
          </div>

          {/* Animated Visual Preview Card */}
          <div className="pulse-fade-up pulse-delay-2 lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Rolling 7-Day Pulse
                </span>
                <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-bold text-[var(--btn-primary-bg)]">
                  LIVE PREVIEW
                </span>
              </div>

              <div className="my-6 rounded-2xl bg-[var(--bg-canvas)] p-4">
                <svg
                  viewBox="0 0 300 90"
                  className="h-24 w-full"
                  role="img"
                  aria-label="Animated pulse activity waveform"
                >
                  <path
                    d="M10 55 H70 L90 22 L115 74 L138 35 L155 55 H205 L220 28 L238 66 L252 55 H290"
                    fill="none"
                    stroke="var(--accent-neon)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="pulse-wave-path"
                  />
                </svg>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                  <p className="text-lg font-extrabold tabular-nums">130m</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Active</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                  <p className="text-lg font-extrabold tabular-nums">5 / 7</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Days</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                  <p className="text-lg font-extrabold tabular-nums">4.4 / 5</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Energy</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. BY THE NUMBERS STRIP */}
        <ScrollReveal>
          <section
            aria-label="Key metrics"
            className="grid gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              { value: '16', label: 'Curated student activities', sub: 'Outdoor, indoor, mobility & swim' },
              { value: '7 Days', label: 'Rolling calendar window', sub: 'Today + 6 prior local dates' },
              { value: '1–5', label: 'Energy Lens scale', sub: 'Self-reported post-session feel' },
              { value: '0', label: 'Mandatory accounts', sub: 'Works offline in Incognito' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-[var(--bg-canvas)] p-4">
                <p className="text-3xl font-black text-[var(--accent-neon)] tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm font-bold">{stat.label}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{stat.sub}</p>
              </div>
            ))}
          </section>
        </ScrollReveal>

        {/* 3. FEATURES DEEP-DIVE */}
        <section id="features" className="scroll-mt-24 space-y-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                Features Deep-Dive
              </p>
              <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                Built for clarity, not clutter
              </h2>
              <p className="mt-2 text-base text-[var(--text-muted)]">
                Every feature in PULSE solves a real friction point in student movement tracking —
                from honest rolling windows to energy reflection.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Clock,
                badge: 'Rolling Window',
                title: 'True 7-Day Calendar Math',
                points: [
                  'Includes today and the 6 preceding local calendar days',
                  'Counts multiple sessions on the same day as 1 active day',
                  'Recomputes automatically at local midnight and tab focus',
                ],
              },
              {
                icon: Sparkles,
                badge: 'Signature Lens',
                title: 'Energy Lens (1–5)',
                points: [
                  'Tracks how energized you feel after each activity',
                  'Requires 3+ sessions per type before comparing averages',
                  'Descriptive trends with zero medical or causal claims',
                ],
              },
              {
                icon: Timer,
                badge: 'Recording Engine',
                title: 'Wall-Clock Workout Timer',
                points: [
                  'Timestamp deltas separate active vs. total elapsed time',
                  'Auto-interrupts when tab is hidden so gaps never inflate time',
                  'Idempotent save prevents duplicate records on double-click',
                ],
              },
              {
                icon: MapPin,
                badge: 'Route Visualization',
                title: 'MapTiler & Local Schematics',
                points: [
                  'Simulated campus loop demo with zero permissions',
                  'Opt-in MapTiler street tiles with SVG route overlay',
                  'Automatic offline fallback to local vector schematics',
                ],
              },
              {
                icon: Calendar,
                badge: 'Consistency',
                title: '28-Day Neutral Calendar',
                points: [
                  'Click any date in the last 4 weeks to inspect minutes',
                  'No guilt-inducing red missed-day warnings or streak pressure',
                  '3+ calendar-day inactivity reminder stays calm and helpful',
                ],
              },
              {
                icon: Layers,
                badge: 'History & Control',
                title: 'Search, Filter & Goal Preview',
                points: [
                  'Filter history by type, inclusive date range, and notes',
                  'Dashboard totals stay isolated from history filters',
                  'Goal Preview slider tests targets without mutating your goal',
                ],
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <ScrollReveal key={card.title} delayMs={idx * 70}>
                  <article className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-transform hover:-translate-y-1">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="rounded-full bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-bold uppercase text-[var(--text-muted)]">
                          {card.badge}
                        </span>
                      </div>
                      <h3 className="mt-4 text-lg font-bold">{card.title}</h3>
                      <ul className="mt-3 space-y-2 text-sm text-[var(--text-muted)]">
                        {card.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success)]"
                              aria-hidden="true"
                            />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </section>

        {/* 4. HOW IT WORKS */}
        <section id="how-it-works" className="scroll-mt-24 space-y-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                How It Works
              </p>
              <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                Three steps from movement to insight
              </h2>
              <p className="mt-2 text-base text-[var(--text-muted)]">
                Designed to fit between lectures, lab sessions, and study blocks in under 30
                seconds.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Log or Record',
                desc: 'Add a past activity manually in seconds, or open the Exercise tab to run a live workout timer or simulated MapTiler route.',
              },
              {
                step: '02',
                title: 'Capture Post-Session Energy',
                desc: 'Rate how you feel afterward from 1 (Drained) to 5 (Recharged) and optionally add a short note up to 240 characters.',
              },
              {
                step: '03',
                title: 'Understand Your Week',
                desc: 'Your rolling 7-day progress ring, category chart, inactivity alert, and Energy Lens update immediately in real time.',
              },
            ].map((s, idx) => (
              <ScrollReveal key={s.step} delayMs={idx * 90}>
                <div className="h-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                  <span className="text-3xl font-black text-[var(--accent-neon)] tabular-nums">
                    {s.step}
                  </span>
                  <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm text-[var(--text-muted)]">{s.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* 5. ACTIVITY CATALOG SHOWCASE */}
        <section id="catalog" className="scroll-mt-24 space-y-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                Honest Capabilities
              </p>
              <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                16 activities, realistic tracking
              </h2>
              <p className="mt-2 text-base text-[var(--text-muted)]">
                PULSE never invents fake step counts for cycling or asks you to carry a phone in
                the pool.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Footprints,
                title: 'Outdoor & Route',
                items: ['Walking', 'Running', 'Outdoor Cycling', 'Hiking', 'Track Run'],
                note: 'Supports workout timer, simulated route demo, and optional foreground GPS Lab.',
              },
              {
                icon: Flame,
                title: 'Indoor & Gym',
                items: ['Treadmill', 'Indoor Cycling', 'Elliptical', 'Circuit Training', 'Weight Training'],
                note: 'Timer or manual log with optional machine-read distance.',
              },
              {
                icon: Waves,
                title: 'Mindful, Sports & Swim',
                items: ['Yoga & Mobility', 'Sports', 'Dance', 'Pool Swim', 'Open-Water Swim', 'Other'],
                note: 'Swimming is strictly manual-log-only for device safety.',
              },
            ].map((group, idx) => {
              const Icon = group.icon;
              return (
                <ScrollReveal key={group.title} delayMs={idx * 80}>
                  <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <h3 className="text-base font-bold">{group.title}</h3>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {group.items.map((item) => (
                          <span
                            key={item}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                      {group.note}
                    </p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </section>

        {/* 6. ARCHITECTURE & PRIVACY */}
        <section id="architecture" className="scroll-mt-24">
          <ScrollReveal>
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                    Privacy & Architecture
                  </p>
                  <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                    Local-first by default. Cloud-ready when you want it.
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Your personal journal lives in your browser&apos;s IndexedDB (`pulse_live_v1`),
                    completely separated from the fictional demo namespace (`pulse_demo_v1`).
                    Optional MapTiler tiles and MongoDB cloud sync only activate when you configure
                    them.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onEnterDemo}
                      className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 text-sm font-bold text-[var(--btn-primary-text)]"
                    >
                      Try Fictional Demo
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
                    >
                      Sign In / MongoDB Sync
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
                  {[
                    {
                      icon: ShieldCheck,
                      title: 'IndexedDB (Dexie)',
                      desc: 'Transactional local persistence with schema versioning and JSON backup.',
                    },
                    {
                      icon: Compass,
                      title: 'Isolated Demo Mode',
                      desc: 'Synthetic relative-date records that never mix with your personal log.',
                    },
                    {
                      icon: BarChart3,
                      title: 'Pure Domain Engine',
                      desc: 'Deterministic unit-tested date, metric, alert, and Haversine math.',
                    },
                    {
                      icon: Database,
                      title: 'Optional MongoDB Sync',
                      desc: 'Connect your Express + Mongoose API via VITE_API_URL when ready.',
                    },
                  ].map((box) => {
                    const Icon = box.icon;
                    return (
                      <div key={box.title} className="rounded-2xl bg-[var(--bg-canvas)] p-4">
                        <Icon className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
                        <h3 className="mt-2 text-sm font-bold">{box.title}</h3>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{box.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 7. FAQ & FINAL CTA */}
        <section id="faq" className="scroll-mt-24 space-y-8">
          <ScrollReveal>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                FAQ & Roadmap
              </p>
              <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                Common questions
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                q: 'Do I need an account to use PULSE?',
                a: 'No. PULSE works immediately in Incognito with zero login, API key, or server setup.',
              },
              {
                q: 'How does the MapTiler map work during Exercise?',
                a: 'When you start a Simulated Route Demo (or GPS Lab) with MapTiler enabled in Settings, PULSE renders georeferenced MapTiler street tiles under your route line and falls back to a local SVG schematic when offline.',
              },
              {
                q: 'Does PULSE track my location in the background?',
                a: 'Never. Demo mode uses a synthetic route with zero permissions. Optional live GPS is off by default and pauses if the tab is hidden.',
              },
              {
                q: 'What will MongoDB add once connected?',
                a: 'Cross-device activity sync, cloud backup snapshots, semester-long archive queries, and account-based preferences.',
              },
            ].map((faq, idx) => (
              <ScrollReveal key={faq.q} delayMs={idx * 60}>
                <article className="h-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="flex items-start gap-2.5">
                    <HelpCircle
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-neon)]"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-base font-bold">{faq.q}</h3>
                      <p className="mt-1.5 text-sm text-[var(--text-muted)]">{faq.a}</p>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--btn-primary-bg)]" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-extrabold">Ready to start your streak?</h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Jump straight into the local journal or explore the fictional demo dataset.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="min-h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 text-sm font-bold hover:bg-[var(--bg-canvas)]"
                >
                  Open Demo
                </button>
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 text-sm font-bold text-[var(--btn-primary-text)]"
                >
                  Start journaling
                </button>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>
    </div>
  );
}
