import 'package:flutter_test/flutter_test.dart';
import 'package:siantri_mobile/models/siantri_models.dart';
import 'package:siantri_mobile/services/siantri_api.dart';

void main() {
  group('SiantriApi.normalizeBaseUrl', () {
    test('normalizes trailing slashes and missing scheme', () {
      expect(
        SiantriApi.normalizeBaseUrl('siantri.example.com/'),
        'http://siantri.example.com',
      );
      expect(
        SiantriApi.normalizeBaseUrl('https://siantri.example.com///'),
        'https://siantri.example.com',
      );
      expect(
        SiantriApi.normalizeBaseUrl(''),
        'http://10.0.2.2:3000',
      );
    });
  });

  group('SIANTRI models JSON parsing', () {
    test('parses TicketTracking and WaitPrediction cleanly', () {
      final tracking = TicketTracking.fromJson({
        'ticket': {
          'id': 't-1',
          'ticketCode': 'A-004',
          'serviceId': 'srv-1',
          'serviceName': 'Layanan Kependudukan',
          'customerName': 'Budi',
          'status': 'waiting',
          'date': '2026-12-07',
        },
        'waitingAhead': 2,
        'estimatedWaitMinutes': 7,
        'waitPrediction': {
          'serviceId': 'srv-1',
          'serviceCode': 'A',
          'serviceName': 'Layanan Kependudukan',
          'waitingCount': 3,
          'waitingAhead': 2,
          'activeCountersCount': 2,
          'noActiveCounter': false,
          'estimatedWaitMinutes': 7,
          'rangeMinutes': {'min': 5, 'max': 10},
          'confidence': 'sedang',
        },
      });

      expect(tracking.ticket.ticketCode, 'A-004');
      expect(tracking.waitingAhead, 2);
      expect(tracking.estimatedWaitMinutes, 7);
      expect(tracking.waitPrediction?.rangeMinutes?.min, 5);
      expect(tracking.waitPrediction?.rangeMinutes?.max, 10);
      expect(tracking.waitPrediction?.activeCountersCount, 2);
    });

    test('parses AssistantReply quick actions', () {
      final reply = AssistantReply.fromJson({
        'reply': 'Silakan pilih layanan KTP.',
        'source': 'local-ai',
        'quickActions': [
          {
            'type': 'take_ticket',
            'serviceId': 'srv-1',
            'label': 'Ambil tiket A',
          },
        ],
      });

      expect(reply.source, 'local-ai');
      expect(reply.quickActions.length, 1);
      expect(reply.quickActions.first.type, 'take_ticket');
      expect(reply.quickActions.first.serviceId, 'srv-1');
    });
  });
}
