import { jsPDF } from 'jspdf';
import { CycleMetrics, PeriodRecord, StageKey, UserData } from '../types';
import { PHASE_ADVISOR_DATA, PHASE_COLOR_TOKENS, PHASE_ORDER_KEYS } from '../constants';
import {
  addDaysISO,
  analyzeSixMonthCycleInsights,
  calculateCycleMetrics,
  diffDays,
  formatDateISO,
  formatHumanDate,
  formatShortMonthDay,
  getLockedTodayISO,
} from './cycleEngine';

function resolveStageKey(userData: UserData, dateStr: string, stageAtLog: string | null): StageKey {
  if (stageAtLog) {
    const upper = stageAtLog.toUpperCase();
    if (upper.includes('MENSTRUATION')) return 'MENSTRUATION';
    if (upper.includes('FOLLICULAR')) return 'FOLLICULAR';
    if (upper.includes('OVULATION')) return 'OVULATION';
    if (upper.includes('LUTEAL')) return 'LUTEAL';
  }
  return calculateCycleMetrics(userData, dateStr).stageKey;
}

export function exportClinicSummaryToPDF(
  userData: UserData,
  todayMetrics: CycleMetrics,
  sortedPeriods: PeriodRecord[]
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = 16;
    }
  };

  const todayISO = getLockedTodayISO();
  const sixMonthWindowStart = addDaysISO(todayISO, -183);
  const insights = analyzeSixMonthCycleInsights(userData, todayISO);

  // Aggregate hydration & red-flag stats over last 6 months
  let waterDays = 0;
  let waterTotal = 0;
  let heavyFlowDays = 0;
  let severePainDays = 0;
  let spottingDays = 0;

  Object.entries(userData.dailyLogs || {}).forEach(([dateStr, entry]) => {
    if (!entry || dateStr < sixMonthWindowStart || dateStr > todayISO) return;
    if (typeof entry.waterGlasses === 'number' && entry.waterGlasses > 0) {
      waterDays += 1;
      waterTotal += entry.waterGlasses;
    }
    const syms = Array.isArray(entry.symptoms) ? entry.symptoms : [];
    if (syms.includes('Heavy Flow / Clots')) heavyFlowDays += 1;
    if (syms.includes('Severe Pain')) severePainDays += 1;
    if (syms.includes('Light Spotting')) spottingDays += 1;
  });

  const avgWaterGlasses = waterDays > 0 ? Math.round((waterTotal / waterDays) * 10) / 10 : 0;

  // =========================================================================
  // 1. HEADER BANNER
  // =========================================================================
  doc.setFillColor(59, 9, 68); // Deep Plum (#3B0944)
  doc.roundedRect(margin, y, contentWidth, 25, 3, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('BLOOMCAMPUS & SIDRATU CLINIC — PATIENT CYCLE REPORT', margin + 5, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(233, 226, 255);
  doc.text(
    'Sidratu Beauty Therapy Skin Care & Clinic • 101 Jomo Kenyatta Road, Freetown, Sierra Leone (9:00 AM - 7:30 PM)',
    margin + 5,
    y + 14.5
  );
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })} • Confidential Healthcare Provider Summary`,
    margin + 5,
    y + 20.5
  );

  y += 30;

  // =========================================================================
  // 2. PATIENT DEMOGRAPHICS & VITAL CYCLE METRICS
  // =========================================================================
  doc.setFillColor(246, 243, 255);
  doc.setDrawColor(210, 198, 250);
  doc.roundedRect(margin, y, contentWidth, 26, 2.5, 2.5, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const demoLine = `Patient: ${userData.name || 'Student'}   |   Age: ${
    userData.age ? `${userData.age} yrs` : 'Not specified'
  }   |   Email: ${userData.email}${userData.phone ? `   |   Phone: ${userData.phone}` : ''}`;
  doc.text(doc.splitTextToSize(demoLine, contentWidth - 8)[0], margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const currentStageName = PHASE_ADVISOR_DATA[todayMetrics.stageKey].shortName;
  const activeColor = PHASE_COLOR_TOKENS[todayMetrics.stageKey].pdfRgb;
  if (todayMetrics.hasLoggedPeriods) {
    doc.text(
      `Cycle Baseline: ${
        todayMetrics.avgCycleLength > 0 ? `${todayMetrics.avgCycleLength} Days` : 'Collecting 2+ cycles'
      }   •   Avg Period Duration: ${
        todayMetrics.avgPeriodDuration > 0 ? `${todayMetrics.avgPeriodDuration} Days` : 'Pending end date'
      }   •   Status: ${insights.statusLabel}`,
      margin + 4,
      y + 14
    );
    // Small phase color dot beside current cycle position
    doc.setFillColor(activeColor[0], activeColor[1], activeColor[2]);
    doc.circle(margin + 5.8, y + 19.8, 1.5, 'F');
    doc.text(
      `Current Position: ${
        todayMetrics.cycleDay > 0
          ? `Day ${todayMetrics.cycleDay} (${currentStageName} Phase)`
          : 'Pre-log date'
      }   •   Next Expected: ${
        todayMetrics.nextPeriodDateStr
          ? formatHumanDate(todayMetrics.nextPeriodDateStr)
          : 'Pending log'
      }   •   Fertile Window: ${
        todayMetrics.ovStart > 0 && todayMetrics.ovEnd > 0
          ? `Days ${todayMetrics.ovStart}-${todayMetrics.ovEnd}`
          : 'Pending log'
      }`,
      margin + 9,
      y + 21
    );
  } else {
    doc.text(
      'Cycle Baseline: No period dates logged yet   •   Avg Period Duration: Not logged yet',
      margin + 4,
      y + 14
    );
    doc.text(
      'Current Position: Waiting for first period start & end log   •   Predictions begin after first log',
      margin + 4,
      y + 21
    );
  }

  y += 31;

  // =========================================================================
  // 3. 6-MONTH CLINICAL PATTERN SNAPSHOT
  // =========================================================================
  const statusPalette: Record<
    typeof insights.status,
    { fill: [number, number, number]; stroke: [number, number, number]; text: [number, number, number] }
  > = {
    consistent: { fill: [236, 253, 245], stroke: [110, 231, 183], text: [6, 95, 70] },
    mild_variation: { fill: [255, 251, 235], stroke: [252, 211, 77], text: [146, 64, 14] },
    consult_doctor: { fill: [255, 241, 242], stroke: [253, 164, 175], text: [159, 18, 57] },
    needs_data: { fill: [248, 250, 252], stroke: [203, 213, 225], text: [51, 65, 85] },
  };
  const pal = statusPalette[insights.status];
  const guidanceLines = doc.splitTextToSize(insights.doctorGuidance, contentWidth - 8);
  const snapshotBoxH = 17 + Math.min(3, guidanceLines.length) * 4.2;
  ensureSpace(snapshotBoxH + 8);

  doc.setFillColor(pal.fill[0], pal.fill[1], pal.fill[2]);
  doc.setDrawColor(pal.stroke[0], pal.stroke[1], pal.stroke[2]);
  doc.roundedRect(margin, y, contentWidth, snapshotBoxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(pal.text[0], pal.text[1], pal.text[2]);
  doc.text(`6-Month Clinical Assessment: ${insights.statusLabel}`, margin + 4, y + 6.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  const rangeStr =
    insights.minCycleLength > 0
      ? insights.minCycleLength === insights.maxCycleLength
        ? `${insights.minCycleLength}d`
        : `${insights.minCycleLength}-${insights.maxCycleLength}d (±${insights.cycleVariationDays}d)`
      : 'Pending';
  doc.text(
    `Range: ${rangeStr}   •   Confirmed Intervals: ${insights.confirmedIntervalsCount}   •   Severe Pain Days: ${severePainDays}   •   Heavy Flow Days: ${heavyFlowDays}   •   Spotting: ${spottingDays}   •   Avg Water: ${
      avgWaterGlasses > 0 ? `${avgWaterGlasses} glasses/d` : 'Not logged'
    }`,
    margin + 4,
    y + 11.8
  );

  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(guidanceLines.slice(0, 3), margin + 4, y + 16.6);

  y += snapshotBoxH + 6;

  // =========================================================================
  // 4. RECORDED MENSTRUAL PERIOD HISTORY (LAST 6 CYCLES)
  // =========================================================================
  ensureSpace(46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(59, 9, 68);
  doc.text('1. Recorded Menstrual Period History (Last 6 Logged Cycles)', margin, y);
  y += 3.5;

  doc.setFillColor(232, 93, 117);
  doc.rect(margin, y, contentWidth, 6.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.3);
  doc.text('Period Start Date', margin + 3, y + 4.7);
  doc.text('Period End Date', margin + 52, y + 4.7);
  doc.text('Bleeding Duration', margin + 102, y + 4.7);
  doc.text('Cycle Length (to next)', margin + 142, y + 4.7);
  y += 6.8;

  const recentPeriods = [...sortedPeriods].reverse().slice(0, 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  if (recentPeriods.length === 0) {
    doc.setFillColor(253, 251, 247);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.text('No menstrual periods recorded yet.', margin + 3, y + 4.8);
    y += 9;
  } else {
    recentPeriods.forEach((p, revIdx) => {
      const origIdx = sortedPeriods.length - 1 - revIdx;
      const hasEnd = Boolean(p.endDate && p.endDate >= p.startDate);
      const bleedDays = hasEnd ? `${diffDays(p.startDate, p.endDate!) + 1} days` : 'Ongoing';
      const cycleLen =
        origIdx + 1 < sortedPeriods.length
          ? `${diffDays(p.startDate, sortedPeriods[origIdx + 1].startDate)} days`
          : 'Current Cycle';

      doc.setFillColor(revIdx % 2 === 0 ? 253 : 248, revIdx % 2 === 0 ? 251 : 250, revIdx % 2 === 0 ? 247 : 252);
      doc.rect(margin, y, contentWidth, 6.5, 'F');

      doc.setFontSize(8.3);
      doc.text(formatHumanDate(p.startDate), margin + 3, y + 4.5);
      doc.text(hasEnd ? formatHumanDate(p.endDate) : 'Ongoing', margin + 52, y + 4.5);
      doc.text(bleedDays, margin + 102, y + 4.5);
      doc.text(cycleLen, margin + 142, y + 4.5);
      y += 6.5;
    });
    y += 4;
  }

  // Mini Vector Cycle Length Bar Chart (last 6 logged intervals)
  const intervalBars: Array<{ label: string; days: number; inRange: boolean }> = [];
  for (let i = 1; i < sortedPeriods.length; i++) {
    const gap = diffDays(sortedPeriods[i - 1].startDate, sortedPeriods[i].startDate);
    if (gap >= 10 && gap <= 65) {
      intervalBars.push({
        label: formatShortMonthDay(sortedPeriods[i - 1].startDate),
        days: gap,
        inRange: gap >= 21 && gap <= 35,
      });
    }
  }
  const visibleBars = intervalBars.slice(-6);
  if (visibleBars.length > 0) {
    const chartHeight = 8 + visibleBars.length * 6.2;
    ensureSpace(chartHeight + 8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(86, 57, 204);
    doc.text('Cycle Length Trend (Clinical reference: 21-35 days • Dashed line = 28d)', margin, y + 3);
    y += 5;

    const labelW = 24;
    const barAreaX = margin + labelW;
    const barAreaW = contentWidth - labelW - 18;
    const maxScaleDays = Math.max(40, ...visibleBars.map((b) => b.days + 4));

    // 28-day guideline
    const guideX = barAreaX + (28 / maxScaleDays) * barAreaW;
    doc.setDrawColor(124, 92, 250);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.line(guideX, y, guideX, y + visibleBars.length * 6);
    doc.setLineDashPattern([], 0);

    visibleBars.forEach((bar) => {
      const bw = Math.max(3, (bar.days / maxScaleDays) * barAreaW);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(71, 85, 105);
      doc.text(bar.label, margin, y + 3.9);

      doc.setFillColor(241, 245, 249);
      doc.roundedRect(barAreaX, y + 0.8, barAreaW, 3.8, 1, 1, 'F');

      if (bar.inRange) {
        doc.setFillColor(124, 92, 250);
      } else {
        doc.setFillColor(225, 29, 72);
      }
      doc.roundedRect(barAreaX, y + 0.8, bw, 3.8, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(bar.inRange ? 46 : 159, bar.inRange ? 27 : 18, bar.inRange ? 122 : 57);
      doc.text(`${bar.days}d`, barAreaX + barAreaW + 2.5, y + 3.9);
      y += 6;
    });

    y += 4;
  }

  // =========================================================================
  // 5. STAGE-BY-STAGE SYMPTOM & MOOD CORRELATION SUMMARY
  // =========================================================================
  ensureSpace(44);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(59, 9, 68);
  doc.text('2. Symptom & Mood Frequency by Cycle Phase', margin, y);
  y += 3.5;

  doc.setFillColor(86, 57, 204);
  doc.rect(margin, y, contentWidth, 6.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.3);
  doc.text('Cycle Phase', margin + 3, y + 4.7);
  doc.text('Days Logged', margin + 40, y + 4.7);
  doc.text('Top Logged Moods', margin + 66, y + 4.7);
  doc.text('Top Physical Symptoms', margin + 122, y + 4.7);
  y += 6.8;

  const stageStats: Record<
    StageKey,
    { days: number; moods: Record<string, number>; symptoms: Record<string, number> }
  > = {
    MENSTRUATION: { days: 0, moods: {}, symptoms: {} },
    FOLLICULAR: { days: 0, moods: {}, symptoms: {} },
    OVULATION: { days: 0, moods: {}, symptoms: {} },
    LUTEAL: { days: 0, moods: {}, symptoms: {} },
  };

  Object.entries(userData.dailyLogs || {}).forEach(([dateStr, entry]) => {
    if (!entry) return;
    const hasMood = Boolean(entry.mood);
    const syms = Array.isArray(entry.symptoms) ? entry.symptoms : [];
    if (!hasMood && syms.length === 0) return;

    const stKey = resolveStageKey(userData, dateStr, entry.stageAtLog);
    stageStats[stKey].days += 1;
    if (entry.mood) {
      stageStats[stKey].moods[entry.mood] = (stageStats[stKey].moods[entry.mood] || 0) + 1;
    }
    syms.forEach((s) => {
      stageStats[stKey].symptoms[s] = (stageStats[stKey].symptoms[s] || 0) + 1;
    });
  });

  PHASE_ORDER_KEYS.forEach((stKey, idx) => {
    const stData = stageStats[stKey];
    const stName = PHASE_ADVISOR_DATA[stKey].shortName;
    const rgb = PHASE_COLOR_TOKENS[stKey].pdfRgb;
    const topMoodsStr =
      Object.entries(stData.moods)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([m, c]) => `${m} (${c}x)`)
        .join(', ') || 'None logged';

    const topSymsStr =
      Object.entries(stData.symptoms)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([s, c]) => `${s} (${c}x)`)
        .join(', ') || 'Symptom-free';

    doc.setFillColor(idx % 2 === 0 ? 246 : 255, idx % 2 === 0 ? 243 : 255, 255);
    doc.rect(margin, y, contentWidth, 7.2, 'F');

    // Unified 4-phase color swatch dot
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.circle(margin + 4.8, y + 3.6, 1.5, 'F');

    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(stName, margin + 8.2, y + 4.7);
    doc.setFont('helvetica', 'normal');
    doc.text(`${stData.days}d`, margin + 40, y + 4.7);
    doc.text(doc.splitTextToSize(topMoodsStr, 53)[0] || topMoodsStr, margin + 66, y + 4.7);
    doc.text(doc.splitTextToSize(topSymsStr, 56)[0] || topSymsStr, margin + 122, y + 4.7);
    y += 7.2;
  });

  y += 5;

  // =========================================================================
  // 6. EMERGENCY CONTRACEPTION & SIDRATU SKINCARE LOGS
  // =========================================================================
  const pills = userData.emergencyPills || [];
  const pillSummary =
    pills.length === 0
      ? 'None recorded.'
      : pills
          .slice(0, 6)
          .map((p) =>
            new Date(p.timestamp).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })
          )
          .join('  |  ');
  const pillLines = doc.splitTextToSize(pillSummary, contentWidth - 6);
  const pillBoxH = Math.max(15, 9 + Math.min(3, pillLines.length) * 4.4);

  const recentTherapies = (userData.therapyLogs || []).slice(0, 4);
  const therapySummary =
    recentTherapies.length === 0
      ? 'No clinic skincare sessions logged yet.'
      : recentTherapies
          .map((t) => `${t.sessionDate}: ${t.treatmentType} (${t.stageAtSession || 'Logged'})`)
          .join('  •  ');
  const therapyLines = doc.splitTextToSize(therapySummary, contentWidth - 6);
  const therapyBoxH = Math.max(16, 9.5 + Math.min(3, therapyLines.length) * 4.4);

  ensureSpace(pillBoxH + therapyBoxH + 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(59, 9, 68);
  doc.text('3. Emergency Contraception & Skincare Therapy History', margin, y);
  y += 4;

  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(254, 205, 211);
  doc.roundedRect(margin, y, contentWidth, pillBoxH, 2, 2, 'FD');
  doc.setFontSize(8.6);
  doc.setTextColor(136, 19, 55);
  doc.text('Emergency Contraception (e.g., Postinor-2 / Plan B) Timestamps:', margin + 3, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text(pillLines.slice(0, 3), margin + 3, y + 10.5);
  y += pillBoxH + 4;

  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, y, contentWidth, therapyBoxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(22, 101, 52);
  doc.text(
    `Sidratu Skincare Goal: ${userData.skincareGoal || 'General Hormonal Skin Balance'}`,
    margin + 3,
    y + 5.5
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text(therapyLines.slice(0, 3), margin + 3, y + 11);
  y += therapyBoxH + 6;

  // =========================================================================
  // 7. PHYSICIAN / CLINICIAN NOTES SECTION
  // =========================================================================
  ensureSpace(36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(59, 9, 68);
  doc.text('4. Healthcare Provider / Clinician Notes & Recommendations', margin, y);
  y += 3;

  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 26, 2, 2, 'S');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin + 4, y + 8.5, margin + contentWidth - 4, y + 8.5);
  doc.line(margin + 4, y + 16.5, margin + contentWidth - 4, y + 16.5);
  doc.line(margin + 4, y + 24, margin + contentWidth - 4, y + 24);

  // Page Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `BloomCampus Health Summary • Confidential Patient Document • Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  const safeName = (userData.name || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `BloomCampus_Clinic_Summary_${safeName}_${formatDateISO(new Date())}.pdf`;
  doc.save(fileName);
  return fileName;
}
