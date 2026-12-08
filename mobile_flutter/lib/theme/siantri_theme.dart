import 'package:material_ui/material_ui.dart';

/// Civic Instrument Ink dark theme matching SIANTRI web/PWA design tokens.
class SiantriColors {
  SiantriColors._();

  static const Color bgDeepest = Color(0xFF07080D);
  static const Color bgMain = Color(0xFF0B0D14);
  static const Color bgSurface = Color(0xFF11141C);
  static const Color bgRaised = Color(0xFF1A1E28);

  static const Color border = Color(0x14EEF0F5);
  static const Color borderStrong = Color(0x24EEF0F5);

  static const Color primary = Color(0xFF2563EB);
  static const Color primaryHover = Color(0xFF3B82F6);
  static const Color primarySoft = Color(0x242563EB);

  static const Color emerald = Color(0xFF34D399);
  static const Color emeraldBg = Color(0x1F10B981);
  static const Color emeraldBorder = Color(0x4710B981);

  static const Color amber = Color(0xFFFBBF24);
  static const Color amberBg = Color(0x1FF59E0B);
  static const Color amberBorder = Color(0x47F59E0B);

  static const Color rose = Color(0xFFF87171);
  static const Color roseBg = Color(0x1FEF4444);
  static const Color roseBorder = Color(0x47EF4444);

  static const Color cyan = Color(0xFF60A5FA);

  static const Color textMain = Color(0xFFEEF0F5);
  static const Color textMuted = Color(0xFFA3A9B8);
  static const Color textDim = Color(0xFF7A8296);
}

class SiantriTheme {
  SiantriTheme._();

  static const List<FontFeature> tabularNums = [FontFeature.tabularFigures()];

  static ThemeData get darkTheme {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: SiantriColors.bgMain,
      colorScheme: const ColorScheme.dark(
        primary: SiantriColors.primary,
        secondary: SiantriColors.cyan,
        surface: SiantriColors.bgSurface,
        error: SiantriColors.rose,
        onPrimary: Colors.white,
        onSurface: SiantriColors.textMain,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: SiantriColors.bgDeepest,
        foregroundColor: SiantriColors.textMain,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: SiantriColors.bgSurface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: SiantriColors.border),
        ),
      ),
      dividerColor: SiantriColors.border,
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: SiantriColors.bgDeepest,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        hintStyle: const TextStyle(color: SiantriColors.textDim, fontSize: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: SiantriColors.borderStrong),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: SiantriColors.borderStrong),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide:
              const BorderSide(color: SiantriColors.primaryHover, width: 1.5),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: SiantriColors.primary,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size.fromHeight(44),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: SiantriColors.textMain,
          side: const BorderSide(color: SiantriColors.borderStrong),
          minimumSize: const Size.fromHeight(44),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14),
        ),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        backgroundColor: SiantriColors.bgDeepest,
        indicatorColor: SiantriColors.primarySoft,
        surfaceTintColor: Colors.transparent,
      ),
    );
  }

  static Color parseHexColor(String? hex,
      {Color fallback = SiantriColors.primary}) {
    if (hex == null || hex.isEmpty) return fallback;
    final clean = hex.replaceFirst('#', '').trim();
    if (clean.length == 6) {
      final parsed = int.tryParse('FF$clean', radix: 16);
      if (parsed != null) return Color(parsed);
    } else if (clean.length == 8) {
      final parsed = int.tryParse(clean, radix: 16);
      if (parsed != null) return Color(parsed);
    }
    return fallback;
  }
}
