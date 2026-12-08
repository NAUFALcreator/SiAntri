// ==========================================================================
// SIANTRI - Customer Virtual Assistant Widget
// ==========================================================================

(function () {
  const AssistantWidget = {
    isOpen: false,
    isSending: false,
    messages: [
      {
        role: 'assistant',
        text: 'Halo. Tanyakan estimasi waktu tunggu, status kode tiket, atau layanan yang sesuai untuk urusan Anda.',
        quickActions: []
      }
    ],

    init() {
      this.mountUI();
      this.renderMessages();
    },

    mountUI() {
      if (document.getElementById('siantri-ai-fab')) return;

      const isMobilePage = Boolean(document.querySelector('.mobile-bottom-nav'));
      const bottomOffset = isMobilePage ? '80px' : '24px';

      const msgIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
      const closeIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

      const fab = document.createElement('button');
      fab.id = 'siantri-ai-fab';
      fab.type = 'button';
      fab.className = 'btn btn-primary';
      fab.style.cssText = `position: fixed; right: 20px; bottom: ${bottomOffset}; z-index: 950; height: 44px; padding: 0 16px; border-radius: 12px; box-shadow: var(--shadow-lg);`;
      fab.innerHTML = `${msgIcon}<span>Asisten</span>`;
      fab.onclick = () => this.toggle();
      document.body.appendChild(fab);

      const panel = document.createElement('div');
      panel.id = 'siantri-ai-panel';
      panel.style.cssText = `position: fixed; right: 20px; bottom: calc(${bottomOffset} + 56px); width: min(380px, calc(100vw - 32px)); max-height: 520px; background: var(--bg-surface); border: 1px solid var(--border-strong); border-radius: 16px; box-shadow: var(--shadow-lg); z-index: 960; display: none; flex-direction: column; overflow: hidden;`;
      panel.innerHTML = `
        <div style="padding: 12px 16px; background: var(--bg-deepest); border-bottom: 1px solid var(--border-color); display: flex; align-items: center; justify-content: space-between;">
          <div>
            <div style="font-size: 14px; font-weight: 500; color: var(--text-main);">Asisten layanan SIANTRI</div>
            <div style="font-size: 12px; color: var(--text-dim);">Informasi antrean dan rekomendasi layanan</div>
          </div>
          <button type="button" id="ai-panel-close" class="btn btn-icon btn-outline" style="width: 32px; height: 32px;" aria-label="Tutup">${closeIcon}</button>
        </div>

        <div id="ai-chat-messages" style="flex: 1; padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; min-height: 220px; max-height: 320px;"></div>

        <div style="padding: 8px 12px; border-top: 1px solid var(--border-color); display: flex; gap: 6px; overflow-x: auto;">
          <button type="button" class="btn btn-outline ai-prompt-chip" data-q="Layanan mana yang paling cepat?" style="height: 28px; padding: 0 10px; font-size: 12px;">Tercepat</button>
          <button type="button" class="btn btn-outline ai-prompt-chip" data-q="Status antrean saya" style="height: 28px; padding: 0 10px; font-size: 12px;">Status tiket</button>
          <button type="button" class="btn btn-outline ai-prompt-chip" data-q="Saya mau urus KTP atau KK" style="height: 28px; padding: 0 10px; font-size: 12px;">Urus KTP</button>
          <button type="button" class="btn btn-outline ai-prompt-chip" data-q="Jam buka dan lokasi kantor?" style="height: 28px; padding: 0 10px; font-size: 12px;">Jam layanan</button>
        </div>

        <form id="ai-chat-form" style="padding: 12px; background: var(--bg-deepest); border-top: 1px solid var(--border-color); display: flex; gap: 8px;">
          <input type="text" id="ai-chat-input" class="form-control" placeholder="Tulis pertanyaan atau kode tiket" style="min-height: 36px; height: 36px; font-size: 13px;" />
          <button type="submit" id="ai-chat-send" class="btn btn-primary" style="height: 36px; padding: 0 14px;">Kirim</button>
        </form>
      `;
      document.body.appendChild(panel);

      panel.querySelector('#ai-panel-close').onclick = () => this.toggle(false);
      panel.querySelectorAll('.ai-prompt-chip').forEach(btn => {
        btn.onclick = () => this.sendMessage(btn.dataset.q);
      });
      panel.querySelector('#ai-chat-form').onsubmit = (e) => {
        e.preventDefault();
        const input = panel.querySelector('#ai-chat-input');
        const val = input.value.trim();
        if (!val) return;
        input.value = '';
        this.sendMessage(val);
      };
    },

    toggle(forceState) {
      const panel = document.getElementById('siantri-ai-panel');
      if (!panel) return;
      this.isOpen = typeof forceState === 'boolean' ? forceState : !this.isOpen;
      panel.style.display = this.isOpen ? 'flex' : 'none';
      if (this.isOpen) {
        const input = document.getElementById('ai-chat-input');
        if (input) input.focus();
      }
    },

    getActiveTicketCode() {
      if (window.TrackingModule?.activeTicketCode) return window.TrackingModule.activeTicketCode;
      if (window.MobileApp?.myTicket?.ticketCode) return window.MobileApp.myTicket.ticketCode;
      return '';
    },

    async sendMessage(text) {
      if (this.isSending || !text) return;
      this.messages.push({ role: 'user', text, quickActions: [] });
      this.renderMessages();

      const sendBtn = document.getElementById('ai-chat-send');
      this.isSending = true;
      if (sendBtn) sendBtn.disabled = true;

      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            ticketCode: this.getActiveTicketCode()
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memproses pertanyaan');

        this.messages.push({
          role: 'assistant',
          text: data.reply,
          quickActions: data.quickActions || []
        });
      } catch (e) {
        this.messages.push({
          role: 'assistant',
          text: 'Maaf, asisten belum dapat terhubung ke server saat ini.',
          quickActions: []
        });
      } finally {
        this.isSending = false;
        if (sendBtn) sendBtn.disabled = false;
        this.renderMessages();
      }
    },

    handleAction(action) {
      if (action.type === 'take_ticket' && action.serviceId) {
        this.toggle(false);
        if (window.MobileApp) {
          window.MobileApp.switchTab('take');
          window.MobileApp.openTakeForm(action.serviceId);
        } else if (window.KioskModule) {
          if (window.app) window.app.switchView('kiosk');
          window.KioskModule.selectService(action.serviceId);
        }
      } else if (action.type === 'track_ticket' && action.ticketCode) {
        this.toggle(false);
        if (window.MobileApp) {
          window.MobileApp.setAndTrackTicket(action.ticketCode);
          window.MobileApp.switchTab('ticket');
        } else if (window.TrackingModule) {
          if (window.app) window.app.switchView('tracking');
          const input = document.getElementById('tracking-input-code');
          if (input) input.value = action.ticketCode;
          window.TrackingModule.searchTicket(action.ticketCode);
        }
      }
    },

    renderMessages() {
      const box = document.getElementById('ai-chat-messages');
      if (!box) return;

      box.innerHTML = '';
      this.messages.forEach(msg => {
        const isUser = msg.role === 'user';
        const wrap = document.createElement('div');
        wrap.style.cssText = `display: flex; flex-direction: column; align-items: ${isUser ? 'flex-end' : 'flex-start'}; gap: 6px;`;

        const bubble = document.createElement('div');
        bubble.style.cssText = `max-width: 88%; padding: 10px 12px; border-radius: 12px; font-size: 13px; line-height: 1.45; ${
          isUser
            ? 'background: var(--primary); color: #ffffff;'
            : 'background: var(--bg-raised); border: 1px solid var(--border-color); color: var(--text-main);'
        }`;
        bubble.textContent = msg.text;
        wrap.appendChild(bubble);

        if (msg.quickActions && msg.quickActions.length > 0) {
          const actionsRow = document.createElement('div');
          actionsRow.style.cssText = 'display: flex; gap: 6px; flex-wrap: wrap;';
          msg.quickActions.forEach(act => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-outline';
            btn.style.cssText = 'height: 28px; padding: 0 10px; font-size: 12px;';
            btn.textContent = act.label;
            btn.onclick = () => this.handleAction(act);
            actionsRow.appendChild(btn);
          });
          wrap.appendChild(actionsRow);
        }

        box.appendChild(wrap);
      });
      box.scrollTop = box.scrollHeight;
    }
  };

  window.AssistantWidget = AssistantWidget;
  document.addEventListener('DOMContentLoaded', () => {
    AssistantWidget.init();
  });
})();
