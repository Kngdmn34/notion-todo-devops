#!/bin/bash
# Home server deploy script — truly $0 with Cloudflare Tunnel
# Run this on your home server (Ubuntu/Debian assumed)

set -e

echo "=== Home Server Deploy: Notion Todo ==="

# 1. Install Docker if not present
if ! command -v docker &> /dev/null; then
  echo "Installing Docker..."
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER
  echo "Please log out and log back in, then re-run this script."
  exit 0
fi

# 2. Clone repo (if not already present)
REPO_DIR="$HOME/notion-todo-devops"
if [ ! -d "$REPO_DIR" ]; then
  echo "Cloning repository..."
  git clone https://github.com/Kngdmn34/notion-todo-devops.git "$REPO_DIR"
fi
cd "$REPO_DIR/infra"

# 3. Copy env template if missing
if [ ! -f .env ]; then
  echo "Creating infra/.env from example (EDIT THIS FILE BEFORE CONTINUING)"
  cp .env.example .env
  echo "IMPORTANT: Edit $REPO_DIR/infra/.env with your CLOUDFLARE_TOKEN and DOMAIN"
  echo "Then re-run this script."
  exit 0
fi

# 4. Build and start
echo "Building and starting services..."
docker compose -f docker-compose.prod.yml up -d --build

echo ""
echo "=== Deploy complete ==="
echo "Services running. Cloudflare Tunnel will expose your site publicly."
echo "Check tunnel status: docker logs cloudflared"
echo "Check app health: curl http://localhost/health"