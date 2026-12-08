import 'dart:convert';
import 'dart:io';
import '../models/siantri_models.dart';

class SiantriApiException implements Exception {
  final String message;
  final int? statusCode;

  const SiantriApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class SiantriApi {
  String _baseUrl;

  SiantriApi({required String baseUrl}) : _baseUrl = normalizeBaseUrl(baseUrl);

  String get baseUrl => _baseUrl;

  set baseUrl(String value) {
    _baseUrl = normalizeBaseUrl(value);
  }

  static String normalizeBaseUrl(String raw) {
    var url = raw.trim();
    if (url.isEmpty) return 'http://10.0.2.2:3000';
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'http://$url';
    }
    while (url.endsWith('/')) {
      url = url.substring(0, url.length - 1);
    }
    return url;
  }

  Uri _uri(String path) => Uri.parse('$_baseUrl$path');

  Future<dynamic> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 8);
    try {
      final req = await client.openUrl(method, _uri(path));
      req.headers.set(HttpHeaders.acceptHeader, 'application/json');
      if (body != null) {
        req.headers.set(HttpHeaders.contentTypeHeader, 'application/json; charset=utf-8');
        req.add(utf8.encode(jsonEncode(body)));
      }

      final res = await req.close().timeout(const Duration(seconds: 10));
      final rawBody = await utf8.decodeStream(res);
      dynamic decoded;
      if (rawBody.trim().isNotEmpty) {
        decoded = jsonDecode(rawBody);
      }

      if (res.statusCode < 200 || res.statusCode >= 300) {
        final errMsg = decoded is Map<String, dynamic>
            ? (decoded['error'] ?? decoded['message'] ?? 'Permintaan gagal (${res.statusCode})').toString()
            : 'Permintaan gagal (${res.statusCode})';
        throw SiantriApiException(errMsg, statusCode: res.statusCode);
      }

      return decoded;
    } on SocketException {
      throw const SiantriApiException(
        'Tidak dapat terhubung ke server SIANTRI. Periksa koneksi atau URL server.',
      );
    } on HttpException catch (e) {
      throw SiantriApiException('Kesalahan HTTP: ${e.message}');
    } on FormatException {
      throw const SiantriApiException('Respons server bukan format JSON yang valid.');
    } finally {
      client.close(force: true);
    }
  }

  Future<MonitorState> getMonitor() async {
    final json = await _request('GET', '/api/monitor');
    return MonitorState.fromJson(json as Map<String, dynamic>);
  }

  Future<List<ServiceItem>> getServices() async {
    final json = await _request('GET', '/api/services');
    final list = json as List<dynamic>;
    return list
        .whereType<Map<String, dynamic>>()
        .map(ServiceItem.fromJson)
        .where((s) => s.active)
        .toList();
  }

  Future<List<WaitPrediction>> getWaitPredictions() async {
    final json = await _request('GET', '/api/ai/wait-times') as Map<String, dynamic>;
    final list = (json['services'] as List<dynamic>?) ?? const [];
    return list
        .whereType<Map<String, dynamic>>()
        .map(WaitPrediction.fromJson)
        .toList();
  }

  Future<TicketTracking> createTicket({
    required String serviceId,
    required String customerName,
    String customerPhone = '',
    String customerEmail = '',
  }) async {
    final json = await _request(
      'POST',
      '/api/tickets',
      body: {
        'serviceId': serviceId,
        'customerName': customerName.trim().isEmpty ? 'Pelanggan Mobile' : customerName.trim(),
        'customerPhone': customerPhone.trim(),
        'customerEmail': customerEmail.trim(),
      },
    ) as Map<String, dynamic>;
    return TicketTracking.fromJson(json);
  }

  Future<TicketTracking> trackTicket(String query) async {
    final encoded = Uri.encodeComponent(query.trim());
    final json = await _request('GET', '/api/tickets/track/$encoded');
    return TicketTracking.fromJson(json as Map<String, dynamic>);
  }

  Future<void> cancelTicket(String ticketId) async {
    await _request('POST', '/api/tickets/cancel/$ticketId');
  }

  Future<GoogleCustomer> loginGmailDemo({
    required String email,
    String name = '',
  }) async {
    final json = await _request(
      'POST',
      '/api/auth/google',
      body: {
        'mode': 'customer',
        'demoEmail': email.trim(),
        'demoName': name.trim(),
      },
    ) as Map<String, dynamic>;
    final customerMap = (json['customer'] as Map<String, dynamic>?) ?? {};
    return GoogleCustomer.fromJson(customerMap);
  }

  Future<AssistantReply> askAssistant({
    required String message,
    String? ticketCode,
    String? serviceId,
  }) async {
    final json = await _request(
      'POST',
      '/api/ai/assistant',
      body: {
        'message': message.trim(),
        if (ticketCode != null && ticketCode.isNotEmpty) 'ticketCode': ticketCode,
        if (serviceId != null && serviceId.isNotEmpty) 'serviceId': serviceId,
      },
    ) as Map<String, dynamic>;
    return AssistantReply.fromJson(json);
  }

  String ticketQrUrl(String ticketCode) {
    final target = '$_baseUrl/mobile.html?ticket=${Uri.encodeComponent(ticketCode)}';
    return '$_baseUrl/api/qr?size=220&data=${Uri.encodeComponent(target)}';
  }
}
