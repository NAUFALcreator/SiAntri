import 'package:flutter_test/flutter_test.dart';
import 'package:siantri_mobile/main.dart';
import 'package:siantri_mobile/services/local_store.dart';

void main() {
  testWidgets('SiantriApp renders 4 bottom navigation tabs', (tester) async {
    await tester.pumpWidget(
      SiantriApp(
        store: LocalStore(),
        enablePolling: false,
      ),
    );
    await tester.pump();

    expect(find.text('SIANTRI'), findsOneWidget);
    expect(find.text('Beranda'), findsOneWidget);
    expect(find.text('Ambil'), findsOneWidget);
    expect(find.text('Tiket'), findsOneWidget);
    expect(find.text('Riwayat'), findsOneWidget);
  });
}
