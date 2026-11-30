import { useEffect, useRef, useState } from 'react';
import { ANIMAL_LADDER, type CalendarCell, type SessionPoint } from '../lib';
import { ConsistencyCalendar } from '../components/ConsistencyCalendar';
import {
  IconArrowRight,
  IconClose,
  IconMenu,
  SpottrMark,
} from '../components/Icons';
import { ProgressChart } from '../components/ProgressChart';
import { ANIMAL_ARTWORK_MAP } from '../components/landing/animalArt';
import { AnimalClimbingSection } from '../components/landing/AnimalClimbingSection';
import { CountUp } from '../components/landing/CountUp';
import { HeroPhoneDemo } from '../components/landing/HeroPhoneDemo';
import { useInView, useReducedMotion } from '../components/landing/useInView';

interface LandingProps {
  onStartTracking: () => void;
  hasExistingData: boolean;
}

const ROTATING_ANIMALS = ['House Cat', 'Grey Wolf', 'Cheetah', 'Gorilla'] as const;

const ANIMAL_BACKDROPS = [
  { id: 'grey-wolf', art: ANIMAL_ARTWORK_MAP['grey-wolf'] },
  { id: 'silverback-gorilla', art: ANIMAL_ARTWORK_MAP['silverback-gorilla'] },
  { id: 'grizzly-bear', art: ANIMAL_ARTWORK_MAP['grizzly-bear'] },
] as const;

function getAnimalBackdropId(kg: number): 'grey-wolf' | 'silverback-gorilla' | 'grizzly-bear' {
  if (kg >= 240) return 'grizzly-bear';
  if (kg >= 140) return 'silverback-gorilla';
  return 'grey-wolf';
}

const SAMPLE_SESSIONS: SessionPoint[] = [
  { dateKey: '2026-09-14', timestamp: new Date(2026, 8, 14).getTime(), bestWeightKg: 40, bestE1rmKg: 50.7, totalSets: 3, isWeightPr: false, isE1rmPr: false },
  { dateKey: '2026-09-21', timestamp: new Date(2026, 8, 21).getTime(), bestWeightKg: 45, bestE1rmKg: 57, totalSets: 4, isWeightPr: true, isE1rmPr: true },
  { dateKey: '2026-09-28', timestamp: new Date(2026, 8, 28).getTime(), bestWeightKg: 45, bestE1rmKg: 58.5, totalSets: 4, isWeightPr: false, isE1rmPr: true },
  { dateKey: '2026-10-05', timestamp: new Date(2026, 9, 5).getTime(), bestWeightKg: 50, bestE1rmKg: 63.3, totalSets: 4, isWeightPr: true, isE1rmPr: true },
  { dateKey: '2026-10-12', timestamp: new Date(2026, 9, 12).getTime(), bestWeightKg: 47.5, bestE1rmKg: 61.8, totalSets: 3, isWeightPr: false, isE1rmPr: false },
  { dateKey: '2026-10-19', timestamp: new Date(2026, 9, 19).getTime(), bestWeightKg: 55, bestE1rmKg: 69.7, totalSets: 4, isWeightPr: true, isE1rmPr: true },
  { dateKey: '2026-10-26', timestamp: new Date(2026, 9, 26).getTime(), bestWeightKg: 60, bestE1rmKg: 76, totalSets: 4, isWeightPr: true, isE1rmPr: true },
  { dateKey: '2026-11-02', timestamp: new Date(2026, 10, 2).getTime(), bestWeightKg: 62.5, bestE1rmKg: 79.2, totalSets: 4, isWeightPr: true, isE1rmPr: true },
];

function buildSampleCalendar(): CalendarCell[] {
  const cells: CalendarCell[] = [];
  const pattern = [1, 0, 2, 0, 1, 0, 0, 2, 0, 3, 0, 2, 0, 0, 1, 0, 0, 2, 0, 1, 0];
  const base = new Date(2026, 8, 7);
  for (let i = 0; i < 84; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const level = pattern[i % pattern.length];
    const setCount = level === 0 ? 0 : level === 1 ? 3 : level === 2 ? 6 : 9;
    cells.push({
      key: `sample-${i}`,
      dateLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      setCount,
      isToday: i === 80,
      isFuture: i > 80,
    });
  }
  return cells;
}

const SAMPLE_CALENDAR = buildSampleCalendar();

const FAQ_ITEMS = [
  {
    q: 'Do I need an account?',
    a: "No. Open the site and start logging. There's no email or password.",
  },
  {
    q: 'Is it really free?',
    a: "Yes. Spottr has no servers to pay for, so there's nothing to charge for.",
  },
  {
    q: 'Where is my data saved?',
    a: 'On your device, inside this browser. Nothing is sent anywhere.',
  },
  {
    q: 'What if I switch phones or clear my browser?',
    a: 'Clearing browser data erases your logs. Use Settings → Backup to save a file, then Restore it on your new phone. Restoring adds to your data and never overwrites it.',
  },
  {
    q: 'Does it work with bad gym Wi-Fi?',
    a: "Yes. Logging happens on your device, so there's no waiting on the network.",
  },
  {
    q: "What is 'estimated max'?",
    a: 'A rough guess of the heaviest weight you could lift once, based on the weight and reps you logged. You never have to actually test it.',
  },
  {
    q: 'How accurate are the animal comparisons?',
    a: "They're for fun and use rough body-weight estimates for each animal.",
  },
  {
    q: 'Do I have to train every day?',
    a: 'No. Spottr uses weekly goals, not daily streaks. Rest days are part of getting stronger.',
  },
];

export function Landing({
  onStartTracking,
  hasExistingData,
}: LandingProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [animalWeightKg, setAnimalWeightKg] = useState<number>(50);
  const reducedMotion = useReducedMotion();
  const activeBackdropId = getAnimalBackdropId(animalWeightKg);

  // Rotating hero animal word (static "Cheetah" when reduced motion is enabled)
  const [heroRef, heroInView] = useInView<HTMLElement>({
    threshold: 0.05,
    rootMargin: '0px',
    once: false,
  });
  const [tabHidden, setTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [animalWordIdx, setAnimalWordIdx] = useState<number>(2); // Cheetah

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setAnimalWordIdx(2); // Static "Cheetah"
      return;
    }
    if (!heroInView || tabHidden) return;
    const id = window.setInterval(() => {
      setAnimalWordIdx((i) => (i + 1) % ROTATING_ANIMALS.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [reducedMotion, heroInView, tabHidden]);

  // Section scroll reveals (animate once)
  const [howRef, howInView] = useInView<HTMLElement>({ threshold: 0.12 });
  const [featuresRef, featuresInView] = useInView<HTMLElement>({ threshold: 0.12 });
  const [progressRef, progressInView] = useInView<HTMLElement>({ threshold: 0.12 });
  const [animalsRef, animalsInView] = useInView<HTMLElement>({ threshold: 0.1 });
  const [faqRef, faqInView] = useInView<HTMLElement>({ threshold: 0.1 });

  // Mobile sticky CTA visibility via IntersectionObserver (no scroll listeners)
  const heroCtaRef = useRef<HTMLDivElement>(null);
  const [heroCtaPassed, setHeroCtaPassed] = useState(false);
  const [finalCtaRef, finalCtaVisible] = useInView<HTMLElement>({
    threshold: 0.05,
    rootMargin: '0px',
    once: false,
  });

  useEffect(() => {
    const el = heroCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setHeroCtaPassed(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const showMobileStickyCta = heroCtaPassed && !finalCtaVisible;

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <div className="landing-page">
      <a className="skip-link" href="#landing-main">
        Skip to main content
      </a>

      {/* Header / Navigation */}
      <header className="site-header">
        <div className="container site-header__inner">
          <a
            href="#home"
            className="brand-link"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
            }}
          >
            <SpottrMark size={28} />
            <span className="brand-wordmark">SPOTTR</span>
          </a>

          <nav className="site-nav" aria-label="Primary navigation">
            <button type="button" className="nav-link" onClick={() => scrollToSection('how-it-works')}>
              How it works
            </button>
            <button type="button" className="nav-link" onClick={() => scrollToSection('progress-showcase')}>
              Progress
            </button>
            <button type="button" className="nav-link" onClick={() => scrollToSection('animal-strength')}>
              Animal ladder
            </button>
            <button type="button" className="nav-link" onClick={() => scrollToSection('faq')}>
              FAQ
            </button>
          </nav>

          <div className="site-header__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm btn--interactive"
              onClick={onStartTracking}
            >
              {hasExistingData ? 'Open tracker' : 'Open log'}
            </button>
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {menuOpen ? <IconClose size={20} /> : <IconMenu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="mobile-drawer" aria-label="Mobile navigation">
            <button type="button" className="mobile-drawer__link" onClick={() => scrollToSection('how-it-works')}>
              How it works
            </button>
            <button type="button" className="mobile-drawer__link" onClick={() => scrollToSection('progress-showcase')}>
              Progress
            </button>
            <button type="button" className="mobile-drawer__link" onClick={() => scrollToSection('animal-strength')}>
              Animal ladder
            </button>
            <button type="button" className="mobile-drawer__link" onClick={() => scrollToSection('faq')}>
              FAQ
            </button>
            <button type="button" className="btn btn--primary btn--full" onClick={onStartTracking}>
              {hasExistingData ? 'Open tracker' : 'Start logging'}
              <IconArrowRight size={17} />
            </button>
          </nav>
        )}
      </header>

      <main id="landing-main">
        {/* Hero Section: Full-bleed lifting photo + bold lime geometry + compact HUD */}
        <section ref={heroRef} className="hero-section">
          <div className="hero-backdrop" aria-hidden="true">
            <img
              src="/images/hero-athlete.jpg"
              alt=""
              className="hero-backdrop__fill"
              decoding="async"
              fetchPriority="high"
            />
            <img
              src="/images/hero-athlete.jpg"
              alt=""
              className="hero-backdrop__img"
              decoding="async"
              fetchPriority="high"
            />
            <div className="hero-backdrop__scrim" />
            <svg
              className="hero-geo-svg"
              viewBox="0 0 1440 800"
              preserveAspectRatio="xMaxYMid slice"
              fill="none"
            >
              <defs>
                <linearGradient id="spottr-ribbon" x1="1420" y1="0" x2="860" y2="800" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="currentColor" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0.18" />
                </linearGradient>
              </defs>
              {/* Bold diagonal lime ribbon on right edge */}
              <polygon points="1415,0 1440,0 1440,145 1030,800 955,800" fill="url(#spottr-ribbon)" />
              {/* Crisp geometric accent framing lines */}
              <line x1="1335" y1="0" x2="915" y2="800" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" />
              <line x1="1440" y1="240" x2="1120" y2="800" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
              <polyline
                points="1075,160 1125,75 1440,75"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeOpacity="0.48"
              />
            </svg>
          </div>
          <div className="container hero-grid">
            <div className="hero-copy">
              <h1 className="hero-title">
                <span className="sr-only">
                  Track your lifts in seconds. Get strong as a Cheetah.
                </span>
                <span aria-hidden="true">
                  Track your lifts in seconds.{' '}
                  <span className="hero-title__line">
                    Get strong as a{' '}
                    <span className="rotating-word-slot">
                      <span key={animalWordIdx} className="rotating-word text-accent">
                        {ROTATING_ANIMALS[animalWordIdx]}
                      </span>
                    </span>
                  </span>
                </span>
              </h1>
              <p className="hero-desc">
                Spottr is a free workout log for gym beginners. Record weight and reps between
                sets, track personal records over time, and compare your heaviest lift to real
                animals.
              </p>

              <div ref={heroCtaRef} className="hero-cta-row">
                <button
                  type="button"
                  className="btn btn--primary btn--lg btn--pill btn--interactive"
                  onClick={onStartTracking}
                >
                  {hasExistingData ? 'Open your workout log' : 'Start logging'}
                  <span className="btn-arrow" aria-hidden="true">
                    <IconArrowRight size={18} />
                  </span>
                </button>
              </div>
            </div>

            <div className="hero-visual">
              <HeroPhoneDemo />
            </div>
          </div>
        </section>

        {/* 4-Step Guide: How Spottr works (Timeline) */}
        <section
          id="how-it-works"
          ref={howRef}
          className={`section section--tinted section-bg--how-plates ${howInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            <img
              src="/images/bg-plates.webp"
              alt=""
              className="section-bg-how-plates__img"
              loading="lazy"
              decoding="async"
            />
            <div className="section-bg-how-plates__scrim" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">How Spottr works</h2>
              <p className="section-sub">
                From opening the site to seeing progress — in four steps.
              </p>
            </div>

            <ol className="steps-list">
              <li className="step-item reveal reveal--d1">
                <span className="step-item__num" aria-hidden="true">1</span>
                <div className="step-item__card glass-card">
                  <h3 className="step-item__title">Open Spottr</h3>
                  <p className="step-item__body">
                    No account, no setup. Common lifts like Bench Press, Squat, and Deadlift are
                    already there.
                  </p>
                  <div className="ui-snippet" aria-hidden="true">
                    <div className="ui-snippet__chips">
                      <span className="ui-snippet__chip is-selected">Bench Press</span>
                      <span className="ui-snippet__chip">Squat</span>
                      <span className="ui-snippet__chip">Deadlift</span>
                    </div>
                  </div>
                </div>
              </li>

              <li className="step-item reveal reveal--d2">
                <span className="step-item__num" aria-hidden="true">2</span>
                <div className="step-item__card glass-card">
                  <h3 className="step-item__title">Log your set</h3>
                  <p className="step-item__body">
                    Pick a lift, enter weight and reps, tap Log set. Next time, your last numbers
                    are filled in, so repeating a set is one tap.
                  </p>
                  <div className="ui-snippet" aria-hidden="true">
                    <div className="ui-snippet__row">
                      <span className="ui-snippet__val">60 kg × 8 reps</span>
                      <span className="ui-snippet__cta">Log set</span>
                    </div>
                  </div>
                </div>
              </li>

              <li className="step-item reveal reveal--d3">
                <span className="step-item__num" aria-hidden="true">3</span>
                <div className="step-item__card glass-card">
                  <h3 className="step-item__title">Train through the week</h3>
                  <p className="step-item__body">
                    Each training day fills a weekly goal dot. Rest days are normal and never break
                    anything.
                  </p>
                  <div className="ui-snippet" aria-hidden="true">
                    <div className="ui-snippet__dots">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
                        const done = i === 0 || i === 2 || i === 4;
                        return (
                          <span key={i} className={`ui-snippet__dot ${done ? 'is-done' : ''}`}>
                            {d}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </li>

              <li className="step-item reveal reveal--d4">
                <span className="step-item__num" aria-hidden="true">4</span>
                <div className="step-item__card glass-card">
                  <h3 className="step-item__title">Watch yourself get stronger</h3>
                  <p className="step-item__body">
                    Your chart grows, new personal records get a star, and you unlock stronger
                    animals as your heaviest set goes up.
                  </p>
                  <div className="ui-snippet" aria-hidden="true">
                    <div className="ui-snippet__row">
                      <span className="ui-snippet__val">New personal record ⭐</span>
                      <span className="ui-snippet__muted">5 kg to Cheetah</span>
                    </div>
                    <div className="ui-snippet__bar">
                      <div className="ui-snippet__fill" style={{ width: '72%' }} />
                    </div>
                  </div>
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* Features: What you get */}
        <section
          id="features"
          ref={featuresRef}
          className={`section section-bg--dumbbells ${featuresInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            <img
              src="/images/bg-dumbbells.jpg"
              alt=""
              className="section-bg-dumbbells__img"
              loading="lazy"
              decoding="async"
            />
            <div className="section-bg-dumbbells__scrim" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">What you get</h2>
              <p className="section-sub">
                Open the site on your phone and log a set in under 10 seconds. Everything you need
                for your next set is already filled in.
              </p>
            </div>

            <div className="workflow-grid">
              <article className="workflow-card glass-card reveal reveal--d1">
                <span className="workflow-card__step">01</span>
                <h3 className="workflow-card__title">Pre-filled from your last set</h3>
                <p className="workflow-card__body">
                  Pick a lift and your previous weight and reps load automatically. Repeating the
                  same set takes one tap, and mistakes undo cleanly.
                </p>
                <div className="ui-snippet" aria-label="Example repeat last set control">
                  <div className="ui-snippet__row">
                    <span className="ui-snippet__muted">Previous Squat</span>
                    <span className="tag">1-tap repeat</span>
                  </div>
                  <div className="ui-snippet__row">
                    <span className="ui-snippet__val">70 kg × 5 reps</span>
                    <span className="ui-snippet__muted">+2.5 / −2.5 kg</span>
                  </div>
                </div>
              </article>

              <article className="workflow-card glass-card reveal reveal--d2">
                <span className="workflow-card__step">02</span>
                <h3 className="workflow-card__title">Clear progress, no daily streaks</h3>
                <p className="workflow-card__body">
                  Spottr marks every personal record, estimates the most you could lift once, and
                  tracks weekly training days so rest days never feel like failure.
                </p>
                <div className="ui-snippet" aria-label="Example progress summary">
                  <div className="ui-snippet__row">
                    <span className="ui-snippet__muted">Bench Press</span>
                    <span className="ui-snippet__val">+56% since start</span>
                  </div>
                  <div className="ui-snippet__row">
                    <span className="ui-snippet__muted">Estimated max (most you could lift once)</span>
                    <span className="ui-snippet__val">79.2 kg</span>
                  </div>
                </div>
              </article>

              <article className="workflow-card glass-card reveal reveal--d3">
                <span className="workflow-card__step">03</span>
                <h3 className="workflow-card__title">Compare lifts to real animals</h3>
                <p className="workflow-card__body">
                  Each lift earns its own animal across {ANIMAL_LADDER.length} weight tiers, from
                  House Cat to Grizzly Bear, with a PNG card you can save or share.
                </p>
                <div className="ui-snippet" aria-label="Example animal tier progress">
                  <div className="ui-snippet__row">
                    <span className="ui-snippet__val">Grey Wolf (45 kg+)</span>
                    <span className="ui-snippet__muted">5 kg to Cheetah</span>
                  </div>
                  <div className="ui-snippet__bar" aria-hidden="true">
                    <div className="ui-snippet__fill" style={{ width: '68%' }} />
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Progress Showcase: Wide full-width chart + animated stats & week dots */}
        <section
          id="progress-showcase"
          ref={progressRef}
          className={`section section--tinted section-bg--plates ${progressInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            <img
              src="/images/hero-athlete.jpg"
              alt=""
              className="section-bg-plates__img"
              loading="lazy"
              decoding="async"
            />
            <div className="section-bg-plates__scrim" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">See where you are and how far you have come.</h2>
              <p className="section-sub">
                Every session plots onto a clear progression chart with stars on new personal
                records and a 12-week consistency calendar.
              </p>
            </div>

            {/* Highlighted Count-Up KPI Strip */}
            <div className="progress-kpi-strip reveal reveal--d1">
              <div className="progress-kpi glass-card">
                <span className="progress-kpi__label">Since you started</span>
                <strong className="progress-kpi__val text-accent">
                  <CountUp value={56} prefix="+" suffix="%" active={progressInView} />
                </strong>
              </div>
              <div className="progress-kpi glass-card">
                <span className="progress-kpi__label">Heaviest Bench Press</span>
                <strong className="progress-kpi__val">
                  <CountUp value={62.5} decimals={1} suffix=" kg" active={progressInView} />
                </strong>
              </div>
              <div className="progress-kpi glass-card">
                <span className="progress-kpi__label">Weekly goal</span>
                <strong className="progress-kpi__val">
                  <CountUp value={3} suffix="/3 days" active={progressInView} />
                </strong>
              </div>
            </div>

            {/* Wide Chart Panel */}
            <div className="showcase-panel showcase-panel--wide glass-card reveal reveal--d2">
              <div className="panel-head">
                <div>
                  <h3 className="panel-title">Bench Press progression</h3>
                  <p className="panel-sub">Since you started: 40 kg → 62.5 kg (+56%)</p>
                </div>
                <div className="kpi-inline">
                  <span className="kpi-inline__label">Estimated max</span>
                  <strong className="kpi-inline__val">79.2 kg</strong>
                  <span className="kpi-inline__hint">(most you could lift once)</span>
                </div>
              </div>
              <div className={`chart-reveal ${progressInView ? 'is-visible' : ''}`}>
                <ProgressChart
                  sessions={SAMPLE_SESSIONS}
                  metric="weight"
                  unit="kg"
                  exerciseName="Bench Press"
                  isSample
                />
              </div>
            </div>

            {/* Weekly Goal + 12-week Consistency row */}
            <div className="showcase-bottom-grid">
              <div className="showcase-panel glass-card reveal reveal--d3">
                <div className="panel-head">
                  <div>
                    <h3 className="panel-title">Weekly goal</h3>
                    <p className="panel-sub">3 of 3 training days completed</p>
                  </div>
                  <span className="tag tag--accent">Goal met</span>
                </div>
                <div
                  className={`week-dots-row week-dots-row--animated ${progressInView ? 'is-visible' : ''}`}
                  aria-label="Sample week: Monday, Wednesday, and Friday completed"
                >
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
                    const done = i === 0 || i === 2 || i === 4;
                    const bounceIdx = i === 0 ? 1 : i === 2 ? 2 : i === 4 ? 3 : 0;
                    return (
                      <div
                        key={i}
                        className={`week-dot ${done ? `is-done week-dot--b${bounceIdx}` : ''}`}
                      >
                        <span>{d}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="muted-note">
                  Rest days are normal. Weekly goals start Monday and never reset a streak when
                  you take a day off.
                </p>
              </div>

              <div className="showcase-panel glass-card reveal reveal--d4">
                <h3 className="panel-title">12-week consistency</h3>
                <ConsistencyCalendar cells={SAMPLE_CALENDAR} compact />
              </div>
            </div>
          </div>
        </section>

        {/* Animal Strength Showcase: Interactive Slider + Climbing Path */}
        <section
          id="animal-strength"
          ref={animalsRef}
          className={`section section-bg--animal ${animalsInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            {ANIMAL_BACKDROPS.map(({ id, art }) => (
              <picture
                key={id}
                className={`section-bg-animal__layer ${activeBackdropId === id ? 'is-active' : ''}`}
              >
                <source srcSet={art.webp} type="image/webp" />
                <img
                  src={art.fallback}
                  alt=""
                  className="section-bg-animal__img"
                  width={art.width}
                  height={art.height}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            ))}
            <div className="section-bg-animal__scrim" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">Compare your heaviest lift to real animals.</h2>
              <p className="section-sub">
                Every exercise gets its own animal based on your heaviest recorded set, showing
                how many kilograms remain until the next tier.
              </p>
            </div>

            <div className="reveal reveal--d1">
              <AnimalClimbingSection onWeightChange={setAnimalWeightKg} />
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section
          id="faq"
          ref={faqRef}
          className={`section section--bordered section-bg--lockers ${faqInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            <img
              src="/images/bg-lockers.jpg"
              alt=""
              className="section-bg-lockers__img"
              loading="lazy"
              decoding="async"
            />
            <div className="section-bg-lockers__scrim" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">Questions beginners ask</h2>
              <p className="section-sub">
                Quick answers on how Spottr works, where your logs live, and what to expect.
              </p>
            </div>

            <div className="faq-list reveal reveal--d1">
              <div className="faq-col">
                {FAQ_ITEMS.slice(0, 4).map((item) => (
                  <details key={item.q} className="faq-item">
                    <summary className="faq-summary">
                      <span>{item.q}</span>
                      <span className="faq-icon" aria-hidden="true" />
                    </summary>
                    <p className="faq-answer">{item.a}</p>
                  </details>
                ))}
              </div>
              <div className="faq-col">
                {FAQ_ITEMS.slice(4).map((item) => (
                  <details key={item.q} className="faq-item">
                    <summary className="faq-summary">
                      <span>{item.q}</span>
                      <span className="faq-icon" aria-hidden="true" />
                    </summary>
                    <p className="faq-answer">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA: Editorial barbell backdrop + bold diagonal lime ribbon */}
        <section ref={finalCtaRef} className="final-cta-section">
          <div className="final-cta-backdrop" aria-hidden="true">
            <img
              src="/images/hero-athlete.jpg"
              alt=""
              className="final-cta-backdrop__img"
              loading="lazy"
              decoding="async"
            />
            <div className="final-cta-backdrop__scrim" />
            <svg
              className="final-cta-geo-svg"
              viewBox="0 0 1440 420"
              preserveAspectRatio="xMaxYMid slice"
              fill="none"
            >
              <defs>
                <linearGradient id="spottr-cta-ribbon" x1="1420" y1="0" x2="1080" y2="420" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.92" />
                  <stop offset="65%" stopColor="currentColor" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <polygon points="1390,0 1440,0 1440,85 1170,420 1105,420" fill="url(#spottr-cta-ribbon)" />
              <line x1="1320" y1="0" x2="1055" y2="420" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.48" />
              <line x1="1440" y1="150" x2="1245" y2="420" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.42" />
            </svg>
          </div>
          <div className="container final-cta">
            <div className="final-cta__copy">
              <h2 className="final-cta__title">Ready to log your next set?</h2>
              <p className="final-cta__sub">
                Free forever, no account required. Open the tracker and record your first lift in
                under 20 seconds.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--lg btn--pill btn--interactive"
              onClick={onStartTracking}
            >
              {hasExistingData ? 'Open workout log' : 'Start logging'}
              <span className="btn-arrow" aria-hidden="true">
                <IconArrowRight size={18} />
              </span>
            </button>
          </div>
        </section>
      </main>

      {/* Mobile Sticky Bottom CTA (< 768px) */}
      <div
        className={`mobile-sticky-cta ${showMobileStickyCta ? 'is-shown' : ''}`}
        aria-hidden={!showMobileStickyCta}
      >
        <button
          type="button"
          className="btn btn--primary btn--full btn--interactive"
          onClick={onStartTracking}
          tabIndex={showMobileStickyCta ? 0 : -1}
        >
          {hasExistingData ? 'Open your workout log' : 'Start logging'}
          <span className="btn-arrow" aria-hidden="true">
            <IconArrowRight size={18} />
          </span>
        </button>
      </div>

      {/* Footer */}
      <footer className="site-footer">
        <div className="container site-footer__grid">
          <div className="site-footer__brand">
            <div className="brand-link">
              <SpottrMark size={24} />
              <span className="brand-wordmark">SPOTTR</span>
            </div>
            <p className="site-footer__desc">
              A free workout log for gym beginners. Log lifts quickly, track real progress, and
              compare your heaviest sets to animals.
            </p>
          </div>

          <div className="site-footer__col">
            <h4>Overview</h4>
            <button type="button" className="footer-link" onClick={() => scrollToSection('how-it-works')}>
              How it works
            </button>
            <button type="button" className="footer-link" onClick={() => scrollToSection('progress-showcase')}>
              Progress charts
            </button>
            <button type="button" className="footer-link" onClick={() => scrollToSection('animal-strength')}>
              Animal ladder
            </button>
            <button type="button" className="footer-link" onClick={() => scrollToSection('faq')}>
              FAQ
            </button>
          </div>

          <div className="site-footer__col">
            <h4>Tracker</h4>
            <a className="footer-link" href="#log">Workout log</a>
            <a className="footer-link" href="#history">Progress &amp; history</a>
            <a className="footer-link" href="#animals">Animal strength</a>
            <a className="footer-link" href="#settings">Settings &amp; backup</a>
          </div>

          <div className="site-footer__col">
            <h4>Local data notice</h4>
            <p className="site-footer__note">
              Your workouts are stored locally in this browser. Clearing browser data erases
              unsaved logs — use Backup &amp; Restore in Settings to keep a copy.
            </p>
          </div>
        </div>

        <div className="container site-footer__bottom">
          <span>© {new Date().getFullYear()} Spottr. Free &amp; local-first.</span>
          <span>No account required.</span>
        </div>
      </footer>
    </div>
  );
}
