// ==========================================================================
// SIANTRI - Personal Queue Tracking Module (Customer Mobile View)
// ==========================================================================

const TrackingModule = {
  activeTicketCode: null,
  currentData: null,
  pollTimer: null,
  lastAlertAhead: null,
  lastAlertStatus: null,

  init() {
    this.bindEvents();

    // Check if ticket code passed in URL (e.g. ?ticket=A-005)
    const urlParams = new URLSearchParams(window.location.search);
    const ticketFromUrl = urlParams.get('ticket');
    if (ticketFromUrl) {
      const input = document.getElementById('tracking-input-code');
      if (input) input.value = ticketFromUrl;
      this.searchTicket(ticketFromUrl);
    }

    // Listen to real-time socket events
    if (window.socketManager) {
      window.socketManager.on('ticket_called', (data) => {
        if (this.currentData && this.currentData.ticket) {
          if (data.ticket && data.ticket.ticketCode === this.currentData.ticket.ticketCode) {
            this.handleCalledAlert(data);
          }
          this.refreshCurrent();
        }
      });

      window.socketManager.on('ticket_completed', () => this.refreshCurrent());
      window.socketManager.on('ticket_skipped', () => this.refreshCurrent());
      window.socketManager.on('ticket_cancelled', () => this.refreshCurrent());
    }
  },

  bindEvents() {
    const searchBtn = document.getElementById('btn-search-tracking');
    const input = document.getElementById('tracking-input-code');

    if (searchBtn && input) {
      searchBtn.onclick = () => {
        const val = input.value.trim();
        if (val) this.searchTicket(val);
      };

      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          const val = input.value.trim();
          if (val) this.searchTicket(val);
        }
      };
    }

    const cancelBtn = document.getElementById('btn-cancel-my-ticket');
    if (cancelBtn) {
      cancelBtn.onclick = () => this.confirmCancelTicket();
    }
  },

  async searchTicket(query) {
    if (!query) return;
    this.activeTicketCode = query.toUpperCase();
    this.lastAlertAhead = null;
    this.lastAlertStatus = null;

    try {
      const res = await fetch(`/api/tickets/track/${encodeURIComponent(this.activeTicketCode)}`);
      if (!res.ok) {
        this.renderNotFound();
        return;
      }

      const data = await res.json();
      this.currentData = data;
      this.renderTracking(data);
      this.checkNearTurnAlert(data);
    } catch (e) {
      console.error("Tracking error:", e);
      this.renderNotFound();
    }
  },

  async refreshCurrent() {
    if (!this.activeTicketCode) return;
    try {
      const res = await fetch(`/api/tickets/track/${encodeURIComponent(this.activeTicketCode)}`);
      if (res.ok) {
        const data = await res.json();
        this.currentData = data;
        this.renderTracking(data);
        this.checkNearTurnAlert(data);
      }
    } catch (e) { }
  },

  checkNearTurnAlert(data) {
    if (!data || !data.ticket) return;

    // If waiting and waiting ahead is <= 2
    if (data.ticket.status === 'waiting') {
      if (data.waitingAhead <= 2 && this.lastAlertAhead !== data.waitingAhead) {
        this.lastAlertAhead = data.waitingAhead;
        if (window.audioEngine) {
          window.audioEngine.playAlertBeep();
        }
        if (window.app) {
          window.app.showToast(`Tinggal ${data.waitingAhead} antrean di depan Anda`, 'warning');
        }
      }
    } else if (data.ticket.status === 'calling' || data.ticket.status === 'serving') {
      // Trigger calling notification once when entering calling state
      if (this.lastAlertStatus !== data.ticket.status) {
        this.lastAlertStatus = data.ticket.status;
        if (window.audioEngine) {
          window.audioEngine.playAlertBeep();
        }
      }
    }
  },

  handleCalledAlert(data) {
    if (window.audioEngine) {
      window.audioEngine.announceCall(data.ticket.ticketCode, data.counter ? data.counter.name : 'Loket Pelayanan');
    }
  },

  renderNotFound() {
    const container = document.getElementById('tracking-result-card');
    if (!container) return;

    const searchSvg = window.uiIcon ? window.uiIcon('search', 24) : '';
    container.innerHTML = `
      <div style="text-align: center; padding: 32px 16px;">
        <div style="color: var(--text-dim); margin-bottom: 12px;">${searchSvg}</div>
        <h3 style="font-size: 16px; font-weight: 500; color: var(--text-main); margin-bottom: 8px;">Nomor antrean tidak ditemukan</h3>
        <p style="font-size: 13px; color: var(--text-muted); max-width: 320px; margin: 0 auto;">
          Pastikan format kode tiket sesuai (contoh A-001) dan periksa kembali struk Anda.
        </p>
      </div>
    `;
    container.style.display = 'block';

    const cancelBtn = document.getElementById('btn-cancel-my-ticket');
    if (cancelBtn) cancelBtn.style.display = 'none';
  },

  renderTracking(data) {
    const container = document.getElementById('tracking-result-card');
    if (!container) return;

    const { ticket, service, waitingAhead, position, estimatedWaitMinutes, waitPrediction, currentCalling } = data;
    const waitRangeNote = waitPrediction
      ? `${waitPrediction.rangeMinutes.min}-${waitPrediction.rangeMinutes.max} mnt · ${waitPrediction.activeCountersCount} loket aktif`
      : '';
    const cancelBtn = document.getElementById('btn-cancel-my-ticket');

    let statusBadgeHtml = '';
    let statusNoticeHtml = '';
    let isCancellable = ticket.status === 'waiting';

    const bellSvg = window.uiIcon ? window.uiIcon('bell', 18) : '';

    if (ticket.status === 'waiting') {
      statusBadgeHtml = `<span class="badge badge-waiting">Menunggu</span>`;

      if (waitingAhead <= 2) {
        statusNoticeHtml = `
          <div style="background: var(--amber-bg); border: 1px solid var(--amber-border); border-radius: var(--radius-md); padding: 12px; margin-top: 16px; display: flex; align-items: flex-start; gap: 10px;">
            <span style="color: var(--amber); display: inline-flex; margin-top: 2px;">${bellSvg}</span>
            <div>
              <div style="color: var(--amber); font-size: 13px; font-weight: 500;">Giliran Anda sebentar lagi</div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">Harap mendekat ke area loket pelayanan</div>
            </div>
          </div>
        `;
      }
    } else if (ticket.status === 'calling') {
      statusBadgeHtml = `<span class="badge badge-calling"><span class="live-dot"></span><span>Sedang dipanggil</span></span>`;
      statusNoticeHtml = `
        <div style="background: var(--emerald-bg); border: 1px solid var(--emerald-border); border-radius: var(--radius-lg); padding: 16px; margin-top: 16px; text-align: center;">
          <div style="color: var(--emerald); font-size: 15px; font-weight: 500; margin-bottom: 4px;">Giliran Anda sekarang</div>
          <p style="font-size: 14px; color: var(--text-main);">
            Menuju ke <strong style="color: var(--emerald); font-weight: 600;">${ticket.counterName || 'Loket pelayanan'}</strong>
          </p>
          <span style="font-size: 12px; color: var(--text-muted); display: block; margin-top: 4px;">Petugas: ${ticket.staffName || 'Petugas'}</span>
        </div>
      `;
    } else if (ticket.status === 'completed') {
      statusBadgeHtml = `<span class="badge badge-completed">Selesai dilayani</span>`;
      statusNoticeHtml = `
        <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; margin-top: 16px; text-align: center;">
          <div style="color: var(--text-main); font-size: 13px; font-weight: 500;">Pelayanan selesai</div>
          <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Terima kasih telah menggunakan layanan SIANTRI</p>
        </div>
      `;
    } else if (ticket.status === 'skipped') {
      statusBadgeHtml = `<span class="badge badge-skipped">Dilewati</span>`;
      statusNoticeHtml = `
        <div style="background: var(--rose-bg); border: 1px solid var(--rose-border); border-radius: var(--radius-md); padding: 12px; margin-top: 16px; text-align: center;">
          <div style="color: var(--rose); font-size: 13px; font-weight: 500;">Nomor antrean dilewati</div>
          <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Hubungi meja informasi untuk konfirmasi panggilan ulang</p>
        </div>
      `;
    } else if (ticket.status === 'cancelled') {
      statusBadgeHtml = `<span class="badge badge-cancelled">Dibatalkan</span>`;
    }

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px dashed var(--border-strong);">
        <div>
          <span style="font-size: 12px; color: var(--text-dim);">Layanan</span>
          <h3 style="font-size: 15px; font-weight: 500; color: var(--text-main); margin-top: 2px;">${ticket.serviceName}</h3>
          <span style="font-size: 12px; color: var(--text-muted); display: block; margin-top: 2px;">Pemohon: ${ticket.customerName || '-'}</span>
        </div>
        <div>${statusBadgeHtml}</div>
      </div>

      <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: 20px; text-align: center; margin-bottom: 16px;">
        <span style="font-size: 12px; color: var(--text-dim);">Nomor tiket</span>
        <div class="font-mono" style="font-size: 48px; font-weight: 600; color: var(--text-main); line-height: 1.05; margin: 8px 0;">
          ${ticket.ticketCode}
        </div>
        <span class="font-mono" style="font-size: 12px; color: var(--text-dim);">
          Diambil pukul ${new Date(ticket.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
        </span>
      </div>

      ${ticket.status === 'waiting' ? `
        <div class="grid-2" style="margin-bottom: 12px;">
          <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; text-align: center;">
            <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 4px;">Di depan Anda</span>
            <span class="font-mono" style="font-size: 22px; font-weight: 500; color: var(--amber);">${waitingAhead} orang</span>
          </div>
          <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; text-align: center;">
            <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 4px;">Prediksi tunggu</span>
            <span class="font-mono" style="font-size: 22px; font-weight: 500; color: var(--cyan);">~${estimatedWaitMinutes} mnt</span>
            ${waitRangeNote ? `<span class="font-mono" style="font-size: 11px; color: var(--text-dim); display: block; margin-top: 4px;">${waitRangeNote}</span>` : ''}
          </div>
        </div>

        <div style="background: var(--bg-card); border-radius: var(--radius-md); padding: 10px 12px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; border: 1px solid var(--border-color);">
          <span style="color: var(--text-muted);">Sedang dipanggil</span>
          <span class="font-mono" style="color: var(--text-main); font-size: 14px; font-weight: 500;">${currentCalling}</span>
        </div>
      ` : ''}

      ${statusNoticeHtml}
    `;

    container.style.display = 'block';

    if (cancelBtn) {
      cancelBtn.style.display = isCancellable ? 'inline-flex' : 'none';
    }
  },

  confirmCancelTicket() {
    if (!this.currentData || !this.currentData.ticket) return;

    const ticketCode = this.currentData.ticket.ticketCode;
    const ok = confirm(`Batalkan nomor antrean ${ticketCode}? Tindakan ini tidak dapat diulang.`);
    if (!ok) return;

    this.executeCancelTicket();
  },

  async executeCancelTicket() {
    if (!this.currentData || !this.currentData.ticket) return;

    try {
      const res = await fetch(`/api/tickets/cancel/${this.currentData.ticket.id}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal membatalkan tiket');

      if (window.app) window.app.showToast('Nomor antrean berhasil dibatalkan', 'info');
      this.refreshCurrent();
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  }
};

window.TrackingModule = TrackingModule;
