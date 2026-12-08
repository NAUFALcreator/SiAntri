import 'package:material_ui/material_ui.dart';
import '../models/siantri_models.dart';
import '../theme/siantri_theme.dart';

class HomeTab extends StatelessWidget {
  final MonitorState? monitor;
  final GoogleCustomer? customer;
  final bool loading;
  final String? errorMessage;
  final VoidCallback onRefresh;
  final VoidCallback onGoTakeTicket;
  final VoidCallback onGoMyTicket;
  final VoidCallback onOpenAssistant;
  final VoidCallback onOpenServerConfig;
  final Future<void> Function(String email, String name) onLoginGmail;
  final VoidCallback onLogoutGmail;

  const HomeTab({
    super.key,
    required this.monitor,
    required this.customer,
    required this.loading,
    required this.errorMessage,
    required this.onRefresh,
    required this.onGoTakeTicket,
    required this.onGoMyTicket,
    required this.onOpenAssistant,
    required this.onOpenServerConfig,
    required this.onLoginGmail,
    required this.onLogoutGmail,
  });

  @override
  Widget build(BuildContext context) {
    final currentCall = monitor?.currentCall;
    return RefreshIndicator(
      onRefresh: () async => onRefresh(),
      color: SiantriColors.primaryHover,
      backgroundColor: SiantriColors.bgSurface,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (errorMessage != null) ...[
            _ConnectionBanner(
              message: errorMessage!,
              onConfigure: onOpenServerConfig,
            ),
            const SizedBox(height: 16),
          ],
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: SiantriColors.bgSurface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: SiantriColors.borderStrong),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.circle,
                              size: 8, color: SiantriColors.emerald),
                          SizedBox(width: 8),
                          Text(
                            'Sedang dipanggil',
                            style: TextStyle(
                              fontSize: 12,
                              color: SiantriColors.emerald,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        currentCall?.ticketCode ?? '---',
                        style: const TextStyle(
                          fontSize: 40,
                          fontWeight: FontWeight.w600,
                          height: 1.05,
                          color: SiantriColors.textMain,
                          fontFeatures: SiantriTheme.tabularNums,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Menuju ke ${currentCall?.counterName ?? 'Loket'}',
                        style: const TextStyle(
                          fontSize: 13,
                          color: SiantriColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: SiantriColors.emeraldBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: SiantriColors.emeraldBorder),
                  ),
                  child: loading
                      ? const Padding(
                          padding: EdgeInsets.all(12),
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: SiantriColors.emerald,
                          ),
                        )
                      : const Icon(
                          Icons.campaign_outlined,
                          color: SiantriColors.emerald,
                          size: 22,
                        ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _StatCard(
                  label: 'Total antrean hari ini',
                  value: '${monitor?.totalToday ?? 0}',
                  valueColor: SiantriColors.textMain,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _StatCard(
                  label: 'Sedang menunggu',
                  value: '${monitor?.waitingToday ?? 0}',
                  valueColor: SiantriColors.amber,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _CustomerProfileCard(
            customer: customer,
            onLoginGmail: () => _showGmailDialog(context),
            onLogoutGmail: onLogoutGmail,
          ),
          const SizedBox(height: 20),
          const Text(
            'Menu cepat',
            style: TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w500,
              color: SiantriColors.textMuted,
            ),
          ),
          const SizedBox(height: 12),
          _ActionCard(
            icon: Icons.confirmation_number_outlined,
            title: 'Ambil nomor antrean',
            subtitle: 'Pilih layanan dengan prediksi tunggu AI real-time',
            onTap: onGoTakeTicket,
          ),
          const SizedBox(height: 10),
          _ActionCard(
            icon: Icons.qr_code_2_outlined,
            title: 'Pantau tiket saya',
            subtitle: 'Lihat posisi antrean, QR check-in, dan panggilan loket',
            onTap: onGoMyTicket,
          ),
          const SizedBox(height: 10),
          _ActionCard(
            icon: Icons.support_agent_outlined,
            title: 'Tanya Asisten AI',
            subtitle: 'Cek layanan paling sepi atau posisi tiket via chat',
            onTap: onOpenAssistant,
          ),
          const SizedBox(height: 10),
          _ActionCard(
            icon: Icons.dns_outlined,
            title: 'Konfigurasi alamat server',
            subtitle: 'Atur URL server lokal LAN atau server produksi HTTPS',
            onTap: onOpenServerConfig,
          ),
        ],
      ),
    );
  }

  Future<void> _showGmailDialog(BuildContext context) async {
    final emailCtrl = TextEditingController();
    final nameCtrl = TextEditingController();
    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: SiantriColors.bgSurface,
        title: const Text(
          'Masuk dengan Gmail',
          style: TextStyle(fontSize: 16, color: SiantriColors.textMain),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Simpan profil Gmail untuk mengisi otomatis data saat mengambil tiket.',
              style: TextStyle(fontSize: 12, color: SiantriColors.textMuted),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                labelText: 'Alamat Gmail',
                hintText: 'nama@gmail.com',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Nama Lengkap',
                hintText: 'Opsional',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(minimumSize: const Size(88, 38)),
            child: const Text('Masuk'),
          ),
        ],
      ),
    );

    if (result == true && emailCtrl.text.trim().isNotEmpty) {
      await onLoginGmail(emailCtrl.text.trim(), nameCtrl.text.trim());
    }
  }
}

class _ConnectionBanner extends StatelessWidget {
  final String message;
  final VoidCallback onConfigure;

  const _ConnectionBanner({required this.message, required this.onConfigure});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: SiantriColors.roseBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: SiantriColors.roseBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            message,
            style: const TextStyle(fontSize: 12, color: SiantriColors.rose),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: onConfigure,
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(0, 34),
              side: const BorderSide(color: SiantriColors.roseBorder),
            ),
            child: const Text(
              'Atur Server SIANTRI',
              style: TextStyle(fontSize: 12, color: SiantriColors.textMain),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _StatCard({
    required this.label,
    required this.value,
    required this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SiantriColors.bgSurface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: SiantriColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: SiantriColors.textDim),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w500,
              color: valueColor,
              fontFeatures: SiantriTheme.tabularNums,
            ),
          ),
        ],
      ),
    );
  }
}

class _CustomerProfileCard extends StatelessWidget {
  final GoogleCustomer? customer;
  final VoidCallback onLoginGmail;
  final VoidCallback onLogoutGmail;

  const _CustomerProfileCard({
    required this.customer,
    required this.onLoginGmail,
    required this.onLogoutGmail,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SiantriColors.bgSurface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: SiantriColors.border),
      ),
      child: customer == null
          ? Row(
              children: [
                const Expanded(
                  child: Text(
                    'Masuk dengan Gmail untuk mengisi data pemohon otomatis',
                    style:
                        TextStyle(fontSize: 12, color: SiantriColors.textMuted),
                  ),
                ),
                const SizedBox(width: 12),
                OutlinedButton(
                  onPressed: onLoginGmail,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 36),
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                  ),
                  child: const Text('Gmail', style: TextStyle(fontSize: 12)),
                ),
              ],
            )
          : Row(
              children: [
                CircleAvatar(
                  radius: 18,
                  backgroundColor: SiantriColors.primarySoft,
                  child: Text(
                    customer!.name.isNotEmpty
                        ? customer!.name[0].toUpperCase()
                        : 'P',
                    style: const TextStyle(
                      color: SiantriColors.cyan,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        customer!.name,
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: SiantriColors.textMain,
                        ),
                      ),
                      Text(
                        customer!.email,
                        style: const TextStyle(
                          fontSize: 12,
                          color: SiantriColors.textDim,
                        ),
                      ),
                    ],
                  ),
                ),
                OutlinedButton(
                  onPressed: onLogoutGmail,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 34),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                  ),
                  child: const Text('Keluar', style: TextStyle(fontSize: 12)),
                ),
              ],
            ),
    );
  }
}

class _ActionCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _ActionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: SiantriColors.bgSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: SiantriColors.border),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: SiantriColors.bgRaised,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: SiantriColors.border),
              ),
              child: Icon(icon, size: 20, color: SiantriColors.cyan),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: SiantriColors.textMain,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 12,
                      color: SiantriColors.textDim,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: SiantriColors.textDim),
          ],
        ),
      ),
    );
  }
}
