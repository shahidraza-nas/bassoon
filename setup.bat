@echo off
echo ========================================
echo Microservices System - Quick Start
echo ========================================
echo.

REM Check if Docker is running
docker ps >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not running. Please start Docker Desktop first.
    pause
    exit /b 1
)

echo [1/6] Checking dependencies...
where pnpm >nul 2>&1
if errorlevel 1 (
    echo [INFO] pnpm not found. Installing pnpm globally...
    call npm install -g pnpm
)

echo [2/6] Installing project dependencies...
call pnpm install
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)

echo [3/6] Building shared libraries...
call pnpm --filter @shared/redis-client build
call pnpm --filter @shared/types build

echo [4/6] Starting infrastructure (Redis + PostgreSQL)...
docker-compose up -d
if errorlevel 1 (
    echo [ERROR] Failed to start infrastructure
    pause
    exit /b 1
)

echo [5/6] Waiting for services to be ready...
timeout /t 10 /nobreak >nul

echo [6/6] Setting up environment files...
if not exist "services\orders-service\.env" (
    copy "services\orders-service\.env.example" "services\orders-service\.env" >nul 2>&1
    echo Created services\orders-service\.env
)

echo.
echo ========================================
echo Setup Complete!
echo ========================================
echo.
echo Infrastructure Services:
echo   - Redis:            localhost:6379
echo   - PostgreSQL:       localhost:5432
echo   - Redis Commander:  http://localhost:8081
echo   - pgAdmin:          http://localhost:5050
echo.
echo Next Steps:
echo   1. Configure .env files in each service directory
echo   2. Run: pnpm dev (to start all services)
echo   3. Or run individual services:
echo      - pnpm dev:orders
echo      - pnpm dev:auth
echo      - pnpm dev:payments
echo.
echo Documentation:
echo   - README.md           - Overview
echo   - ARCHITECTURE.md     - Detailed architecture
echo   - GETTING_STARTED.md  - Step-by-step guide
echo.
pause
