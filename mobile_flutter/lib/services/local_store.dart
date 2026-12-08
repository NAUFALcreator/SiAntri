import 'dart:convert';
import 'package:flutter/services.dart';
import '../models/siantri_models.dart';

/// Native persistent key-value store backed by Android SharedPreferences / iOS
/// UserDefaults via MethodChannel, with an in-memory fallback for tests.
class LocalStore {
  static const MethodChannel _channel = MethodChannel('com.siantri.app/storage');

  static const String _keyServerUrl = 'siantri_server_url';
  static const String _keyMyTicket = 'siantri_my_ticket';
  static const String _keyHistory = 'siantri_history';
  static const String _keyCustomer = 'siantri_customer_google';

  /// Default API base URL can be overridden at build time via:
  /// `--dart-define=SIANTRI_API_URL=https://domain-anda.com`
  static const String defaultServerUrl = String.fromEnvironment(
    'SIANTRI_API_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  final Map<String, String> _memoryFallback = {};

  Future<String?> _getString(String key) async {
    try {
      final result = await _channel.invokeMethod<String>('getString', {'key': key});
      return result;
    } on MissingPluginException {
      return _memoryFallback[key];
    } catch (_) {
      return _memoryFallback[key];
    }
  }

  Future<void> _setString(String key, String value) async {
    _memoryFallback[key] = value;
    try {
      await _channel.invokeMethod<void>('setString', {
        'key': key,
        'value': value,
      });
    } on MissingPluginException {
      // Ignore during widget/unit tests where platform channels are absent.
    } catch (_) {
      // Memory fallback already updated.
    }
  }

  Future<void> _remove(String key) async {
    _memoryFallback.remove(key);
    try {
      await _channel.invokeMethod<void>('remove', {'key': key});
    } on MissingPluginException {
      // Ignore during tests.
    } catch (_) {}
  }

  Future<String> getServerUrl() async {
    final saved = await _getString(_keyServerUrl);
    if (saved == null || saved.trim().isEmpty) return defaultServerUrl;
    return saved.trim();
  }

  Future<void> saveServerUrl(String url) async {
    await _setString(_keyServerUrl, url.trim());
  }

  Future<TicketItem?> getMyTicket() async {
    final raw = await _getString(_keyMyTicket);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        return TicketItem.fromJson(decoded);
      }
    } catch (_) {}
    return null;
  }

  Future<void> saveMyTicket(TicketItem? ticket) async {
    if (ticket == null) {
      await _remove(_keyMyTicket);
      return;
    }
    await _setString(_keyMyTicket, jsonEncode(ticket.toJson()));
  }

  Future<List<TicketHistoryItem>> getHistory() async {
    final raw = await _getString(_keyHistory);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded
            .whereType<Map<String, dynamic>>()
            .map(TicketHistoryItem.fromJson)
            .toList();
      }
    } catch (_) {}
    return [];
  }

  Future<void> saveToHistory(TicketItem ticket) async {
    final current = await getHistory();
    final now = DateTime.now();
    final hh = now.hour.toString().padLeft(2, '0');
    final mm = now.minute.toString().padLeft(2, '0');
    final today =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

    final filtered = current.where((item) => item.id != ticket.id).toList();
    filtered.insert(
      0,
      TicketHistoryItem(
        id: ticket.id,
        ticketCode: ticket.ticketCode,
        serviceName: ticket.serviceName,
        date: ticket.date.isNotEmpty ? ticket.date : today,
        time: '$hh:$mm',
        status: ticket.status,
      ),
    );

    final trimmed = filtered.take(15).map((e) => e.toJson()).toList();
    await _setString(_keyHistory, jsonEncode(trimmed));
  }

  Future<void> clearHistory() async {
    await _remove(_keyHistory);
  }

  Future<GoogleCustomer?> getCustomer() async {
    final raw = await _getString(_keyCustomer);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        return GoogleCustomer.fromJson(decoded);
      }
    } catch (_) {}
    return null;
  }

  Future<void> saveCustomer(GoogleCustomer? customer) async {
    if (customer == null) {
      await _remove(_keyCustomer);
      return;
    }
    await _setString(_keyCustomer, jsonEncode(customer.toJson()));
  }
}
