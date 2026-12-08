// ==========================================================================
// SIANTRI - Google / Gmail Sign-In Helper (GIS OAuth + Demo Fallback)
// ==========================================================================

const GoogleAuth = {
  config: { configured: false, clientId: '' },
  configPromise: null,
  gsiPromise: null,
  activeRequest: null,

  GOOGLE_SVG: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink:0;"><path fill="#EA4335" d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#34A853" d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/></svg>`,

  async loadConfig(force = false) {
    if (!force && this.configPromise) return this.configPromise;
    this.configPromise = (async () => {
      try {
        const res = await fetch('/api/auth/google/config', { cache: 'no-store' });
        if (res.ok) {
          this.config = await res.json();
        }
      } catch (e) {
        this.config = { configured: false, clientId: '' };
      }
      return this.config;
    })();
    return this.configPromise;
  },

  loadGsiScript() {
    if (this.gsiPromise) return this.gsiPromise;
    if (window.google?.accounts?.id) return Promise.resolve(true);

    this.gsiPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
    return this.gsiPromise;
  },

  async renderButton(containerId, { mode = 'customer', label = 'Masuk dengan Gmail', onSuccess, onError } = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const cfg = await this.loadConfig();

    if (cfg.configured && cfg.clientId) {
      const loaded = await this.loadGsiScript();
      if (loaded && window.google?.accounts?.id) {
        container.innerHTML = '';
        const target = document.createElement('div');
        target.style.display = 'flex';
        target.style.justifyContent = 'center';
        container.appendChild(target);

        window.google.accounts.id.initialize({
          client_id: cfg.clientId,
          callback: async (response) => {
            await this.verifyCredential({ credential: response.credential, mode, onSuccess, onError });
          }
        });

        window.google.accounts.id.renderButton(target, {
          theme: 'filled_black',
          size: 'large',
          type: 'standard',
          shape: 'rectangular',
          text: 'signin_with',
          width: Math.min(container.clientWidth || 320, 360)
        });
        return;
      }
    }

    // Fallback clean button (opens demo Gmail modal or if Google script offline)
    container.innerHTML = '';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline';
    btn.style.width = '100%';
    btn.style.height = '40px';
    btn.innerHTML = `${this.GOOGLE_SVG}<span>${label}</span>`;
    btn.onclick = () => this.openDemoModal({ mode, onSuccess, onError });
    container.appendChild(btn);
  },

  async verifyCredential({ credential, mode, demoEmail, demoName, onSuccess, onError }) {
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, mode, demoEmail, demoName })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal masuk dengan Gmail');
      }
      if (onSuccess) onSuccess(data);
    } catch (err) {
      if (onError) onError(err.message);
      else alert(err.message);
    }
  },

  ensureDemoModal() {
    let modal = document.getElementById('google-demo-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'google-demo-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-container" style="max-width: 440px;">
        <div class="modal-header">
          <h3 class="modal-title" style="display: flex; align-items: center; gap: 8px;">
            ${this.GOOGLE_SVG}
            <span>Masuk dengan Gmail</span>
          </h3>
          <button type="button" class="btn btn-icon btn-outline" id="gdemo-close" aria-label="Tutup">
            <svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <form id="gdemo-form">
          <div class="modal-body">
            <div id="gdemo-err" style="display: none; background: var(--rose-bg); border: 1px solid var(--rose-border); color: var(--rose); padding: 12px; border-radius: var(--radius-md); font-size: 13px; margin-bottom: 16px;"></div>

            <div style="background: var(--bg-deepest); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; font-size: 12px; color: var(--text-muted); margin-bottom: 16px;">
              Mode simulasi aktif karena Google Client ID belum diisi di Pengaturan Sistem.
            </div>

            <div class="form-group">
              <label class="form-label">Alamat Gmail</label>
              <input type="email" id="gdemo-email" class="form-control font-mono" placeholder="nama@gmail.com" required />
            </div>

            <div class="form-group" id="gdemo-name-group">
              <label class="form-label">Nama lengkap</label>
              <input type="text" id="gdemo-name" class="form-control" placeholder="Nama lengkap" />
            </div>

            <div id="gdemo-quick-staff" style="display: none; background: var(--bg-deepest); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px;">
              <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 8px;">Akun Gmail petugas terdaftar</span>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button type="button" class="btn btn-outline gdemo-chip" data-email="admin@gmail.com" style="height: 32px; padding: 0 10px; font-size: 12px;">admin@gmail.com</button>
                <button type="button" class="btn btn-outline gdemo-chip" data-email="petugas1@gmail.com" style="height: 32px; padding: 0 10px; font-size: 12px;">petugas1@gmail.com</button>
                <button type="button" class="btn btn-outline gdemo-chip" data-email="petugas2@gmail.com" style="height: 32px; padding: 0 10px; font-size: 12px;">petugas2@gmail.com</button>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="gdemo-cancel">Batal</button>
            <button type="submit" class="btn btn-primary" id="gdemo-submit">Lanjutkan dengan Gmail</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.classList.remove('active');
    modal.querySelector('#gdemo-close').onclick = closeModal;
    modal.querySelector('#gdemo-cancel').onclick = closeModal;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelectorAll('.gdemo-chip').forEach((chip) => {
      chip.onclick = () => {
        modal.querySelector('#gdemo-email').value = chip.dataset.email;
      };
    });

    modal.querySelector('#gdemo-form').onsubmit = async (e) => {
      e.preventDefault();
      if (!this.activeRequest) return;
      const errBox = modal.querySelector('#gdemo-err');
      errBox.style.display = 'none';

      const email = modal.querySelector('#gdemo-email').value.trim();
      const name = modal.querySelector('#gdemo-name').value.trim();
      const submitBtn = modal.querySelector('#gdemo-submit');
      submitBtn.disabled = true;

      const { mode, onSuccess, onError } = this.activeRequest;
      await this.verifyCredential({
        mode,
        demoEmail: email,
        demoName: name,
        onSuccess: (data) => {
          closeModal();
          if (onSuccess) onSuccess(data);
        },
        onError: (msg) => {
          errBox.textContent = msg;
          errBox.style.display = 'block';
          if (onError) onError(msg);
        }
      });
      submitBtn.disabled = false;
    };

    return modal;
  },

  openDemoModal(opts) {
    this.activeRequest = opts;
    const modal = this.ensureDemoModal();
    const isStaff = opts.mode === 'staff';
    modal.querySelector('#gdemo-err').style.display = 'none';
    modal.querySelector('#gdemo-email').value = isStaff ? 'admin@gmail.com' : '';
    modal.querySelector('#gdemo-name').value = '';
    modal.querySelector('#gdemo-name-group').style.display = isStaff ? 'none' : 'block';
    modal.querySelector('#gdemo-quick-staff').style.display = isStaff ? 'block' : 'none';
    modal.classList.add('active');
  }
};

window.GoogleAuth = GoogleAuth;
