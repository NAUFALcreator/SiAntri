import 'package:material_ui/material_ui.dart';
import '../models/siantri_models.dart';
import '../theme/siantri_theme.dart';

class HistoryTab extends StatelessWidget {
  final List<TicketHistoryItem> history;
  final Future<void> Function(String ticketCode) onSelectTicket;
  final Future<void> Function() onClearHistory;

  const HistoryTab({
    super.key,
    required this.history,
    required this.onSelectTicket,
    required this.onClearHistory,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Riwayat tiket',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w500,
                      color: SiantriColors.textMain,
                    ),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Daftar nomor antrean yang pernah diambil di perangkat ini',
                    style:
                        TextStyle(fontSize: 13, color: SiantriColors.textMuted),
                  ),
                ],
              ),
            ),
            if (history.isNotEmpty)
              TextButton(
                onPressed: onClearHistory,
                child: const Text(
                  'Bersihkan',
                  style: TextStyle(fontSize: 12, color: SiantriColors.textDim),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        if (history.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 48, horizontal: 16),
            child: Text(
              'Belum ada riwayat tiket pada perangkat ini',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: SiantriColors.textDim),
            ),
          )
        else
          ...history.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: InkWell(
                onTap: () => onSelectTicket(item.ticketCode),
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
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: SiantriColors.bgRaised,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: SiantriColors.border),
                        ),
                        child: Text(
                          item.ticketCode,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: SiantriColors.textMain,
                            fontFeatures: SiantriTheme.tabularNums,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.serviceName,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w500,
                                color: SiantriColors.textMain,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${item.date} · ${item.time}',
                              style: const TextStyle(
                                fontSize: 12,
                                color: SiantriColors.textDim,
                                fontFeatures: SiantriTheme.tabularNums,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.arrow_forward,
                        size: 16,
                        color: SiantriColors.textDim,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
