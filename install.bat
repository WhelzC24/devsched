@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "C:\Users\WHLZCY\reactjs_projects\devsched"

if exist node_modules rmdir /s /q node_modules 2>nul
if exist package-lock.json del package-lock.json 2>nul

echo [1/2] Install with --ignore-scripts...
"C:\Program Files\nodejs\npm.cmd" install --ignore-scripts
echo.

echo [2/2] Run esbuild postinstall...
"C:\Program Files\nodejs\node.exe" "C:\Users\WHLZCY\reactjs_projects\devsched\node_modules\esbuild\install.js"
echo.

echo Verify:
if exist node_modules\tailwindcss\package.json (echo [OK] tailwindcss) else (echo [MISS] tailwindcss)
if exist node_modules\@tailwindcss\vite\package.json (echo [OK] @tailwindcss/vite) else (echo [MISS] @tailwindcss/vite)
if exist node_modules\.bin\vite.cmd (echo [OK] vite) else (echo [MISS] vite)
if exist node_modules\.bin\tsc.cmd (echo [OK] tsc) else (echo [MISS] tsc)
echo.
echo Done.
