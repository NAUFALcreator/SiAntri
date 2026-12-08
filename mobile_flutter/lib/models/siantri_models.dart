class ServiceItem {
  final String id;
  final String code;
  final String name;
  final String description;
  final int avgDuration;
  final String color;
  final bool active;

  const ServiceItem({
    required this.id,
    required this.code,
    required this.name,
    required this.description,
    required this.avgDuration,
    required this.color,
    required this.active,
  });

  factory ServiceItem.fromJson(Map<String, dynamic> json) {
    return ServiceItem(
      id: (json['id'] ?? '').toString(),
      code: (json['code'] ?? 'A').toString(),
      name: (json['name'] ?? 'Layanan').toString(),
      description: (json['description'] ?? 'Pelayanan umum').toString(),
      avgDuration: _toInt(json['avgDuration'], fallback: 10),
      color: (json['color'] ?? '#2563EB').toString(),
      active: json['active'] != false,
    );
  }
}

class WaitRange {
  final int min;
  final int max;

  const WaitRange({required this.min, required this.max});

  factory WaitRange.fromJson(Map<String, dynamic> json) {
    return WaitRange(
      min: _toInt(json['min']),
      max: _toInt(json['max']),
    );
  }

  Map<String, dynamic> toJson() => {'min': min, 'max': max};
}

class WaitPrediction {
  final String serviceId;
  final String serviceCode;
  final String serviceName;
  final int waitingCount;
  final int waitingAhead;
  final int activeCountersCount;
  final bool noActiveCounter;
  final int estimatedWaitMinutes;
  final WaitRange? rangeMinutes;
  final String confidence;

  const WaitPrediction({
    required this.serviceId,
    required this.serviceCode,
    required this.serviceName,
    required this.waitingCount,
    required this.waitingAhead,
    required this.activeCountersCount,
    required this.noActiveCounter,
    required this.estimatedWaitMinutes,
    required this.rangeMinutes,
    required this.confidence,
  });

  factory WaitPrediction.fromJson(Map<String, dynamic> json) {
    final rangeRaw = json['rangeMinutes'];
    return WaitPrediction(
      serviceId: (json['serviceId'] ?? '').toString(),
      serviceCode: (json['serviceCode'] ?? '').toString(),
      serviceName: (json['serviceName'] ?? '').toString(),
      waitingCount: _toInt(json['waitingCount']),
      waitingAhead: _toInt(json['waitingAhead']),
      activeCountersCount: _toInt(json['activeCountersCount'], fallback: 1),
      noActiveCounter: json['noActiveCounter'] == true,
      estimatedWaitMinutes: _toInt(json['estimatedWaitMinutes']),
      rangeMinutes: rangeRaw is Map<String, dynamic>
          ? WaitRange.fromJson(rangeRaw)
          : null,
      confidence: (json['confidence'] ?? 'awal').toString(),
    );
  }
}

class TicketItem {
  final String id;
  final String ticketCode;
  final String serviceId;
  final String serviceName;
  final String customerName;
  final String customerPhone;
  final String customerEmail;
  final String status;
  final String date;
  final String? counterName;
  final String? staffName;
  final String? createdAt;

  const TicketItem({
    required this.id,
    required this.ticketCode,
    required this.serviceId,
    required this.serviceName,
    required this.customerName,
    required this.customerPhone,
    required this.customerEmail,
    required this.status,
    required this.date,
    this.counterName,
    this.staffName,
    this.createdAt,
  });

  factory TicketItem.fromJson(Map<String, dynamic> json) {
    return TicketItem(
      id: (json['id'] ?? '').toString(),
      ticketCode: (json['ticketCode'] ?? '').toString(),
      serviceId: (json['serviceId'] ?? '').toString(),
      serviceName: (json['serviceName'] ?? 'Layanan').toString(),
      customerName: (json['customerName'] ?? '-').toString(),
      customerPhone: (json['customerPhone'] ?? '').toString(),
      customerEmail: (json['customerEmail'] ?? '').toString(),
      status: (json['status'] ?? 'waiting').toString(),
      date: (json['date'] ?? '').toString(),
      counterName: json['counterName']?.toString(),
      staffName: json['staffName']?.toString(),
      createdAt: json['createdAt']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'ticketCode': ticketCode,
        'serviceId': serviceId,
        'serviceName': serviceName,
        'customerName': customerName,
        'customerPhone': customerPhone,
        'customerEmail': customerEmail,
        'status': status,
        'date': date,
        if (counterName != null) 'counterName': counterName,
        if (staffName != null) 'staffName': staffName,
        if (createdAt != null) 'createdAt': createdAt,
      };
}

class TicketTracking {
  final TicketItem ticket;
  final int waitingAhead;
  final int estimatedWaitMinutes;
  final WaitPrediction? waitPrediction;

  const TicketTracking({
    required this.ticket,
    required this.waitingAhead,
    required this.estimatedWaitMinutes,
    this.waitPrediction,
  });

  factory TicketTracking.fromJson(Map<String, dynamic> json) {
    final ticketMap = (json['ticket'] as Map<String, dynamic>?) ?? {};
    final predRaw = json['waitPrediction'];
    return TicketTracking(
      ticket: TicketItem.fromJson(ticketMap),
      waitingAhead: _toInt(json['waitingAhead']),
      estimatedWaitMinutes: _toInt(json['estimatedWaitMinutes']),
      waitPrediction: predRaw is Map<String, dynamic>
          ? WaitPrediction.fromJson(predRaw)
          : null,
    );
  }
}

class CurrentCallInfo {
  final String ticketCode;
  final String serviceName;
  final String counterName;

  const CurrentCallInfo({
    required this.ticketCode,
    required this.serviceName,
    required this.counterName,
  });

  factory CurrentCallInfo.fromJson(Map<String, dynamic> json) {
    return CurrentCallInfo(
      ticketCode: (json['ticketCode'] ?? '---').toString(),
      serviceName: (json['serviceName'] ?? '').toString(),
      counterName: (json['counterName'] ?? 'Loket').toString(),
    );
  }
}

class MonitorState {
  final String institutionName;
  final String institutionAddress;
  final CurrentCallInfo? currentCall;
  final int totalToday;
  final int waitingToday;
  final int completedToday;

  const MonitorState({
    required this.institutionName,
    required this.institutionAddress,
    required this.currentCall,
    required this.totalToday,
    required this.waitingToday,
    required this.completedToday,
  });

  factory MonitorState.fromJson(Map<String, dynamic> json) {
    final settings = (json['settings'] as Map<String, dynamic>?) ?? {};
    final stats = (json['stats'] as Map<String, dynamic>?) ?? {};
    final currentRaw = json['currentCall'];
    return MonitorState(
      institutionName:
          (settings['institutionName'] ?? 'Layanan antrean terpadu').toString(),
      institutionAddress: (settings['institutionAddress'] ?? '').toString(),
      currentCall: currentRaw is Map<String, dynamic>
          ? CurrentCallInfo.fromJson(currentRaw)
          : null,
      totalToday: _toInt(stats['total']),
      waitingToday: _toInt(stats['waiting']),
      completedToday: _toInt(stats['completed']),
    );
  }
}

class GoogleCustomer {
  final String email;
  final String name;
  final String picture;

  const GoogleCustomer({
    required this.email,
    required this.name,
    this.picture = '',
  });

  factory GoogleCustomer.fromJson(Map<String, dynamic> json) {
    return GoogleCustomer(
      email: (json['email'] ?? '').toString(),
      name: (json['name'] ?? 'Pelanggan').toString(),
      picture: (json['picture'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'email': email,
        'name': name,
        'picture': picture,
      };
}

class TicketHistoryItem {
  final String id;
  final String ticketCode;
  final String serviceName;
  final String date;
  final String time;
  final String status;

  const TicketHistoryItem({
    required this.id,
    required this.ticketCode,
    required this.serviceName,
    required this.date,
    required this.time,
    required this.status,
  });

  factory TicketHistoryItem.fromJson(Map<String, dynamic> json) {
    return TicketHistoryItem(
      id: (json['id'] ?? '').toString(),
      ticketCode: (json['ticketCode'] ?? '').toString(),
      serviceName: (json['serviceName'] ?? 'Layanan').toString(),
      date: (json['date'] ?? '').toString(),
      time: (json['time'] ?? '').toString(),
      status: (json['status'] ?? 'waiting').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'ticketCode': ticketCode,
        'serviceName': serviceName,
        'date': date,
        'time': time,
        'status': status,
      };
}

class AssistantAction {
  final String type;
  final String label;
  final String? serviceId;
  final String? ticketCode;

  const AssistantAction({
    required this.type,
    required this.label,
    this.serviceId,
    this.ticketCode,
  });

  factory AssistantAction.fromJson(Map<String, dynamic> json) {
    return AssistantAction(
      type: (json['type'] ?? '').toString(),
      label: (json['label'] ?? 'Lanjutkan').toString(),
      serviceId: json['serviceId']?.toString(),
      ticketCode: json['ticketCode']?.toString(),
    );
  }
}

class AssistantReply {
  final String reply;
  final String source;
  final List<AssistantAction> quickActions;

  const AssistantReply({
    required this.reply,
    required this.source,
    required this.quickActions,
  });

  factory AssistantReply.fromJson(Map<String, dynamic> json) {
    final rawActions = (json['quickActions'] as List<dynamic>?) ?? const [];
    return AssistantReply(
      reply: (json['reply'] ?? '').toString(),
      source: (json['source'] ?? 'local-ai').toString(),
      quickActions: rawActions
          .whereType<Map<String, dynamic>>()
          .map(AssistantAction.fromJson)
          .toList(),
    );
  }
}

int _toInt(dynamic value, {int fallback = 0}) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value) ?? fallback;
  return fallback;
}
