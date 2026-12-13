#!/usr/bin/env bash
# Docmost-Flow 本地源码构建预览一键脚本（支持 Linux / macOS / WSL）
#
#   bash .dev/preview.sh up        # 首次构建本地源码镜像 + 启动
#   bash .dev/preview.sh rebuild   # 重建 docmost 镜像 + 重启
#   bash .dev/preview.sh logs      # 跟踪应用日志
#   bash .dev/preview.sh status    # 查看容器状态
#   bash .dev/preview.sh down      # 停止并删除容器
#   bash .dev/preview.sh reset     # 停止并删除容器与数据卷
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE_FILE="docker-compose.dev.yml"
LOCAL_ENV_FILE=".dev/.env.local"

ENV_ARGS=()
if [ -f "$LOCAL_ENV_FILE" ]; then
  ENV_ARGS=(--env-file "$LOCAL_ENV_FILE")
  if [ -z "${APP_PORT:-}" ]; then
    LOCAL_PORT=$(grep -E '^APP_PORT=' "$LOCAL_ENV_FILE" | tail -n 1 | cut -d '=' -f 2- | tr -d '\r"' || true)
    if [ -n "$LOCAL_PORT" ]; then
      APP_PORT="$LOCAL_PORT"
    fi
  fi
fi

PREVIEW_PORT="${APP_PORT:-3000}"

compose() {
  docker compose "${ENV_ARGS[@]}" -f "$COMPOSE_FILE" "$@"
}

case "${1:-up}" in
  up)
    compose up -d --build
    echo "Docmost-Flow 预览地址: http://localhost:${PREVIEW_PORT}"
    ;;
  rebuild)
    compose build docmost
    compose up -d
    echo "Docmost-Flow 已重建并重启: http://localhost:${PREVIEW_PORT}"
    ;;
  logs)
    compose logs -f docmost
    ;;
  status)
    compose ps
    ;;
  down)
    compose down
    ;;
  reset)
    compose down -v
    ;;
  *)
    echo "用法: bash .dev/preview.sh [up|rebuild|logs|status|down|reset]" >&2
    exit 1
    ;;
esac
