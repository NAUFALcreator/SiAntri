import 'package:material_ui/material_ui.dart';
import '../services/siantri_api.dart';
import '../theme/siantri_theme.dart';

Future<String?> showServerConfigSheet(
  BuildContext context, {
  required String currentUrl,
}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SiantriColors.bgSurface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      side: BorderSide(color: SiantriColors.borderStrong),
    ),
    builder: (ctx) => _ServerConfigSheet(currentUrl: currentUrl),
  );
}

class _ServerConfigSheet extends StatefulWidget {
  final String currentUrl;

  const _ServerConfigSheet({required this.currentUrl});

  @override
  State<_ServerConfigSheet> createState() => _ServerConfigSheetState();
}

class _ServerConfigSheetState extends State<_ServerConfigSheet> {
  late final TextEditingController _controller;
  bool _testing = false;
  String? _statusMessage;
  bool _statusSuccess = false;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.currentUrl);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _testConnection() async {
    final normalized = SiantriApi.normalizeBaseUrl(_controller.text);
    setState(() {
      _testing = true;
      _statusMessage = null;
    });
    try {
      final api = SiantriApi(baseUrl: normalized);
      final monitor = await api.getMonitor();
      if (!mounted) return;
      setState(() {
        _statusSuccess = true;
        _statusMessage = 'Terhubung ke ${monitor.institutionName}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _statusSuccess = false;
        _statusMessage = e.toString();
      });
    } finally {
      if (mounted) {
        setState(() => _testing = false);
      }
    }
  }

  void _applyPreset(String url) {
    _controller.text = url;
    setState(() => _statusMessage = null);
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, 20 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Alamat Server SIANTRI',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: SiantriColors.textMain,
                ),
              ),
              IconButton(
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close,
                    size: 20, color: SiantriColors.textMuted),
              ),
            ],
          ),
          const SizedBox(height: 4),
          const Text(
            'Gunakan 10.0.2.2 untuk emulator Android, IP LAN Wi-Fi untuk HP lokal, atau URL HTTPS server produksi sebelum rilis.',
            style: TextStyle(fontSize: 12, color: SiantriColors.textMuted),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _controller,
            keyboardType: TextInputType.url,
            style: const TextStyle(
              fontSize: 14,
              color: SiantriColors.textMain,
              fontFeatures: SiantriTheme.tabularNums,
            ),
            decoration: const InputDecoration(
              labelText: 'Base URL Server',
              hintText: 'https://siantri.instansi.go.id',
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _PresetChip(
                label: 'Emulator (10.0.2.2)',
                onTap: () => _applyPreset('http://10.0.2.2:3000'),
              ),
              _PresetChip(
                label: 'Localhost',
                onTap: () => _applyPreset('http://localhost:3000'),
              ),
            ],
          ),
          if (_statusMessage != null) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: _statusSuccess
                    ? SiantriColors.emeraldBg
                    : SiantriColors.roseBg,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: _statusSuccess
                      ? SiantriColors.emeraldBorder
                      : SiantriColors.roseBorder,
                ),
              ),
              child: Text(
                _statusMessage!,
                style: TextStyle(
                  fontSize: 12,
                  color: _statusSuccess
                      ? SiantriColors.emerald
                      : SiantriColors.rose,
                ),
              ),
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _testing ? null : _testConnection,
                  child: Text(_testing ? 'Menguji...' : 'Uji Koneksi'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton(
                  onPressed: _testing
                      ? null
                      : () {
                          final normalized =
                              SiantriApi.normalizeBaseUrl(_controller.text);
                          Navigator.of(context).pop(normalized);
                        },
                  child: const Text('Simpan URL'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PresetChip extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _PresetChip({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: SiantriColors.bgRaised,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: SiantriColors.borderStrong),
        ),
        child: Text(
          label,
          style: const TextStyle(fontSize: 12, color: SiantriColors.textMuted),
        ),
      ),
    );
  }
}
