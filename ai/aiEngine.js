// ==========================================================================
// SIANTRI - AI Engine (Dynamic Wait-Time, Smart Routing, Insights & Assistant)
// Built-in statistical/discrete-event engine + optional Gemini API enhancement
// ==========================================================================

function getLocalDateString(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getGeminiApiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return key && !key.includes('your-gemini-api-key') ? key : '';
}

async function callGemini(prompt, systemInstruction = '') {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 350
    }
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? text.trim() : null;
  } catch (e) {
    return null;
  }
}

/**
 * Compute EWMA actual service duration for a service using historical completed tickets.
 */
function computeEffectiveDuration(data, service) {
  const baseAvg = Math.max(1, Number(service?.avgDuration) || 10);
  const completed = (data.tickets || [])
    .filter(t => t.serviceId === service.id && t.status === 'completed' && t.callTime && t.completeTime)
    .map(t => ({
      time: new Date(t.completeTime).getTime(),
      dur: (new Date(t.completeTime) - new Date(t.callTime)) / 60000
    }))
    .filter(x => x.dur >= 0.5 && x.dur <= 120)
    .sort((a, b) => a.time - b.time);

  if (completed.length === 0) {
    return {
      effectiveAvg: baseAvg,
      ewmaAvg: baseAvg,
      sampleCount: 0,
      confidence: 'awal'
    };
  }

  const alpha = 0.35;
  let ewma = completed[0].dur;
  for (let i = 1; i < completed.length; i++) {
    ewma = alpha * completed[i].dur + (1 - alpha) * ewma;
  }

  // Blend EWMA with configured standard duration as sample size grows
  const weight = Math.min(0.85, completed.length / 10);
  const effectiveAvg = Math.max(1, weight * ewma + (1 - weight) * baseAvg);
  const confidence = completed.length >= 8 ? 'tinggi' : completed.length >= 3 ? 'sedang' : 'awal';

  return {
    effectiveAvg: Number(effectiveAvg.toFixed(1)),
    ewmaAvg: Number(ewma.toFixed(1)),
    sampleCount: completed.length,
    confidence
  };
}

/**
 * Dynamic Wait-Time Prediction using parallel active counters, remaining current service
 * time, and EWMA historical throughput.
 */
function predictServiceWait(data, serviceId, options = {}) {
  const today = options.today || getLocalDateString();
  const service = (data.services || []).find(s => s.id === serviceId);
  if (!service) return null;

  const { effectiveAvg, ewmaAvg, sampleCount, confidence } = computeEffectiveDuration(data, service);
  const activeCounters = (data.counters || []).filter(
    c => c.status === 'active' && Array.isArray(c.serviceIds) && c.serviceIds.includes(serviceId)
  );

  const todayTickets = (data.tickets || []).filter(t => t.date === today && t.serviceId === serviceId);
  const waitingTickets = todayTickets
    .filter(t => t.status === 'waiting')
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  let waitingAhead = typeof options.waitingAhead === 'number' ? options.waitingAhead : waitingTickets.length;

  // Estimate remaining service time on currently active counters handling this service
  const nowMs = Date.now();
  const capacity = Math.max(activeCounters.length, 1);
  const counterFreeAt = [];

  if (activeCounters.length === 0) {
    counterFreeAt.push(effectiveAvg * 0.5);
  } else {
    for (const cnt of activeCounters) {
      if (!cnt.currentTicketId) {
        counterFreeAt.push(0);
      } else {
        const curTkt = (data.tickets || []).find(t => t.id === cnt.currentTicketId);
        if (curTkt && curTkt.callTime) {
          const elapsedMin = Math.max(0, (nowMs - new Date(curTkt.callTime).getTime()) / 60000);
          const curSvc = (data.services || []).find(s => s.id === curTkt.serviceId);
          const curDur = curSvc ? Number(curSvc.avgDuration) || effectiveAvg : effectiveAvg;
          const remaining = Math.max(1, curDur - elapsedMin);
          counterFreeAt.push(remaining);
        } else {
          counterFreeAt.push(effectiveAvg * 0.5);
        }
      }
    }
  }

  // Simulate greedy earliest-counter assignment for waitingAhead tickets ahead of target
  const simSlots = [...counterFreeAt];
  for (let i = 0; i < waitingAhead; i++) {
    simSlots.sort((a, b) => a - b);
    simSlots[0] += effectiveAvg;
  }
  simSlots.sort((a, b) => a - b);

  // Target ticket gets served as soon as the earliest counter finishes waitingAhead
  let estimatedWait = Math.round(simSlots[0]);
  if (activeCounters.length === 0 && waitingAhead === 0) {
    estimatedWait = Math.round(effectiveAvg);
  }

  // Spread for range based on sample confidence
  const spreadRatio = confidence === 'tinggi' ? 0.15 : confidence === 'sedang' ? 0.25 : 0.35;
  const minMinutes = Math.max(0, Math.floor(estimatedWait * (1 - spreadRatio)));
  const maxMinutes = Math.max(estimatedWait, Math.ceil(estimatedWait * (1 + spreadRatio)) + (estimatedWait > 0 ? 1 : 0));

  return {
    serviceId: service.id,
    serviceCode: service.code,
    serviceName: service.name,
    waitingCount: waitingTickets.length,
    waitingAhead,
    activeCountersCount: activeCounters.length,
    noActiveCounter: activeCounters.length === 0,
    configuredAvgMinutes: Number(service.avgDuration) || 10,
    effectiveAvgMinutes: effectiveAvg,
    ewmaMinutes: ewmaAvg,
    sampleCount,
    confidence,
    estimatedWaitMinutes: estimatedWait,
    rangeMinutes: { min: minMinutes, max: maxMinutes },
    capacity
  };
}

function getAllWaitPredictions(data, today = getLocalDateString()) {
  const activeServices = (data.services || []).filter(s => s.active !== false);
  const predictions = activeServices.map(s => predictServiceWait(data, s.id, { today }));
  return {
    generatedAt: new Date().toISOString(),
    services: predictions
  };
}

/**
 * Smart Queue Routing & Automatic Counter Allocation Recommendations
 */
function analyzeSmartRouting(data, today = getLocalDateString()) {
  const services = (data.services || []).filter(s => s.active !== false);
  const counters = data.counters || [];
  const todayWaiting = (data.tickets || []).filter(t => t.date === today && t.status === 'waiting');

  const serviceLoads = services.map(srv => {
    const pred = predictServiceWait(data, srv.id, { today });
    const assignedActive = counters.filter(c => c.status === 'active' && c.serviceIds.includes(srv.id)).length;
    const assignedTotal = counters.filter(c => c.serviceIds.includes(srv.id)).length;
    const pressure = (pred.waitingCount * pred.effectiveAvgMinutes) / Math.max(assignedActive, 0.5);
    return {
      ...pred,
      assignedActive,
      assignedTotal,
      pressure: Number(pressure.toFixed(1))
    };
  }).sort((a, b) => b.pressure - a.pressure);

  const counterLoads = counters.map(cnt => {
    const ownWaiting = todayWaiting.filter(t => cnt.serviceIds.includes(t.serviceId)).length;
    const isIdle = cnt.status === 'active' && !cnt.currentTicketId && ownWaiting === 0;
    const isUnderutilized = cnt.status === 'active' && ownWaiting <= 1;
    return {
      counterId: cnt.id,
      counterName: cnt.name,
      status: cnt.status,
      isBusy: Boolean(cnt.currentTicketId),
      serviceIds: cnt.serviceIds || [],
      ownWaiting,
      isIdle,
      isUnderutilized
    };
  });

  const recommendations = [];

  for (const srv of serviceLoads) {
    if (srv.waitingCount === 0 && !srv.noActiveCounter) continue;

    // Case 1: Service has waiting tickets but zero active counters
    if (srv.noActiveCounter && srv.waitingCount > 0) {
      const inactiveAssigned = counters.find(c => c.status !== 'active' && c.serviceIds.includes(srv.id));
      if (inactiveAssigned) {
        recommendations.push({
          id: `rec-act-${inactiveAssigned.id}-${srv.serviceId}`,
          actionType: 'activate_counter',
          priority: 'tinggi',
          counterId: inactiveAssigned.id,
          counterName: inactiveAssigned.name,
          serviceId: srv.serviceId,
          serviceCode: srv.serviceCode,
          serviceName: srv.serviceName,
          title: `Aktifkan ${inactiveAssigned.name} untuk layanan ${srv.serviceCode}`,
          reason: `${srv.waitingCount} antrean menunggu tanpa loket aktif`,
          impact: 'Membuka kapasitas layanan yang sedang kosong'
        });
      }
    }

    // Case 2: Bottleneck (waiting >= 3 or est wait >= 15 min) and idle/underutilized counter exists
    const isCongested = srv.waitingCount >= 3 || srv.estimatedWaitMinutes >= 15 || (srv.noActiveCounter && srv.waitingCount >= 1);
    if (!isCongested) continue;

    const candidateCounter = counterLoads
      .filter(c => c.status === 'active' && !c.serviceIds.includes(srv.serviceId))
      .sort((a, b) => (a.isIdle === b.isIdle ? a.ownWaiting - b.ownWaiting : a.isIdle ? -1 : 1))[0];

    if (candidateCounter && (candidateCounter.isIdle || candidateCounter.ownWaiting <= 1)) {
      const newCap = Math.max(srv.assignedActive + 1, 1);
      const projectedWait = Math.round((srv.waitingCount * srv.effectiveAvgMinutes) / newCap);
      const saved = Math.max(1, srv.estimatedWaitMinutes - projectedWait);
      recommendations.push({
        id: `rec-add-${candidateCounter.counterId}-${srv.serviceId}`,
        actionType: 'assign_service',
        priority: srv.waitingCount >= 4 || srv.noActiveCounter ? 'tinggi' : 'sedang',
        counterId: candidateCounter.counterId,
        counterName: candidateCounter.counterName,
        serviceId: srv.serviceId,
        serviceCode: srv.serviceCode,
        serviceName: srv.serviceName,
        title: `Bantu layanan ${srv.serviceCode} di ${candidateCounter.counterName}`,
        reason: `${srv.waitingCount} antrean (${srv.estimatedWaitMinutes} mnt) sementara ${candidateCounter.counterName} ${candidateCounter.isIdle ? 'sedang kosong' : `hanya memiliki ${candidateCounter.ownWaiting} antrean`}`,
        impact: `Estimasi waktu tunggu turun sekitar ${saved} mnt`
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    autoSmartRouting: Boolean(data.settings?.autoSmartRouting),
    serviceLoads,
    counterLoads,
    recommendations
  };
}

/**
 * Used when autoSmartRouting is enabled and a counter's primary services have 0 waiting tickets.
 */
function findBestOverflowTicket(data, counter, today = getLocalDateString()) {
  const waiting = (data.tickets || []).filter(t => t.date === today && t.status === 'waiting');
  if (waiting.length === 0) return null;

  const routing = analyzeSmartRouting(data, today);
  const busiest = routing.serviceLoads.find(s => s.waitingCount > 0);
  if (!busiest) return null;

  const candidate = waiting
    .filter(t => t.serviceId === busiest.serviceId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];

  return candidate ? { ticket: candidate, serviceLoad: busiest } : null;
}

/**
 * Operational Pattern Analysis & Automatic Business Insights
 */
function analyzeOperationalInsights(data, startDate = '', endDate = '') {
  let tickets = [...(data.tickets || [])];
  if (startDate && endDate) {
    tickets = tickets.filter(t => t.date >= startDate && t.date <= endDate);
  } else if (startDate) {
    tickets = tickets.filter(t => t.date === startDate);
  }

  const total = tickets.length;
  const completed = tickets.filter(t => t.status === 'completed');
  const skipped = tickets.filter(t => t.status === 'skipped');
  const cancelled = tickets.filter(t => t.status === 'cancelled');

  // Wait durations & SLA (<= 15 min wait)
  const SLA_TARGET_MIN = 15;
  const waitDurations = [];
  const serviceDurations = [];

  for (const t of completed) {
    if (t.createdAt && t.callTime) {
      const w = (new Date(t.callTime) - new Date(t.createdAt)) / 60000;
      if (w >= 0 && w < 300) waitDurations.push(w);
    }
    if (t.callTime && t.completeTime) {
      const s = (new Date(t.completeTime) - new Date(t.callTime)) / 60000;
      if (s >= 0 && s < 300) serviceDurations.push(s);
    }
  }

  const avgWait = waitDurations.length
    ? Number((waitDurations.reduce((a, b) => a + b, 0) / waitDurations.length).toFixed(1))
    : 0;
  const withinSlaCount = waitDurations.filter(w => w <= SLA_TARGET_MIN).length;
  const slaCompliancePct = waitDurations.length
    ? Math.round((withinSlaCount / waitDurations.length) * 100)
    : 100;

  const abandonmentRatePct = total > 0
    ? Math.round(((skipped.length + cancelled.length) / total) * 100)
    : 0;

  // Hourly pattern
  const hourBuckets = {};
  for (const t of tickets) {
    if (!t.createdAt) continue;
    const hr = new Date(t.createdAt).getHours();
    const key = `${String(hr).padStart(2, '0')}:00`;
    hourBuckets[key] = (hourBuckets[key] || 0) + 1;
  }
  const hourEntries = Object.entries(hourBuckets).sort((a, b) => b[1] - a[1]);
  const peakHour = hourEntries[0] ? { hour: hourEntries[0][0], count: hourEntries[0][1] } : null;

  // Service efficiency vs benchmark
  const serviceAnomalies = (data.services || []).map(srv => {
    const srvDone = completed.filter(t => t.serviceId === srv.id && t.callTime && t.completeTime);
    const durs = srvDone
      .map(t => (new Date(t.completeTime) - new Date(t.callTime)) / 60000)
      .filter(x => x >= 0.5 && x < 180);
    const actualAvg = durs.length ? Number((durs.reduce((a, b) => a + b, 0) / durs.length).toFixed(1)) : srv.avgDuration;
    const ratio = actualAvg / Math.max(srv.avgDuration, 1);
    return {
      serviceId: srv.id,
      serviceCode: srv.code,
      serviceName: srv.name,
      targetMinutes: srv.avgDuration,
      actualMinutes: actualAvg,
      sampleCount: durs.length,
      variancePct: Math.round((ratio - 1) * 100)
    };
  });

  // Counter speed ranking
  const counterStats = (data.counters || []).map(cnt => {
    const cntDone = completed.filter(t => t.counterId === cnt.id && t.callTime && t.completeTime);
    const durs = cntDone
      .map(t => (new Date(t.completeTime) - new Date(t.callTime)) / 60000)
      .filter(x => x >= 0.5 && x < 180);
    const avgDur = durs.length ? Number((durs.reduce((a, b) => a + b, 0) / durs.length).toFixed(1)) : null;
    return {
      counterId: cnt.id,
      counterName: cnt.name,
      servedCount: cntDone.length,
      avgMinutes: avgDur
    };
  }).filter(c => c.servedCount > 0);

  const fastestCounter = [...counterStats].sort((a, b) => (a.avgMinutes ?? 999) - (b.avgMinutes ?? 999))[0] || null;
  const slowestCounter = [...counterStats].sort((a, b) => (b.avgMinutes ?? 0) - (a.avgMinutes ?? 0))[0] || null;

  // Composite operational score (0-100)
  const healthScore = Math.max(
    0,
    Math.min(100, Math.round(slaCompliancePct * 0.65 + (100 - abandonmentRatePct) * 0.35))
  );

  const insights = [];

  if (peakHour && total > 0) {
    const share = Math.round((peakHour.count / total) * 100);
    insights.push({
      type: share >= 35 ? 'warning' : 'info',
      title: `Jam sibuk terdeteksi pukul ${peakHour.hour}`,
      detail: `${peakHour.count} dari ${total} tiket (${share}%) masuk pada jam ini`,
      recommendation: share >= 35
        ? `Siapkan seluruh loket aktif 10 menit sebelum pukul ${peakHour.hour} untuk mencegah penumpukan`
        : 'Distribusi kedatangan per jam cukup merata'
    });
  }

  const slowService = serviceAnomalies.find(s => s.sampleCount >= 2 && s.variancePct >= 25);
  if (slowService) {
    insights.push({
      type: 'warning',
      title: `Durasi ${slowService.serviceName} melebihi target`,
      detail: `Rata-rata aktual ${slowService.actualMinutes} mnt vs target ${slowService.targetMinutes} mnt (+${slowService.variancePct}%)`,
      recommendation: `Sesuaikan estimasi standar layanan ${slowService.serviceCode} menjadi ${Math.round(slowService.actualMinutes)} mnt atau tambah dukungan loket`
    });
  }

  if (abandonmentRatePct >= 15) {
    insights.push({
      type: 'warning',
      title: `Tingkat tiket dilewati atau batal ${abandonmentRatePct}%`,
      detail: `${skipped.length} dilewati dan ${cancelled.length} dibatalkan dari ${total} total tiket`,
      recommendation: 'Aktifkan panggilan ulang sebelum melewati tiket dan sarankan pelanggan memantau lewat QR mobile'
    });
  } else if (total > 0) {
    insights.push({
      type: 'positive',
      title: `Kepatuhan SLA tunggu ${slaCompliancePct}%`,
      detail: `Rata-rata tunggu ${avgWait} menit (target di bawah ${SLA_TARGET_MIN} menit) dengan tingkat batal/lewat ${abandonmentRatePct}%`,
      recommendation: 'Pertahankan alokasi loket saat ini dan pantau jam sibuk secara berkala'
    });
  }

  if (fastestCounter && slowestCounter && fastestCounter.counterId !== slowestCounter.counterId && slowestCounter.avgMinutes > fastestCounter.avgMinutes * 1.4) {
    insights.push({
      type: 'info',
      title: `Selisih kecepatan antar loket`,
      detail: `${fastestCounter.counterName} rata-rata ${fastestCounter.avgMinutes} mnt vs ${slowestCounter.counterName} ${slowestCounter.avgMinutes} mnt`,
      recommendation: `Evaluasi kompleksitas berkas pada ${slowestCounter.counterName} atau distribusikan layanan secara merata`
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    hasGeminiKey: Boolean(getGeminiApiKey()),
    metrics: {
      totalTickets: total,
      completedCount: completed.length,
      avgWaitMinutes: avgWait,
      slaTargetMinutes: SLA_TARGET_MIN,
      slaCompliancePct,
      abandonmentRatePct,
      healthScore,
      peakHour
    },
    serviceAnomalies,
    insights
  };
}

async function generateExecutiveSummary(insightsReport) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const prompt = `Ringkas kondisi operasional antrean berikut dalam 2 kalimat bahasa Indonesia yang padat, faktual, dan langsung dapat ditindaklanjuti (tanpa tanda seru, tanpa emoji):\n${JSON.stringify(insightsReport.metrics)}\nInsight terdeteksi:\n${JSON.stringify(insightsReport.insights)}`;
  return await callGemini(prompt, 'Anda adalah analis operasional layanan publik yang ringkas dan akurat.');
}

/**
 * Customer Virtual Assistant (Grounding on Live DB + Optional Gemini API)
 */
async function runVirtualAssistant(data, today = getLocalDateString(), { message = '', ticketCode = '', serviceId = '' } = {}) {
  const query = String(message || '').trim();
  const qLower = query.toLowerCase();
  const waitOverview = getAllWaitPredictions(data, today);

  // Extract ticket code from message if present (e.g. A-004, B002)
  const codeMatch = query.match(/\b([a-zA-Z]{1,2})[- ]?(\d{1,3})\b/);
  let resolvedTicketCode = ticketCode ? String(ticketCode).toUpperCase().trim() : '';
  if (!resolvedTicketCode && codeMatch) {
    resolvedTicketCode = `${codeMatch[1].toUpperCase()}-${String(codeMatch[2]).padStart(3, '0')}`;
  }

  let trackedTicket = null;
  if (resolvedTicketCode) {
    const rev = [...(data.tickets || [])].reverse();
    trackedTicket = rev.find(t => t.date === today && t.ticketCode.toUpperCase() === resolvedTicketCode)
      || rev.find(t => t.ticketCode.toUpperCase() === resolvedTicketCode)
      || null;
  }

  let trackedInfo = null;
  if (trackedTicket) {
    const waitingAhead = trackedTicket.status === 'waiting'
      ? (data.tickets || []).filter(
          t => t.date === trackedTicket.date &&
               t.serviceId === trackedTicket.serviceId &&
               t.status === 'waiting' &&
               new Date(t.createdAt) < new Date(trackedTicket.createdAt)
        ).length
      : 0;
    const pred = predictServiceWait(data, trackedTicket.serviceId, { today: trackedTicket.date, waitingAhead });
    trackedInfo = {
      ticketCode: trackedTicket.ticketCode,
      status: trackedTicket.status,
      serviceName: trackedTicket.serviceName,
      counterName: trackedTicket.counterName,
      waitingAhead,
      estimatedWaitMinutes: trackedTicket.status === 'waiting' ? (pred?.estimatedWaitMinutes ?? 0) : 0,
      rangeMinutes: pred?.rangeMinutes || null
    };
  }

  // Match service by keywords
  const keywordMap = [
    { match: ['ktp', 'kk', 'kartu keluarga', 'akta', 'pindah', 'kependudukan', 'dukcapil', 'domisili'], code: 'A' },
    { match: ['pajak', 'pbb', 'bphtb', 'pkb', 'retribusi', 'bayar', 'tagihan'], code: 'B' },
    { match: ['izin', 'nib', 'oss', 'imb', 'pbg', 'reklame', 'usaha', 'lingkungan'], code: 'C' },
    { match: ['cs', 'customer', 'aduan', 'komplain', 'keluhan', 'informasi', 'konsultasi', 'tanya'], code: 'D' }
  ];

  let matchedService = null;
  if (serviceId) {
    matchedService = waitOverview.services.find(s => s.serviceId === serviceId) || null;
  }
  if (!matchedService) {
    for (const s of waitOverview.services) {
      if (qLower.includes(s.serviceName.toLowerCase()) || qLower.includes(`layanan ${s.serviceCode.toLowerCase()}`)) {
        matchedService = s;
        break;
      }
    }
  }
  if (!matchedService) {
    for (const entry of keywordMap) {
      if (entry.match.some(kw => qLower.includes(kw))) {
        matchedService = waitOverview.services.find(s => s.serviceCode === entry.code) || null;
        if (matchedService) break;
      }
    }
  }

  const fastestService = [...waitOverview.services].sort((a, b) => a.estimatedWaitMinutes - b.estimatedWaitMinutes)[0] || null;
  const quickActions = [];
  if (matchedService) {
    quickActions.push({ type: 'take_ticket', serviceId: matchedService.serviceId, label: `Ambil tiket ${matchedService.serviceCode}` });
  }
  if (trackedInfo) {
    quickActions.push({ type: 'track_ticket', ticketCode: trackedInfo.ticketCode, label: `Lihat tiket ${trackedInfo.ticketCode}` });
  }

  // Try Gemini API first when configured
  if (getGeminiApiKey() && query) {
    const contextPayload = {
      instansi: data.settings?.institutionName,
      alamat: data.settings?.institutionAddress,
      informasi: data.settings?.runningText,
      layananAktif: waitOverview.services.map(s => ({
        kode: s.serviceCode,
        nama: s.serviceName,
        menunggu: s.waitingCount,
        estimasiMenit: s.estimatedWaitMinutes,
        rentangMenit: s.rangeMinutes,
        loketAktif: s.activeCountersCount
      })),
      tiketDilacak: trackedInfo
    };

    const geminiReply = await callGemini(
      `Pertanyaan pelanggan: "${query}"\n\nData live SIANTRI:\n${JSON.stringify(contextPayload)}`,
      'Anda adalah Asisten Virtual SIANTRI. Jawab singkat (maksimal 3 kalimat) dalam bahasa Indonesia yang sopan, tenang, tanpa tanda seru dan tanpa emoji. Gunakan hanya angka dan fakta dari data live yang diberikan.'
    );
    if (geminiReply) {
      return {
        reply: geminiReply,
        source: 'gemini',
        suggestedServiceId: matchedService?.serviceId || null,
        suggestedTicketCode: trackedInfo?.ticketCode || null,
        quickActions
      };
    }
  }

  // Deterministic Indonesian NLU fallback
  let reply = '';
  if (!query) {
    reply = 'Tanyakan estimasi waktu tunggu, status kode tiket Anda, atau layanan yang sesuai dengan keperluan Anda.';
  } else if (trackedInfo && (qLower.includes('tiket') || qLower.includes('posisi') || qLower.includes('status') || qLower.includes('antrean saya') || qLower.includes('kapan') || codeMatch)) {
    if (trackedInfo.status === 'calling') {
      reply = `Tiket ${trackedInfo.ticketCode} (${trackedInfo.serviceName}) sedang dipanggil di ${trackedInfo.counterName || 'loket pelayanan'}. Silakan segera menuju loket.`;
    } else if (trackedInfo.status === 'waiting') {
      reply = `Tiket ${trackedInfo.ticketCode} berada di posisi ${trackedInfo.waitingAhead + 1} dengan ${trackedInfo.waitingAhead} orang di depan Anda. Estimasi tunggu sekitar ${trackedInfo.estimatedWaitMinutes} menit (${trackedInfo.rangeMinutes.min}-${trackedInfo.rangeMinutes.max} menit).`;
    } else if (trackedInfo.status === 'completed') {
      reply = `Tiket ${trackedInfo.ticketCode} sudah selesai dilayani.`;
    } else {
      reply = `Tiket ${trackedInfo.ticketCode} saat ini berstatus ${trackedInfo.status}.`;
    }
  } else if (qLower.includes('cepat') || qLower.includes('sepi') || qLower.includes('kosong') || qLower.includes('antrean') && qLower.includes('mana')) {
    if (fastestService) {
      reply = `Saat ini layanan tercepat adalah ${fastestService.serviceName} (Kode ${fastestService.serviceCode}) dengan ${fastestService.waitingCount} antrean menunggu dan estimasi tunggu sekitar ${fastestService.estimatedWaitMinutes} menit.`;
    } else {
      reply = 'Belum ada layanan aktif yang tersedia saat ini.';
    }
  } else if (matchedService) {
    reply = `Untuk keperluan tersebut, silakan pilih ${matchedService.serviceName} (Kode ${matchedService.serviceCode}). Saat ini ada ${matchedService.waitingCount} antrean menunggu dengan estimasi sekitar ${matchedService.estimatedWaitMinutes} menit pada ${matchedService.activeCountersCount} loket aktif.`;
  } else if (qLower.includes('jam') || qLower.includes('buka') || qLower.includes('tutup') || qLower.includes('alamat') || qLower.includes('lokasi')) {
    reply = `${data.settings?.institutionName || 'Kantor Pelayanan'} beralamat di ${data.settings?.institutionAddress || '-'}. ${data.settings?.runningText || ''}`.trim();
  } else if (qLower.includes('batal') || qLower.includes('cancel')) {
    reply = 'Untuk membatalkan antrean, buka menu Cek Status HP atau tab Tiket Saya, masukkan kode tiket Anda, lalu tekan tombol Batalkan nomor antrean.';
  } else {
    const summary = waitOverview.services
      .map(s => `${s.serviceCode} (${s.waitingCount} menunggu, ~${s.estimatedWaitMinutes} mnt)`)
      .join(', ');
    reply = `Kondisi antrean saat ini: ${summary}. Sebutkan kode tiket (misal A-005) atau jenis urusan Anda agar saya bantu lebih spesifik.`;
  }

  return {
    reply,
    source: 'local-ai',
    suggestedServiceId: matchedService?.serviceId || null,
    suggestedTicketCode: trackedInfo?.ticketCode || null,
    quickActions
  };
}

module.exports = {
  getGeminiApiKey,
  predictServiceWait,
  getAllWaitPredictions,
  analyzeSmartRouting,
  findBestOverflowTicket,
  analyzeOperationalInsights,
  generateExecutiveSummary,
  runVirtualAssistant
};
