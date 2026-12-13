# Docmost-Flow

简体中文 | [English](./README.en.md)

**Docmost-Flow** 是基于开源协作式 Wiki 与文档管理平台 [Docmost](https://github.com/docmost/docmost) 的社区增强衍生版本，优化了文档阅读与编辑体验。

> 上游原版说明请参见 [README.docmost.md](./README.docmost.md)。

## 版本号说明

本项目采用 `v<upstream>-flow.<n>` 格式的版本号（例如 `v0.98.0-flow.1`）：

- `v<upstream>`：对应所基于的 Docmost 官方发行版本；
- `-flow.<n>`：基于该上游版本的 Docmost-Flow 修订序号。

## 快速开始

### 常规部署

仓库根目录提供的 [docker-compose.yml](./docker-compose.yml) 已配置为拉取 GHCR 预构建镜像（`ghcr.io/l1keyneko/docmost-flow:latest`），其余环境变量与部署方式与官方 [Docmost](https://docmost.com/docs) 保持一致。

```bash
docker compose up -d
```

### 本地预览（开发调试）

内置基于 Docker Compose 的本地源码一键构建预览脚本（`Dockerfile.dev`、`docker-compose.dev.yml`、`.dev/preview.sh`），支持快速构建并启动完整的「应用 + PostgreSQL + Redis」环境，详见 [.dev/README.md](./.dev/README.md)。

常用指令如下：

```bash
bash .dev/preview.sh up        # 构建本地源码镜像并启动预览
bash .dev/preview.sh rebuild   # 修改代码后快速重建并重启
bash .dev/preview.sh down      # 停止并保留数据卷
```

如需自定义本地端口、时区或 npm 镜像源，可在本地创建 `.dev/.env.local` 进行覆盖：

```txt
APP_PORT=3000
APP_URL=http://localhost:3000
NPM_REGISTRY=https://mirrors.cloud.tencent.com/npm/
TZ=Asia/Shanghai
```

### 从官方切换

Docmost-Flow 基于 Docmost，实现为零数据库 Schema / Migration 变更且零新增环境变量，可以原地替换镜像或构建产物，进行平滑升级。

#### 1 确认已有的官方版本

- 若已有的官方版本号 ≤ Docmost-Flow 版本号，直接进行替换即可，启动时会自动执行内置的数据库迁移升级到对应的最新版本；
- 若已有的官方版本号 > Docmost-Flow 版本号，请等 Docmost-Flow 同步更新后再进行切换，避免数据库结构降级。

#### 2 数据备份（建议）

在原有的官方部署目录下，备份 PostgreSQL 数据库和附件存储卷：

```bash
# 1. 停止原应用容器（保持 db 运行以便导出）
docker compose stop docmost

# 2. 导出数据库备份（容器名/库名按实际修改）
docker compose exec db pg_dump -U docmost docmost > docmost_backup.sql
```

#### 3 升级步骤

##### Docker Compose 部署

> 代码示例基于 `v0.98.0-flow.1` 版本，实际执行时请根据目标版本号填写（也可使用 `latest`）。

**方式一：直接使用 GHCR 预构建镜像（推荐）**

修改官方部署的 `docker-compose.yml`，只需要替换 `image` 即可（保留原有环境变量与数据卷）：

```yaml
services:
  docmost:
    # image: docmost/docmost:latest
    image: ghcr.io/l1keyneko/docmost-flow:latest
```

拉取镜像、启动并检查日志：

```bash
docker compose pull docmost
docker compose up -d docmost
docker compose logs -f docmost
```

**方式二：从本地源码构建镜像**

在仓库根目录执行构建：

```bash
docker build -t docmost-flow:latest .
```

将原 `docker-compose.yml` 中的 `image` 改为 `docmost-flow:latest`，然后执行 `docker compose up -d docmost` 启动并查看日志。

服务正常监听 `3000` 端口且无报错，升级完成。

##### 源码 / 裸机部署

1. 停止 Docmost 进程；
2. 拉取本仓库代码，保留原有的 `.env` 和本地附件目录；
3. 使用 Node 26 + pnpm 12 安装并构建：

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

#### 回退的注意事项

不存在数据库表结构修改，可以随时安全切回对应版本号的官方版本。

需注意使用 Docmost-Flow 独有的自定义页面图标等功能的界面不会在官方版本上正常渲染。

## 新增特性

### 1. 付费许可证功能入口隐藏

![Hide paid-license features](docs/images/hide-paid-license-features.webp)

Docmost 社区版默认仍会展示部分仅在付费许可证下可用的界面入口与升级提示。因此，Docmost-Flow 在「设置 → 偏好设置」中新增了**隐藏付费许可证功能**开关（**默认开启隐藏**），隐藏入口列表如下：

- **首页**
  - 模板入口
- **设置界面**
  - 侧栏入口：API 密钥、Security & SSO、公告、已验证页面、API 管理、AI 设置、审计日志与 SIEM
  - 常规设置：允许成员创建模板、允许个人空间
  - 个人资料：两步验证
- **空间设置**
  - 安全分栏
- **文档页面**
  - 添加验证图标、添加验证菜单
  - `/` 斜杠菜单与更多插入项中的 Base、Kanban、Calendar

### 2. 编辑器体验优化

#### 2.1 独立浮动工具栏开关

在 Docmost 原版中，开启固定编辑器工具栏时会同步禁用浮动工具栏。Docmost-Flow 新增了独立的浮动工具栏偏好开关，支持工具栏同时启用。

设计目的如下：

- **固定工具栏**：提供更多直达入口，并实时呈现当前格式状态；
- **浮动工具栏**：缩短光标移动距离，方便选中文本后快速应用常用格式。

#### 2.2 格式刷

![Format painter](docs/images/format-painter.webp)

在固定工具栏中新增**格式刷**功能，用于快速复制与应用行内文本格式。

> 注：按常见文档编辑习惯，格式刷仅复制行内样式，不会作用于块级节点（如折叠块）与超链接。

#### 2.3 文字颜色与背景颜色增强

![Enhance text&background colors](docs/images/enhance-text-and-background-colors.webp)

- 将文字颜色与背景高亮入口分离，图标入口记录上次应用的属性以快速应用；
- 下拉菜单中扩展默认色卡数量，并支持自定义颜色选择和记录；
- 优化浅色/深色主题下的颜色显示效果。

#### 2.4 引用块默认文字颜色

引用块默认应用灰色文字样式，增强引用内容与正文的视觉区分度，不影响手动赋色。

### 3. 阅读排版优化

#### 3.1 行段间距自定义

![Customizable line&paragraph spacing](docs/images/customizable-line-and-paragraph-spacing.webp)

在工作区设置中新增内容排版选项，支持自定义全局行间距与段间距，提升长文阅读舒适度：

- **行间距可选**：`1.5`、`1.65`、`1.8`、`2`
- **段间距可选**：`0.25`、`0.5`、`0.75`、`1`

#### 3.2 折叠块间距微调

调整了折叠块的上下外边距与内容区对齐方式，折叠块现在不再那么疏离了。

### 4. 自定义静态模板（Non-EE）

![Custom templates 1](docs/images/custom-templates-1.webp)
![Custom templates 2](docs/images/custom-templates-2.webp)

模板功能的基础是文档复用，官方企业版（EE）的模板额外提供了预填写的功能，并将整个模板作为了付费内容。因此，Docmost-Flow 实现了一套不同的**静态自定义模板**（基于工作区/空间维度的母本复制机制）：

- **合规边界**：自定义模板的前后端核心逻辑与界面组件均独立实现于社区版非 EE 模块中，未修改、未复制、亦未调用 `ee` 目录下的专有模板组件。若仍存在任何许可证合规疑虑，请在 Issue 提出告知移除或调整。
- **模式切换**：在「设置 → 偏好设置 → 使用自定义模板」中可与官方模板入口互斥切换（界面入口与 `/api/extensions/templates` 接口独立；底层复用社区版核心 `templates` 数据表，自定义模板读取时会将历史变量节点降级为纯文本）；当「隐藏付费许可证功能」开启且关闭自定义模板时，所有模板的入口均会隐藏。
- **全局模板与空间模板**：
  - 全局模板在所有空间可见，空间模板仅所属空间可见；
  - 可在首页「模板」页面统一浏览、筛选并调整模板的所属空间。
- **创建与使用**：
  - 支持在模板页面新建纯静态模板并指定归属空间；
    - 创建权限：工作区管理员及以上权限可创建全局模板。
  - 新建空白页面时的快速入口、空间侧栏与页面右上角菜单中的「使用模板」，均支持左右双栏弹窗浏览、按名称检索、实时预览与应用；
  - 当目标页面已有内容时，应用模板前会弹出二次覆盖确认提示。
- **功能限制**：**没有官方企业版的预填写表单功能**，如需此功能，请使用官方版本。

### 5. 页面自定义图标

![Custom page icon](docs/images/custom-page-icon.webp)

重构页面图标选择器，调整了原有的表情符号内容，新增内置矢量图标库与自定义图片图标管理能力：

- **表情符号调整**：立体 emoji 触发了我的小红书 ptsd，所以换成 Twemoji 了。
- **内置图标库**：
  - 内置 **Remix Icon**（支持 `Line` / `Fill` 两种风格与按需懒加载）；
  - 预留了图标集扩展位，可参考 `scripts/generate-document-icon-data.mjs` 自行增补或替换图标集。
- **自定义图标上传与管理**：
  - 支持上传 PNG、JPG、WebP、SVG 格式图片（最大 5MB），自动压缩为 `256×256` 图标；
  - 支持自定义图标的拖拽排序、重命名（搜索筛选）、删除与自定义分类管理；
  - 支持引用感知的异步回收机制：已有页面引用时不会丢失显示，无引用后自动清理。
- **选择器交互优化**：
  - 拆分为「表情符号 / 图标 / 自定义 / 上传」四个页签，内置分类导航与搜索；
  - 优化常用图标展示（保留最近 2 行，重复选择自动置顶）；
  - 切换图标后保持弹窗开启以实时预览效果，点击空白处关闭，分类栏支持滚轮横向滚动与拖拽。

## 上游同步策略

- 通常在 Docmost 官方新版本发布后的一周内进行同步与适配（不保证即时同步）；
- 两个大版本之间原则上仅同步 P0 修复。

## 许可证与第三方署名

- **版权与修改声明（AGPL-3.0 §5(a)）**：
  - 上游项目 [Docmost](https://github.com/docmost/docmost) 社区版原代码版权归 Docmost, Inc. 及上游贡献者所有，遵循 **AGPL-3.0** 许可证。
  - 本项目（Docmost-Flow）基于 Docmost 社区版进行修改与功能扩展；新增及修改的社区代码版权归 **L1keyneko & Docmost-Flow contributors** 所有，遵循 **AGPL-3.0** 许可证分发，详见根目录 [LICENSE](./LICENSE)。
- **EE 合规**：仓库中原本存在的 `apps/client/src/ee/`、`apps/server/src/ee/`、`packages/ee/`、`packages/base-formula/` 目录原样保留上游版权与 `Docmost Enterprise License`，本项目未对其做任何修改、复制或越权调用。
- **第三方资源署名**：
  - [Remix Icon](https://remixicon.com/)（通过 [`@iconify-json/ri`](https://www.npmjs.com/package/@iconify-json/ri) 与 [scripts/generate-document-icon-data.mjs](./scripts/generate-document-icon-data.mjs) 生成）：内置矢量图标集，遵循 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 许可证。
  - [Twemoji](https://github.com/jdecked/twemoji) / [`@sableclient/twemoji-font`](https://www.npmjs.com/package/@sableclient/twemoji-font)：内置 Emoji 字体资源，图形版权归 Twitter, Inc. 及其他贡献者所有并遵循 [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可证，字体打包代码遵循 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 许可证；本仓库在 [emoji-font.css](./apps/client/src/styles/emoji-font.css) 中对其 `unicode-range` 做了裁剪调整。
  - Emoji 检索元数据（[emoji-data.ts](./apps/client/src/features/page/components/document-icon-picker/data/emoji-data.ts)，通过 [scripts/generate-emoji-data.mjs](./scripts/generate-emoji-data.mjs) 生成）：源自 [`@slidoapp/emoji-mart-data`](https://www.npmjs.com/package/@slidoapp/emoji-mart-data)（基于 `emoji-mart` / `emoji-datasource`），遵循 [MIT](https://opensource.org/licenses/MIT) 许可证。
