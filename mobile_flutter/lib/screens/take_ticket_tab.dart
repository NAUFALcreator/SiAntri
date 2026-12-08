import 'package:material_ui/material_ui.dart';
import '../models/siantri_models.dart';
import '../theme/siantri_theme.dart';

class TakeTicketTab extends StatelessWidget {
  final List<ServiceItem> services;
  final List<WaitPrediction> predictions;
  final bool loading;
  final GoogleCustomer? customer;
  final Future<void> Function() onRefresh;
  final Future<void> Function({
    required ServiceItem service,
    required String customerName,
    required String customerPhone,
  }) onSubmitTicket;

  const TakeTicketTab({
    super.key,
    required this.services,
    required this.predictions,
    required this.loading,
    required this.customer,
    required this.onRefresh,
    required this.onSubmitTicket,
  });

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: onRefresh,
      color: SiantriColors.primaryHover,
      backgroundColor: SiantriColors.bgSurface,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Pilih layanan',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w500,
              color: SiantriColors.textMain,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Pilih kategori layanan untuk mengambil nomor antrean hari ini',
            style: TextStyle(fontSize: 13, color: SiantriColors.textMuted),
          ),
          const SizedBox(height: 16),
          if (loading && services.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 48),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (services.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: SiantriColors.bgSurface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: SiantriColors.border),
              ),
              child: const Text(
                'Belum ada layanan aktif yang dimuat. Tarik ke bawah untuk memuat ulang atau periksa URL server.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: SiantriColors.textDim),
              ),
            )
          else
            ...services.map((service) {
              final pred = predictions
                  .where((p) => p.serviceId == service.id)
                  .cast<WaitPrediction?>()
                  .firstWhere((p) => p != null, orElse: () => null);
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _ServiceCard(
                  service: service,
                  prediction: pred,
                  onTap: () => showTakeTicketForm(
                    context,
                    service: service,
                    prediction: pred,
                    customer: customer,
                    onSubmitTicket: onSubmitTicket,
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}

Future<void> showTakeTicketForm(
  BuildContext context, {
  required ServiceItem service,
  WaitPrediction? prediction,
  GoogleCustomer? customer,
  required Future<void> Function({
    required ServiceItem service,
    required String customerName,
    required String customerPhone,
  }) onSubmitTicket,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SiantriColors.bgSurface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      side: BorderSide(color: SiantriColors.borderStrong),
    ),
    builder: (ctx) => _TakeTicketSheet(
      service: service,
      prediction: prediction,
      customer: customer,
      onSubmitTicket: onSubmitTicket,
    ),
  );
}

class _ServiceCard extends StatelessWidget {
  final ServiceItem service;
  final WaitPrediction? prediction;
  final VoidCallback onTap;

  const _ServiceCard({
    required this.service,
    required this.prediction,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final accent = SiantriTheme.parseHexColor(service.color);
    final waitLabel = prediction != null
        ? 'Prediksi ~${prediction!.estimatedWaitMinutes} mnt (${prediction!.waitingCount} antrean)'
        : '~${service.avgDuration} mnt';

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        decoration: BoxDecoration(
          color: SiantriColors.bgSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: SiantriColors.border),
        ),
        child: Row(
          children: [
            Container(
              width: 4,
              height: 82,
              decoration: BoxDecoration(
                color: accent,
                borderRadius: const BorderRadius.horizontal(
                  left: Radius.circular(12),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Container(
              width: 42,
              height: 42,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: SiantriColors.bgRaised,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: SiantriColors.border),
              ),
              child: Text(
                service.code,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: accent,
                  fontFeatures: SiantriTheme.tabularNums,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      service.name,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        color: SiantriColors.textMain,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      service.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12,
                        color: SiantriColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        const Icon(
                          Icons.schedule,
                          size: 13,
                          color: SiantriColors.textDim,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          waitLabel,
                          style: const TextStyle(
                            fontSize: 12,
                            color: SiantriColors.textDim,
                            fontFeatures: SiantriTheme.tabularNums,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const Padding(
              padding: EdgeInsets.only(right: 12),
              child: Icon(Icons.arrow_forward,
                  size: 16, color: SiantriColors.textDim),
            ),
          ],
        ),
      ),
    );
  }
}

class _TakeTicketSheet extends StatefulWidget {
  final ServiceItem service;
  final WaitPrediction? prediction;
  final GoogleCustomer? customer;
  final Future<void> Function({
    required ServiceItem service,
    required String customerName,
    required String customerPhone,
  }) onSubmitTicket;

  const _TakeTicketSheet({
    required this.service,
    required this.prediction,
    required this.customer,
    required this.onSubmitTicket,
  });

  @override
  State<_TakeTicketSheet> createState() => _TakeTicketSheetState();
}

class _TakeTicketSheetState extends State<_TakeTicketSheet> {
  late final TextEditingController _nameCtrl;
  final TextEditingController _phoneCtrl = TextEditingController();
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.customer?.name ?? '');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    setState(() => _submitting = true);
    try {
      await widget.onSubmitTicket(
        service: widget.service,
        customerName: _nameCtrl.text.trim(),
        customerPhone: _phoneCtrl.text.trim(),
      );
      if (mounted) Navigator.of(context).pop();
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    final accent = SiantriTheme.parseHexColor(widget.service.color);
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, 20 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: accent,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  '[${widget.service.code}]',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  widget.service.name,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: SiantriColors.textMain,
                  ),
                ),
              ),
            ],
          ),
          if (widget.prediction != null) ...[
            const SizedBox(height: 8),
            Text(
              'Perkiraan tunggu saat ini: ~${widget.prediction!.estimatedWaitMinutes} menit (${widget.prediction!.waitingCount} antrean menunggu)',
              style: const TextStyle(fontSize: 12, color: SiantriColors.cyan),
            ),
          ],
          const SizedBox(height: 16),
          TextField(
            controller: _nameCtrl,
            decoration: const InputDecoration(
              labelText: 'Nama Pemohon',
              hintText: 'Masukkan nama Anda',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phoneCtrl,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(
              labelText: 'Nomor Telepon / WhatsApp (Opsional)',
              hintText: '08xxxxxxxxxx',
            ),
          ),
          const SizedBox(height: 18),
          ElevatedButton(
            onPressed: _submitting ? null : _submit,
            child:
                Text(_submitting ? 'Membuat tiket...' : 'Ambil Nomor Antrean'),
          ),
        ],
      ),
    );
  }
}
