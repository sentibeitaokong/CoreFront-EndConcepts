# Monorepo 架构

Monorepo（单一仓库）是一种将多个项目或包集中存放在一个版本控制仓库中的开发策略。

## 1. 什么是 Monorepo？

**Monorepo** (Monolithic Repository) 是一种软件开发的版本控制策略，指**将多个独立的项目（或模块、包）存放在同一个代码仓库（Repository）中管理**。

它的对立面是传统的 **Polyrepo (Multirepo)** 架构，即每个项目或模块都有自己独立的代码仓库。

> **💡 举个例子：**
> 假设你有一个电商产品，包含：买家 Web 端、卖家后台管理系统、移动端 H5，以及一个公共的 UI 组件库。
>
> - **Polyrepo 模式：** 你会在 Git 上建 4 个仓库，分别维护。组件库更新后需要发布到 npm，其他三个项目再分别拉取更新。
> - **Monorepo 模式：** 你只建 1 个 Git 仓库，里面包含这 4 个项目。组件库的修改可以被其他三个项目实时感知，无需发布即可本地联调。

## 2. Monorepo 的优势与挑战

### 2.1 优势

- **代码共享更容易**：提取公共代码（如 UI 组件、工具函数、类型定义）变得极其容易。各个子项目通过 workspace 互相引用，就像引用本地文件一样简单。
- **原子提交**：当修改公共组件并同时修改调用该组件的业务项目时，可以在一个 Git Commit 或一个 PR 中完成。避免了跨仓库提 PR 的时间差导致的构建失败。
- **统一构建与测试**：可以一键运行所有包的构建、测试和 lint，提升开发效率。
- **统一依赖管理**：共享同一份依赖锁定文件（如 `pnpm-lock.yaml`），避免版本冲突和重复安装。
- **便于重构**：影响多个包的改动可以同步进行，编译器/类型检查能立即暴露不兼容之处。

### 2.2 劣势

- **仓库体积庞大**：检出速度、CI/CD 耗时可能增加。
- **权限控制复杂**：难以按包粒度设置访问权限（可由工具辅助解决）。
- **构建工具要求高**：需要支持缓存、增量构建的工具来保持性能。
- **依赖地狱风险**：若不对依赖严格约束，可能出现版本混乱。

## 3. 企业级架构的核心诉求

### 3.1 优势拓展

- **研发物料收敛**：不仅共享组件，连 TypeScript 配置、ESLint 规则、Prettier 格式化标准甚至 Tailwind 配置都封装为独立的 NPM 包（如 `@xunbei-vue/eslint-config`），实现全团队零配置复用。
- **依赖防腐与锁定**：严格使用 `pnpm` 锁定环境，利用 `corepack` 杜绝团队成员包管理器版本不一致导致的幽灵依赖冲突。
- **发版闭环管控**：引入自动化变更集（Changesets），根据 Git 提交记录自动计算版本号（SemVer）、生成 CHANGELOG，并统一触发 npm push。

### 3.2 挑战与解法

- **构建时间爆炸**：通过 Turborepo 的物理级缓存和任务并发拓扑图（DAG），将整体构建耗时压缩到极致。
- **包边界混乱**：严格限制 `package.json` 的 `exports` 字段，禁止跨包引用深层未暴露的文件，保证架构的清晰。

### 3.3 高频落地场景

[width(18,24,58)]

| 场景                | 仓库结构                           | 关键做法                                                                  |
| ------------------- | ---------------------------------- | ------------------------------------------------------------------------- |
| 组件库 + 多应用同仓 | `apps/*` 消费 `packages/ui`        | UI 包导出组件与样式，应用用 `workspace:*` 引用，改动即时生效、无需发版    |
| 公共工具 / 类型抽包 | `packages/utils`、`packages/types` | 跨应用复用的纯函数与类型集中在独立包，天然支持热更新与 `exports` 边界约束 |
| 统一依赖版本        | 根 `pnpm-workspace.yaml`           | 用 `catalog` 集中声明版本，或用 `pnpm.overrides` 强制收敛传递依赖         |
| 统一工程配置        | `packages/eslint-config` 等        | 把 ESLint / TypeScript / Prettier 配置封成包，各包 `extends` 复用         |
| 统一任务编排与缓存  | 根 `turbo.json`                    | 一次 `turbo run build` 按依赖拓扑并发构建，并复用本地 / 远端缓存          |
| 多包联动发版        | Changesets + CI                    | 按 Git 提交自动计算版本、生成 CHANGELOG 并统一发布                        |

## 4. 企业级主流工具链生态

构建企业级架构，你需要一套经得起时间考验的“**王牌组合**”：

- **包管理与拓扑寻址：** `pnpm` (结合 Workspace 协议实现本地软链同步)。
- **智能任务调度与缓存：** `Turborepo` (Vercel 出品，云端/本地双重缓存)。
- **模块化构建引擎：** `Vite` (业务应用与文档站) + `Rollup` / `esbuild` (底层组件库构建)。
- **版本发布流：** `@changesets/cli` (处理 Monorepo 多包联动发版的标准工具)。

## 5. 企业级 Monorepo 项目架构

```tree
my-monorepo/
├── apps/
│   └── web/
│       ├── src/
│       │   └── index.ts          # 应用入口，引用 @my-monorepo/shared
│       ├── .eslintrc.js          # 继承根配置，可追加应用级规则
│       ├── .prettierrc.cjs       # 展开根配置，覆盖应用侧格式
│       ├── package.json
│       └── tsconfig.json         # extends 根 tsconfig.base.json
├── packages/
│   └── shared/
│       ├── src/
│       │   └── index.ts          # 公共库导出（hello 函数）
│       ├── .eslintrc.js          # 继承根配置，可追加公共库规则
│       ├── .prettierrc.cjs       # 展开根配置，覆盖公共库格式
│       ├── package.json
│       └── tsconfig.json         # extends 根 tsconfig.base.json
├── .eslintrc.js                  # 共享 ESLint 基线（TypeScript + Prettier）
├── .prettierignore               # 格式化忽略清单
├── .prettierrc.json              # 共享 Prettier 基线，子包展开后覆盖
├── tsconfig.base.json            # 共享 TypeScript 基线，所有包继承
├── pnpm-workspace.yaml           # 工作空间与子包声明
├── turbo.json                    # 任务编排与缓存
├── package.json                  # 根脚本（build / lint / type-check / format）
├── .gitignore                    # 忽略 node_modules、dist、.turbo
└── pnpm-lock.yaml                # 依赖锁定文件（自动生成）
```

### 5.1 环境准备

确保已安装 Node.js（>=18）和 pnpm。若未安装 pnpm：

```bash
npm install -g pnpm
```

### 5.2 初始化仓库

```bash
mkdir my-monorepo && cd my-monorepo
git init
pnpm init
```

根目录不需要发布，设为私有，在根 `package.json` 中设置 `private: true`，防止根包被意外发布：

:::code-group

```json [package.json]
{
  "name": "my-monorepo",
  "private": true
}
```

:::

### 5.3 配置pnpm 工作区

创建 `pnpm-workspace.yaml`，声明工作空间中包的存放位置：

:::code-group

```yaml [pnpm-workspace.yaml]
packages:
  - 'apps/*' # 存放具体的业务应用 (如 web, api)
  - 'packages/*' # 存放公共包 (如 ui, utils, 配置文件)
```

:::

### 5.4 创建子包

分别创建公共库和应用库的目录并初始化：

```bash
# 公共库 shared
mkdir -p packages/shared
cd packages/shared
pnpm init
# 修改 package.json name 为 "@my-monorepo/shared"

# 应用 web
mkdir -p ../../apps/web
cd ../../apps/web
pnpm init
# 修改 name 为 "@my-monorepo/web"

```

**创建公共库子包**

:::code-group

```typescript [packages/shared/src/index.ts]
export const hello = (name: string) => `Hello, ${name}!`
```

```json [packages/shared/package.json]
{
  "name": "@my-monorepo/shared",
  "version": "1.0.0",
  "main": "src/index.ts", // 开发时直接指向源文件（TypeScript 支持）
  "types": "src/index.ts"
}
```

:::

**应用库子包添加公共库子包依赖**

```bash
pnpm --filter @my-monorepo/web add @my-monorepo/shared -D
```

**应用库子包引入公共库子包函数并调用**

:::code-group

```typescript [apps/web/src/index.ts]
import { hello } from '@my-monorepo/shared'

console.log(hello('World'))
```

:::

:::code-group

```json [apps/web/package.json]
{
  "name": "@my-monorepo/web",
  "version": "1.0.0",
  "dependencies": {
    "@my-monorepo/shared": "workspace:*"
  }
}
```

:::

`workspace:*` 是 pnpm 协议，表示使用当前工作空间中的本地包，而不是从 npm 下载。

### 5.5 统一 TypeScript 配置

在根目录创建 `tsconfig.base.json`，包含通用编译器选项：

```json
{
  "compilerOptions": {
    "target": "ES2022", // 编译目标：Node 18+ 与现代浏览器均原生支持
    "module": "ESNext", // 保留 ESM 语法，交给打包工具处理
    "moduleResolution": "bundler", // 按打包器规则解析依赖，支持 package.json 的 exports
    "strict": true, // 开启全部严格类型检查，共享基线必须从严
    "esModuleInterop": true, // 允许默认导入 CommonJS 包
    "skipLibCheck": true, // 跳过第三方 .d.ts 检查，显著加快类型检查
    "forceConsistentCasingInFileNames": true, // 强制文件名大小写一致，避免 Linux CI 上报错
    "declaration": true, // 产出 .d.ts，供其他包引用公共库类型
    "declarationMap": true, // 声明文件映射回源码，方便 IDE 跳转
    "sourceMap": true // 产出 sourcemap，便于线上排查
  }
}
```

**公共库子包创建自己的 `tsconfig.json`，通过 `extends` 继承基础配置：**

:::code-group

```json [packages/shared/tsconfig.json]
{
  "extends": "../../tsconfig.base.json", // 继承全仓共享基线
  "compilerOptions": {
    "outDir": "dist", // 编译产物输出到本包 dist
    "rootDir": "src" // 以 src 为根，保持产物内的目录结构
  },
  "include": ["src"] // 只编译 src 下的源码
}
```

:::

**应用库子包创建`tsconfig.json`,并通过 `extends` 继承基础配置：**

:::code-group

```json [apps/web/tsconfig.json]
{
  "extends": "../../tsconfig.base.json", // 继承全仓共享基线
  "compilerOptions": {
    "outDir": "dist", // 编译产物输出到本包 dist
    "rootDir": "src" // 以 src 为根，保持产物内的目录结构
  },
  "include": ["src"] // 只编译 src 下的源码
}
```

:::

### 5.6 统一 Prettier 配置

ESLint 负责“**代码写得对不对**”，Prettier 负责“**代码长得好不好看**”，两者职责分离：格式问题交给 Prettier，代码质量交给 ESLint。

**在根目录安装 Prettier：**

```bash
# -D 写入 devDependencies，-w 表示安装到 workspace 根目录
pnpm add -Dw prettier
```

**创建根 `.prettierrc.json`，作为全仓共享基线：**

:::code-group

```json [.prettierrc.json]
{
  "semi": false, // 行尾不写分号
  "singleQuote": true, // 字符串统一使用单引号
  "printWidth": 100, // 单行超过 100 列时换行
  "trailingComma": "all" // 多行结构统一补尾逗号，减少 diff 噪音
}
```

:::

**创建 `.prettierignore`，跳过产物、依赖和锁文件：**

:::code-group

```gitignore [.prettierignore]
# 第三方依赖
node_modules
# 构建产物与 Turbo 缓存
dist
.turbo
# 锁文件由 pnpm 生成，不参与格式化
pnpm-lock.yaml
```

:::

**子包自定义配置：Prettier 只加载距离目标文件最近的一份配置，不会自动合并根配置。** 因此子包用 `.prettierrc.cjs` 先展开根配置，再覆盖差异项：

:::code-group

```js [packages/shared/.prettierrc.cjs]
/** @type {import('prettier').Config} */
module.exports = {
  // 先展开根配置，继承共享规则（Prettier 本身不会自动合并）
  ...require('../../.prettierrc.json'),
  printWidth: 80, // 公共库源码保持紧凑，方便阅读对外 API
}
```

```js [apps/web/.prettierrc.cjs]
/** @type {import('prettier').Config} */
module.exports = {
  // 先展开根配置，继承共享规则（Prettier 本身不会自动合并）
  ...require('../../.prettierrc.json'),
  printWidth: 120, // 应用侧模板与样式代码较长，放宽换行宽度
}
```

:::

**在根 `package.json` 中添加 format 脚本：**

```json
{
  "scripts": {
    // 嵌套文件会按就近的 .prettierrc 生效
    "format": "prettier --write ."
  }
}
```

### 5.7 统一 ESLint 配置

**在根目录安装 ESLint 及相关插件：**

```bash
pnpm add -Dw eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin eslint-config-prettier
```

**创建根 `.eslintrc.js`：**

```js
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier', // 若使用了 Prettier，确保 ESLint 不检查格式
  ],
  rules: {
    '@typescript-eslint/no-unused-vars': 'warn',
  },
}
```

**公共库子包引入eslint，并通过 `extends` 继承基础配置**

:::code-group

```js [packages/shared/.eslintrc.js]
module.exports = {
  extends: '../../.eslintrc.js',
  rules: {
    // 公共库对外暴露的函数必须显式标注返回类型
    '@typescript-eslint/explicit-module-boundary-types': 'error',
  },
}
```

:::

**应用库子包引入eslint，并通过 `extends` 继承基础配置**

:::code-group

```js [apps/web/.eslintrc.js]
module.exports = {
  extends: '../../.eslintrc.js',
  rules: {
    // 应用入口允许打印调试日志
    'no-console': 'off',
  },
}
```

:::

**在根 `package.json` 中添加 lint 脚本：**

```json
{
  "scripts": {
    "lint": "eslint . --ext .ts,.tsx"
  }
}
```

### 5.8 集成 Turborepo

**安装 Turborepo：**

```bash
pnpm add -Dw turbo
```

**创建 `turbo.json`，定义任务管线：**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"], //拓扑依赖声明。告诉 Turbo，在打包一个应用（如 web）之前，必须先把它依赖的公共库（如 ui 和 utils）的 build 命令执行完毕。
      "outputs": ["dist/**"] //定义产物缓存目录。第二次打包时，如果代码没变，Turbo 会直接从缓存里把 dist 闪现出来，实现 0秒打包。
    },
    "lint": {},
    "type-check": {
      "dependsOn": ["^build"]
    }
  }
}
```

**在根 `package.json` 中添加 turbo 快捷脚本：**

```json
{
  "scripts": {
    "build": "turbo run build",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check"
  }
}
```

**为公共库子包的`package.json`文件添加运行脚本**

:::code-group

```json[packages/shared/package.json]
{
  "scripts": {
    "build": "tsc",
    "type-check": "tsc --noEmit"
  }
}
```

:::

**为应用库子包的`package.json`文件添加运行脚本**

:::code-group

```json [apps/web/package.json]
{
  "scripts": {
    "build": "tsc",
    "type-check": "tsc --noEmit"
  }
}
```

:::

### 5.9 添加 .gitignore

```gitignore
node_modules/
dist/
.turbo/
*.log
```

### 5.10 运行与验证

```bash
# 安装所有依赖（已执行过）
pnpm install

# 全局格式化
pnpm format

# 全局 lint
pnpm lint

# 全局类型检查
pnpm type-check

# 构建所有包
pnpm build

# 运行应用（需要时配置 ts-node 或 tsx）
```

### 5.11 pnpm workspace 高频字段与依赖协议

[width(23,27,50)]

| 字段 / 协议         | 位置                  | 作用与示例                                                                                    |
| ------------------- | --------------------- | --------------------------------------------------------------------------------------------- |
| `packages`          | `pnpm-workspace.yaml` | 声明工作空间包含哪些目录，支持 glob，如 `- 'apps/*'`、`- 'packages/*'`                        |
| `catalog`           | `pnpm-workspace.yaml` | 集中声明一批依赖的版本，各包用 `catalog:` 引用，实现全仓统一版本（pnpm ≥ 9.5）                |
| `catalogs`          | `pnpm-workspace.yaml` | 命名分组目录，包内用 `catalog:group` 引用，例如给不同大版本分组                               |
| `workspace:*`       | 子包 `package.json`   | 引用工作空间内的本地包，安装时创建软链，发布时替换为真实版本号                                |
| `workspace:^` / `~` | 子包 `package.json`   | 同上，但发布时按 `^` / `~` 语义替换为实际版本                                                 |
| `overrides`         | `pnpm-workspace.yaml` | 强制依赖（含传递依赖）在全仓使用同一版本；pnpm ≤ 10 写作根 `package.json` 的 `pnpm.overrides` |

`catalog` 的典型用法是：在 `pnpm-workspace.yaml` 里集中声明版本，各子包只写 `catalog:` 引用。

:::code-group

```yaml [pnpm-workspace.yaml]
packages:
  - 'apps/*'
  - 'packages/*'
overrides:
  # 全仓统一 lodash 版本（含所有传递依赖）
  lodash: ^4.17.21
catalog:
  vue: ^3.5.0
  typescript: ^5.6.0
```

```json [apps/web/package.json]
{
  "dependencies": {
    "vue": "catalog:"
  }
}
```

:::

### 5.12 Turborepo `turbo.json` 高频字段

[width(26,74)]

| 字段                 | 作用                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `dependsOn`          | 任务依赖。`^build` 表示“**先跑所有上游依赖包的 build**”；不带 `^` 的 `build` 表示同包内先跑 build |
| `outputs`            | 命中缓存时用于恢复的产物目录（如 `dist/**`）。**写错会导致缓存命中但产物缺失**                    |
| `inputs`             | 参与 hash 计算的文件集合。默认包含包内被 Git 跟踪的文件，显式声明可缩小或扩大范围                 |
| `cache`              | 是否启用缓存，设为 `false` 用于 `dev` 等不可缓存的任务                                            |
| `env` / `globalEnv`  | 声明参与 hash 的环境变量，漏声明会导致“**改了环境变量却命中旧缓存**”                              |
| `persistent`         | 标记长驻任务（如 dev server），不可被其他任务 `dependsOn`                                         |
| `globalDependencies` | 根级公共文件（如根 `tsconfig.json`），任一变化都会使所有任务缓存失效                              |

### 5.13 `--filter` 语法与常用命令

`--filter`（简写 `-F`）是 pnpm 与 Turborepo 共用的包筛选语法：

[width(36,64)]

| 写法                          | 含义                                     |
| ----------------------------- | ---------------------------------------- |
| `--filter @my-monorepo/web`   | 只对指定包执行                           |
| `--filter "./packages/*"`     | 按目录 glob 筛选                         |
| `--filter ...@my-monorepo/ui` | 该包**及其所有下游依赖者**（前置 `...`） |
| `--filter @my-monorepo/ui...` | 该包**及其所有上游依赖**（后置 `...`）   |
| `--filter "[origin/main]"`    | 只筛选相对 `origin/main` 发生改动的包    |
| `--filter "!./apps/docs"`     | 排除某个包                               |

[width(26,74)]

| 高频场景             | 命令示例                                           |
| -------------------- | -------------------------------------------------- |
| 只构建受改动影响的包 | `pnpm turbo run build --filter="...[origin/main]"` |
| 给某个应用安装依赖   | `pnpm --filter @my-monorepo/web add lodash-es`     |
| 只跑组件库的测试     | `pnpm --filter @my-monorepo/ui test`               |
| 全仓统一升级某个依赖 | `pnpm up -r --filter "./packages/*" vue`           |

## 6. 常见问题 (FAQ)

### 6.1 子包安装了却提示找不到本地包？

依次核对三处——`pnpm-workspace.yaml` 的 `packages` 是否覆盖该目录、子包 `package.json` 的 `name` 是否与引用一致、依赖是否写成 `workspace:*` 协议；改完执行 `pnpm install` 让 pnpm 重建软链。

### 6.2 两个子包互相引用，构建报循环依赖怎么办？

循环引用会让 pnpm 打印 cycle 警告，并让 Turborepo 的 `dependsOn: ["^build"]` 任务图出现环而无法收敛。先用 `pnpm turbo run build --graph` 可视化依赖图定位环，再把两者共用的部分下沉到第三个包（如 `packages/shared`）打破环。

### 6.3 团队成员依赖版本不一致导致 CI 失败？

在根 `package.json` 用 `packageManager` 字段配合 `corepack` 锁定 pnpm 版本，提交 `pnpm-lock.yaml`，CI 使用 `pnpm install --frozen-lockfile`；依赖版本再用 `catalog` 或 `pnpm.overrides` 收敛，避免各包各装一份。

### 6.4 代码没改动，Turborepo 却每次都重新构建？

先确认 `outputs` 与真实产物目录一致、`inputs` 没有把频繁变化的文件纳入 hash、`env` 是否漏声明了影响产物的环境变量；用 `pnpm turbo run build --dry=json` 查看每个任务的 hash 与命中原因。

### 6.5 改了公共包，其他包没有同步生效？

开发态建议让公共包 `package.json` 的 `main` / `exports` 直接指向 `src` 源文件，应用侧即可实时感知改动；若指向 `dist`，则需要先构建，或让公共包以 watch 模式持续产出。

### 6.6 如何只构建 / 测试受影响的包，而不是全仓？

用 `--filter` 的变更范围语法，例如 `pnpm turbo run build --filter="...[origin/main]"`（变更包及其下游依赖者）或 `pnpm --filter "[origin/main]" test`；CI中要先把`origin/main`拉全，否则 diff 范围计算会失准。

### 6.7 根包或内部包被误发布到 npm？

根 `package.json` 以及所有不需要发布的包都要加 `"private": true`，这是发布流程唯一的硬闸门；Changesets 的 `ignore` 配置只影响版本计算与发布编排，并不能替代 `private`。
