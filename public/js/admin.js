// ==========================================================================
// SIANTRI - Admin Dashboard & Master Data Management Module
// ==========================================================================

const AdminModule = {
  currentTab: 'overview',
  services: [],
  counters: [],
  users: [],
  settings: {},
  reportData: null,

  async init() {
    this.bindSubNav();
    await this.loadAll();
    this.bindEvents();

    if (window.socketManager) {
      window.socketManager.on('ticket_called', () => this.refreshIfActive());
      window.socketManager.on('ticket_created', () => this.refreshIfActive());
      window.socketManager.on('ticket_completed', () => this.refreshIfActive());
      window.socketManager.on('ticket_skipped', () => this.refreshIfActive());
      window.socketManager.on('ticket_cancelled', () => this.refreshIfActive());
    }
  },

  refreshIfActive() {
    if (this.currentTab === 'overview') {
      this.loadOverview();
    } else if (this.currentTab === 'reports') {
      this.loadReports();
    }
  },

  async loadAll() {
    try {
      const [resS, resC, resU, resSet] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/counters'),
        fetch('/api/users'),
        fetch('/api/settings')
      ]);

      this.services = await resS.json();
      this.counters = await resC.json();
      this.users = await resU.json();
      this.settings = await resSet.json();

      this.renderCurrentTab();
    } catch (e) {
      console.error("Admin loadAll error:", e);
    }
  },

  bindSubNav() {
    const tabs = document.querySelectorAll('.admin-subnav-btn');
    tabs.forEach(btn => {
      btn.onclick = () => {
        tabs.forEach(t => t.classList.remove('active'));
        btn.classList.add('active');
        this.currentTab = btn.dataset.tab;
        this.renderCurrentTab();
      };
    });
  },

  renderCurrentTab() {
    document.querySelectorAll('.admin-subtab-pane').forEach(p => p.style.display = 'none');
    const pane = document.getElementById(`admin-pane-${this.currentTab}`);
    if (pane) pane.style.display = 'block';

    switch (this.currentTab) {
      case 'overview':
        this.loadOverview();
        break;
      case 'services':
        this.renderServicesTable();
        break;
      case 'counters':
        this.renderCountersTable();
        break;
      case 'users':
        this.renderUsersTable();
        break;
      case 'reports':
        this.loadReports();
        break;
      case 'settings':
        this.populateSettingsForm();
        break;
    }
  },

  // --------------------------------------------------------------------------
  // TAB 1: OVERVIEW & LIVE COUNTERS
  // --------------------------------------------------------------------------
  async loadOverview() {
    try {
      const [resMon, resC] = await Promise.all([
        fetch('/api/monitor'),
        fetch('/api/counters')
      ]);
      const monState = await resMon.json();
      const counters = await resC.json();

      const totalEl = document.getElementById('admin-kpi-total');
      const waitingEl = document.getElementById('admin-kpi-waiting');
      const completedEl = document.getElementById('admin-kpi-completed');
      const activeCallEl = document.getElementById('admin-kpi-activecall');

      if (totalEl) totalEl.textContent = monState.stats.total;
      if (waitingEl) waitingEl.textContent = monState.stats.waiting;
      if (completedEl) completedEl.textContent = monState.stats.completed;
      if (activeCallEl) activeCallEl.textContent = monState.currentCall ? monState.currentCall.ticketCode : '-';

      const grid = document.getElementById('admin-overview-counters-grid');
      if (grid) {
        grid.innerHTML = counters.map(c => `
          <div class="card" style="padding: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <h3 style="font-size: 15px; font-weight: 500; color: var(--text-main);">${c.name}</h3>
              <span class="badge ${c.currentTicket ? 'badge-calling' : 'badge-completed'}">
                ${c.currentTicket ? '<span class="live-dot"></span><span>Melayani</span>' : 'Siap'}
              </span>
            </div>
            <div style="background: var(--bg-deepest); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; text-align: center; margin-bottom: 12px;">
              <span style="font-size: 12px; color: var(--text-dim); display: block; margin-bottom: 4px;">Nomor aktif</span>
              <div class="font-mono" style="font-size: 24px; font-weight: 500; color: ${c.currentTicket ? 'var(--emerald)' : 'var(--text-dim)'};">
                ${c.currentTicket ? c.currentTicket.ticketCode : '---'}
              </div>
            </div>
            <div style="font-size: 12px; color: var(--text-dim); display: flex; justify-content: space-between;">
              <span>Petugas</span>
              <span style="color: var(--text-muted);">${c.staffName}</span>
            </div>
          </div>
        `).join('');
      }
    } catch (e) {
      console.error("Overview error:", e);
    }
    this.loadSmartRouting();
  },

  async loadSmartRouting() {
    const listEl = document.getElementById('admin-ai-routing-list');
    const toggleEl = document.getElementById('toggle-auto-routing');
    if (!listEl) return;

    try {
      const res = await fetch('/api/ai/routing', { cache: 'no-store' });
      const data = await res.json();
      if (toggleEl) toggleEl.checked = Boolean(data.autoSmartRouting);

      const recs = data.recommendations || [];
      if (recs.length === 0) {
        listEl.innerHTML = `<div style="background: var(--bg-deepest); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px 16px; font-size: 13px; color: var(--text-muted);">Beban antrean antar loket saat ini seimbang. Belum ada penyesuaian alokasi yang diperlukan.</div>`;
        return;
      }

      listEl.innerHTML = recs.map(r => `
        <div style="background: var(--bg-deepest); border: 1px solid ${r.priority === 'tinggi' ? 'var(--amber-border)' : 'var(--border-color)'}; border-radius: var(--radius-md); padding: 12px 16px; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;">
          <div style="flex: 1; min-width: 240px;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              <span class="badge ${r.priority === 'tinggi' ? 'badge-waiting' : 'badge-completed'}">${r.priority === 'tinggi' ? 'Prioritas tinggi' : 'Saran'}</span>
              <strong style="font-size: 14px; font-weight: 500; color: var(--text-main);">${r.title}</strong>
            </div>
            <div style="font-size: 12px; color: var(--text-muted);">${r.reason} · <span style="color: var(--emerald);">${r.impact}</span></div>
          </div>
          <button type="button" class="btn btn-outline" style="height: 32px; padding: 0 12px; font-size: 12px;" onclick="AdminModule.applyRoutingRecommendation('${r.actionType}', '${r.counterId}', '${r.serviceId}')">
            Terapkan
          </button>
        </div>
      `).join('');
    } catch (e) {
      listEl.innerHTML = `<div style="font-size: 13px; color: var(--text-dim);">Gagal memuat rekomendasi routing</div>`;
    }
  },

  async applyRoutingRecommendation(actionType, counterId, serviceId) {
    try {
      const res = await fetch('/api/ai/routing/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType, counterId, serviceId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menerapkan routing');
      if (window.app) window.app.showToast(data.message, 'success');
      await this.loadAll();
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async autoBalanceRouting() {
    try {
      const res = await fetch('/api/ai/routing/auto-balance', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyeimbangkan loket');
      if (window.app) window.app.showToast(data.message, 'info');
      await this.loadAll();
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async toggleAutoRouting(enabled) {
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoSmartRouting: Boolean(enabled) })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah auto-routing');
      if (window.app) window.app.showToast(enabled ? 'Auto-routing diaktifkan' : 'Auto-routing dimatikan', 'info');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  // --------------------------------------------------------------------------
  // TAB 2: MASTER DATA LAYANAN (SERVICES)
  // --------------------------------------------------------------------------
  renderServicesTable() {
    const tbody = document.getElementById('admin-services-tbody');
    if (!tbody) return;

    if (this.services.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">Belum ada layanan</td></tr>`;
      return;
    }

    const editSvg = window.uiIcon ? window.uiIcon('edit', 14) : 'Edit';
    const trashSvg = window.uiIcon ? window.uiIcon('trash', 14) : 'Hapus';

    tbody.innerHTML = this.services.map(s => `
      <tr>
        <td>
          <span class="font-mono" style="background: var(--bg-raised); border: 1px solid var(--border-strong); color: ${s.color || 'var(--text-main)'}; width: 32px; height: 32px; border-radius: var(--radius-sm); display: inline-flex; align-items: center; justify-content: center; font-weight: 600;">
            ${s.code}
          </span>
        </td>
        <td>
          <div style="color: var(--text-main); font-size: 14px; font-weight: 500;">${s.name}</div>
          <p style="font-size: 12px; color: var(--text-dim); margin-top: 2px;">${s.description || '-'}</p>
        </td>
        <td class="font-mono" style="color: var(--text-muted);">${s.avgDuration} menit</td>
        <td>
          <span class="badge ${s.active !== false ? 'badge-completed' : 'badge-cancelled'}">
            ${s.active !== false ? 'Aktif' : 'Nonaktif'}
          </span>
        </td>
        <td>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-outline" style="height: 32px; padding: 0 10px; font-size: 12px;" onclick="AdminModule.openEditServiceModal('${s.id}')" title="Edit layanan">
              ${editSvg}
              <span>Edit</span>
            </button>
            <button class="btn btn-outline" style="height: 32px; width: 32px; padding: 0; color: var(--rose);" onclick="AdminModule.deleteService('${s.id}')" title="Hapus layanan">
              ${trashSvg}
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  openAddServiceModal() {
    document.getElementById('service-modal-title').textContent = 'Tambah Layanan Baru';
    document.getElementById('service-form-id').value = '';
    document.getElementById('service-form-code').value = '';
    document.getElementById('service-form-name').value = '';
    document.getElementById('service-form-desc').value = '';
    document.getElementById('service-form-duration').value = '10';
    document.getElementById('service-form-color').value = '#2563eb';
    document.getElementById('service-modal').classList.add('active');
  },

  openEditServiceModal(id) {
    const s = this.services.find(x => x.id === id);
    if (!s) return;

    document.getElementById('service-modal-title').textContent = 'Edit Layanan';
    document.getElementById('service-form-id').value = s.id;
    document.getElementById('service-form-code').value = s.code;
    document.getElementById('service-form-name').value = s.name;
    document.getElementById('service-form-desc').value = s.description || '';
    document.getElementById('service-form-duration').value = s.avgDuration || 10;
    document.getElementById('service-form-color').value = s.color || '#2563eb';
    document.getElementById('service-modal').classList.add('active');
  },

  closeServiceModal() {
    document.getElementById('service-modal').classList.remove('active');
  },

  async saveService() {
    const id = document.getElementById('service-form-id').value;
    const code = document.getElementById('service-form-code').value.trim();
    const name = document.getElementById('service-form-name').value.trim();
    const description = document.getElementById('service-form-desc').value.trim();
    const avgDuration = Number(document.getElementById('service-form-duration').value) || 10;
    const color = document.getElementById('service-form-color').value;

    if (!code || !name) {
      alert("Kode dan nama layanan wajib diisi");
      return;
    }

    try {
      if (id) {
        // Update
        const res = await fetch(`/api/services/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, name, description, avgDuration, color })
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Gagal update layanan');
        }
      } else {
        // Create
        const res = await fetch('/api/services', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, name, description, avgDuration, color })
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Gagal menambah layanan');
        }
      }

      this.closeServiceModal();
      await this.loadAll();
      if (window.app) window.app.showToast('Layanan disimpan', 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async deleteService(id) {
    const s = this.services.find(x => x.id === id);
    if (!s) return;
    if (!confirm(`Hapus layanan "${s.name}"?`)) return;

    try {
      const res = await fetch(`/api/services/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus');
      await this.loadAll();
      if (window.app) window.app.showToast('Layanan berhasil dihapus', 'info');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  // --------------------------------------------------------------------------
  // TAB 3: MASTER DATA LOKET (COUNTERS)
  // --------------------------------------------------------------------------
  renderCountersTable() {
    const tbody = document.getElementById('admin-counters-tbody');
    if (!tbody) return;

    if (this.counters.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 2rem;">Belum ada loket</td></tr>`;
      return;
    }

    const editSvg = window.uiIcon ? window.uiIcon('edit', 14) : 'Edit';
    const trashSvg = window.uiIcon ? window.uiIcon('trash', 14) : 'Hapus';

    tbody.innerHTML = this.counters.map(c => {
      const srvBadges = c.serviceIds.map(sid => {
        const s = this.services.find(x => x.id === sid);
        return s ? `<span class="badge" style="background: var(--bg-raised); color: var(--text-muted); border: 1px solid var(--border-color); font-size: 12px; margin-right: 4px;"><span style="width: 6px; height: 6px; border-radius: 50%; background: ${s.color || 'var(--primary)'}; display: inline-block;"></span><span>${s.code} · ${s.name}</span></span>` : '';
      }).join('');

      return `
        <tr>
          <td><span style="color: var(--text-main); font-size: 14px; font-weight: 500;">${c.name}</span></td>
          <td>${srvBadges || '<span style="color: var(--text-dim);">Semua layanan</span>'}</td>
          <td><span style="color: var(--text-muted); font-size: 13px;">${c.staffName || 'Belum ditugaskan'}</span></td>
          <td>
            <span class="badge ${c.status === 'active' ? 'badge-completed' : 'badge-cancelled'}">
              ${c.status === 'active' ? 'Buka' : 'Tutup'}
            </span>
          </td>
          <td>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-outline" style="height: 32px; padding: 0 10px; font-size: 12px;" onclick="AdminModule.openEditCounterModal('${c.id}')" title="Edit loket">
                ${editSvg}
                <span>Edit</span>
              </button>
              <button class="btn btn-outline" style="height: 32px; width: 32px; padding: 0; color: var(--rose);" onclick="AdminModule.deleteCounter('${c.id}')" title="Hapus loket">
                ${trashSvg}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddCounterModal() {
    document.getElementById('counter-modal-title').textContent = 'Tambah Loket Baru';
    document.getElementById('counter-form-id').value = '';
    document.getElementById('counter-form-name').value = `Loket ${this.counters.length + 1}`;

    this.populateCounterServiceCheckboxes([]);
    this.populateCounterStaffSelect(null);
    document.getElementById('counter-modal').classList.add('active');
  },

  openEditCounterModal(id) {
    const c = this.counters.find(x => x.id === id);
    if (!c) return;

    document.getElementById('counter-modal-title').textContent = 'Edit Loket';
    document.getElementById('counter-form-id').value = c.id;
    document.getElementById('counter-form-name').value = c.name;

    this.populateCounterServiceCheckboxes(c.serviceIds || []);
    this.populateCounterStaffSelect(c.assignedStaffId);
    document.getElementById('counter-modal').classList.add('active');
  },

  populateCounterServiceCheckboxes(selectedIds) {
    const container = document.getElementById('counter-form-services');
    if (!container) return;

    container.innerHTML = this.services.map(s => `
      <label style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: #fff; cursor: pointer; background: rgba(0,0,0,0.2); padding: 0.4rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <input type="checkbox" name="counter-service-item" value="${s.id}" ${selectedIds.includes(s.id) ? 'checked' : ''} />
        <span class="font-mono" style="color: ${s.color}; font-weight: 700;">[${s.code}]</span>
        ${s.name}
      </label>
    `).join('');
  },

  populateCounterStaffSelect(selectedStaffId) {
    const sel = document.getElementById('counter-form-staff');
    if (!sel) return;

    const staffUsers = this.users.filter(u => u.role === 'staff' || u.role === 'admin');
    sel.innerHTML = `
      <option value="">-- Pilih Petugas yang Bertugas --</option>
      ${staffUsers.map(u => `
        <option value="${u.id}" ${u.id === selectedStaffId ? 'selected' : ''}>${u.name} (@${u.username})</option>
      `).join('')}
    `;
  },

  closeCounterModal() {
    document.getElementById('counter-modal').classList.remove('active');
  },

  async saveCounter() {
    const id = document.getElementById('counter-form-id').value;
    const name = document.getElementById('counter-form-name').value.trim();
    const staffId = document.getElementById('counter-form-staff').value || null;

    const checked = Array.from(document.querySelectorAll('input[name="counter-service-item"]:checked')).map(el => el.value);

    if (!name) {
      alert("Nama loket wajib diisi");
      return;
    }

    try {
      if (id) {
        const res = await fetch(`/api/counters/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            serviceIds: checked,
            assignedStaffId: staffId
          })
        });
        if (!res.ok) throw new Error('Gagal update loket');
      } else {
        const res = await fetch('/api/counters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            serviceIds: checked,
            assignedStaffId: staffId
          })
        });
        if (!res.ok) throw new Error('Gagal tambah loket');
      }

      this.closeCounterModal();
      await this.loadAll();
      if (window.app) window.app.showToast('Loket disimpan', 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async deleteCounter(id) {
    const c = this.counters.find(x => x.id === id);
    if (!c) return;
    if (!confirm(`Hapus ${c.name}?`)) return;

    try {
      const res = await fetch(`/api/counters/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus');
      await this.loadAll();
      if (window.app) window.app.showToast('Loket berhasil dihapus', 'info');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  // --------------------------------------------------------------------------
  // TAB 4: MANAJEMEN USER / PETUGAS
  // --------------------------------------------------------------------------
  renderUsersTable() {
    const tbody = document.getElementById('admin-users-tbody');
    if (!tbody) return;

    const editSvg = window.uiIcon ? window.uiIcon('edit', 14) : 'Edit';
    const trashSvg = window.uiIcon ? window.uiIcon('trash', 14) : 'Hapus';

    tbody.innerHTML = this.users.map(u => {
      const counter = this.counters.find(c => c.id === u.assignedCounterId);
      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="user-avatar" style="width: 32px; height: 32px;">${u.name.charAt(0)}</span>
              <div>
                <div style="color: var(--text-main); font-size: 14px; font-weight: 500;">${u.name}</div>
                <span style="font-size: 12px; color: var(--text-dim); display: block;">@${u.username}${u.email ? ` · ${u.email}` : ''}</span>
              </div>
            </div>
          </td>
          <td>
            <span class="user-role-badge ${u.role === 'admin' ? 'role-admin' : 'role-staff'}">
              ${u.role === 'admin' ? 'Admin' : 'Staff'}
            </span>
          </td>
          <td><span style="font-size: 13px; color: var(--text-muted);">${counter ? counter.name : '-'}</span></td>
          <td>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-outline" style="height: 32px; padding: 0 10px; font-size: 12px;" onclick="AdminModule.openEditUserModal('${u.id}')" title="Edit akun">
                ${editSvg}
                <span>Edit</span>
              </button>
              ${u.username !== 'admin' ? `
                <button class="btn btn-outline" style="height: 32px; width: 32px; padding: 0; color: var(--rose);" onclick="AdminModule.deleteUser('${u.id}')" title="Hapus akun">
                  ${trashSvg}
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddUserModal() {
    document.getElementById('user-modal-title').textContent = 'Tambah Petugas Baru';
    document.getElementById('user-form-id').value = '';
    document.getElementById('user-form-name').value = '';
    const emailEl = document.getElementById('user-form-email');
    if (emailEl) emailEl.value = '';
    document.getElementById('user-form-username').value = '';
    document.getElementById('user-form-password').value = 'petugas123';
    document.getElementById('user-form-role').value = 'staff';

    this.populateUserCounterSelect(null);
    document.getElementById('user-modal').classList.add('active');
  },

  openEditUserModal(id) {
    const u = this.users.find(x => x.id === id);
    if (!u) return;

    document.getElementById('user-modal-title').textContent = 'Edit Akun Pengguna';
    document.getElementById('user-form-id').value = u.id;
    document.getElementById('user-form-name').value = u.name;
    const emailEl = document.getElementById('user-form-email');
    if (emailEl) emailEl.value = u.email || '';
    document.getElementById('user-form-username').value = u.username;
    document.getElementById('user-form-password').value = ''; // leave blank to keep
    document.getElementById('user-form-role').value = u.role;

    this.populateUserCounterSelect(u.assignedCounterId);
    document.getElementById('user-modal').classList.add('active');
  },

  populateUserCounterSelect(selectedCounterId) {
    const sel = document.getElementById('user-form-counter');
    if (!sel) return;

    sel.innerHTML = `
      <option value="">-- Tidak Ditugaskan --</option>
      ${this.counters.map(c => `
        <option value="${c.id}" ${c.id === selectedCounterId ? 'selected' : ''}>${c.name}</option>
      `).join('')}
    `;
  },

  closeUserModal() {
    document.getElementById('user-modal').classList.remove('active');
  },

  async saveUser() {
    const id = document.getElementById('user-form-id').value;
    const name = document.getElementById('user-form-name').value.trim();
    const email = document.getElementById('user-form-email')?.value.trim() || '';
    const username = document.getElementById('user-form-username').value.trim();
    const password = document.getElementById('user-form-password').value;
    const role = document.getElementById('user-form-role').value;
    const assignedCounterId = document.getElementById('user-form-counter').value || null;

    if (!name || !username) {
      alert("Nama dan username wajib diisi");
      return;
    }

    const payload = { name, email, username, role, assignedCounterId };
    if (password) payload.password = password;

    try {
      if (id) {
        const res = await fetch(`/api/users/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Gagal update user');
      } else {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Gagal tambah user');
      }

      this.closeUserModal();
      await this.loadAll();
      if (window.app) window.app.showToast('Akun disimpan', 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async deleteUser(id) {
    if (!confirm("Hapus pengguna ini?")) return;
    try {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus user');
      await this.loadAll();
      if (window.app) window.app.showToast('Pengguna dihapus', 'info');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  // --------------------------------------------------------------------------
  // TAB 5: LAPORAN & STATISTIK (ANALYTICS, HOURLY CHART, CSV EXPORT)
  // --------------------------------------------------------------------------
  async loadReports() {
    const startDate = document.getElementById('report-filter-start')?.value || '';
    const endDate = document.getElementById('report-filter-end')?.value || '';

    let url = '/api/reports';
    const params = [];
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (params.length > 0) url += `?${params.join('&')}`;

    try {
      const res = await fetch(url);
      const data = await res.json();
      this.reportData = data;

      // Summary KPIs
      const repTotal = document.getElementById('rep-total');
      const repCompleted = document.getElementById('rep-completed');
      const repSkipped = document.getElementById('rep-skipped');
      const repAvgWait = document.getElementById('rep-avgwait');
      const repAvgService = document.getElementById('rep-avgservice');

      if (repTotal) repTotal.textContent = data.summary.totalTickets;
      if (repCompleted) repCompleted.textContent = data.summary.completedCount;
      if (repSkipped) repSkipped.textContent = data.summary.skippedCount;
      if (repAvgWait) repAvgWait.textContent = `${data.summary.avgWaitMinutes} mnt`;
      if (repAvgService) repAvgService.textContent = `${data.summary.avgServiceMinutes} mnt`;

      // Render Hourly Chart
      this.renderHourlyChart(data.hourlyTraffic);

      // Render Counter Performance Bars
      this.renderCounterPerformance(data.counterPerformance);

      // Render Service Breakdown
      this.renderServiceBreakdown(data.serviceDistribution);

      // Render Transaction Table
      this.renderReportTicketsTable(data.tickets);
    } catch (e) {
      console.error("Load reports error:", e);
    }

    this.loadAiInsights(startDate, endDate);
  },

  async loadAiInsights(startDate = '', endDate = '') {
    const listEl = document.getElementById('ai-insights-list');
    const scoreEl = document.getElementById('ai-score-val');
    const slaEl = document.getElementById('ai-sla-val');
    const peakEl = document.getElementById('ai-peak-val');
    const narrEl = document.getElementById('ai-insights-narrative');
    if (!listEl) return;

    const params = [];
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    params.push('includeNarrative=1');

    try {
      const res = await fetch(`/api/ai/insights?${params.join('&')}`, { cache: 'no-store' });
      const data = await res.json();
      const m = data.metrics || {};

      if (scoreEl) scoreEl.textContent = m.healthScore ?? '-';
      if (slaEl) slaEl.textContent = m.slaCompliancePct !== undefined ? `${m.slaCompliancePct}%` : '-';
      if (peakEl) peakEl.textContent = m.peakHour ? `${m.peakHour.hour} (${m.peakHour.count})` : '-';

      if (narrEl) {
        if (data.executiveSummary) {
          narrEl.textContent = data.executiveSummary;
          narrEl.style.display = 'block';
        } else {
          narrEl.style.display = 'none';
        }
      }

      const insights = data.insights || [];
      if (insights.length === 0) {
        listEl.innerHTML = `<div style="grid-column: 1/-1; font-size: 13px; color: var(--text-dim);">Belum cukup data transaksi untuk analisis pola</div>`;
        return;
      }

      listEl.innerHTML = insights.map(ins => `
        <div style="background: var(--bg-deepest); border: 1px solid ${ins.type === 'warning' ? 'var(--amber-border)' : ins.type === 'positive' ? 'var(--emerald-border)' : 'var(--border-color)'}; border-radius: var(--radius-md); padding: 14px 16px;">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
            <span class="badge ${ins.type === 'warning' ? 'badge-waiting' : ins.type === 'positive' ? 'badge-calling' : 'badge-completed'}">${ins.type === 'warning' ? 'Perhatian' : ins.type === 'positive' ? 'Baik' : 'Pola'}</span>
            <strong style="font-size: 14px; font-weight: 500; color: var(--text-main);">${ins.title}</strong>
          </div>
          <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">${ins.detail}</p>
          <p style="font-size: 12px; color: var(--text-main);">${ins.recommendation}</p>
        </div>
      `).join('');
    } catch (e) {
      listEl.innerHTML = `<div style="font-size: 13px; color: var(--text-dim);">Gagal memuat analisis AI</div>`;
    }
  },

  renderHourlyChart(hourlyTraffic) {
    const container = document.getElementById('hourly-chart-container');
    if (!container) return;

    const hours = Object.keys(hourlyTraffic);
    const counts = Object.values(hourlyTraffic);
    const maxVal = Math.max(...counts, 8);
    const peakVal = Math.max(...counts, 0);

    container.innerHTML = `
      <div style="display: flex; align-items: flex-end; justify-content: space-between; height: 240px; gap: 12px; padding-top: 20px; border-bottom: 1px solid var(--border-color); background-image: linear-gradient(to top, rgba(238,240,245,0.05) 1px, transparent 1px); background-size: 100% 48px;">
        ${hours.map((hr, idx) => {
      const val = counts[idx];
      const heightPct = Math.round((val / maxVal) * 100);
      const isPeak = val > 0 && val === peakVal;
      return `
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end;" title="${hr}: ${val} tiket">
              <span class="font-mono" style="font-size: 12px; color: ${isPeak ? 'var(--text-main)' : 'var(--text-muted)'}; margin-bottom: 4px;">${val > 0 ? val : ''}</span>
              <div style="width: 100%; max-width: 40px; height: ${Math.max(heightPct, 3)}%; background: ${isPeak ? 'var(--primary)' : '#262c3a'}; border-radius: 6px 6px 0 0; transition: height 220ms var(--ease-out);"></div>
              <span class="font-mono" style="font-size: 12px; color: var(--text-dim); margin-top: 8px;">${hr.split(':')[0]}</span>
            </div>
          `;
    }).join('')}
      </div>
      <div style="font-size: 12px; color: var(--text-dim); margin-top: 12px;">
        Distribusi jumlah antrean per jam (08:00 - 16:00 WIB)
      </div>
    `;
  },

  renderCounterPerformance(perfList) {
    const container = document.getElementById('counter-perf-container');
    if (!container) return;

    if (perfList.length === 0) {
      container.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">Tidak ada data kinerja loket</p>`;
      return;
    }

    const maxServed = Math.max(...perfList.map(p => p.totalServed), 1);

    container.innerHTML = perfList.map(p => {
      const pct = Math.round((p.totalServed / maxServed) * 100);
      return `
        <div style="margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
            <span style="color: var(--text-main); font-weight: 500;">${p.counterName}</span>
            <span class="font-mono" style="color: var(--text-muted); font-size: 12px;">${p.totalServed} dilayani · ${p.avgServiceTime} mnt</span>
          </div>
          <div style="height: 8px; background: var(--bg-deepest); border-radius: 4px; overflow: hidden; border: 1px solid var(--border-color);">
            <div style="height: 100%; width: ${pct}%; background: var(--primary); border-radius: 4px;"></div>
          </div>
        </div>
      `;
    }).join('');
  },

  renderServiceBreakdown(distribution) {
    const container = document.getElementById('service-breakdown-container');
    if (!container) return;

    container.innerHTML = distribution.map(d => `
      <div style="background: var(--bg-deepest); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span class="font-mono" style="background: var(--bg-raised); border: 1px solid var(--border-strong); color: ${d.color || 'var(--text-main)'}; width: 28px; height: 28px; border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 13px;">
            ${d.serviceCode}
          </span>
          <span style="font-size: 14px; color: var(--text-main);">${d.serviceName}</span>
        </div>
        <div style="text-align: right;">
          <span class="font-mono" style="color: var(--text-main); font-size: 14px; font-weight: 500;">${d.count} tiket</span>
          <span class="font-mono" style="font-size: 12px; color: var(--text-dim); display: block;">${d.completed} selesai</span>
        </div>
      </div>
    `).join('');
  },

  renderReportTicketsTable(tickets) {
    const tbody = document.getElementById('report-tickets-tbody');
    if (!tbody) return;

    if (tickets.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">Tidak ada transaksi pada filter tanggal ini</td></tr>`;
      return;
    }

    tbody.innerHTML = tickets.map(t => `
      <tr>
        <td><strong class="font-mono" style="color: #fff;">${t.ticketCode}</strong></td>
        <td style="font-size: 0.82rem; color: #cbd5e1;">${t.serviceName}</td>
        <td style="font-size: 0.82rem;">${t.customerName || '-'}</td>
        <td style="font-size: 0.78rem; color: var(--text-dim);">${t.date}</td>
        <td><span class="badge ${t.status === 'completed' ? 'badge-completed' : t.status === 'skipped' ? 'badge-skipped' : t.status === 'cancelled' ? 'badge-cancelled' : t.status === 'calling' ? 'badge-calling' : 'badge-waiting'}">${t.status}</span></td>
        <td style="font-size: 0.82rem; color: #cbd5e1;">${t.counterName || '-'}</td>
        <td style="font-size: 0.78rem; color: var(--text-dim);">${t.staffName || '-'}</td>
      </tr>
    `).join('');
  },

  exportCSV() {
    const startDate = document.getElementById('report-filter-start')?.value || '';
    const endDate = document.getElementById('report-filter-end')?.value || '';
    let url = '/api/reports/export-csv';
    const params = [];
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (params.length > 0) url += `?${params.join('&')}`;

    window.location.href = url;
  },

  // --------------------------------------------------------------------------
  // TAB 6: PENGATURAN SISTEM & MANAJEMEN HARIAN
  // --------------------------------------------------------------------------
  populateSettingsForm() {
    const set = this.settings;
    if (!set) return;

    const nameEl = document.getElementById('setting-inst-name');
    const addrEl = document.getElementById('setting-inst-addr');
    const textEl = document.getElementById('setting-running-text');
    const resetTimeEl = document.getElementById('setting-reset-time');
    const voiceSpeedEl = document.getElementById('setting-voice-speed');
    const voicePitchEl = document.getElementById('setting-voice-pitch');
    const voiceStyleEl = document.getElementById('setting-voice-style');
    const speedValEl = document.getElementById('setting-speed-val');
    const pitchValEl = document.getElementById('setting-pitch-val');

    if (nameEl) nameEl.value = set.institutionName || '';
    if (addrEl) addrEl.value = set.institutionAddress || '';
    if (textEl) textEl.value = set.runningText || '';
    if (resetTimeEl) resetTimeEl.value = set.dailyResetTime || '00:00';
    if (voiceStyleEl) voiceStyleEl.value = set.smartVoiceStyle || 'informatif';
    if (voiceSpeedEl) {
      voiceSpeedEl.value = set.voiceSpeed || 1.0;
      if (speedValEl) speedValEl.textContent = `${set.voiceSpeed || 1.0}x`;
      voiceSpeedEl.oninput = (e) => {
        if (speedValEl) speedValEl.textContent = `${e.target.value}x`;
      };
    }
    if (voicePitchEl) {
      voicePitchEl.value = set.voicePitch || 1.0;
      if (pitchValEl) pitchValEl.textContent = `${set.voicePitch || 1.0}`;
      voicePitchEl.oninput = (e) => {
        if (pitchValEl) pitchValEl.textContent = `${e.target.value}`;
      };
    }

    this.loadSupabaseConfig();
    this.loadGoogleAuthConfig();
    this.loadAiConfig();
  },

  async loadAiConfig() {
    const badge = document.getElementById('ai-status-badge');
    try {
      const res = await fetch('/api/ai/config', { cache: 'no-store' });
      const data = await res.json();
      if (badge) {
        if (data.configured) {
          badge.textContent = 'Gemini AI aktif';
          badge.className = 'badge badge-calling';
        } else {
          badge.textContent = 'Analitik lokal';
          badge.className = 'badge badge-completed';
        }
      }
    } catch (e) { }
  },

  async saveAiConfig() {
    const geminiApiKey = document.getElementById('setting-gemini-key')?.value.trim() || '';
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geminiApiKey })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi AI');
      await this.loadAiConfig();
      if (window.app) window.app.showToast(data.message, 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async loadGoogleAuthConfig() {
    const badge = document.getElementById('google-auth-status-badge');
    const clientInput = document.getElementById('setting-google-client-id');
    try {
      const res = await fetch('/api/auth/google/config', { cache: 'no-store' });
      const data = await res.json();
      if (data.configured) {
        if (badge) {
          badge.textContent = 'OAuth Google aktif';
          badge.className = 'badge badge-calling';
        }
        if (clientInput && !clientInput.value) clientInput.value = data.clientId || '';
      } else {
        if (badge) {
          badge.textContent = 'Mode demo';
          badge.className = 'badge badge-waiting';
        }
      }
    } catch (e) { }
  },

  async saveGoogleAuthConfig() {
    const clientId = document.getElementById('setting-google-client-id')?.value.trim() || '';
    try {
      const res = await fetch('/api/auth/google/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi Google');

      if (window.GoogleAuth) {
        await window.GoogleAuth.loadConfig(true);
      }
      await this.loadGoogleAuthConfig();
      if (window.app) window.app.showToast(data.message, 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async loadSupabaseConfig() {
    const badge = document.getElementById('supabase-status-badge');
    const urlInput = document.getElementById('setting-supabase-url');
    try {
      const res = await fetch('/api/supabase/status');
      const data = await res.json();
      if (data.isConfigured) {
        if (badge) {
          badge.textContent = 'Terhubung ke Supabase';
          badge.className = 'badge badge-calling';
        }
        if (urlInput && !urlInput.value) urlInput.value = data.url || '';
      } else {
        if (badge) {
          badge.textContent = 'Mode database lokal';
          badge.className = 'badge badge-waiting';
        }
      }
    } catch (e) {
      if (badge) {
        badge.textContent = 'Offline';
        badge.className = 'badge badge-cancelled';
      }
    }
  },

  async testSupabase() {
    if (window.app) window.app.showToast('Menguji koneksi Supabase', 'info');
    try {
      const res = await fetch('/api/supabase/test', { method: 'POST' });
      const data = await res.json();
      if (data.connected) {
        if (window.app) window.app.showToast('Terhubung ke Supabase PostgreSQL', 'success');
        this.loadSupabaseConfig();
      } else {
        alert(`Koneksi Supabase belum berhasil:\n\n${data.message || data.error || 'Periksa URL dan Key di file .env'}`);
      }
    } catch (e) {
      alert(`Error uji koneksi: ${e.message}`);
    }
  },

  async saveSupabaseConfig() {
    const supabaseUrl = document.getElementById('setting-supabase-url')?.value.trim();
    const supabaseKey = document.getElementById('setting-supabase-key')?.value.trim();

    if (!supabaseUrl || !supabaseKey) {
      alert("Project URL dan API Key Supabase wajib diisi");
      return;
    }

    try {
      const res = await fetch('/api/supabase/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supabaseUrl, supabaseKey })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi');

      if (window.app) window.app.showToast(data.message, 'success');
      await this.loadSupabaseConfig();
      await this.loadAll();
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async saveSettings() {
    const institutionName = document.getElementById('setting-inst-name').value.trim();
    const institutionAddress = document.getElementById('setting-inst-addr').value.trim();
    const runningText = document.getElementById('setting-running-text').value.trim();
    const dailyResetTime = document.getElementById('setting-reset-time').value;
    const voiceSpeed = parseFloat(document.getElementById('setting-voice-speed').value);
    const voicePitch = parseFloat(document.getElementById('setting-voice-pitch').value);
    const smartVoiceStyle = document.getElementById('setting-voice-style')?.value || 'informatif';

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionName,
          institutionAddress,
          runningText,
          dailyResetTime,
          voiceSpeed,
          voicePitch,
          smartVoiceStyle
        })
      });

      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || 'Gagal menyimpan pengaturan');
      this.settings = updated;

      if (window.audioEngine) {
        window.audioEngine.voiceRate = voiceSpeed;
        window.audioEngine.voicePitch = voicePitch;
        window.audioEngine.voiceStyle = smartVoiceStyle;
      }

      if (window.app) {
        window.app.showToast('Pengaturan sistem disimpan', 'success');
      }
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  testVoice() {
    if (window.audioEngine) {
      const speed = parseFloat(document.getElementById('setting-voice-speed').value);
      const pitch = parseFloat(document.getElementById('setting-voice-pitch').value);
      const style = document.getElementById('setting-voice-style')?.value || 'informatif';
      window.audioEngine.voiceRate = speed;
      window.audioEngine.voicePitch = pitch;
      window.audioEngine.voiceStyle = style;
      window.audioEngine.announceCall('A-001', 'Loket 1', { serviceName: 'Layanan Kependudukan' });
    }
  },

  async triggerManualDailyReset() {
    const ok = confirm("PERINGATAN: Apakah Anda yakin ingin melakukan RESET ANTREAN HARIAN sekarang?\n\nSemua nomor antrean loket hari ini akan dimulai kembali dari nomor 001. Data riwayat transaksi masa lalu tetap tersimpan utuh di database.");
    if (!ok) return;

    try {
      const res = await fetch('/api/admin/reset-daily', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal reset');

      await this.loadAll();
      if (window.app) window.app.showToast(data.message, 'success');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  async triggerFactoryReset() {
    const ok = confirm("PERHATIAN: Apakah Anda yakin ingin mengembalikan seluruh data sistem ke contoh demo bawaan (Factory Seed)?");
    if (!ok) return;

    try {
      const res = await fetch('/api/admin/reset-factory', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal reset factory');

      await this.loadAll();
      if (window.app) window.app.showToast(data.message, 'info');
    } catch (e) {
      alert(`Error: ${e.message}`);
    }
  },

  bindEvents() {
    // Filter reports button
    const btnFilter = document.getElementById('btn-filter-reports');
    if (btnFilter) {
      btnFilter.onclick = () => this.loadReports();
    }

    // Export CSV button
    const btnCsv = document.getElementById('btn-export-csv');
    if (btnCsv) {
      btnCsv.onclick = () => this.exportCSV();
    }

    // Save Settings button
    const btnSaveSet = document.getElementById('btn-save-settings');
    if (btnSaveSet) {
      btnSaveSet.onclick = () => this.saveSettings();
    }

    // Test Voice button
    const btnTestVoice = document.getElementById('btn-test-voice');
    if (btnTestVoice) {
      btnTestVoice.onclick = () => this.testVoice();
    }

    // Daily Reset button
    const btnDailyReset = document.getElementById('btn-manual-daily-reset');
    if (btnDailyReset) {
      btnDailyReset.onclick = () => this.triggerManualDailyReset();
    }

    // Factory Reset button
    const btnFactoryReset = document.getElementById('btn-factory-reset');
    if (btnFactoryReset) {
      btnFactoryReset.onclick = () => this.triggerFactoryReset();
    }

    // Supabase Test & Save buttons
    const btnTestSupa = document.getElementById('btn-test-supabase');
    if (btnTestSupa) {
      btnTestSupa.onclick = () => this.testSupabase();
    }

    const btnSaveSupa = document.getElementById('btn-save-supabase');
    if (btnSaveSupa) {
      btnSaveSupa.onclick = () => this.saveSupabaseConfig();
    }

    const btnSaveGoogle = document.getElementById('btn-save-google-auth');
    if (btnSaveGoogle) {
      btnSaveGoogle.onclick = () => this.saveGoogleAuthConfig();
    }

    const btnSaveAi = document.getElementById('btn-save-ai-config');
    if (btnSaveAi) {
      btnSaveAi.onclick = () => this.saveAiConfig();
    }

    const toggleRouting = document.getElementById('toggle-auto-routing');
    if (toggleRouting) {
      toggleRouting.onchange = (e) => this.toggleAutoRouting(e.target.checked);
    }
  }
};

window.AdminModule = AdminModule;
