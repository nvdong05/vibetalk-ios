@echo off
chcp 65001 >nul
title VibeTalk AI - Chay tren iPhone (Expo)

echo ==================================================
echo    VibeTalk AI - App Luyen Noi Tieng Anh iOS
echo ==================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [LOI] May tinh chua cai Node.js!
    echo Hay tai va cai Node.js LTS tai: https://nodejs.org
    echo Sau khi cai xong, hay bam dup lai file CHAY_APP.bat nay.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/2] Dang cai dat thu vien lan dau (mat khoang 1-2 phut)...
    call npm install
    if %errorlevel% neq 0 (
        echo [LOI] Cai dat thu vien that bai. Hay kiem tra ket noi mang!
        pause
        exit /b 1
    )
)

echo.
echo [2/2] Dang khoi dong may chu va tao ma QR cho iPhone...
echo - Hay mo Camera tren iPhone va quet ma QR ben duoi!
echo - (Can cai san app "Expo Go" mien phi tu App Store)
echo.
call npx expo start --tunnel
pause
