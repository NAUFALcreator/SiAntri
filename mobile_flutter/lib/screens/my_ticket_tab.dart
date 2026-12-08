import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import '../models/siantri_models.dart';
import '../theme/siantri_theme.dart';

class MyTicketTab extends StatefulWidget {
  final TicketTracking? tracking;
  final String Function(String ticketCode) qrUrlBuilder;
  final String serverBaseUrl;
  final Future<void> Function() onRefresh;
  final Future<void> Function(String ticketCode) onLookupCode;
  final Future<void> Function() onCancelTicket;
  final VoidCallback onGoTakeTicket;

  const MyTicketTab({
    super.key,
    required this.tracking,
    required this.qrUrlBuilder,
    required this.serverBaseUrl,
    required this.onRefresh,
    required this.onLookupCode,
    required this.onCancelTicket,
    required this.onGoTakeTicket,
  });

  @override
  State<MyTicketTab> createState() => _MyTicketTabState();
}

class _MyTicketTabState extends State<MyTicketTab> {
  final TextEditingController _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _lookup() async {
    final code = _searchCtrl.text.trim();
    if (code.isEmpty) return;
    await widget.onLookupCode(code);
  }

  Future<void> _copyShareText(TicketItem ticket) async {
    final link =
        '${widget.serverBaseUrl}/mobile.html?ticket=${Uri.encodeComponent(ticket.ticketCode)}';
    final text =
        'Nomor Antrean SIANTRI: ${ticket.ticketCode} (${ticket.serviceName}). Pantau langsung: $link';
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Tautan tiket disalin ke clipboard'),
        backgroundColor: SiantriColors.bgRaised,
      ),
    );
  }

  Future<void> _confirmCancel(TicketItem ticket) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: SiantriColors.bgSurface,
        title: const Text(
          'Batalkan antrean?',
          style: TextStyle(fontSize: 16, color: SiantriColors.textMain),
        ),
        content: Text(
          'Batalkan nomor antrean ${ticket.ticketCode}?',
          style: const TextStyle(fontSize: 13, color: SiantriColors.textMuted),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Tidak'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: SiantriColors.rose,
              minimumSize: const Size(88, 38),
            ),
            child: const Text('Ya, Batalkan'),
          ),
        ],
      ),
    );
    if (ok == true) {
      await widget.onCancelTicket();
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = widget.tracking;
    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      color: SiantriColors.primaryHover,
      backgroundColor: SiantriColors.bgSurface,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _searchCtrl,
                  textCapitalization: TextCapitalization.characters,
                  onSubmitted: (_) => _lookup(),
                  decoration: const InputDecoration(
                    hintText: 'Lacak kode tiket (misal A-001)',
                  ),
                ),
              ),
              const SizedBox(width: 8),
              SizedBox(
                height: 46,
                child: OutlinedButton(
                  onPressed: _lookup,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(76, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                  ),
                  child: const Text('Lacak'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (data == null)
            _EmptyTicketView(onGoTakeTicket: widget.onGoTakeTicket)
          else
            _TicketPassView(
              data: data,
              qrUrl: widget.qrUrlBuilder(data.ticket.ticketCode),
              onShare: () => _copyShareText(data.ticket),
              onCancel: () => _confirmCancel(data.ticket),
            ),
        ],
      ),
    );
  }
}

class _EmptyTicketView extends StatelessWidget {
  final VoidCallback onGoTakeTicket;

  const _EmptyTicketView({required this.onGoTakeTicket});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 16),
      child: Column(
        children: [
          const Icon(
            Icons.confirmation_number_outlined,
            size: 36,
            color: SiantriColors.textDim,
          ),
          const SizedBox(height: 12),
          const Text(
            'Belum ada tiket aktif',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w500,
              color: SiantriColors.textMain,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Anda belum mengambil nomor antrean hari ini. Pilih layanan untuk mendaftar atau lacak kode di atas.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, color: SiantriColors.textMuted),
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: 220,
            child: ElevatedButton(
              onPressed: onGoTakeTicket,
              child: const Text('Ambil nomor antrean'),
            ),
          ),
        ],
      ),
    );
  }
}

class _TicketPassView extends StatelessWidget {
  final TicketTracking data;
  final String qrUrl;
  final VoidCallback onShare;
  final VoidCallback onCancel;

  const _TicketPassView({
    required this.data,
    required this.qrUrl,
    required this.onShare,
    required this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    final ticket = data.ticket;
    final range = data.waitPrediction?.rangeMinutes;
    final rangeLabel = range != null
        ? '${range.min}-${range.max} mnt · ${data.waitPrediction!.activeCountersCount} loket'
        : null;

    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: SiantriColors.bgSurface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: SiantriColors.borderStrong),
          ),
          child: Column(
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Tiket antrean digital',
                          style: TextStyle(
                              fontSize: 12, color: SiantriColors.textDim),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          ticket.serviceName,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w500,
                            color: SiantriColors.textMain,
                          ),
                        ),
                      ],
                    ),
                  ),
                  _StatusBadge(status: ticket.status),
                ],
              ),
              const SizedBox(height: 16),
              const Text(
                'Nomor antrean',
                style: TextStyle(fontSize: 12, color: SiantriColors.textDim),
              ),
              const SizedBox(height: 4),
              Text(
                ticket.ticketCode,
                style: const TextStyle(
                  fontSize: 44,
                  fontWeight: FontWeight.w600,
                  color: SiantriColors.textMain,
                  fontFeatures: SiantriTheme.tabularNums,
                ),
              ),
              Text(
                ticket.customerName,
                style: const TextStyle(
                    fontSize: 13, color: SiantriColors.textMuted),
              ),
              if (ticket.status == 'waiting') ...[
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: _MetricBox(
                        label: 'Di depan Anda',
                        value: '${data.waitingAhead} orang',
                        valueColor: SiantriColors.amber,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _MetricBox(
                        label: 'Prediksi tunggu',
                        value: '~${data.estimatedWaitMinutes} mnt',
                        subLabel: rangeLabel,
                        valueColor: SiantriColors.cyan,
                      ),
                    ),
                  ],
                ),
              ],
              if (ticket.status == 'waiting' && data.waitingAhead <= 2) ...[
                const SizedBox(height: 12),
                _AlertBanner(
                  title: 'Giliran Anda segera tiba',
                  body:
                      'Tinggal ${data.waitingAhead} antrean di depan Anda. Harap mendekat ke loket.',
                  fg: SiantriColors.amber,
                  bg: SiantriColors.amberBg,
                  border: SiantriColors.amberBorder,
                ),
              ],
              if (ticket.status == 'calling') ...[
                const SizedBox(height: 12),
                _AlertBanner(
                  title: 'Giliran Anda sekarang',
                  body:
                      'Menuju ke ${ticket.counterName ?? 'Loket pelayanan'} · Petugas: ${ticket.staffName ?? 'Petugas'}',
                  fg: SiantriColors.emerald,
                  bg: SiantriColors.emeraldBg,
                  border: SiantriColors.emeraldBorder,
                ),
              ],
              const SizedBox(height: 16),
              const Divider(height: 1),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Image.network(
                  qrUrl,
                  width: 112,
                  height: 112,
                  errorBuilder: (_, __, ___) => const SizedBox(
                    width: 112,
                    height: 112,
                    child: Center(
                      child: Icon(Icons.qr_code_2,
                          size: 56, color: Colors.black54),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Tunjukkan kode QR ke petugas loket saat dipanggil',
                style: TextStyle(fontSize: 12, color: SiantriColors.textDim),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: onShare,
                icon: const Icon(Icons.share_outlined, size: 16),
                label: const Text('Salin tautan'),
              ),
            ),
            if (ticket.status == 'waiting') ...[
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton(
                  onPressed: onCancel,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SiantriColors.rose,
                    side: const BorderSide(color: SiantriColors.roseBorder),
                  ),
                  child: const Text('Batalkan tiket'),
                ),
              ),
            ],
          ],
        ),
      ],
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final String status;

  const _StatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    final (label, fg, bg, border) = switch (status) {
      'calling' => (
          'Dipanggil',
          SiantriColors.emerald,
          SiantriColors.emeraldBg,
          SiantriColors.emeraldBorder,
        ),
      'completed' => (
          'Selesai',
          SiantriColors.cyan,
          SiantriColors.primarySoft,
          SiantriColors.borderStrong,
        ),
      'cancelled' => (
          'Dibatalkan',
          SiantriColors.rose,
          SiantriColors.roseBg,
          SiantriColors.roseBorder,
        ),
      'skipped' => (
          'Dilewati',
          SiantriColors.textMuted,
          SiantriColors.bgRaised,
          SiantriColors.borderStrong,
        ),
      _ => (
          'Menunggu',
          SiantriColors.amber,
          SiantriColors.amberBg,
          SiantriColors.amberBorder,
        ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: border),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: fg),
      ),
    );
  }
}

class _MetricBox extends StatelessWidget {
  final String label;
  final String value;
  final String? subLabel;
  final Color valueColor;

  const _MetricBox({
    required this.label,
    required this.value,
    this.subLabel,
    required this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: SiantriColors.bgDeepest,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: SiantriColors.border),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: SiantriColors.textDim),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 19,
              fontWeight: FontWeight.w500,
              color: valueColor,
              fontFeatures: SiantriTheme.tabularNums,
            ),
          ),
          if (subLabel != null) ...[
            const SizedBox(height: 2),
            Text(
              subLabel!,
              style: const TextStyle(
                fontSize: 11,
                color: SiantriColors.textDim,
                fontFeatures: SiantriTheme.tabularNums,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _AlertBanner extends StatelessWidget {
  final String title;
  final String body;
  final Color fg;
  final Color bg;
  final Color border;

  const _AlertBanner({
    required this.title,
    required this.body,
    required this.fg,
    required this.bg,
    required this.border,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style:
                TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg),
          ),
          const SizedBox(height: 3),
          Text(
            body,
            style: const TextStyle(fontSize: 12, color: SiantriColors.textMain),
          ),
        ],
      ),
    );
  }
}
