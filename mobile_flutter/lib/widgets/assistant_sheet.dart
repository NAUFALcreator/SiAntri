import 'package:material_ui/material_ui.dart';
import '../models/siantri_models.dart';
import '../services/siantri_api.dart';
import '../theme/siantri_theme.dart';

Future<void> showAssistantSheet(
  BuildContext context, {
  required SiantriApi api,
  String? activeTicketCode,
  required void Function(AssistantAction action) onAction,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SiantriColors.bgSurface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      side: BorderSide(color: SiantriColors.borderStrong),
    ),
    builder: (ctx) => FractionallySizedBox(
      heightFactor: 0.78,
      child: _AssistantSheet(
        api: api,
        activeTicketCode: activeTicketCode,
        onAction: onAction,
      ),
    ),
  );
}

class _ChatMessage {
  final bool fromUser;
  final String text;
  final List<AssistantAction> actions;

  const _ChatMessage({
    required this.fromUser,
    required this.text,
    this.actions = const [],
  });
}

class _AssistantSheet extends StatefulWidget {
  final SiantriApi api;
  final String? activeTicketCode;
  final void Function(AssistantAction action) onAction;

  const _AssistantSheet({
    required this.api,
    required this.activeTicketCode,
    required this.onAction,
  });

  @override
  State<_AssistantSheet> createState() => _AssistantSheetState();
}

class _AssistantSheetState extends State<_AssistantSheet> {
  final TextEditingController _inputController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final List<_ChatMessage> _messages = [];
  bool _sending = false;

  static const List<String> _quickPrompts = [
    'Estimasi tunggu sekarang',
    'Layanan paling sepi',
    'Status tiket saya',
    'Lokasi dan jam layanan',
  ];

  @override
  void initState() {
    super.initState();
    _messages.add(
      const _ChatMessage(
        fromUser: false,
        text:
            'Halo, saya Asisten SIANTRI. Tanyakan estimasi tunggu layanan, layanan paling sepi, atau posisi tiket Anda.',
      ),
    );
  }

  @override
  void dispose() {
    _inputController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _send(String text) async {
    final clean = text.trim();
    if (clean.isEmpty || _sending) return;

    _inputController.clear();
    setState(() {
      _messages.add(_ChatMessage(fromUser: true, text: clean));
      _sending = true;
    });
    _scrollToBottom();

    try {
      final res = await widget.api.askAssistant(
        message: clean,
        ticketCode: widget.activeTicketCode,
      );
      if (!mounted) return;
      setState(() {
        _messages.add(
          _ChatMessage(
            fromUser: false,
            text: res.reply,
            actions: res.quickActions,
          ),
        );
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _messages.add(_ChatMessage(fromUser: false, text: e.toString()));
      });
    } finally {
      if (mounted) {
        setState(() => _sending = false);
        _scrollToBottom();
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 12, 12),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: SiantriColors.primarySoft,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: SiantriColors.borderStrong),
                  ),
                  child: const Icon(
                    Icons.support_agent_outlined,
                    size: 18,
                    color: SiantriColors.cyan,
                  ),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Asisten Antrean AI',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                          color: SiantriColors.textMain,
                        ),
                      ),
                      Text(
                        'Data antrean langsung dari server',
                        style: TextStyle(
                            fontSize: 12, color: SiantriColors.textDim),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close, color: SiantriColors.textMuted),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Row(
              children: _quickPrompts
                  .map(
                    (prompt) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: InkWell(
                        onTap: () => _send(prompt),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: SiantriColors.bgRaised,
                            borderRadius: BorderRadius.circular(999),
                            border:
                                Border.all(color: SiantriColors.borderStrong),
                          ),
                          child: Text(
                            prompt,
                            style: const TextStyle(
                              fontSize: 12,
                              color: SiantriColors.textMuted,
                            ),
                          ),
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              itemCount: _messages.length + (_sending ? 1 : 0),
              itemBuilder: (context, index) {
                if (index >= _messages.length) {
                  return const Align(
                    alignment: Alignment.centerLeft,
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Text(
                        'Memeriksa antrean...',
                        style: TextStyle(
                            fontSize: 12, color: SiantriColors.textDim),
                      ),
                    ),
                  );
                }

                final msg = _messages[index];
                return Align(
                  alignment: msg.fromUser
                      ? Alignment.centerRight
                      : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    constraints: const BoxConstraints(maxWidth: 310),
                    decoration: BoxDecoration(
                      color: msg.fromUser
                          ? SiantriColors.primary
                          : SiantriColors.bgRaised,
                      borderRadius: BorderRadius.circular(12),
                      border: msg.fromUser
                          ? null
                          : Border.all(color: SiantriColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          msg.text,
                          style: TextStyle(
                            fontSize: 13,
                            height: 1.4,
                            color: msg.fromUser
                                ? Colors.white
                                : SiantriColors.textMain,
                          ),
                        ),
                        if (msg.actions.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: msg.actions
                                .map(
                                  (act) => OutlinedButton(
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 32),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                      ),
                                    ),
                                    onPressed: () {
                                      Navigator.of(context).pop();
                                      widget.onAction(act);
                                    },
                                    child: Text(
                                      act.label,
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          const Divider(height: 1),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _inputController,
                    textInputAction: TextInputAction.send,
                    onSubmitted: _send,
                    style: const TextStyle(
                      fontSize: 14,
                      color: SiantriColors.textMain,
                    ),
                    decoration: const InputDecoration(
                      hintText: 'Ketik pertanyaan atau kode tiket...',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  height: 46,
                  width: 46,
                  child: ElevatedButton(
                    onPressed:
                        _sending ? null : () => _send(_inputController.text),
                    style: ElevatedButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(46, 46),
                    ),
                    child: const Icon(Icons.send_rounded, size: 18),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
