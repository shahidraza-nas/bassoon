#!/bin/bash

echo "========================================"
echo "Microservices System - Quick Start"
echo "========================================"
echo ""

# Check if Docker is running
if ! docker ps > /dev/null 2>&1; then
    echo "[ERROR] Docker is not running. Please start Docker first."
    exit 1
fi

echo "[1/6] Checking dependencies..."
if ! command -v pnpm &> /dev/null; then
    echo "[INFO] pnpm not found. Installing pnpm globally..."
    npm install -g pnpm
fi

echo "[2/6] Installing project dependencies..."
pnpm install
if [ $? -ne 0 ]; then
    echo "[ERROR] Failed to install dependencies"
    exit 1
fi

echo "[3/6] Building shared libraries..."
pnpm --filter @shared/redis-client build
pnpm --filter @shared/types build

echo "[4/6] Starting infrastructure (Redis + PostgreSQL)..."
docker-compose up -d
if [ $? -ne 0 ]; then
    echo "[ERROR] Failed to start infrastructure"
    exit 1
fi

echo "[5/6] Waiting for services to be ready..."
sleep 10

echo "[6/6] Setting up environment files..."
if [ ! -f "services/orders-service/.env" ]; then
    cp "services/orders-service/.env.example" "services/orders-service/.env"
    echo "Created services/orders-service/.env"
fi

echo ""
echo "========================================"
echo "Setup Complete!"
echo "========================================"
echo ""
echo "Infrastructure Services:"
echo "  - Redis:            localhost:6379"
echo "  - PostgreSQL:       localhost:5432"
echo "  - Redis Commander:  http://localhost:8081"
echo "  - pgAdmin:          http://localhost:5050"
echo ""
echo "Next Steps:"
echo "  1. Configure .env files in each service directory"
echo "  2. Run: pnpm dev (to start all services)"
echo "  3. Or run individual services:"
echo "     - pnpm dev:orders"
echo "     - pnpm dev:auth"
echo "     - pnpm dev:payments"
echo ""
echo "Documentation:"
echo "  - README.md           - Overview"
echo "  - ARCHITECTURE.md     - Detailed architecture"
echo "  - GETTING_STARTED.md  - Step-by-step guide"
echo ""
