// ==========================================================================
// SIANTRI - Kiosk Registration Module
// ==========================================================================

const KioskModule = {
  selectedService: null,
  services: [],
  institutionName: 'KANTOR PELAYANAN TERPADU',
  isSubmitting: false,
  lanOrigin: null,
  googleCustomer: null,

  getTodayDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  async init() {
    await this.loadNetworkInfo();
    await this.loadSettings();
    await this.loadServices();
    this.bindEvents();

    // Listen to real-time updates to keep queue counts fresh
    if (window.socketManager) {
      window.socketManager.on('ticket_created', () => this.refreshQueueCounts());
      window.socketManager.on('ticket_called', () => this.refreshQueueCounts());
      window.socketManager.on('ticket_completed', () => this.refreshQueueCounts());
      window.socketManager.on('ticket_skipped', () => this.refreshQueueCounts());
      window.socketManager.on('ticket_cancelled', () => this.refreshQueueCounts());
      window.socketManager.on('daily_reset', () => this.refreshQueueCounts());
      window.socketManager.on('factory_reset', () => this.loadServices());
      window.socketManager.on('settings_updated', (s) => {
        if (s && s.institutionName) this.institutionName = s.institutionName;
      });
      window.socketManager.on('services_updated', (services) => {
        this.services = services;
        this.renderServices();
      });
    }
  },

  async loadNetworkInfo() {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return;
    try {
      const res = await fetch('/api/network-info');
      if (res.ok) {
        const info = await res.json();
        if (info.primaryIp) {
          this.lanOrigin = `${window.location.protocol}//${info.primaryIp}:${window.location.port || info.port || 3000}`;
        }
      }
    } catch (e) { }
  },

  async loadSettings() {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const s = await res.json();
        if (s && s.institutionName) this.institutionName = s.institutionName;
      }
    } catch (e) { }
  },

  async loadServices() {
    try {
      const res = await fetch('/api/services');
      this.services = await res.json();
      this.renderServices();
    } catch (e) {
      console.error("Failed to load services for kiosk:", e);
    }
  },

  async refreshQueueCounts() {
    try {
      const res = await fetch('/api/ai/wait-times', { cache: 'no-store' });
      const data = await res.json();
      const predictions = data.services || [];

      this.services.forEach(srv => {
        const pred = predictions.find(p => p.serviceId === srv.id);
        const count = pred ? pred.waitingCount : 0;
        const est = pred ? pred.estimatedWaitMinutes : 0;
        const countEl = document.getElementById(`kiosk-count-${srv.id}`);
        const waitEl = document.getElementById(`kiosk-wait-${srv.id}`);
        if (countEl) countEl.textContent = `${count} Antrean`;
        if (waitEl) {
          waitEl.textContent = pred && pred.rangeMinutes && count > 0
            ? `${pred.rangeMinutes.min}-${pred.rangeMinutes.max} mnt`
            : `~${est} mnt`;
        }
      });
    } catch (e) {
      // ignore
    }
  },

  async renderServices() {
    const grid = document.getElementById('kiosk-services-grid');
    if (!grid) return;

    // Fetch dynamic AI wait predictions
    let predictions = [];
    try {
      const res = await fetch('/api/ai/wait-times', { cache: 'no-store' });
      const data = await res.json();
      predictions = data.services || [];
    } catch (e) { }

    const activeServices = this.services.filter(s => s.active !== false);

    if (activeServices.length === 0) {
      grid.innerHTML = `<div class="card" style="grid-column: 1/-1; text-align: center; padding: 32px;">
        <p style="color: var(--text-muted);">Belum ada layanan aktif saat ini</p>
      </div>`;
      return;
    }

    const arrowSvg = window.uiIcon ? window.uiIcon('arrowRight', 16) : '';
    const clockSvg = window.uiIcon ? window.uiIcon('clock', 14) : '';

    grid.innerHTML = activeServices.map(srv => {
      const pred = predictions.find(p => p.serviceId === srv.id);
      const count = pred ? pred.waitingCount : 0;
      const estWait = pred ? pred.estimatedWaitMinutes : 0;
      const waitLabel = pred && pred.rangeMinutes && count > 0
        ? `${pred.rangeMinutes.min}-${pred.rangeMinutes.max} mnt`
        : `~${estWait} mnt`;
      const counterMeta = pred ? `${pred.activeCountersCount} loket aktif · est. ${pred.effectiveAvgMinutes} mnt/orang` : `Durasi rata-rata ${srv.avgDuration} menit`;

      return `
        <div class="card kiosk-service-card" onclick="KioskModule.selectService('${srv.id}')" style="cursor: pointer; border-left: 3px solid ${srv.color || 'var(--primary)'};">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span class="font-mono" style="background: var(--bg-raised); border: 1px solid var(--border-strong); color: ${srv.color || 'var(--text-main)'}; width: 40px; height: 40px; border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 600;">
                ${srv.code}
              </span>
              <div>
                <h3 style="font-size: 16px; font-weight: 500; color: var(--text-main);">${srv.name}</h3>
                <span style="font-size: 12px; color: var(--text-dim);">${counterMeta}</span>
              </div>
            </div>
            <span style="color: var(--text-dim); display: inline-flex; align-items: center;">
              ${arrowSvg}
            </span>
          </div>

          <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px; line-height: 1.45;">
            ${srv.description || 'Layanan loket terpadu'}
          </p>

          <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-deepest); padding: 10px 12px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div style="display: flex; align-items: center; gap: 6px;">
              <span style="color: var(--text-dim); display: inline-flex;">${clockSvg}</span>
              <span style="font-size: 12px; color: var(--text-muted);">Menunggu:</span>
              <strong id="kiosk-count-${srv.id}" class="font-mono" style="color: var(--text-main); font-size: 13px; font-weight: 500;">${count} Antrean</strong>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span style="font-size: 12px; color: var(--text-dim);">Prediksi AI:</span>
              <strong id="kiosk-wait-${srv.id}" class="font-mono" style="color: var(--cyan); font-size: 13px; font-weight: 500;">${waitLabel}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  selectService(serviceId) {
    this.selectedService = this.services.find(s => s.id === serviceId);
    if (!this.selectedService) return;

    const modal = document.getElementById('kiosk-modal');
    const title = document.getElementById('kiosk-modal-title');
    const badge = document.getElementById('kiosk-modal-badge');

    if (title) title.textContent = this.selectedService.name;
    if (badge) {
      badge.textContent = `Kode [${this.selectedService.code}]`;
      badge.style.background = this.selectedService.color || 'var(--primary)';
    }

    // Reset inputs or pre-fill from Gmail session if active
    try {
      const savedGoogle = localStorage.getItem('siantri_customer_google');
      if (savedGoogle) this.googleCustomer = JSON.parse(savedGoogle);
    } catch (e) { }

    const nameInput = document.getElementById('kiosk-customer-name');
    const phoneInput = document.getElementById('kiosk-customer-phone');
    if (nameInput) nameInput.value = this.googleCustomer?.name || '';
    if (phoneInput) phoneInput.value = '';
    this.updateKioskGoogleUI();

    if (modal) modal.classList.add('active');
  },

  updateKioskGoogleUI() {
    const btnContainer = document.getElementById('google-login-kiosk-container');
    const statusBox = document.getElementById('kiosk-google-status');
    const emailEl = document.getElementById('kiosk-google-email');

    if (this.googleCustomer) {
      if (btnContainer) btnContainer.style.display = 'none';
      if (statusBox) statusBox.style.display = 'flex';
      if (emailEl) emailEl.textContent = `Masuk sebagai ${this.googleCustomer.email}`;
    } else {
      if (statusBox) statusBox.style.display = 'none';
      if (btnContainer) {
        btnContainer.style.display = 'block';
        if (window.GoogleAuth) {
          window.GoogleAuth.renderButton('google-login-kiosk-container', {
            mode: 'customer',
            label: 'Isi otomatis dengan Gmail',
            onSuccess: (data) => {
              if (!data || !data.customer) return;
              this.googleCustomer = data.customer;
              localStorage.setItem('siantri_customer_google', JSON.stringify(data.customer));
              const nameInput = document.getElementById('kiosk-customer-name');
              if (nameInput && !nameInput.value.trim()) nameInput.value = data.customer.name;
              this.updateKioskGoogleUI();
            }
          });
        }
      }
    }
  },

  clearGoogleCustomer() {
    this.googleCustomer = null;
    localStorage.removeItem('siantri_customer_google');
    const nameInput = document.getElementById('kiosk-customer-name');
    if (nameInput) nameInput.value = '';
    this.updateKioskGoogleUI();
  },

  closeModal() {
    const modal = document.getElementById('kiosk-modal');
    if (modal) modal.classList.remove('active');
    this.selectedService = null;
  },

  bindEvents() {
    const confirmBtn = document.getElementById('btn-confirm-kiosk');
    if (confirmBtn) {
      confirmBtn.onclick = () => this.submitTicket();
    }
  },

  async submitTicket() {
    if (!this.selectedService || this.isSubmitting) return;

    const serviceSnapshot = this.selectedService;
    const confirmBtn = document.getElementById('btn-confirm-kiosk');
    const nameInput = document.getElementById('kiosk-customer-name');
    const phoneInput = document.getElementById('kiosk-customer-phone');

    const customerName = nameInput ? nameInput.value.trim() : '';
    const customerPhone = phoneInput ? phoneInput.value.trim() : '';
    const customerEmail = this.googleCustomer ? this.googleCustomer.email : '';

    this.isSubmitting = true;
    if (confirmBtn) confirmBtn.disabled = true;

    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: serviceSnapshot.id,
          customerName,
          customerPhone,
          customerEmail
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat tiket');

      this.closeModal();
      this.showTicketReceipt(data, serviceSnapshot);
      this.refreshQueueCounts();
      if (window.app) window.app.showToast('Tiket antrean dibuat', 'success');
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      this.isSubmitting = false;
      if (confirmBtn) confirmBtn.disabled = false;
    }
  },

  showTicketReceipt(result, serviceObj = null) {
    const { ticket, position, waitingAhead, estimatedWaitMinutes, waitPrediction } = result;
    const waitRangeText = waitPrediction?.rangeMinutes && waitingAhead > 0
      ? `~${estimatedWaitMinutes} mnt (${waitPrediction.rangeMinutes.min}-${waitPrediction.rangeMinutes.max} mnt)`
      : `~${estimatedWaitMinutes} mnt`;
    const receiptModal = document.getElementById('ticket-receipt-modal');
    const container = document.getElementById('ticket-receipt-container');
    if (!receiptModal || !container) return;

    const svc = serviceObj || this.services.find(s => s.id === ticket.serviceId);
    const qrBase = this.lanOrigin || window.location.origin;
    const trackTargetUrl = `${qrBase}/tracking.html?ticket=${encodeURIComponent(ticket.ticketCode)}`;
    const qrUrl = `/api/qr?size=180&data=${encodeURIComponent(trackTargetUrl)}`;

    container.innerHTML = `
      <div class="ticket-print-card">
        <div class="ticket-print-header">
          <h2>${this.institutionName}</h2>
          <p>Sistem Antrean Elektronik (SIANTRI)</p>
        </div>

        <div class="ticket-print-divider"></div>

        <span class="ticket-service-badge" style="background: ${svc?.color || '#3b82f6'}; color: #fff;">
          ${ticket.serviceName}
        </span>

        <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">Nomor antrean</div>
        <div class="ticket-large-num">${ticket.ticketCode}</div>

        <div class="ticket-print-divider"></div>

        <table class="ticket-info-table">
          <tr>
            <td>Nama pemohon</td>
            <td class="val">${ticket.customerName || '-'}</td>
          </tr>
          <tr>
            <td>Tanggal dan waktu</td>
            <td class="val">${new Date(ticket.createdAt).toLocaleDateString('id-ID')} ${new Date(ticket.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
          </tr>
          <tr>
            <td>Antrean di depan</td>
            <td class="val">${waitingAhead} orang</td>
          </tr>
          <tr>
            <td>Estimasi giliran</td>
            <td class="val" style="color: #2563eb;">${waitRangeText}</td>
          </tr>
        </table>

        <div class="ticket-qr-area">
          <img src="${qrUrl}" alt="QR Tracking ${ticket.ticketCode}" class="ticket-qr-img" />
          <span class="ticket-qr-hint">Pindai QR untuk memantau antrean dari ponsel</span>
        </div>

        <div class="ticket-print-divider"></div>

        <div class="ticket-print-footer">
          <p>Silakan menunggu di area ruang tunggu</p>
          <p>Perhatikan nomor Anda pada layar monitor</p>
        </div>
      </div>
    `;

    // Setup action buttons in modal footer
    const printBtn = document.getElementById('btn-print-ticket');
    if (printBtn) {
      printBtn.onclick = () => window.print();
    }

    const trackBtn = document.getElementById('btn-open-tracking');
    if (trackBtn) {
      if (trackBtn.tagName === 'A') {
        trackBtn.href = `/tracking.html?ticket=${encodeURIComponent(ticket.ticketCode)}`;
      }
      trackBtn.onclick = (e) => {
        if (window.app) {
          e.preventDefault();
          receiptModal.classList.remove('active');
          window.app.switchView('tracking');
          if (window.TrackingModule) {
            const trackInput = document.getElementById('tracking-input-code');
            if (trackInput) trackInput.value = ticket.ticketCode;
            window.TrackingModule.searchTicket(ticket.ticketCode);
          }
        }
      };
    }

    receiptModal.classList.add('active');
  },

  closeReceiptModal() {
    const receiptModal = document.getElementById('ticket-receipt-modal');
    if (receiptModal) receiptModal.classList.remove('active');
  }
};

window.KioskModule = KioskModule;
