import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Maximize2,
  Minimize2,
  AlertCircle,
  PauseCircle,
  RefreshCw,
  Stethoscope,
  ExternalLink,
} from 'lucide-react';

export interface CycleDisruptorItem {
  id: string;
  title: string;
  categoryLabel: string;
  impactSpeed: string;
  summary: string;
  howItChangesCycle: string;
  howItStopsPeriod: string;
  whatHappensInside: string;
  recoveryAndClinicNote: string;
}

export const CYCLE_DISRUPTOR_ITEMS: CycleDisruptorItem[] = [
  {
    id: 'stress',
    title: 'Too Much Stress & Exam Pressure',
    categoryLabel: 'Stress Hormones',
    impactSpeed: 'Shows up within days to 1 cycle',
    summary:
      'High mental, emotional, or academic stress raises cortisol, which tells your brain to temporarily lower priority on ovulation.',
    howItChangesCycle:
      'Delays ovulation so your period arrives 3 to 14+ days late, makes cramps sharper, or shifts bleeding lighter or heavier than usual.',
    howItStopsPeriod:
      'Severe or ongoing stress can pause brain-to-ovary signals completely (hypothalamic amenorrhea), stopping periods for 1 to 3+ months.',
    whatHappensInside:
      'Elevated cortisol dampens GnRH pulses from the hypothalamus, lowering LH and FSH so follicles mature slowly or pause.',
    recoveryAndClinicNote:
      'Consistent sleep, regular meals, and stress relief often restart cycles. See a clinician if you miss 3 cycles in a row.',
  },
  {
    id: 'pills',
    title: 'Emergency & Hormonal Pills',
    categoryLabel: 'Medication & Contraception',
    impactSpeed: 'Immediate to 1–3 cycles',
    summary:
      'Morning-after pills, daily birth control pills, injections, and implants alter reproductive hormones directly.',
    howItChangesCycle:
      'Emergency pills (like levonorgestrel) can shift your next period ~1 week early or late and trigger brief mid-cycle spotting.',
    howItStopsPeriod:
      'Continuous progestin pills, hormonal IUDs, injections, or implants thin the uterine lining enough that menstrual bleeding stops safely.',
    whatHappensInside:
      'Concentrated synthetic hormones delay or block the LH ovulation surge, or keep the endometrial lining too thin to shed.',
    recoveryAndClinicNote:
      'Take a pregnancy test if your period is more than 7 days overdue after emergency pill use or missed daily pills.',
  },
  {
    id: 'weight-nutrition',
    title: 'Sudden Weight Loss or Low Fuel',
    categoryLabel: 'Nutrition & Energy Balance',
    impactSpeed: '2 to 8 weeks',
    summary:
      'Skipping meals, restrictive dieting, or rapid weight drop signals an energy shortage to your body.',
    howItChangesCycle:
      'Shortens the second half of your cycle (luteal phase), causes light spotting, or stretches cycles past 35–45 days.',
    howItStopsPeriod:
      'When body fat or daily calories dip too low, the body conserves energy by shutting down menstrual bleeding until nourished.',
    whatHappensInside:
      'Low leptin and insulin levels reduce estrogen production, preventing the uterine lining from building up.',
    recoveryAndClinicNote:
      'Steady balanced meals with healthy fats, protein, and iron help restore balance. Seek medical care if periods pause >90 days.',
  },
  {
    id: 'exercise',
    title: 'Intense Exercise Without Enough Rest',
    categoryLabel: 'Physical Strain',
    impactSpeed: '1 to 3 months of heavy training',
    summary:
      'Pushing hard workouts or long daily training without matching recovery fuel places heavy physical stress on the cycle.',
    howItChangesCycle:
      'Shortens flow to 1–2 very light days, delays ovulation, or causes unpredictable gaps between bleeds.',
    howItStopsPeriod:
      'High energy output with low recovery suppresses estrogen (exercise-induced amenorrhea), halting periods altogether.',
    whatHappensInside:
      'Calorie deficit + physical stress blunts pituitary hormone release, dropping estrogen levels needed for uterine cycling.',
    recoveryAndClinicNote:
      'Add rest days and post-workout snacks. Long-term absent periods weaken bones, so check with a doctor early.',
  },
  {
    id: 'sleep',
    title: 'All-Nighters & Disrupted Sleep',
    categoryLabel: 'Circadian Rhythm',
    impactSpeed: '1 to 2 cycles',
    summary:
      'Studying overnight, irregular sleep schedules, or night shifts confuse your body clock that times hormone release.',
    howItChangesCycle:
      'Shifts ovulation timing by several days, changes flow length, and intensifies PMS tiredness or mood dips.',
    howItStopsPeriod:
      'Chronic severe sleep deprivation paired with high caffeine or stress can push ovulation back weeks or skip a bleed.',
    whatHappensInside:
      'Melatonin and circadian clock genes directly coordinate morning LH surges and progesterone stability.',
    recoveryAndClinicNote:
      'Keeping a steady wake-up time and dimming screens before sleep helps re-synchronize your monthly rhythm.',
  },
  {
    id: 'health-conditions',
    title: 'PCOS, Thyroid Shifts & Illness',
    categoryLabel: 'Medical & Hormonal Conditions',
    impactSpeed: 'Gradual or sudden during illness',
    summary:
      'High fevers, infections, thyroid imbalance, or Polycystic Ovary Syndrome (PCOS) affect how regularly the ovaries release an egg.',
    howItChangesCycle:
      'Thyroid shifts can make bleeding unexpectedly heavy or sparse; PCOS often stretches cycles to 38–60+ days.',
    howItStopsPeriod:
      'Untreated thyroid disorders, elevated prolactin, or persistent PCOS hormone imbalance can pause periods for months.',
    whatHappensInside:
      'Imbalances in thyroid hormone, insulin, or androgens interrupt follicle maturation so ovulation never completes.',
    recoveryAndClinicNote:
      'Visit a clinic for a simple hormone and thyroid check if cycles stay <21 days, >35 days, or disappear for 3+ months.',
  },
  {
    id: 'pregnancy-lactation',
    title: 'Pregnancy & Breastfeeding',
    categoryLabel: 'Reproductive & Postpartum',
    impactSpeed: 'Immediate upon conception',
    summary:
      'Pregnancy and exclusive breastfeeding are natural biological reasons menstruation pauses completely.',
    howItChangesCycle:
      'Early implantation may cause brief light spotting around your expected period date instead of a full red flow.',
    howItStopsPeriod:
      'Pregnancy stops periods for 9 months; breastfeeding raises prolactin, which commonly pauses periods for months postpartum.',
    whatHappensInside:
      'Sustained progesterone (pregnancy) or high prolactin (milk production) suppresses ovulation and keeps the uterine lining intact.',
    recoveryAndClinicNote:
      'If sexually active, taking a quick urine pregnancy test is always the clearest first step when a period stops.',
  },
];

type PanelSizeMode = 'compact' | 'standard' | 'expanded';

export const CycleDisruptorsGuide: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(true);
  const [sizeMode, setSizeMode] = useState<PanelSizeMode>('standard');
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  const totalItems = CYCLE_DISRUPTOR_ITEMS.length;
  const activeItem = CYCLE_DISRUPTOR_ITEMS[currentIndex];
  const nextItem = CYCLE_DISRUPTOR_ITEMS[(currentIndex + 1) % totalItems];

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % totalItems);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + totalItems) % totalItems);
  };

  const cycleSizeMode = () => {
    setSizeMode((prev) => {
      if (prev === 'compact') return 'standard';
      if (prev === 'standard') return 'expanded';
      return 'compact';
    });
  };

  const containerPadding =
    sizeMode === 'compact'
      ? 'p-3.5 sm:p-4 space-y-2.5'
      : sizeMode === 'expanded'
        ? 'p-5 sm:p-7 space-y-5'
        : 'p-4 sm:p-5 space-y-3.5';

  const titleTextClass =
    sizeMode === 'compact'
      ? 'text-sm sm:text-base'
      : sizeMode === 'expanded'
        ? 'text-lg sm:text-xl'
        : 'text-base sm:text-lg';

  const bodyTextClass =
    sizeMode === 'compact'
      ? 'text-xs leading-relaxed'
      : sizeMode === 'expanded'
        ? 'text-sm sm:text-[15px] leading-relaxed'
        : 'text-xs sm:text-sm leading-relaxed';

  return (
    <section
      aria-label="Factors that change cycles or stop menstrual periods"
      className="bg-white rounded-3xl border border-lavender-200 overflow-hidden shadow-2xs transition-all duration-200"
    >
      {/* Header Bar with Collapse + Size Control */}
      <div className="px-4 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-cream/60">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="flex items-center gap-2 text-left cursor-pointer group min-h-[40px]"
        >
          <RefreshCw className="w-4 h-4 text-rose-600 shrink-0" />
          <div>
            <h3 className="font-display font-extrabold text-sm sm:text-base text-slate-900 group-hover:text-lavender-800 transition-colors">
              What Can Change Your Cycle or Stop Your Period
            </h3>
            <p className="text-[11px] text-slate-500">
              Stress, pills, nutrition &amp; health factors · Press Next to compare differences
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ml-1 shrink-0 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isOpen && (
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Adjust section size"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200"
            >
              {(['compact', 'standard', 'expanded'] as PanelSizeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSizeMode(mode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    sizeMode === mode
                      ? 'bg-white text-lavender-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'expanded' ? 'Large' : mode}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={cycleSizeMode}
              title={`Current view: ${sizeMode}. Click to resize.`}
              aria-label="Cycle panel size"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-lavender-50 text-slate-700 cursor-pointer transition-colors"
            >
              {sizeMode === 'expanded' ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {isOpen && (
        <div className={containerPadding}>
          {/* Quick Step Selector Tabs */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Cycle change factors"
          >
            {CYCLE_DISRUPTOR_ITEMS.map((item, idx) => {
              const isSelected = idx === currentIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setCurrentIndex(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[36px] ${
                    isSelected
                      ? 'bg-lavender-700 text-white shadow-2xs'
                      : 'bg-cream border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-lavender-50'
                  }`}
                >
                  <span className="tabular-nums mr-1">{idx + 1}.</span>
                  {item.title.split(' & ')[0]}
                </button>
              );
            })}
          </div>

          {/* Active Factor Card Content */}
          <div className="space-y-3">
            {/* Unboxed Metadata Line + Title */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-semibold">
                <span className="tabular-nums text-lavender-800 font-bold">
                  Factor {currentIndex + 1} of {totalItems}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeItem.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{activeItem.impactSpeed}</span>
              </div>
              <h4 className={`font-display font-extrabold text-slate-900 ${titleTextClass}`}>
                {activeItem.title}
              </h4>
              <p className={`text-slate-600 ${bodyTextClass}`}>{activeItem.summary}</p>
            </div>

            {/* Side-by-Side Comparison: How It Changes vs How It Stops */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-amber-900 font-display font-extrabold text-xs sm:text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>How It Changes Your Cycle</span>
                </div>
                <p className={`text-slate-700 ${bodyTextClass}`}>
                  {activeItem.howItChangesCycle}
                </p>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-rose-900 font-display font-extrabold text-xs sm:text-sm">
                  <PauseCircle className="w-4 h-4 shrink-0 text-rose-700" />
                  <span>When It Can Stop Your Period</span>
                </div>
                <p className={`text-slate-700 ${bodyTextClass}`}>
                  {activeItem.howItStopsPeriod}
                </p>
              </div>
            </div>

            {/* Expanded Extra Detail (Shown in Standard & Large modes; condensed in Compact) */}
            {sizeMode !== 'compact' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                <div className="rounded-2xl border border-slate-200 bg-cream p-3.5 space-y-1">
                  <div className="text-xs font-extrabold text-lavender-900">
                    What Happens Inside the Body
                  </div>
                  <p className={`text-slate-600 ${bodyTextClass}`}>
                    {activeItem.whatHappensInside}
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-sage-50 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                    <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                    <span>Recovery &amp; When to Check With a Clinic</span>
                  </div>
                  <p className={`text-slate-700 ${bodyTextClass}`}>
                    {activeItem.recoveryAndClinicNote}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Prev / Next Controls + Next Preview */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-cream text-slate-800 font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors min-h-[44px] whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <div className="text-center text-xs text-slate-500 hidden sm:block truncate max-w-xs">
              Next up: <span className="font-bold text-slate-700">{nextItem.title}</span>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors min-h-[44px] whitespace-nowrap shrink-0"
            >
              <span>Next: {nextItem.categoryLabel}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Further Research in Gemini App / Web App */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-slate-600">
              Want to research <strong className="text-slate-800">{activeItem.title}</strong> or menstrual health further?
            </span>
            <a
              href="https://gemini.google.com/app"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-lavender-700 hover:bg-lavender-800 text-white font-display font-extrabold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors min-h-[40px] whitespace-nowrap shrink-0"
            >
              <span>Open Gemini for Research</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
};
