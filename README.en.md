# Docmost-Flow

[简体中文](./README.md) | English

**Docmost-Flow** is a community-enhanced derivative of the open-source collaborative wiki and documentation platform [Docmost](https://github.com/docmost/docmost), focused on refining the reading and editing experience.

> For the upstream documentation, see [README.docmost.md](./README.docmost.md).

## Versioning

This project uses the `v<upstream>-flow.<n>` version format (for example, `v0.98.0-flow.1`):

- `v<upstream>`: the upstream official Docmost release this build is based on;
- `-flow.<n>`: the Docmost-Flow revision number on top of that upstream release.

## Quick Start

### Standard Deployment

The [docker-compose.yml](./docker-compose.yml) in the repository root is preconfigured to pull the prebuilt GHCR image (`ghcr.io/l1keyneko/docmost-flow:latest`). All environment variables and deployment steps remain identical to official [Docmost](https://docmost.com/docs).

```bash
docker compose up -d
```

### Local Preview (Development & Debugging)

A Docker Compose local source preview setup (`Dockerfile.dev`, `docker-compose.dev.yml`, `.dev/preview.sh`) is included to quickly build and launch a full "App + PostgreSQL + Redis" stack. See [.dev/README.md](./.dev/README.md) for details.

Common commands:

```bash
bash .dev/preview.sh up        # Build from local source and start preview
bash .dev/preview.sh rebuild   # Rebuild and restart after code changes
bash .dev/preview.sh down      # Stop containers while keeping data volumes
```

To override the local port, timezone, or npm registry, create `.dev/.env.local`:

```txt
APP_PORT=3000
APP_URL=http://localhost:3000
NPM_REGISTRY=https://mirrors.cloud.tencent.com/npm/
TZ=Asia/Shanghai
```

### Migrating from Official Docmost

Docmost-Flow introduces **zero database schema/migration changes** and **zero new environment variables** compared to upstream Docmost, enabling smooth in-place upgrades by replacing the container image or build artifacts.

#### 1. Check Your Current Official Version

- If your current official version is `<=` the Docmost-Flow upstream version, you can replace it directly; built-in database migrations will automatically run on startup to upgrade your database.
- If your current official version is `>` the Docmost-Flow upstream version, please wait until Docmost-Flow syncs with that upstream release to avoid database schema downgrades.

#### 2. Back Up Your Data (Recommended)

In your existing official Docmost deployment directory, back up PostgreSQL and the attachment storage volume:

```bash
# 1. Stop the app container (keep db running for export)
docker compose stop docmost

# 2. Export a database dump (adjust container/database names as needed)
docker compose exec db pg_dump -U docmost docmost > docmost_backup.sql
```

#### 3. Upgrade Steps

##### Docker Compose Deployment

> The examples below reference `v0.98.0-flow.1`; replace with your target version tag (or use `latest`).

**Option 1: Use the Prebuilt GHCR Image (Recommended)**

Edit your existing official `docker-compose.yml` and replace only the `image` field (keep all existing environment variables and volumes):

```yaml
services:
  docmost:
    # image: docmost/docmost:latest
    image: ghcr.io/l1keyneko/docmost-flow:latest
```

Pull the image, start the container, and check logs:

```bash
docker compose pull docmost
docker compose up -d docmost
docker compose logs -f docmost
```

**Option 2: Build Locally from Source**

Run the build from the repository root:

```bash
docker build -t docmost-flow:latest .
```

Update `image` in your `docker-compose.yml` to `docmost-flow:latest`, then run `docker compose up -d docmost` and check the logs.

Once the service listens on port `3000` with no errors, the upgrade is complete.

##### Source / Bare-Metal Deployment

1. Stop the existing Docmost process;
2. Pull this repository while preserving your existing `.env` file and local storage directory;
3. Install, build, and start with Node 26 + pnpm 12:

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

#### Rollback Notes

Because no database table schemas are modified, you can safely switch back to the matching (or newer) official Docmost release at any time.

Note that pages using Docmost-Flow-specific features such as custom page icons will not render in the enhanced format on the official release.

## What's New

### 1. Hide Paid-License Feature Entries

![Hide paid-license features](docs/images/hide-paid-license-features.webp)

By default, Docmost Community Edition still displays UI entry points and upgrade prompts for features restricted to paid licenses. Docmost-Flow adds a **Hide paid-license features** toggle under **Settings → Preferences** (**enabled by default**), hiding the following entries:

- **Home**
  - Templates entry
- **Settings**
  - Sidebar entries: API Keys, Security & SSO, Announcements, Verified Pages, API Management, AI Settings, Audit Logs & SIEM
  - General settings: Allow members to create templates, Allow personal spaces
  - Profile: Two-factor authentication (2FA)
- **Space Settings**
  - Security tab
- **Document Pages**
  - Add verification icon and menu item
  - Base, Kanban, and Calendar items in the `/` slash menu and "More inserts"

### 2. Editor Experience Improvements

#### 2.1 Independent Floating Toolbar Toggle

In upstream Docmost, enabling the fixed editor toolbar automatically disables the floating bubble toolbar. Docmost-Flow adds an independent preference toggle so both toolbars can be used simultaneously:

- **Fixed toolbar**: quick access to rich formatting actions and real-time active format state;
- **Floating toolbar**: minimizes cursor travel for applying common styles to selected text.

#### 2.2 Format Painter

![Format painter](docs/images/format-painter.webp)

Adds a **Format Painter** button to the fixed toolbar to quickly copy and apply inline text styles.

> Note: Following standard document editor conventions, Format Painter copies inline styles only and does not affect block-level nodes (such as collapsible details blocks) or hyperlinks.

#### 2.3 Enhanced Text & Background Colors

![Enhance text&background colors](docs/images/enhance-text-and-background-colors.webp)

- Splits text color and background highlight into separate controls, each remembering the last applied color for one-click reuse;
- Expands the default color palette in the dropdown and supports custom color selection and history;
- Improves color legibility across both light and dark themes.

#### 2.4 Default Blockquote Text Color

Applies a muted gray text color to blockquotes by default to visually distinguish quotes from body text, without interfering with manual text coloring.

### 3. Reading & Typography Enhancements

#### 3.1 Customizable Line & Paragraph Spacing

![Customizable line&paragraph spacing](docs/images/customizable-line-and-paragraph-spacing.webp)

Adds typography controls in workspace settings to customize global line height and paragraph spacing for more comfortable long-form reading:

- **Line height options**: `1.5`, `1.65`, `1.8`, `2`
- **Paragraph spacing options**: `0.25`, `0.5`, `0.75`, `1`

#### 3.2 Collapsible Block Spacing Refinement

Refines vertical margins and content alignment of details/collapsible blocks so they sit more naturally within surrounding content.

### 4. Custom Static Templates (Non-EE)

![Custom templates 1](docs/images/custom-templates-1.webp)
![Custom templates 2](docs/images/custom-templates-2.webp)

Document reuse is the foundation of templates, while official Enterprise Edition (EE) bundles pre-fill variable forms and gates the entire template feature behind a paid license. Docmost-Flow provides an independent **static custom templates** implementation based on workspace/space-scoped master-copy duplication:

- **License compliance boundary**: All frontend and backend logic and UI components for custom templates are implemented independently in community non-EE modules without modifying, copying, or invoking proprietary code under `ee` directories. If any licensing concern remains, please open an issue so it can be removed or adjusted promptly.
- **Mode switching**: Toggle **Settings → Preferences → Use custom templates** to switch mutually exclusively with the official template entry (using independent UI routes and `/api/extensions/templates` endpoints; reusing the community core `templates` table and degrading legacy variable nodes to plain text when read). When "Hide paid-license features" is enabled and custom templates are disabled, all template entries are hidden.
- **Global & space templates**:
  - Global templates are available across all spaces; space templates are visible only in their assigned space;
  - Browse, filter, and reassign template spaces from the home **Templates** view.
- **Creation & usage**:
  - Create static templates and assign their target space from the Templates page;
    - Permission: Workspace admins and above can create global templates.
  - Access "Use template" from the blank-page quick action, space sidebar, or page menu with a two-pane browser, search by name, live preview, and one-click apply;
  - Prompts for confirmation before overwriting an existing non-empty page.
- **Limitation**: **Does not include official EE pre-fill variable forms**. If you need that feature, please use official Docmost.

### 5. Custom Page Icons

![Custom page icon](docs/images/custom-page-icon.webp)

Rebuilds the page icon picker with updated emoji rendering, a built-in vector icon library, and custom image icon management:

- **Emoji update**: Switched to Twemoji because glossy 3D emojis gave me Xiaohongshu PTSD.
- **Built-in icon library**:
  - Bundles **Remix Icon** (`Line` and `Fill` styles with on-demand lazy loading);
  - Designed with an extensible icon-set architecture — see `scripts/generate-document-icon-data.mjs` to add or swap icon sets.
- **Custom icon upload & management**:
  - Supports PNG, JPG, WebP, and SVG uploads (up to 5 MB), automatically resized/compressed to `256×256`;
  - Supports drag-and-drop reordering, renaming (searchable), deletion, and custom categories;
  - Reference-aware asynchronous cleanup: icons still referenced by existing pages remain intact and are cleaned up automatically once unreferenced.
- **Picker UX refinements**:
  - Organized into four tabs: **Emoji / Icons / Custom / Upload**, with category navigation and search;
  - Improved recently used icons (keeps the latest 2 rows and promotes reused icons to the front);
  - Stays open after selecting an icon for live preview, closes on outside click, and supports mouse-wheel horizontal scrolling and dragging on the category bar.

## Upstream Sync Policy

- Typically synced and adapted within one week after an official Docmost release (no immediate sync guarantee);
- Between minor/major releases, only P0 fixes are synced by default.

## License & Third-Party Attributions

- **Copyright & Modification Notice (AGPL-3.0 §5(a))**:
  - Upstream [Docmost](https://github.com/docmost/docmost) Community Edition source code is copyright Docmost, Inc. and upstream contributors, licensed under **AGPL-3.0**.
  - This project (Docmost-Flow) is a modified and extended community derivative of Docmost; newly added and modified community code is copyright **L1keyneko & Docmost-Flow contributors** and distributed under **AGPL-3.0**. See [LICENSE](./LICENSE).
- **Enterprise Edition (EE) Compliance**: The existing `apps/client/src/ee/`, `apps/server/src/ee/`, `packages/ee/`, and `packages/base-formula/` directories retain upstream copyright notices and the `Docmost Enterprise License` untouched; this project does not modify, copy, or bypass them.
- **Third-Party Attributions**:
  - [Remix Icon](https://remixicon.com/) (generated via [`@iconify-json/ri`](https://www.npmjs.com/package/@iconify-json/ri) and [scripts/generate-document-icon-data.mjs](./scripts/generate-document-icon-data.mjs)): built-in vector icon set, licensed under [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
  - [Twemoji](https://github.com/jdecked/twemoji) / [`@sableclient/twemoji-font`](https://www.npmjs.com/package/@sableclient/twemoji-font): bundled emoji font; artwork copyright Twitter, Inc. and other contributors under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), font build code under [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0); `unicode-range` is subsetted in [emoji-font.css](./apps/client/src/styles/emoji-font.css).
  - Emoji search metadata ([emoji-data.ts](./apps/client/src/features/page/components/document-icon-picker/data/emoji-data.ts), generated via [scripts/generate-emoji-data.mjs](./scripts/generate-emoji-data.mjs)): derived from [`@slidoapp/emoji-mart-data`](https://www.npmjs.com/package/@slidoapp/emoji-mart-data) (based on `emoji-mart` / `emoji-datasource`), licensed under [MIT](https://opensource.org/licenses/MIT).
