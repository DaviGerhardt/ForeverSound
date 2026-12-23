@echo off
setlocal
title ForeverSound - Instalar
set "SRC=%~dp0ForeverSound"
set "DST=%APPDATA%\Adobe\CEP\extensions\ForeverSound"

echo.
echo   ForeverSound - by revmpt
echo   -------------------------
echo.

if not exist "%SRC%\CSXS\manifest.xml" (
  echo   ERRO: nao achei a pasta "ForeverSound" ao lado deste arquivo.
  echo   Extraia o .zip inteiro antes de rodar o Instalar.bat.
  echo.
  pause
  exit /b 1
)

rem Vale para o Premiere Pro, o Premiere novo e o Beta, em qualquer disco
:aberto
tasklist /FI "IMAGENAME eq Adobe Premiere*" 2>nul | find /I "Adobe Premiere" >nul
if errorlevel 1 goto copiar
echo   O Premiere esta aberto. Salve o projeto e feche o Premiere.
choice /C TC /N /M "  Depois aperte T para tentar de novo, ou C para continuar assim mesmo: "
if errorlevel 2 goto copiar
echo.
goto aberto

:copiar
echo   Copiando o plugin para:
echo   %DST%
robocopy "%SRC%" "%DST%" /MIR /R:2 /W:1 /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo.
  echo   ERRO ao copiar os arquivos. Feche o Premiere e tente de novo.
  pause
  exit /b 1
)

echo   Liberando o plugin no Premiere...
for %%v in (9 10 11 12 13 14 15 16) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul

echo.
echo   Pronto! Abra o Premiere e va em:
echo   Janela  ^>  Extensoes  ^>  ForeverSound
echo.
echo   Daqui pra frente o ForeverSound avisa quando tiver versao nova.
echo.
pause
