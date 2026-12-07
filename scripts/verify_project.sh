#!/bin/bash
echo "--- Nofira Project Verification ---"

echo "[1/4] Checking Infrastructure Ports..."
if nc -z 127.0.0.1 5432; then echo "  [OK] Postgres is running"; else echo "  [FAIL] Postgres NOT detected"; fi
if nc -z 127.0.0.1 6379; then echo "  [OK] Redis is running"; else echo "  [FAIL] Redis NOT detected"; fi
if nc -z 127.0.0.1 4566; then echo "  [OK] Floci/LocalStack is running"; else echo "  [FAIL] Floci NOT detected"; fi

echo "[2/4] Checking Backend API..."
if curl -s http://127.0.0.1:4000/health | grep -q "OK"; then echo "  [OK] Backend is healthy"; else echo "  [FAIL] Backend NOT responding"; fi

echo "[3/4] Checking Project Structure..."
[ -d "../backend" ] && echo "  [OK] Backend folder exists" || echo "  [FAIL] Backend folder missing"
[ -d "../frontend" ] && echo "  [OK] Frontend folder exists" || echo "  [FAIL] Frontend folder missing"

echo "[4/4] Roadmap Auth Milestone Check..."
echo "  [?] Authentication (Clerk/Custom) NOT IMPLEMENTED. Action Required: Scaffold Auth logic."
