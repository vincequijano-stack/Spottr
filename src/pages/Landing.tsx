import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ANIMAL_LADDER, type CalendarCell, type SessionPoint } from '../lib';
import { ConsistencyCalendar } from '../components/ConsistencyCalendar';
import {
  IconArrowRight,
  IconChart,
  IconClose,
  IconMenu,
  IconPaw,
  IconPlay,
  IconShield,
  SpottrMark,
} from '../components/Icons';
import { ProgressChart } from '../components/ProgressChart';
import { AnimalClimbingSection } from '../components/landing/AnimalClimbingSection';
import { CountUp } from '../components/landing/CountUp';
import { useInView, useReducedMotion } from '../components/landing/useInView';

interface LandingProps {
  onStartTracking: () => void;
  hasExistingData: boolean;
}

function renderWithSpottr(text: string, display = false): ReactNode {
  const parts = text.split(/(Spottr|SPOTTR)/g);
  return parts.map((part, idx) => {
    if (part === 'Spottr' || part === 'SPOTTR') {
      const prefix = part.slice(0, 3);
      const ttr = part.slice(3);
      return (
        <span key={idx}>
          {prefix}
          <span className={display ? 'spottr-ttr spottr-ttr--display' : 'spottr-ttr'}>{ttr}</span>
        </span>
      );
    }
    return part;
  });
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
  const reducedMotion = useReducedMotion();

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

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const showMobileStickyCta = heroCtaPassed && !finalCtaVisible;

  const scrollToTop = () => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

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
      <header className="site-header site-header--landing">
        <div className="container site-header__inner">
          <a
            href="#home"
            className="brand-link"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
          >
            <SpottrMark size={26} className="brand-mark--neon" />
            <span className="brand-wordmark brand-wordmark--hero">
              SPO<span className="brand-wordmark__accent">TTR</span>
            </span>
          </a>

          <nav className="site-nav site-nav--hero" aria-label="Primary navigation">
            <button type="button" className="nav-link" onClick={scrollToTop}>
              Home
            </button>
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
              className="btn hero-nav-cta btn--interactive"
              onClick={onStartTracking}
            >
              {hasExistingData ? 'Open Tracker' : 'Open Log'}
            </button>
            <button
              type="button"
              className="icon-btn mobile-menu-btn mobile-menu-btn--hero"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {menuOpen ? <IconClose size={20} /> : <IconMenu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="mobile-drawer mobile-drawer--hero" aria-label="Mobile navigation">
            <button type="button" className="mobile-drawer__link" onClick={scrollToTop}>
              Home
            </button>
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
            <button type="button" className="btn hero-nav-cta btn--full" onClick={onStartTracking}>
              {hasExistingData ? 'Open Tracker' : 'Start Workout'}
              <IconArrowRight size={17} />
            </button>
          </nav>
        )}
      </header>

      <main id="landing-main">
        {/* Hero Section: Centered cinematic layout over exact squat rack photography */}
        <section id="home" className="hero-section hero-section--cinematic">
          <div className="hero-backdrop" aria-hidden="true">
            <div className="hero-backdrop__photo" />
            <div className="hero-backdrop__scrim" />
            <div className="hero-backdrop__grid" />
          </div>

          <div className="container hero-center">
            <h1 className="hero-title">
              <span className="hero-title__brand">
                <span className="hero-title__base">SPO</span>
                <span className="hero-title__accent">TTR</span>
              </span>
            </h1>

            <p className="hero-desc">
              The digital workout partner that spots your progress and tracks every lift.
            </p>

            <div ref={heroCtaRef} className="hero-cta-row">
              <button
                type="button"
                className="btn hero-btn hero-btn--primary btn--interactive"
                onClick={onStartTracking}
              >
                {hasExistingData ? 'Continue Workout' : 'Start Workout'}
                <span className="btn-arrow" aria-hidden="true">
                  <IconArrowRight size={18} />
                </span>
              </button>
              <button
                type="button"
                className="btn hero-btn hero-btn--secondary"
                onClick={() => scrollToSection('how-it-works')}
              >
                <IconPlay size={14} />
                <span>See How It Works</span>
              </button>
            </div>

            <ul className="hero-pillars" aria-label="Key highlights">
              <li className="hero-pillar">
                <IconShield size={14} />
                <span>BEGINNER FRIENDLY</span>
              </li>
              <li className="hero-pillar">
                <IconChart size={14} />
                <span>PROGRESS &amp; PR TRACKING</span>
              </li>
              <li className="hero-pillar">
                <IconPaw size={14} />
                <span>ANIMAL STRENGTH RANKS</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            className="hero-scroll-btn"
            onClick={() => scrollToSection('how-it-works')}
            aria-label="Scroll to how Spottr works"
          >
            <span className="hero-scroll-pill" aria-hidden="true">
              <span className="hero-scroll-dot" />
            </span>
          </button>
        </section>

        {/* 4-Step Guide: How Spottr works (Timeline) */}
        <section
          id="how-it-works"
          ref={howRef}
          className={`section section--tinted section-bg--how-plates ${howInView ? 'is-visible' : ''}`}
        >
          <div className="section-bg-layer" aria-hidden="true">
            <div className="section-bg-photo section-bg-how-plates__photo" />
            <div className="section-bg-how-plates__scrim" />
            <div className="section-bg-grid" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">{renderWithSpottr('How Spottr works', true)}</h2>
            </div>

            <ol className="steps-list">
              <li className="step-item reveal reveal--d1">
                <span className="step-item__num" aria-hidden="true">1</span>
                <div className="step-item__card glass-card">
                  <h3 className="step-item__title">{renderWithSpottr('Open Spottr')}</h3>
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
              src="/images/bg-spottr-hero.webp"
              alt=""
              className="section-bg-dumbbells__img"
              loading="lazy"
              decoding="async"
            />
            <div className="section-bg-dumbbells__scrim" />
            <div className="section-bg-grid" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">What you get</h2>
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
                  {renderWithSpottr(
                    'Spottr marks every personal record, estimates the most you could lift once, and tracks weekly training days so rest days never feel like failure.'
                  )}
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
            <div className="section-bg-photo section-bg-plates__photo" />
            <div className="section-bg-plates__scrim" />
            <div className="section-bg-grid" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">Progress Tracker</h2>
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
            <div className="section-bg-photo section-bg-animal__photo" />
            <div className="section-bg-animal__scrim" />
            <div className="section-bg-grid" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">Compare your heaviest lift to real animals.</h2>
            </div>

            <div className="reveal reveal--d1">
              <AnimalClimbingSection />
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
            <div className="section-bg-photo section-bg-lockers__photo" />
            <div className="section-bg-lockers__scrim" />
            <div className="section-bg-grid" />
          </div>
          <div className="container">
            <div className="section-head reveal">
              <h2 className="section-title">Questions beginners ask</h2>
            </div>

            <div className="faq-list reveal reveal--d1">
              <div className="faq-col">
                {FAQ_ITEMS.slice(0, 4).map((item) => (
                  <details key={item.q} className="faq-item">
                    <summary className="faq-summary">
                      <span>{item.q}</span>
                      <span className="faq-icon" aria-hidden="true" />
                    </summary>
                    <p className="faq-answer">{renderWithSpottr(item.a)}</p>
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
                    <p className="faq-answer">{renderWithSpottr(item.a)}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA: Spottr gym backdrop */}
        <section ref={finalCtaRef} className="final-cta-section">
          <div className="final-cta-backdrop" aria-hidden="true">
            <img
              src="/images/bg-spottr-hero.webp"
              alt=""
              className="final-cta-backdrop__img"
              loading="lazy"
              decoding="async"
            />
            <div className="final-cta-backdrop__scrim" />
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
              <SpottrMark size={24} className="brand-mark--neon" />
              <span className="brand-wordmark">
                SPO<span className="brand-wordmark__accent">TTR</span>
              </span>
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
          <span>© {new Date().getFullYear()} {renderWithSpottr('Spottr')}. Free &amp; local-first.</span>
          <span>No account required.</span>
        </div>
      </footer>
    </div>
  );
}
