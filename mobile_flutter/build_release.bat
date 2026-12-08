@echo off
title SIANTRI Flutter Mobile Release Builder
cd /d "%~dp0"

echo ========================================================
echo   SIANTRI Mobile - Flutter Release Builder
echo ========================================================

where flutter >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Flutter SDK belum ditemukan di PATH.
    echo Instal Flutter SDK dari https://docs.flutter.dev/get-started/install/windows
    echo lalu jalankan skrip ini kembali.
    pause
    exit /b 1
)

set "API_URL=%~1"
if "%API_URL%"=="" (
    set "API_URL=http://10.0.2.2:3000"
)

echo [1/5] Mengambil dependensi Flutter...
call flutter pub get
if %errorlevel% neq 0 exit /b %errorlevel%

echo [2/5] Memeriksa analisis kode Dart...
call flutter analyze
if %errorlevel% neq 0 exit /b %errorlevel%

echo [3/5] Menjalankan unit & widget test...
call flutter test
if %errorlevel% neq 0 exit /b %errorlevel%

echo [4/5] Membuild Android APK Release (API: %API_URL%)...
call flutter build apk --release --dart-define=SIANTRI_API_URL=%API_URL%
if %errorlevel% neq 0 exit /b %errorlevel%

echo [5/5] Membuild Android App Bundle (.aab) untuk Play Store...
call flutter build appbundle --release --dart-define=SIANTRI_API_URL=%API_URL%
if %errorlevel% neq 0 exit /b %errorlevel%

echo ========================================================
echo   BUILD RELEASE SELESAI
echo   - APK : build\app\outputs\flutter-apk\app-release.apk
echo   - AAB : build\app\outputs\bundle\release\app-release.aab
echo ========================================================
pause
