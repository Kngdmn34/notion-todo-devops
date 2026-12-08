#!/usr/bin/env bash
# Blue-green deploy helper for notion-todo-devops
#
# Usage:
#   ./infra/scripts/bluegreen.sh status        # show current upstream weights
#   ./infra/scripts/bluegreen.sh rollout       # shift 100% traffic to backend-2 (green)
#   ./infra/scripts/bluegreen.sh rollback      # shift 100% traffic back to backend-1 (blue)
#   ./infra/scripts/bluegreen.sh canary 25     # shift 25% traffic to green, 75% blue
#
# Requires: docker compose, jq (optional, for parsing)

set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.prod.yml}"
NGINX_CONF="${NGINX_CONF:-infra/nginx/nginx.conf}"

cmd="${1:-status}"

show_status() {
  echo "=== Blue-green deployment status ==="
  echo "Blue (backend-1): stable"
  echo "Green (backend-2): staging (replicas: 0 by default)"
  echo
  if grep -q "server backend-2:4000 weight=" "$NGINX_CONF"; then
    echo "Traffic: split between blue and green (canary mode)"
  else
    echo "Traffic: 100% blue (backend-1), 0% green (backend-2)"
  fi
  echo
  echo "Container replicas:"
  docker compose -f "$COMPOSE_FILE" ps --format "table {{.Name}}\t{{.State}}" 2>/dev/null || true
}

update_weights() {
  local blue_weight="$1"
  local green_weight="$2"

  if [[ "$green_weight" -gt 0 ]]; then
    # Enable green server with the given weight
    sed -i \
      -e "s/server backend-1:4000 weight=[0-9]*/server backend-1:4000 weight=$blue_weight/" \
      -e "/server backend-2:4000/d" \
      -e "/keepalive 32;/i\\    server backend-2:4000 weight=$green_weight;" \
      "$NGINX_CONF"
  else
    # Remove green server entirely (100% blue)
    sed -i \
      -e "s/server backend-1:4000 weight=[0-9]*/server backend-1:4000 weight=$blue_weight/" \
      -e "/server backend-2:4000/d" \
      "$NGINX_CONF"
  fi

  echo "Updated nginx upstream weights: blue=$blue_weight, green=$green_weight"
  echo "Reloading nginx..."
  docker compose -f "$COMPOSE_FILE" exec -T nginx nginx -s reload 2>/dev/null || \
    docker compose -f "$COMPOSE_FILE" restart nginx
  echo "Done."
}

case "$cmd" in
  status)
    show_status
    ;;
  rollout)
    echo "Rolling out to green (backend-2)..."
    update_weights 0 10
    echo "Green now receives 100% of traffic."
    ;;
  rollback)
    echo "Rolling back to blue (backend-1)..."
    update_weights 10 0
    echo "Blue now receives 100% of traffic."
    ;;
  canary)
    pct="${2:-10}"
    if [[ "$pct" -lt 0 || "$pct" -gt 100 ]]; then
      echo "Error: percentage must be between 0 and 100" >&2
      exit 1
    fi
    green_weight="$pct"
    blue_weight=$((100 - pct))
    echo "Canary: $green_weight% green, $blue_weight% blue"
    update_weights "$blue_weight" "$green_weight"
    ;;
  *)
    echo "Usage: $0 {status|rollout|rollback|canary [percent]}" >&2
    exit 1
    ;;
esac