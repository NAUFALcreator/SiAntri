// ==========================================================================
// SIANTRI Mobile - PWA Mobile Application Controller
// ==========================================================================

const MobileApp = {
  activeTab: 'home',
  myTicket: null,
  googleCustomer: null,
  services: [],
  deferredPrompt: null,
  pollInterval: null,
  isSubmitting: false,
  lastAlertAhead: null,

  getTodayDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  async init() {
    this.registerServiceWorker();
    this.restoreMyTicket();
    this.restoreGoogleCustomer();
    this.bindNavigation();
    this.bindPwaInstall();
    await this.loadServices();
    await this.loadLiveOverview();

    // Check URL parameters (e.g. ?ticket=A-005)
    const urlParams = new URLSearchParams(window.location.search);
    const paramTicket = urlParams.get('ticket');
    if (paramTicket) {
      await this.setAndTrackTicket(paramTicket);
      this.switchTab('ticket');
    }

    // Socket.io Real-time Event Listeners
    if (window.socketManager) {
      window.socketManager.on('ticket_called', (data) => {
        if (this.myTicket && data.ticket && data.ticket.ticketCode === this.myTicket.ticketCode) {
          this.handleCalledEvent(data);
        }
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('ticket_completed', () => {
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('ticket_skipped', () => {
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('ticket_cancelled', () => {
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('ticket_created', () => {
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('daily_reset', () => {
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('factory_reset', () => {
        this.loadServices();
        this.refreshMyTicket();
        this.loadLiveOverview();
      });

      window.socketManager.on('settings_updated', () => {
        this.loadLiveOverview();
      });
    }

    // Periodic backup poll every 8 seconds
    this.pollInterval = setInterval(() => {
      if (this.myTicket && this.myTicket.status === 'waiting') {
        this.refreshMyTicket();
      }
    }, 8000);
  },

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('SW registration failed:', err);
      });
    }
  },

  bindPwaInstall() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      const banner = document.getElementById('pwa-install-banner');
      if (banner) banner.style.display = 'flex';
    });

    const installBtn = document.getElementById('btn-pwa-install');
    if (installBtn) {
      installBtn.onclick = async () => {
        if (!this.deferredPrompt) return;
        this.deferredPrompt.prompt();
        const { outcome } = await this.deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          const banner = document.getElementById('pwa-install-banner');
          if (banner) banner.style.display = 'none';
        }
        this.deferredPrompt = null;
      };
    }
  },

  bindNavigation() {
    const navButtons = document.querySelectorAll('.mobile-nav-btn');
    navButtons.forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const tab = btn.dataset.tab;
        this.switchTab(tab);
      };
    });
  },

  switchTab(tabName) {
    this.activeTab = tabName;

    // Update nav active states
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update pages visibility
    document.querySelectorAll('.mobile-tab-page').forEach(page => {
      page.classList.toggle('active', page.id === `tab-${tabName}`);
    });

    if (tabName === 'ticket') {
      this.refreshMyTicket();
    } else if (tabName === 'history') {
      this.renderHistory();
    } else if (tabName === 'take') {
      this.renderTakeServices();
    }
  },

  restoreMyTicket() {
    try {
      const saved = localStorage.getItem('siantri_my_ticket');
      if (saved) {
        this.myTicket = JSON.parse(saved);
        this.updateNavBadge(true);
      }
    } catch (e) { }
  },

  restoreGoogleCustomer() {
    try {
      const saved = localStorage.getItem('siantri_customer_google');
      if (saved) {
        this.googleCustomer = JSON.parse(saved);
      }
    } catch (e) { }
    this.updateGoogleProfileUI();
  },

  updateGoogleProfileUI() {
    const outBox = document.getElementById('mobile-google-signed-out');
    const inBox = document.getElementById('mobile-google-signed-in');
    const nameEl = document.getElementById('mobile-google-name');
    const emailEl = document.getElementById('mobile-google-email');
    const avatarEl = document.getElementById('mobile-google-avatar');

    if (this.googleCustomer) {
      if (outBox) outBox.style.display = 'none';
      if (inBox) inBox.style.display = 'flex';
      if (nameEl) nameEl.textContent = this.googleCustomer.name || 'Pelanggan';
      if (emailEl) emailEl.textContent = this.googleCustomer.email || '';
      if (avatarEl) {
        if (this.googleCustomer.picture) {
          avatarEl.innerHTML = `<img src="${this.googleCustomer.picture}" alt="${this.googleCustomer.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: inherit;" />`;
        } else {
          avatarEl.textContent = (this.googleCustomer.name || 'P').charAt(0).toUpperCase();
        }
      }
    } else {
      if (inBox) inBox.style.display = 'none';
      if (outBox) outBox.style.display = 'block';
      if (window.GoogleAuth) {
        window.GoogleAuth.renderButton('google-login-mobile-home', {
          mode: 'customer',
          label: 'Masuk dengan Gmail',
          onSuccess: (data) => this.handleGoogleCustomer(data)
        });
      }
    }
  },

  handleGoogleCustomer(data) {
    if (!data || !data.customer) return;
    this.googleCustomer = data.customer;
    localStorage.setItem('siantri_customer_google', JSON.stringify(data.customer));
    this.updateGoogleProfileUI();

    const nameEl = document.getElementById('mobile-input-name');
    if (nameEl && !nameEl.value.trim()) {
      nameEl.value = data.customer.name || '';
    }
    const modalGoogleBox = document.getElementById('google-login-mobile-modal');
    if (modalGoogleBox) modalGoogleBox.style.display = 'none';
  },

  logoutGoogle() {
    this.googleCustomer = null;
    localStorage.removeItem('siantri_customer_google');
    this.updateGoogleProfileUI();
  },

  updateNavBadge(hasActive) {
    const badge = document.getElementById('nav-ticket-badge');
    if (badge) {
      badge.style.display = (hasActive && this.myTicket && this.myTicket.status === 'waiting') ? 'block' : 'none';
    }
  },

  async loadServices() {
    try {
      const [resS, resW] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/ai/wait-times', { cache: 'no-store' })
      ]);
      this.services = await resS.json();
      const waitData = resW.ok ? await resW.json() : { services: [] };
      this.waitPredictions = waitData.services || [];
      this.renderTakeServices();
    } catch (e) {
      console.error("Load services error:", e);
    }
  },

  async loadLiveOverview() {
    try {
      const res = await fetch('/api/monitor');
      const data = await res.json();

      if (data.settings && data.settings.institutionName) {
        document.querySelectorAll('.inst-name-display').forEach(el => el.textContent = data.settings.institutionName);
      }

      const callEl = document.getElementById('home-live-call');
      const counterEl = document.getElementById('home-live-counter');
      const totalEl = document.getElementById('home-stat-total');
      const waitingEl = document.getElementById('home-stat-waiting');

      if (callEl) callEl.textContent = data.currentCall ? data.currentCall.ticketCode : '---';
      if (counterEl) counterEl.textContent = data.currentCall ? data.currentCall.counterName : 'LOKET';
      if (totalEl) totalEl.textContent = data.stats.total;
      if (waitingEl) waitingEl.textContent = data.stats.waiting;
    } catch (e) { }
  },

  renderTakeServices() {
    const list = document.getElementById('mobile-services-list');
    if (!list) return;

    const arrowSvg = window.uiIcon ? window.uiIcon('arrowRight', 16) : '';
    const clockSvg = window.uiIcon ? window.uiIcon('clock', 14) : '';

    list.innerHTML = this.services.filter(s => s.active !== false).map(s => {
      const pred = (this.waitPredictions || []).find(p => p.serviceId === s.id);
      const waitText = pred
        ? `Prediksi ~${pred.estimatedWaitMinutes} mnt (${pred.waitingCount} antrean)`
        : `~${s.avgDuration} mnt`;
      return `
      <div class="mobile-action-card" onclick="MobileApp.openTakeForm('${s.id}')" style="border-left: 3px solid ${s.color || 'var(--primary)'};">
        <div class="mobile-action-icon font-mono" style="color: ${s.color || 'var(--text-main)'}; font-weight: 600;">
          ${s.code}
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 14px; font-weight: 500; color: var(--text-main); margin-bottom: 2px;">${s.name}</div>
          <p style="font-size: 12px; color: var(--text-muted); line-height: 1.35;">${s.description || 'Pelayanan umum'}</p>
          <div style="display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 12px; color: var(--text-dim);">
            <span style="display: inline-flex;">${clockSvg}</span>
            <span class="font-mono">${waitText}</span>
          </div>
        </div>
        <span style="color: var(--text-dim); display: inline-flex;">${arrowSvg}</span>
      </div>
    `;
    }).join('');
  },

  openTakeForm(serviceId) {
    const s = this.services.find(x => x.id === serviceId);
    if (!s) return;

    this.selectedService = s;
    document.getElementById('mobile-form-srv-title').textContent = s.name;
    document.getElementById('mobile-form-srv-badge').textContent = `[${s.code}]`;
    document.getElementById('mobile-form-srv-badge').style.background = s.color || 'var(--primary)';

    const nameEl = document.getElementById('mobile-input-name');
    const phoneEl = document.getElementById('mobile-input-phone');
    if (nameEl) nameEl.value = this.googleCustomer?.name || '';
    if (phoneEl) phoneEl.value = '';

    const modalGoogleBox = document.getElementById('google-login-mobile-modal');
    if (modalGoogleBox) {
      if (this.googleCustomer) {
        modalGoogleBox.style.display = 'none';
      } else {
        modalGoogleBox.style.display = 'block';
        if (window.GoogleAuth) {
          window.GoogleAuth.renderButton('google-login-mobile-modal', {
            mode: 'customer',
            label: 'Isi otomatis dengan Gmail',
            onSuccess: (data) => this.handleGoogleCustomer(data)
          });
        }
      }
    }

    document.getElementById('mobile-take-modal').classList.add('active');
  },

  closeTakeForm() {
    document.getElementById('mobile-take-modal').classList.remove('active');
  },

  async submitTakeTicket() {
    if (!this.selectedService || this.isSubmitting) return;

    const name = document.getElementById('mobile-input-name').value.trim();
    const phone = document.getElementById('mobile-input-phone').value.trim();
    const customerEmail = this.googleCustomer ? this.googleCustomer.email : '';
    const submitBtn = document.querySelector('#mobile-take-modal .btn-primary');

    this.isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: this.selectedService.id,
          customerName: name || 'Pelanggan Mobile',
          customerPhone: phone,
          customerEmail
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mendaftar antrean');

      this.closeTakeForm();
      this.myTicket = data.ticket;
      localStorage.setItem('siantri_my_ticket', JSON.stringify(data.ticket));
      this.saveToHistory(data.ticket);
      this.updateNavBadge(true);

      // Switch to ticket view
      this.switchTab('ticket');
      this.renderTicketPass(data);
    } catch (e) {
      alert(`Error: ${e.message}`);
    } finally {
      this.isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  },

  async setAndTrackTicket(ticketCode) {
    try {
      const res = await fetch(`/api/tickets/track/${encodeURIComponent(ticketCode)}`);
      if (res.ok) {
        const data = await res.json();
        this.myTicket = data.ticket;
        localStorage.setItem('siantri_my_ticket', JSON.stringify(data.ticket));
        this.saveToHistory(data.ticket);
        this.renderTicketPass(data);
        this.updateNavBadge(true);
      } else {
        this.renderEmptyTicket();
      }
    } catch (e) { }
  },

  async refreshMyTicket() {
    if (!this.myTicket) {
      this.renderEmptyTicket();
      return;
    }

    try {
      const res = await fetch(`/api/tickets/track/${encodeURIComponent(this.myTicket.ticketCode)}`);
      if (!res.ok) {
        this.myTicket = null;
        localStorage.removeItem('siantri_my_ticket');
        this.updateNavBadge(false);
        this.renderEmptyTicket();
        return;
      }
      const data = await res.json();
      this.myTicket = data.ticket;
      localStorage.setItem('siantri_my_ticket', JSON.stringify(data.ticket));
      this.updateNavBadge(true);
      this.renderTicketPass(data);
      this.checkAlerts(data);
    } catch (e) {
      // offline fallback
      this.renderTicketPass({ ticket: this.myTicket, waitingAhead: 0, estimatedWaitMinutes: 0 });
    }
  },

  checkAlerts(data) {
    const { ticket, waitingAhead } = data;
    if (ticket.status === 'waiting' && waitingAhead <= 2 && this.lastAlertAhead !== waitingAhead) {
      this.lastAlertAhead = waitingAhead;
      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
      if (window.audioEngine) {
        window.audioEngine.playAlertBeep();
      }
    }
  },

  handleCalledEvent(data) {
    if (navigator.vibrate) {
      navigator.vibrate([500, 200, 500, 200, 500]);
    }
    if (window.audioEngine) {
      window.audioEngine.announceCall(
        data.ticket.ticketCode,
        data.counter ? data.counter.name : 'Loket Pelayanan',
        { isRecall: data.isRecall, serviceName: data.ticket.serviceName }
      );
    }
  },

  renderEmptyTicket() {
    const container = document.getElementById('mobile-ticket-container');
    if (!container) return;

    const ticketSvg = window.uiIcon ? window.uiIcon('ticket', 24) : '';
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 16px;">
        <div style="color: var(--text-dim); margin-bottom: 12px;">${ticketSvg}</div>
        <h3 style="font-size: 16px; font-weight: 500; color: var(--text-main); margin-bottom: 8px;">Belum ada tiket aktif</h3>
        <p style="font-size: 13px; color: var(--text-muted); max-width: 280px; margin: 0 auto 20px auto;">
          Anda belum mengambil nomor antrean hari ini. Pilih layanan untuk mendaftar.
        </p>
        <button class="btn btn-primary" onclick="MobileApp.switchTab('take')">
          Ambil nomor antrean
        </button>
      </div>
    `;
  },

  renderTicketPass(data) {
    const container = document.getElementById('mobile-ticket-container');
    if (!container) return;

    const { ticket, waitingAhead, estimatedWaitMinutes, waitPrediction } = data;
    const waitRangeSub = waitPrediction?.rangeMinutes
      ? `${waitPrediction.rangeMinutes.min}-${waitPrediction.rangeMinutes.max} mnt · ${waitPrediction.activeCountersCount} loket`
      : '';

    let statusPill = '';
    let alertBanner = '';

    const bellSvg = window.uiIcon ? window.uiIcon('bell', 18) : '';
    const shareSvg = window.uiIcon ? window.uiIcon('share', 14) : '';

    if (ticket.status === 'waiting') {
      statusPill = `<span class="badge badge-waiting">Menunggu</span>`;
      if (waitingAhead <= 2) {
        alertBanner = `
          <div class="alert-near-turn">
            <span style="color: var(--amber); display: inline-flex; margin-top: 2px;">${bellSvg}</span>
            <div>
              <div style="color: var(--amber); font-size: 13px; font-weight: 500;">Giliran Anda segera tiba</div>
              <span style="font-size: 12px; color: var(--text-muted); display: block; margin-top: 2px;">Tinggal ${waitingAhead} antrean di depan Anda. Harap mendekat ke loket.</span>
            </div>
          </div>
        `;
      }
    } else if (ticket.status === 'calling') {
      statusPill = `<span class="badge badge-calling"><span class="live-dot"></span><span>Dipanggil</span></span>`;
      alertBanner = `
        <div class="alert-called-turn">
          <div style="color: var(--emerald); font-size: 15px; font-weight: 500; margin-bottom: 4px;">Giliran Anda sekarang</div>
          <p style="font-size: 14px; color: var(--text-main); margin: 4px 0;">
            Menuju ke <strong style="color: var(--emerald); font-weight: 600;">${ticket.counterName || 'Loket pelayanan'}</strong>
          </p>
          <span style="font-size: 12px; color: var(--text-muted);">Petugas: ${ticket.staffName || 'Petugas'}</span>
        </div>
      `;
    } else if (ticket.status === 'completed') {
      statusPill = `<span class="badge badge-completed">Selesai</span>`;
    } else if (ticket.status === 'cancelled') {
      statusPill = `<span class="badge badge-cancelled">Dibatalkan</span>`;
    } else if (ticket.status === 'skipped') {
      statusPill = `<span class="badge badge-skipped">Dilewati</span>`;
    }

    const targetTicketUrl = `${window.location.origin}/mobile.html?ticket=${encodeURIComponent(ticket.ticketCode)}`;
    const qrUrl = `/api/qr?size=180&data=${encodeURIComponent(targetTicketUrl)}`;

    container.innerHTML = `
      <div class="ticket-pass-card">
        <div class="ticket-pass-header">
          <div>
            <span style="font-size: 12px; color: var(--text-dim);">Tiket antrean digital</span>
            <h3 style="font-size: 15px; font-weight: 500; color: var(--text-main); margin-top: 2px;">${ticket.serviceName}</h3>
          </div>
          <div>${statusPill}</div>
        </div>

        <div style="text-align: center; margin: 8px 0;">
          <span style="font-size: 12px; color: var(--text-dim);">Nomor antrean</span>
          <div class="ticket-pass-code">${ticket.ticketCode}</div>
          <span style="font-size: 13px; color: var(--text-muted);">${ticket.customerName || '-'}</span>
        </div>

        ${ticket.status === 'waiting' ? `
          <div class="grid-2" style="margin: 16px 0 8px 0;">
            <div style="background: var(--bg-deepest); border-radius: var(--radius-md); padding: 12px; text-align: center; border: 1px solid var(--border-color);">
              <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 4px;">Di depan Anda</span>
              <span class="font-mono" style="font-size: 20px; font-weight: 500; color: var(--amber);">${waitingAhead} orang</span>
            </div>
            <div style="background: var(--bg-deepest); border-radius: var(--radius-md); padding: 12px; text-align: center; border: 1px solid var(--border-color);">
              <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 4px;">Prediksi tunggu</span>
              <span class="font-mono" style="font-size: 20px; font-weight: 500; color: var(--cyan);">~${estimatedWaitMinutes} mnt</span>
              ${waitRangeSub ? `<span class="font-mono" style="font-size: 11px; color: var(--text-dim); display: block; margin-top: 2px;">${waitRangeSub}</span>` : ''}
            </div>
          </div>
        ` : ''}

        ${alertBanner}

        <div style="text-align: center; margin-top: 16px; padding-top: 16px; border-top: 1px dashed var(--border-strong);">
          <div style="background: #ffffff; padding: 8px; border-radius: var(--radius-md); display: inline-block;">
            <img src="${qrUrl}" alt="QR" style="width: 96px; height: 96px; display: block;" />
          </div>
          <span style="font-size: 12px; color: var(--text-dim); display: block; margin-top: 8px;">Tunjukkan kode QR ke petugas loket saat dipanggil</span>
        </div>
      </div>

      <div style="display: flex; gap: 8px; margin-top: 12px;">
        <button class="btn btn-outline" style="flex: 1;" onclick="MobileApp.shareTicket()">
          ${shareSvg}
          <span>Bagikan tiket</span>
        </button>
        ${ticket.status === 'waiting' ? `
          <button class="btn btn-danger" style="flex: 1;" onclick="MobileApp.cancelMyTicket()">
            Batalkan tiket
          </button>
        ` : ''}
      </div>
    `;
  },

  shareTicket() {
    if (!this.myTicket) return;
    const shareText = `Nomor Antrean SIANTRI: ${this.myTicket.ticketCode} (${this.myTicket.serviceName}). Pantau langsung: ${window.location.origin}/mobile.html?ticket=${this.myTicket.ticketCode}`;

    if (navigator.share) {
      navigator.share({
        title: 'Tiket Antrean SIANTRI',
        text: shareText,
        url: `${window.location.origin}/mobile.html?ticket=${this.myTicket.ticketCode}`
      }).catch(() => { });
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).then(() => {
        alert('Tautan tiket disalin ke clipboard');
      }).catch(() => {
        prompt('Salin tautan tiket Anda:', shareText);
      });
    } else {
      prompt('Salin tautan tiket Anda:', shareText);
    }
  },

  async cancelMyTicket() {
    if (!this.myTicket) return;
    const ok = confirm(`Batalkan nomor antrean ${this.myTicket.ticketCode}?`);
    if (!ok) return;

    try {
      const res = await fetch(`/api/tickets/cancel/${this.myTicket.id}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membatalkan tiket');

      this.myTicket.status = 'cancelled';
      localStorage.setItem('siantri_my_ticket', JSON.stringify(this.myTicket));
      this.updateNavBadge(false);
      this.refreshMyTicket();
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  saveToHistory(ticket) {
    try {
      const history = JSON.parse(localStorage.getItem('siantri_history') || '[]');
      const filtered = history.filter(h => h.id !== ticket.id);
      filtered.unshift({
        id: ticket.id,
        ticketCode: ticket.ticketCode,
        serviceName: ticket.serviceName,
        date: ticket.date || this.getTodayDate(),
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        status: ticket.status
      });
      localStorage.setItem('siantri_history', JSON.stringify(filtered.slice(0, 15)));
    } catch (e) { }
  },

  renderHistory() {
    const list = document.getElementById('mobile-history-list');
    if (!list) return;

    try {
      const history = JSON.parse(localStorage.getItem('siantri_history') || '[]');
      if (history.length === 0) {
        list.innerHTML = `<div style="text-align: center; padding: 3rem 1rem; color: var(--text-dim); font-size: 0.85rem;">Belum ada riwayat tiket pada perangkat ini</div>`;
        return;
      }

      const arrowSvg = window.uiIcon ? window.uiIcon('arrowRight', 16) : '';
      list.innerHTML = history.map(h => `
        <div class="mobile-action-card" onclick="MobileApp.setAndTrackTicket('${h.ticketCode}'); MobileApp.switchTab('ticket');">
          <div class="mobile-action-icon font-mono" style="color: var(--text-main); font-weight: 500; font-size: 13px;">
            ${h.ticketCode}
          </div>
          <div style="flex: 1; min-width: 0;">
            <div style="font-size: 14px; font-weight: 500; color: var(--text-main);">${h.serviceName}</div>
            <span class="font-mono" style="font-size: 12px; color: var(--text-dim);">${h.date} · ${h.time}</span>
          </div>
          <span style="color: var(--text-dim); display: inline-flex;">${arrowSvg}</span>
        </div>
      `).join('');
    } catch (e) { }
  }
};

window.MobileApp = MobileApp;

document.addEventListener('DOMContentLoaded', () => {
  MobileApp.init();
});
