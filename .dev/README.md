# Docmost-Flow 本地源码预览（Docker）

从本地源码构建镜像，通过 Docker Compose 一键运行完整的「应用 + PostgreSQL 18 + Redis 8」预览环境，适合本地开发调试与二次开发验收（支持 Linux / macOS / WSL）。

## 日常使用

在仓库根目录执行：

```bash
bash .dev/preview.sh up        # 首次：构建镜像 + 启动，等待健康检查通过
bash .dev/preview.sh rebuild   # 改完代码：快速重建镜像并重启
bash .dev/preview.sh logs      # 查看应用日志
bash .dev/preview.sh status    # 查看容器状态
bash .dev/preview.sh down      # 停止（数据保留在卷里）
bash .dev/preview.sh reset     # 连数据卷一起清空重置
```

浏览器打开 <http://localhost:3000>（自定义了 `APP_PORT` 时记得修改这里的端口号），首次访问按引导创建管理员账号。

## 个人本地配置覆盖（`.dev/.env.local`）

如需自定义端口、时区或使用国内 npm 镜像源加速构建，可在本地新建 `.dev/.env.local`。`.dev/preview.sh` 检测到该文件会自动加载：

```env
APP_PORT=3000
APP_URL=http://localhost:3000
NPM_REGISTRY=https://mirrors.cloud.tencent.com/npm/
TZ=Asia/Shanghai
```

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `Dockerfile.dev` | 本地预览用 Dockerfile，针对本地构建进行了优化 |
| `docker-compose.dev.yml` | 应用 + Postgres 18 + Redis 8 的独立编排（项目名 `docmost-flow-preview`） |
| `.dev/preview.sh` | 上述常用命令的一键封装，自动加载 `.dev/.env.local` |

## 可配置变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `APP_PORT` | `3000` | 浏览器访问端口 |
| `APP_URL` | `http://localhost:3000` | 应用对外地址，修改端口时需同步修改 |
| `APP_SECRET` | 内置本地占位值 | 生产环境请替换为 32 位以上随机串 |
| `DB_PASSWORD` | `docmost` | Postgres 密码 |
| `NPM_REGISTRY` | `https://registry.npmjs.org/` | 构建阶段 pnpm 使用的 npm 镜像源 |
| `TZ` | `UTC` | 数据库容器时区 |

## 注意事项

- `deps` 阶段使用了 BuildKit cache mount，请通过 `bash .dev/preview.sh` 或 `docker compose build` 构建；
- 图片等上传文件存储在独立卷 `docmost-flow-preview_docmost_flow_storage` 中，`reset` 后会清空；
- 数据库迁移在 `NODE_ENV=production` 下由服务端自动执行；
- 若需要实时预览的热更新，请使用原生 `pnpm dev`。
