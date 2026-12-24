import React from 'react';
import { CycleMetrics, StageKey } from '../types';
import { PHASE_ADVISOR_DATA, PHASE_COLOR_TOKENS, PHASE_ORDER_KEYS } from '../constants';
import { getPhaseFadeInfo } from '../utils/cycleEngine';

interface CompactPhaseLegendProps {
  activeStage?: StageKey;
  variant?: 'onDark' | 'onLight';
}

export const CompactPhaseLegend: React.FC<CompactPhaseLegendProps> = ({
  activeStage,
  variant = 'onDark',
}) => {
  const isDark = variant === 'onDark';
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold ${
        isDark ? 'text-white/80' : 'text-slate-600'
      }`}
      aria-label="Cycle phase color legend"
    >
      {PHASE_ORDER_KEYS.map((key) => {
        const token = PHASE_COLOR_TOKENS[key];
        const meta = PHASE_ADVISOR_DATA[key];
        const isCurrent = activeStage === key;
        return (
          <span
            key={key}
            className={`inline-flex items-center gap-1 transition-opacity ${
              isCurrent
                ? isDark
                  ? 'text-white font-extrabold'
                  : 'text-slate-900 font-extrabold'
                : activeStage
                ? 'opacity-70'
                : ''
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isCurrent
                  ? isDark
                    ? 'ring-2 ring-white/80'
                    : 'ring-2 ring-slate-700/40'
                  : ''
              }`}
              style={{
                backgroundColor: token.hex,
                boxShadow: isCurrent ? `0 0 8px ${token.glow}` : undefined,
              }}
            />
            <span>{meta.shortName}</span>
          </span>
        );
      })}
    </div>
  );
};

interface CurrentPhaseFadeBarProps {
  metrics: CycleMetrics;
}

export const CurrentPhaseFadeBar: React.FC<CurrentPhaseFadeBarProps> = ({ metrics }) => {
  const fadeInfo = getPhaseFadeInfo(metrics);
  if (!fadeInfo) return null;

  const currentColor = PHASE_COLOR_TOKENS[fadeInfo.currentStage];
  const nextColor = PHASE_COLOR_TOKENS[fadeInfo.nextStage];
  const currentMeta = PHASE_ADVISOR_DATA[fadeInfo.currentStage];
  const nextMeta = PHASE_ADVISOR_DATA[fadeInfo.nextStage];

  // Current phase color dominates at start and smoothly fades out as next phase nears
  const remainingPct = Math.round((1 - fadeInfo.progress) * 100);
  const fadeStartPct = Math.max(0, Math.min(82, remainingPct - 18));
  const nextTintOpacity = Number((0.18 + fadeInfo.progress * 0.78).toFixed(2));
  const activeAlpha = fadeInfo.fadeOpacity;
  const softAlpha = Number(Math.max(0.08, activeAlpha * 0.35).toFixed(2));

  const currentPhaseLabel = `${currentMeta.shortName} Phase`;
  const nextPhaseLabel = nextMeta.shortName;

  const nextCountdownLabel =
    fadeInfo.daysUntilNextPhase === 0
      ? `→ ${nextPhaseLabel} now`
      : fadeInfo.daysUntilNextPhase === 1
      ? `→ ${nextPhaseLabel} tomorrow`
      : `→ ${nextPhaseLabel} in ${fadeInfo.daysUntilNextPhase} days`;

  const accessibleLabel = `Current phase: ${currentPhaseLabel} (${currentMeta.everydayName}), fading out toward ${nextPhaseLabel} Phase (${nextMeta.everydayName}). ${nextCountdownLabel}.`;

  return (
    <div
      className="max-w-md pt-0.5 pb-0.5 space-y-2 privacy-sensitive"
      aria-label={accessibleLabel}
      title={accessibleLabel}
    >
      {/* Active Phase Name with Fading Phase Color Accent */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/30 border border-white/20 text-sm sm:text-base font-display font-extrabold tracking-wide text-white shadow-sm"
          style={{
            boxShadow: `0 0 14px rgba(${currentColor.rgb}, ${Math.max(0.18, activeAlpha * 0.45)})`,
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 transition-opacity duration-700"
            style={{
              backgroundColor: currentColor.hex,
              opacity: Math.max(0.28, activeAlpha),
              boxShadow: `0 0 10px rgba(${currentColor.rgb}, ${Math.max(0.25, activeAlpha * 0.9)})`,
            }}
          />
          <span>{currentPhaseLabel}</span>
        </span>
        <span className="text-xs font-bold text-white/85">
          {currentMeta.everydayName}
        </span>
      </div>

      {/* Fading Phase Color Band */}
      <div className="relative h-4 sm:h-5 w-full rounded-full overflow-hidden bg-black/30 border border-white/20 shadow-inner">
        {/* Background gradient: active phase color fading out into the next phase color */}
        <div
          className="phase-fade-layer absolute inset-0 rounded-full transition-all duration-700 ease-out"
          style={{
            background: `linear-gradient(90deg, rgba(${currentColor.rgb}, ${activeAlpha}) 0%, rgba(${currentColor.rgb}, ${softAlpha}) ${fadeStartPct}%, rgba(${nextColor.rgb}, ${nextTintOpacity}) 100%)`,
            boxShadow: `inset 0 0 14px rgba(${currentColor.rgb}, ${Math.max(0.12, activeAlpha * 0.5)})`,
          }}
        />
        {/* Subtle luminous drift showing the color gently fading forward */}
        <div
          className="phase-fade-shimmer absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.26) 50%, transparent 100%)',
          }}
        />
        {/* Glowing marker dot resting at the current fade position */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border-2 border-white shadow-md transition-all duration-700 ease-out pointer-events-none"
          style={{
            left: `${Math.min(96, Math.max(4, Math.round(fadeInfo.progress * 100)))}%`,
            backgroundColor: `rgba(${currentColor.rgb}, ${Math.max(0.45, activeAlpha)})`,
            boxShadow: `0 0 10px ${currentColor.glow}`,
          }}
        />
      </div>

      {/* Minimal Edge Cues */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-white/85">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full ring-1 ring-white/40 transition-opacity duration-700"
            style={{
              backgroundColor: currentColor.hex,
              opacity: Math.max(0.28, activeAlpha),
              boxShadow: `0 0 8px rgba(${currentColor.rgb}, ${Math.max(0.2, activeAlpha * 0.7)})`,
            }}
          />
          <span className="tabular-nums">
            Day {fadeInfo.dayInPhase} of {fadeInfo.phaseLengthDays}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-white/85">
          <span className="tabular-nums">{nextCountdownLabel}</span>
          <span
            className="w-2 h-2 rounded-full ring-1 ring-white/35 transition-opacity duration-700"
            style={{
              backgroundColor: nextColor.hex,
              opacity: nextTintOpacity,
            }}
          />
        </span>
      </div>

      {/* Compact 4-Color Phase Legend */}
      <div className="pt-1 border-t border-white/10">
        <CompactPhaseLegend activeStage={fadeInfo.currentStage} variant="onDark" />
      </div>
    </div>
  );
};
