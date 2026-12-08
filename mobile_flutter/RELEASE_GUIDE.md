# Panduan Rilis Aplikasi Mobile SIANTRI (Flutter)

Project Flutter native ini berada di folder `mobile_flutter/` dengan Package ID `com.siantri.app`.

## 1. Prasyarat
- **Flutter SDK** (`>= 3.24`) — belum terpasang di PATH mesin ini, pasang via `winget install Google.Flutter` atau unduh dari https://docs.flutter.dev/get-started/install/windows
- **Android Studio & Android SDK** (sudah tersedia di `C:\Program Files\Android\Android Studio` dan `%LOCALAPPDATA%\Android\Sdk`)
- **Java JDK 17+** (dapat memakai Android Studio JBR di `C:\Program Files\Android\Android Studio\jbr`)

Setelah Flutter terpasang, verifikasi environment dengan:
```powershell
flutter doctor --android-licenses
flutter doctor
```

## 2. Siapkan Keystore Upload untuk Rilis Play Store
Buat keystore sekali saja di folder `mobile_flutter/android/app/`:
```powershell
keytool -genkey -v -keystore android/app/siantri-release.jks -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias siantri-upload
```
Salin `android/key.properties.example` menjadi `android/key.properties` dan isi password sesuai keystore Anda.

> Jangan pernah commit `android/key.properties` atau file `.jks` ke Git (sudah masuk `.gitignore`).

## 3. Build APK & App Bundle (.aab) Production
Gunakan URL HTTPS server backend SIANTRI Anda (misalnya URL Vercel / server kantor) agar aplikasi rilis langsung terhubung tanpa perlu setting manual di HP pengguna:

```powershell
cd mobile_flutter
.\build_release.bat https://domain-siantri-anda.com
```

Atau jalankan manual:
```powershell
flutter pub get
flutter test
flutter build apk --release --dart-define=SIANTRI_API_URL=https://domain-siantri-anda.com
flutter build appbundle --release --dart-define=SIANTRI_API_URL=https://domain-siantri-anda.com
```

Hasil build:
- **APK (uji pasang langsung di Android):** `mobile_flutter/build/app/outputs/flutter-apk/app-release.apk`
- **AAB (unggah ke Google Play Console):** `mobile_flutter/build/app/outputs/bundle/release/app-release.aab`

## 4. Rilis iOS (Opsional di macOS)
Folder `mobile_flutter/ios/Runner/AppDelegate.swift` sudah dilengkapi *MethodChannel* penyimpanan lokal. Di perangkat macOS dengan Xcode terpasang:
```bash
cd mobile_flutter
flutter create . --platforms=ios
flutter build ipa --release --dart-define=SIANTRI_API_URL=https://domain-siantri-anda.com
```
