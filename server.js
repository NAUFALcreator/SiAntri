const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const QRCode = require('qrcode');
const db = require('./database/db');
const supabaseClient = require('./database/supabaseClient');
const aiEngine = require('./ai/aiEngine');

function updateEnvFile(updates) {
  const envPath = path.join(__dirname, '.env');
  const map = new Map();
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        map.set(trimmed.slice(0, eqIdx).trim(), trimmed.slice(eqIdx + 1));
      }
    }
  }
  if (!map.has('PORT')) map.set('PORT', String(PORT));
  for (const [k, v] of Object.entries(updates)) {
    if (v === null || v === undefined || v === '') {
      map.delete(k);
    } else {
      map.set(k, String(v).trim());
    }
  }
  const content = Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
  fs.writeFileSync(envPath, content, 'utf8');
}

const IS_VERCEL = !!process.env.VERCEL;

const app = express();
const server = http.createServer(app);
// Di Vercel (serverless) WebSocket tidak didukung -> client memakai polling.
const io = IS_VERCEL ? null : new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Serverless: setiap invocation bisa berjalan di instance berbeda, jadi
// muat ulang data dari Supabase sebelum menangani request API dan tunggu
// semua penulisan ke Supabase selesai sebelum mengirim respons.
if (IS_VERCEL) {
  app.use('/api', async (req, res, next) => {
    try {
      await db.syncSupabase();
    } catch (e) {
      console.warn('[SIANTRI] sync gagal:', e.message);
    }
    let flushed = false;
    const flushThen = (orig) => function (...args) {
      if (flushed) return orig.apply(this, args);
      flushed = true;
      db.flushPending().then(() => orig.apply(this, args), () => orig.apply(this, args));
      return this;
    };
    res.json = flushThen(res.json);
    res.send = flushThen(res.send);
    next();
  });
}

// Socket.IO Connection Handler
if (io) io.on('connection', (socket) => {
  console.log(`[SIANTRI Socket] Client connected: ${socket.id}`);

  // Send initial monitor state on connection
  socket.emit('monitor_state', db.getMonitorState());

  socket.on('disconnect', () => {
    // client disconnected
  });
});

// Broadcast helper for real-time updates
function broadcastUpdate(eventType, payload) {
  if (!io) return;
  io.emit(eventType, payload);
  io.emit('monitor_state', db.getMonitorState());
}

// Check daily reset on interval (every 30 seconds) - hanya server persisten
if (!IS_VERCEL) setInterval(() => {
  try {
    const settings = db.getSettings();
    const resetTime = settings.dailyResetTime || '00:00';
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const today = db.getTodayDate();

    if (currentHHMM === resetTime && settings.lastResetDate !== today) {
      console.log(`[SIANTRI Cron] Triggering scheduled daily reset at ${currentHHMM} for ${today}`);
      db.resetDailyQueues(today);
      broadcastUpdate('daily_reset', { date: today });
    }
  } catch (err) {
    console.error("Error in daily reset check:", err);
  }
}, 30000);

// --- REST API ROUTES ---

// 1. Settings
app.get('/api/settings', (req, res) => {
  res.json(db.getSettings());
});

app.put('/api/settings', (req, res) => {
  const updated = db.updateSettings(req.body);
  broadcastUpdate('settings_updated', updated);
  res.json(updated);
});

// Supabase Integration Routes
app.get('/api/supabase/status', (req, res) => {
  res.json(db.getSupabaseStatus());
});

app.post('/api/supabase/test', async (req, res) => {
  const result = await db.testSupabase();
  res.json(result);
});

app.post('/api/supabase/config', async (req, res) => {
  try {
    const { supabaseUrl, supabaseKey } = req.body;
    if (!supabaseUrl || !supabaseKey) {
      return res.status(400).json({ error: "URL dan Key Supabase wajib diisi" });
    }

    if (IS_VERCEL) {
      return res.status(400).json({ error: "Di Vercel, isi SUPABASE_URL & SUPABASE_KEY lewat Project Settings > Environment Variables, lalu redeploy." });
    }
    updateEnvFile({
      SUPABASE_URL: supabaseUrl.trim(),
      SUPABASE_KEY: supabaseKey.trim()
    });

    // Reload environment & reconfigure Supabase client immediately
    supabaseClient.reconfigure(supabaseUrl.trim(), supabaseKey.trim());

    // Re-trigger sync
    await db.syncSupabase();

    res.json({
      success: true,
      message: "Konfigurasi Supabase berhasil disimpan ke .env dan disinkronkan!"
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Services (Layanan)
app.get('/api/services', (req, res) => {
  res.json(db.getServices());
});

app.post('/api/services', (req, res) => {
  try {
    const service = db.addService(req.body);
    broadcastUpdate('services_updated', db.getServices());
    res.status(201).json(service);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/services/:id', (req, res) => {
  const updated = db.updateService(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: "Layanan tidak ditemukan" });
  broadcastUpdate('services_updated', db.getServices());
  res.json(updated);
});

app.delete('/api/services/:id', (req, res) => {
  const ok = db.deleteService(req.params.id);
  if (!ok) return res.status(404).json({ error: "Layanan tidak ditemukan" });
  broadcastUpdate('services_updated', db.getServices());
  res.json({ success: true });
});

// 3. Counters (Loket)
app.get('/api/counters', (req, res) => {
  res.json(db.getCounters());
});

app.post('/api/counters', (req, res) => {
  try {
    const counter = db.addCounter(req.body);
    broadcastUpdate('counters_updated', db.getCounters());
    res.status(201).json(counter);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/counters/:id', (req, res) => {
  const updated = db.updateCounter(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: "Loket tidak ditemukan" });
  broadcastUpdate('counters_updated', db.getCounters());
  res.json(updated);
});

app.delete('/api/counters/:id', (req, res) => {
  const ok = db.deleteCounter(req.params.id);
  if (!ok) return res.status(404).json({ error: "Loket tidak ditemukan" });
  broadcastUpdate('counters_updated', db.getCounters());
  res.json({ success: true });
});

// 4. Users & Auth
app.get('/api/users', (req, res) => {
  res.json(db.getUsers());
});

app.post('/api/users', (req, res) => {
  try {
    const user = db.addUser(req.body);
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/users/:id', (req, res) => {
  const user = db.updateUser(req.params.id, req.body);
  if (!user) return res.status(404).json({ error: "User tidak ditemukan" });
  res.json(user);
});

app.delete('/api/users/:id', (req, res) => {
  const ok = db.deleteUser(req.params.id);
  if (!ok) return res.status(404).json({ error: "User tidak ditemukan" });
  res.json({ success: true });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username dan password wajib diisi" });
  }

  const user = db.authenticate(username, password);
  if (!user) {
    return res.status(401).json({ error: "Username atau password salah" });
  }

  res.json({ success: true, user });
});

// Google / Gmail OAuth Config & Sign-In
app.get('/api/auth/google/config', (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const isReal = Boolean(clientId && !clientId.includes('your-google-client-id'));
  res.json({
    configured: isReal,
    clientId: isReal ? clientId : ''
  });
});

app.post('/api/auth/google/config', (req, res) => {
  try {
    const clientId = String(req.body?.clientId || '').trim();
    if (IS_VERCEL) {
      return res.status(400).json({ error: 'Di Vercel, isi GOOGLE_CLIENT_ID melalui Project Settings > Environment Variables, lalu redeploy.' });
    }
    updateEnvFile({ GOOGLE_CLIENT_ID: clientId });
    process.env.GOOGLE_CLIENT_ID = clientId;
    res.json({
      success: true,
      configured: Boolean(clientId),
      message: clientId
        ? 'Google Client ID disimpan ke .env'
        : 'Google Client ID dikosongkan, kembali ke mode demo'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential, mode = 'customer', demoEmail, demoName } = req.body || {};
    const configuredClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    const isRealGoogle = Boolean(configuredClientId && !configuredClientId.includes('your-google-client-id'));

    let email = '';
    let name = '';
    let picture = '';

    if (isRealGoogle) {
      if (!credential) {
        return res.status(400).json({ error: 'Token Google tidak disertakan' });
      }
      const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      if (!verifyRes.ok) {
        return res.status(401).json({ error: 'Token Google tidak valid atau kedaluwarsa' });
      }
      const payload = await verifyRes.json();
      if (payload.aud !== configuredClientId) {
        return res.status(401).json({ error: 'Client ID Google tidak cocok' });
      }
      if (payload.email_verified !== 'true' && payload.email_verified !== true) {
        return res.status(401).json({ error: 'Email Google belum terverifikasi' });
      }
      email = String(payload.email || '').toLowerCase().trim();
      name = payload.name || email.split('@')[0];
      picture = payload.picture || '';
    } else {
      // Demo fallback when GOOGLE_CLIENT_ID is not yet configured
      if (!demoEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(demoEmail).trim())) {
        return res.status(400).json({ error: 'Masukkan alamat email Gmail yang valid' });
      }
      email = String(demoEmail).toLowerCase().trim();
      name = String(demoName || '').trim() || email.split('@')[0];
    }

    if (mode === 'staff') {
      const staffUser = db.findUserByEmail(email);
      if (!staffUser) {
        return res.status(403).json({
          error: `Email ${email} belum terdaftar di akun petugas atau admin. Daftarkan email di Manajemen Petugas terlebih dahulu.`
        });
      }
      return res.json({
        success: true,
        isDemo: !isRealGoogle,
        user: {
          ...staffUser,
          picture,
          authProvider: 'google'
        }
      });
    }

    return res.json({
      success: true,
      isDemo: !isRealGoogle,
      customer: {
        email,
        name,
        picture,
        authProvider: 'google'
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Tickets (Registration, List, Track, Cancel)
app.post('/api/tickets', (req, res) => {
  try {
    const { serviceId, customerName, customerPhone, customerEmail } = req.body;
    if (!serviceId) {
      return res.status(400).json({ error: "Layanan wajib dipilih" });
    }

    const result = db.createTicket({ serviceId, customerName, customerPhone, customerEmail });
    broadcastUpdate('ticket_created', result.ticket);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/tickets', (req, res) => {
  const { date, serviceId, status, counterId } = req.query;
  const tickets = db.getTickets({ date, serviceId, status, counterId });
  res.json(tickets);
});

app.get('/api/tickets/track/:query', (req, res) => {
  const data = db.getTicketTracking(req.params.query);
  if (!data) return res.status(404).json({ error: "Nomor tiket tidak ditemukan" });
  res.json(data);
});

app.post('/api/tickets/cancel/:id', (req, res) => {
  const result = db.cancelTicket(req.params.id);
  if (!result.success) return res.status(400).json(result);
  broadcastUpdate('ticket_cancelled', result.ticket);
  res.json(result);
});

// 6. Calling Operations (Petugas Interface)
app.post('/api/calling/next', (req, res) => {
  try {
    const { counterId, staffId } = req.body;
    if (!counterId) return res.status(400).json({ error: "Counter ID wajib diisi" });

    const result = db.callNext(counterId, staffId);
    if (!result.success) {
      return res.status(400).json(result);
    }

    // Broadcast calling sound & update
    broadcastUpdate('ticket_called', {
      ticket: result.ticket,
      counter: result.counter,
      isRecall: false
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/calling/recall', (req, res) => {
  try {
    const { counterId } = req.body;
    if (!counterId) return res.status(400).json({ error: "Counter ID wajib diisi" });

    const result = db.recallCurrent(counterId);
    if (!result.success) {
      return res.status(400).json(result);
    }

    broadcastUpdate('ticket_called', {
      ticket: result.ticket,
      counter: result.counter,
      isRecall: true
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/calling/skip', (req, res) => {
  try {
    const { counterId, reason } = req.body;
    if (!counterId) return res.status(400).json({ error: "Counter ID wajib diisi" });

    const result = db.skipCurrent(counterId, reason);
    if (!result.success) {
      return res.status(400).json(result);
    }

    broadcastUpdate('ticket_skipped', result.ticket);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/calling/complete', (req, res) => {
  try {
    const { counterId, notes } = req.body;
    if (!counterId) return res.status(400).json({ error: "Counter ID wajib diisi" });

    const result = db.completeCurrent(counterId, notes);
    if (!result.success) {
      return res.status(400).json(result);
    }

    broadcastUpdate('ticket_completed', result.ticket);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Monitor API
app.get('/api/monitor', (req, res) => {
  res.json(db.getMonitorState());
});

// Local QR Code Generator (PNG) & LAN Network Info
app.get('/api/qr', async (req, res) => {
  const data = String(req.query.data || req.query.text || '').trim();
  if (!data) {
    return res.status(400).json({ error: 'Parameter data wajib diisi' });
  }
  const size = Math.min(Math.max(Number(req.query.size) || 220, 100), 600);
  try {
    const pngBuffer = await QRCode.toBuffer(data, {
      type: 'png',
      width: size,
      margin: 2,
      color: { dark: '#0b0d14', light: '#ffffff' }
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(pngBuffer);
  } catch (err) {
    res.status(500).json({ error: 'Gagal membuat QR code' });
  }
});

app.get('/api/network-info', (req, res) => {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const addr of addrs || []) {
      // Ignore loopback & APIPA link-local (169.254.x.x) addresses
      if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
        candidates.push({ name, address: addr.address });
      }
    }
  }
  // Prioritize Wi-Fi / LAN private IPv4 over VirtualBox / Hyper-V switches
  candidates.sort((a, b) => {
    const score = (x) => {
      const n = x.name.toLowerCase();
      if (n.includes('vethernet') || n.includes('virtual') || x.address.startsWith('192.168.56.')) return 4;
      if (n.includes('wi-fi') || n.includes('wifi') || n.includes('wlan')) return 0;
      if (x.address.startsWith('192.168.') || x.address.startsWith('10.')) return 1;
      return 2;
    };
    return score(a) - score(b);
  });
  res.json({
    port: PORT,
    primaryIp: candidates[0]?.address || null,
    addresses: candidates
  });
});

// 8. Reports & Analytics
app.get('/api/reports', (req, res) => {
  const { startDate, endDate } = req.query;
  const report = db.getReportData(startDate, endDate);
  res.json(report);
});

// --- AI ENGINE ROUTES ---
app.get('/api/ai/config', (req, res) => {
  const configured = Boolean(aiEngine.getGeminiApiKey());
  res.json({
    configured,
    mode: configured ? 'gemini' : 'local-ai',
    autoSmartRouting: Boolean(db.getSettings().autoSmartRouting),
    smartVoiceStyle: db.getSettings().smartVoiceStyle || 'informatif'
  });
});

app.post('/api/ai/config', (req, res) => {
  try {
    const { geminiApiKey, autoSmartRouting, smartVoiceStyle } = req.body || {};
    if (geminiApiKey !== undefined) {
      if (IS_VERCEL) {
        return res.status(400).json({ error: 'Di Vercel, isi GEMINI_API_KEY melalui Project Settings > Environment Variables.' });
      }
      const cleaned = String(geminiApiKey || '').trim();
      updateEnvFile({ GEMINI_API_KEY: cleaned });
      process.env.GEMINI_API_KEY = cleaned;
    }

    const settingUpdates = {};
    if (typeof autoSmartRouting === 'boolean') settingUpdates.autoSmartRouting = autoSmartRouting;
    if (typeof smartVoiceStyle === 'string' && ['standar', 'informatif', 'tegas'].includes(smartVoiceStyle)) {
      settingUpdates.smartVoiceStyle = smartVoiceStyle;
    }
    if (Object.keys(settingUpdates).length > 0) {
      const updated = db.updateSettings(settingUpdates);
      broadcastUpdate('settings_updated', updated);
    }

    const configured = Boolean(aiEngine.getGeminiApiKey());
    res.json({
      success: true,
      configured,
      mode: configured ? 'gemini' : 'local-ai',
      message: 'Pengaturan AI disimpan'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/wait-times', (req, res) => {
  res.json(aiEngine.getAllWaitPredictions(db.data, db.getTodayDate()));
});

app.get('/api/ai/routing', (req, res) => {
  res.json(aiEngine.analyzeSmartRouting(db.data, db.getTodayDate()));
});

app.post('/api/ai/routing/apply', (req, res) => {
  try {
    const { actionType, counterId, serviceId } = req.body || {};
    const counter = db.getCounterById(counterId);
    if (!counter) return res.status(404).json({ error: 'Loket tidak ditemukan' });

    if (actionType === 'activate_counter') {
      db.updateCounter(counterId, { status: 'active' });
    } else if (actionType === 'assign_service') {
      if (!serviceId || !db.getServiceById(serviceId)) {
        return res.status(400).json({ error: 'Layanan tidak valid' });
      }
      const nextServices = Array.from(new Set([...(counter.serviceIds || []), serviceId]));
      db.updateCounter(counterId, { status: 'active', serviceIds: nextServices });
    } else {
      return res.status(400).json({ error: 'Tipe aksi routing tidak dikenal' });
    }

    broadcastUpdate('counters_updated', db.getCounters());
    res.json({
      success: true,
      message: `Alokasi ${counter.name} diperbarui`,
      routing: aiEngine.analyzeSmartRouting(db.data, db.getTodayDate())
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/routing/auto-balance', (req, res) => {
  try {
    const analysis = aiEngine.analyzeSmartRouting(db.data, db.getTodayDate());
    let appliedCount = 0;

    for (const rec of analysis.recommendations) {
      const counter = db.getCounterById(rec.counterId);
      if (!counter) continue;
      if (rec.actionType === 'activate_counter') {
        db.updateCounter(counter.id, { status: 'active' });
        appliedCount++;
      } else if (rec.actionType === 'assign_service' && !counter.serviceIds.includes(rec.serviceId)) {
        db.updateCounter(counter.id, {
          status: 'active',
          serviceIds: [...counter.serviceIds, rec.serviceId]
        });
        appliedCount++;
      }
    }

    if (appliedCount > 0) {
      broadcastUpdate('counters_updated', db.getCounters());
    }

    res.json({
      success: true,
      appliedCount,
      message: appliedCount > 0
        ? `${appliedCount} rekomendasi alokasi loket diterapkan`
        : 'Alokasi loket sudah seimbang',
      routing: aiEngine.analyzeSmartRouting(db.data, db.getTodayDate())
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/insights', async (req, res) => {
  try {
    const { startDate, endDate, includeNarrative } = req.query;
    const report = aiEngine.analyzeOperationalInsights(db.data, startDate, endDate);
    if (includeNarrative === '1' && report.hasGeminiKey) {
      report.executiveSummary = await aiEngine.generateExecutiveSummary(report);
    }
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/assistant', async (req, res) => {
  try {
    const { message, ticketCode, serviceId } = req.body || {};
    const result = await aiEngine.runVirtualAssistant(db.data, db.getTodayDate(), {
      message,
      ticketCode,
      serviceId
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CSV Export Endpoint
app.get('/api/reports/export-csv', (req, res) => {
  const { startDate, endDate } = req.query;
  const report = db.getReportData(startDate, endDate);
  
  // Format CSV header and rows
  const headers = [
    "Nomor Tiket",
    "Layanan",
    "Nama Pelanggan",
    "No Telepon",
    "Tanggal",
    "Waktu Ambil",
    "Waktu Panggil",
    "Waktu Selesai",
    "Loket",
    "Petugas",
    "Status",
    "Catatan"
  ];

  const escapeCSV = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = report.tickets.map(t => [
    escapeCSV(t.ticketCode),
    escapeCSV(t.serviceName),
    escapeCSV(t.customerName),
    escapeCSV(t.customerPhone),
    escapeCSV(t.date),
    escapeCSV(t.createdAt ? new Date(t.createdAt).toLocaleTimeString('id-ID') : ''),
    escapeCSV(t.callTime ? new Date(t.callTime).toLocaleTimeString('id-ID') : ''),
    escapeCSV(t.completeTime ? new Date(t.completeTime).toLocaleTimeString('id-ID') : ''),
    escapeCSV(t.counterName || '-'),
    escapeCSV(t.staffName || '-'),
    escapeCSV(t.status),
    escapeCSV(t.notes || '')
  ].join(','));

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const filename = `Laporan_Antrean_${startDate || 'all'}_${endDate || ''}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\uFEFF' + csvContent); // Add UTF-8 BOM for Excel compatibility
});

// 9. Admin Maintenance (Manual Daily Reset & Reset to Factory Seed)
app.post('/api/admin/reset-daily', (req, res) => {
  const today = db.getTodayDate();
  db.resetDailyQueues(today);
  broadcastUpdate('daily_reset', { date: today });
  res.json({ success: true, message: `Antrean hari ini (${today}) berhasil direset!` });
});

app.post('/api/admin/reset-factory', (req, res) => {
  db.resetToFactorySeed();
  broadcastUpdate('factory_reset', {});
  res.json({ success: true, message: "Seluruh data berhasil dikembalikan ke kondisi demo awal!" });
});

// 404 for unknown API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan' });
});

// Fallback for SPA routing
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
if (!IS_VERCEL) server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 SIANTRI - Sistem Antrean Terpadu berjalan!`);
  console.log(`🌐 Server Port: http://localhost:${PORT}`);
  console.log(`📺 Monitor TV: http://localhost:${PORT}/monitor.html`);
  console.log(`🎫 Mesin Kiosk: http://localhost:${PORT}/kiosk.html`);
  console.log(`📱 Cek Antrean: http://localhost:${PORT}/tracking.html`);
  console.log(`=======================================================`);
});

module.exports = app;
