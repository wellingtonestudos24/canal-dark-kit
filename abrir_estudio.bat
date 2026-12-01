@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  == Instalando os pacotes das animacoes (Remotion) ==
cd animacoes-remotion
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo  Erro no npm install. Copie a mensagem acima e mande para o Claude.
  pause
  exit /b 1
)
cd ..
echo.
echo  == Abrindo o Estudio em http://localhost:8000 ==
call .venv\Scripts\activate.bat
start "" http://localhost:8000
python -m app.servidor
pause
