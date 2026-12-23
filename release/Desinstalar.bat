@echo off
setlocal
title ForeverSound - Desinstalar
set "DST=%APPDATA%\Adobe\CEP\extensions\ForeverSound"

echo.
echo   ForeverSound - Desinstalar
echo   --------------------------
echo.
if exist "%DST%\CSXS\manifest.xml" (
  rmdir /s /q "%DST%"
  echo   Plugin removido.
) else (
  echo   O plugin ja nao estava instalado.
)
echo.
echo   Os seus sons continuam em Documentos\ForeverSound.
echo   Favoritos, historico e ajustes tambem ficam guardados,
echo   para o caso de voce instalar de novo.
echo.
pause
