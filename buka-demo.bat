@echo off
title Model 3D Irigasi Durian IoT - Kelompok 3
cd /d "%~dp0"
echo Menjalankan server lokal di http://localhost:8080 ...
echo Biarkan jendela ini terbuka selama demo berlangsung.
start "" "http://localhost:8080"
python -m http.server 8080
