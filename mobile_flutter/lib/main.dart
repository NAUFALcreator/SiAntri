import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'models/siantri_models.dart';
import 'screens/history_tab.dart';
import 'screens/home_tab.dart';
import 'screens/my_ticket_tab.dart';
import 'screens/take_ticket_tab.dart';
import 'services/local_store.dart';
import 'services/siantri_api.dart';
import 'theme/siantri_theme.dart';
import 'widgets/assistant_sheet.dart';
import 'widgets/server_config_sheet.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const SiantriApp());
}

class SiantriApp extends StatelessWidget {
  final LocalStore? store;
  final bool enablePolling;

  const SiantriApp({
    super.key,
    this.store,
    this.enablePolling = true,
  });

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SIANTRI Mobile',
      debugShowCheckedModeBanner: false,
      theme: SiantriTheme.darkTheme,
      home: SiantriShell(store: store, enablePolling: enablePolling),
    );
  }
}

class SiantriShell extends StatefulWidget {
  final LocalStore? store;
  final bool enablePolling;

  const SiantriShell({
    super.key,
    this.store,
    this.enablePolling = true,
  });

  @override
  State<SiantriShell> createState() => _SiantriShellState();
}

class _SiantriShellState extends State<SiantriShell> {
  late final LocalStore _store;
  late SiantriApi _api;

  int _tabIndex = 0;
  bool _loading = false;
  String? _errorMessage;

  MonitorState? _monitor;
  List<ServiceItem> _services = [];
  List<WaitPrediction> _predictions = [];
  TicketTracking? _tracking;
  List<TicketHistoryItem> _history = [];
  GoogleCustomer? _customer;

  Timer? _pollTimer;
  int? _lastAlertAhead;
  String? _lastAlertStatus;

  @override
  void initState() {
    super.initState();
    _store = widget.store ?? LocalStore();
    _api = SiantriApi(baseUrl: LocalStore.defaultServerUrl);
    _bootstrap();
    if (widget.enablePolling) {
      _pollTimer = Timer.periodic(const Duration(seconds: 6), (_) {
        _refreshLiveData(silent: true);
      });
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    final savedUrl = await _store.getServerUrl();
    final savedTicket = await _store.getMyTicket();
    final savedHistory = await _store.getHistory();
    final savedCustomer = await _store.getCustomer();

    _api = SiantriApi(baseUrl: savedUrl);
    if (!mounted) return;
    setState(() {
      _history = savedHistory;
      _customer = savedCustomer;
      if (savedTicket != null) {
        _tracking = TicketTracking(
          ticket: savedTicket,
          waitingAhead: 0,
          estimatedWaitMinutes: 0,
        );
      }
    });

    await _refreshLiveData();
  }

  Future<void> _refreshLiveData({bool silent = false}) async {
    if (!silent && mounted) {
      setState(() {
        _loading = true;
        _errorMessage = null;
      });
    }

    try {
      final results = await Future.wait([
        _api.getMonitor(),
        _api.getServices(),
        _api.getWaitPredictions(),
      ]);

      final monitor = results[0] as MonitorState;
      final services = results[1] as List<ServiceItem>;
      final predictions = results[2] as List<WaitPrediction>;

      TicketTracking? updatedTracking = _tracking;
      if (_tracking != null) {
        try {
          updatedTracking =
              await _api.trackTicket(_tracking!.ticket.ticketCode);
          await _store.saveMyTicket(updatedTracking.ticket);
          _maybeTriggerHaptics(updatedTracking);
        } on SiantriApiException catch (e) {
          if (e.statusCode == 404) {
            updatedTracking = null;
            await _store.saveMyTicket(null);
          }
        }
      }

      if (!mounted) return;
      setState(() {
        _monitor = monitor;
        _services = services;
        _predictions = predictions;
        _tracking = updatedTracking;
        _errorMessage = null;
      });
    } on SiantriApiException catch (e) {
      if (!mounted) return;
      if (!silent) {
        setState(() => _errorMessage = e.message);
      }
    } finally {
      if (!silent && mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _maybeTriggerHaptics(TicketTracking data) {
    final status = data.ticket.status;
    if (status == 'calling' && _lastAlertStatus != 'calling') {
      _lastAlertStatus = 'calling';
      HapticFeedback.heavyImpact();
    } else if (status == 'waiting' &&
        data.waitingAhead <= 2 &&
        _lastAlertAhead != data.waitingAhead) {
      _lastAlertAhead = data.waitingAhead;
      HapticFeedback.mediumImpact();
    } else if (status != 'calling') {
      _lastAlertStatus = status;
    }
  }

  Future<void> _submitTicket({
    required ServiceItem service,
    required String customerName,
    required String customerPhone,
  }) async {
    try {
      final created = await _api.createTicket(
        serviceId: service.id,
        customerName: customerName,
        customerPhone: customerPhone,
        customerEmail: _customer?.email ?? '',
      );
      await _store.saveMyTicket(created.ticket);
      await _store.saveToHistory(created.ticket);
      final updatedHistory = await _store.getHistory();

      if (!mounted) return;
      setState(() {
        _tracking = created;
        _history = updatedHistory;
        _tabIndex = 2;
      });
      await _refreshLiveData(silent: true);
    } on SiantriApiException catch (e) {
      _showToast(e.message);
    }
  }

  Future<void> _lookupTicket(String code) async {
    try {
      final tracked = await _api.trackTicket(code);
      await _store.saveMyTicket(tracked.ticket);
      await _store.saveToHistory(tracked.ticket);
      final updatedHistory = await _store.getHistory();
      if (!mounted) return;
      setState(() {
        _tracking = tracked;
        _history = updatedHistory;
        _tabIndex = 2;
      });
    } on SiantriApiException catch (e) {
      _showToast(e.message);
    }
  }

  Future<void> _cancelTicket() async {
    if (_tracking == null) return;
    try {
      await _api.cancelTicket(_tracking!.ticket.id);
      await _refreshLiveData();
      _showToast('Nomor antrean berhasil dibatalkan');
    } on SiantriApiException catch (e) {
      _showToast(e.message);
    }
  }

  Future<void> _loginGmail(String email, String name) async {
    try {
      final cust = await _api.loginGmailDemo(email: email, name: name);
      await _store.saveCustomer(cust);
      if (!mounted) return;
      setState(() => _customer = cust);
      _showToast('Masuk sebagai ${cust.email}');
    } on SiantriApiException catch (e) {
      _showToast(e.message);
    }
  }

  Future<void> _logoutGmail() async {
    await _store.saveCustomer(null);
    if (!mounted) return;
    setState(() => _customer = null);
  }

  Future<void> _openServerConfig() async {
    final nextUrl = await showServerConfigSheet(
      context,
      currentUrl: _api.baseUrl,
    );
    if (nextUrl != null && nextUrl.isNotEmpty) {
      await _store.saveServerUrl(nextUrl);
      _api.baseUrl = nextUrl;
      await _refreshLiveData();
    }
  }

  void _openAssistant() {
    showAssistantSheet(
      context,
      api: _api,
      activeTicketCode: _tracking?.ticket.ticketCode,
      onAction: (action) {
        if (action.type == 'take_ticket' && action.serviceId != null) {
          final match = _services
              .where((s) => s.id == action.serviceId)
              .cast<ServiceItem?>()
              .firstWhere((s) => s != null, orElse: () => null);
          setState(() => _tabIndex = 1);
          if (match != null && mounted) {
            final pred = _predictions
                .where((p) => p.serviceId == match.id)
                .cast<WaitPrediction?>()
                .firstWhere((p) => p != null, orElse: () => null);
            showTakeTicketForm(
              context,
              service: match,
              prediction: pred,
              customer: _customer,
              onSubmitTicket: _submitTicket,
            );
          }
        } else if (action.type == 'track_ticket' && action.ticketCode != null) {
          _lookupTicket(action.ticketCode!);
        }
      },
    );
  }

  void _showToast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: SiantriColors.bgRaised,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final hasActiveWaiting = _tracking?.ticket.status == 'waiting' ||
        _tracking?.ticket.status == 'calling';

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: SiantriColors.primary,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Text(
                'S',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'SIANTRI',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: SiantriColors.textMain,
                    ),
                  ),
                  Text(
                    _monitor?.institutionName ?? 'Layanan antrean terpadu',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11,
                      color: SiantriColors.textDim,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Pengaturan Server',
            onPressed: _openServerConfig,
            icon: const Icon(Icons.settings_outlined, size: 20),
          ),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: IndexedStack(
        index: _tabIndex,
        children: [
          HomeTab(
            monitor: _monitor,
            customer: _customer,
            loading: _loading,
            errorMessage: _errorMessage,
            onRefresh: () => _refreshLiveData(),
            onGoTakeTicket: () => setState(() => _tabIndex = 1),
            onGoMyTicket: () => setState(() => _tabIndex = 2),
            onOpenAssistant: _openAssistant,
            onOpenServerConfig: _openServerConfig,
            onLoginGmail: _loginGmail,
            onLogoutGmail: _logoutGmail,
          ),
          TakeTicketTab(
            services: _services,
            predictions: _predictions,
            loading: _loading,
            customer: _customer,
            onRefresh: () => _refreshLiveData(),
            onSubmitTicket: _submitTicket,
          ),
          MyTicketTab(
            tracking: _tracking,
            qrUrlBuilder: _api.ticketQrUrl,
            serverBaseUrl: _api.baseUrl,
            onRefresh: () => _refreshLiveData(),
            onLookupCode: _lookupTicket,
            onCancelTicket: _cancelTicket,
            onGoTakeTicket: () => setState(() => _tabIndex = 1),
          ),
          HistoryTab(
            history: _history,
            onSelectTicket: _lookupTicket,
            onClearHistory: () async {
              await _store.clearHistory();
              if (!mounted) return;
              setState(() => _history = []);
            },
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.small(
        tooltip: 'Asisten Virtual SIANTRI',
        backgroundColor: SiantriColors.primary,
        foregroundColor: Colors.white,
        onPressed: _openAssistant,
        child: const Icon(Icons.chat_bubble_outline, size: 18),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: 'Beranda',
          ),
          const NavigationDestination(
            icon: Icon(Icons.confirmation_number_outlined),
            selectedIcon: Icon(Icons.confirmation_number),
            label: 'Ambil',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: hasActiveWaiting,
              child: const Icon(Icons.qr_code_2_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: hasActiveWaiting,
              child: const Icon(Icons.qr_code_2),
            ),
            label: 'Tiket',
          ),
          const NavigationDestination(
            icon: Icon(Icons.history),
            selectedIcon: Icon(Icons.history),
            label: 'Riwayat',
          ),
        ],
      ),
    );
  }
}
