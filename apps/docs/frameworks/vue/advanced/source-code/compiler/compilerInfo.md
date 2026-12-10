# 编译器核心技术概览

Vue 3 的编译器是整个框架的“**静态分析引擎**”，它会在编译阶段分析开发者编写的 `<template>`，并将其中动态与静态的部分拆解开，最终生成一棵经过深度优化的 `JavaScript AST`，再转换成高效的渲染函数代码。这种 “**编译时优化 + 运行时轻量更新**” 的设计，让 Vue 3 在保留声明式开发体验的同时，具备了接近原生手写代码的性能。

## 1. 编译器的作用与整体架构

### 1.1 编译器的核心任务

在 Vue 3 中，模板编译是把 `<template>` 字符串转换成渲染函数 `render()` 的过程，整个流程可以拆分成三个关键阶段：

[width(18,21,15,46)]

| 阶段                    | 输入           | 输出              | 核心职责                                |
| ----------------------- | -------------- | ----------------- | --------------------------------------- |
| **解析（Parse）**       | 模板字符串     | 模板 AST          | 将模板字符串转换为结构化的抽象语法树    |
| **转换（Transform）**   | 模板 AST       | JavaScript AST    | 对 AST 进行语义分析、指令编译与优化标记 |
| **代码生成（Codegen）** | JavaScript AST | `render` 函数代码 | 将 AST 转换为可执行的渲染函数代码       |

### 1.2 宏观架构：平台无关的编译管道

Vue 3 的编译器被拆分为多个包，通过**核心 + 平台插件**的方式实现跨平台复用：

```markdown
@vue/compiler-core → 平台无关的核心编译逻辑（解析、转换、代码生成）
@vue/compiler-dom → 浏览器平台专用的转换与优化（基于 compiler-core）
@vue/compiler-sfc → 解析 .vue 单文件组件，拆解 template / script / style
@vue/compiler-ssr → 服务端渲染专用的编译逻辑
```

- **`compiler-core`** 提供了通用的 `baseCompile` 函数，它组合了 parser、transformer 和 codegen 三部分。
- **`compiler-dom`** 在此基础上注入浏览器特有的节点转换（如 `<input v-model>`、`<transition>` 等），最终导出 `compile` 函数。
- 针对小程序、Canvas 等新渲染目标时，只需要基于 `compiler-core` 编写新的平台插件即可，无需重写整个编译器。

## 2. 编译主流程

整个编译过程在 `compiler-core` 的 `baseCompile` 函数中串联起来，其内部大致逻辑如下：

![Logo](/img/compilerInfo.png)

:::code-group

```typescript [parse.ts]
//编译核心函数
export function baseCompile(
  template: string | RootNode, // 模板可以是字符串，也可以是已经解析好的 AST
  options: CompilerOptions = {},
): CodegenResult {
  // 1. 解析阶段 (Parse)
  // 将模板字符串解析为 基础 AST (RootNode)
  const ast = isString(template) ? baseParse(template, options) : template

  // 2. 转换/优化阶段 (Transform)
  //将模板 AST 转换成javascript AST
  transform(
    ast,
    extend({}, options, {
      // ... 合并内置转换插件
    }),
  )

  // 3. 生成阶段 (Generate)
  // 将转换后的带有 JS 语义的 AST，生成最终的 JS 代码字符串
  return generate(
    ast,
    extend({}, options, {
      // ...
    }),
  )
}
```

```typescript [shared/index.ts]
// 判断是否为字符串
export const isString = (val: unknown): val is string => typeof val === 'string'

// 合并对象
export const extend = Object.assign
```

:::

## 3. 解析阶段：从字符串到模板 AST

编译器的解析阶段，本质上是一个**手动编写的递归下降解析器**，以**有限状态机**为核心驱动，通过逐个字符扫描模板，将其切分为有意义的 **Token**，并递归构建出一棵描述模板结构的**抽象语法树（AST）**的过程。从理论上看，它可以分为**词法分析**和**语法分析**两个子阶段：

- **词法分析（Lexical Analysis）**：把字符流分割成有意义的 Token（标记）序列。
- **语法分析（Syntax Analysis）**：根据语法规则，将 Token 序列组装成树形结构的 AST。

### 3.1 为什么要将字符流变成 Token 流？

字符串是线性结构，而模板语法具有嵌套和多种结构（元素、属性、插值、注释等）。如果直接操作字符串，逻辑会异常复杂。将字符流变为 `Token` 流，等于对原始信息做了一次结构化拆分，后续的 `AST` 构建就会变得简单清晰。

```js
//简易 Vue 模板词法分析器
function tokenize(template) {
  const tokens = []
  let pos = 0
  const len = template.length

  while (pos < len) {
    const char = template[pos]

    // 1. 插值 {{  }}
    if (char === '{' && template[pos + 1] === '{') {
      const end = template.indexOf('}}', pos)
      const value = template.slice(pos, end + 2) // 包含 {{ 和 }}
      tokens.push({ type: 'interpolation', value })
      pos = end + 2
      continue
    }

    // 2. 注释 <!-- -->
    if (
      char === '<' &&
      template[pos + 1] === '!' &&
      template[pos + 2] === '-' &&
      template[pos + 3] === '-'
    ) {
      const end = template.indexOf('-->', pos)
      const value = template.slice(pos, end + 3)
      tokens.push({ type: 'comment', value })
      pos = end + 3
      continue
    }

    // 3. 标签（开始标签、结束标签、自闭合标签）
    if (char === '<') {
      // 寻找最近的 '>'
      const end = template.indexOf('>', pos)
      const tag = template.slice(pos, end + 1)
      // 简单判断标签类型
      if (tag.startsWith('</')) {
        tokens.push({ type: 'closing-tag', value: tag })
      } else if (tag.endsWith('/>')) {
        tokens.push({ type: 'self-closing-tag', value: tag })
      } else {
        tokens.push({ type: 'opening-tag', value: tag })
      }
      pos = end + 1
      continue
    }

    // 4. 普通文本：收集直到遇到 '<' 或 '{{'
    let text = ''
    while (
      pos < len &&
      template[pos] !== '<' &&
      !(template[pos] === '{' && template[pos + 1] === '{')
    ) {
      text += template[pos]
      pos++
    }
    if (text) {
      tokens.push({ type: 'text', value: text })
    }
  }

  return tokens
}
```

**模板:**

```js
<div class="box">Hello {{ name }} <!-- 注释 --></div>
```

**生成的token：**

```json
[
  { "type": "opening-tag", "value": "<div class=\"box\">" },
  { "type": "text", "value": "Hello " },
  { "type": "interpolation", "value": "{{ name }}" },
  { "type": "text", "value": " " },
  { "type": "comment", "value": "<!-- 注释 -->" },
  { "type": "closing-tag", "value": "</div>" }
]
```

### 3.2 什么是有限状态机？

有限状态机（`Finite State Machine, FSM`）是具有有限个状态的数学模型，它在某个状态下，根据输入（字符）决定转移到哪个新状态。在编译器的词法分析中，状态机非常有用：每一个状态对应一种“**当前我们正在处理什么**”的上下文。

### 3.3 构造AST

Vue 3 的解析器并没有显式的状态变量，而是通过**函数调用**和**循环分支**来模拟状态。核心函数 `parseChildren` 是一个 `while` 循环，每次根据剩余字符串的开头字符判断“**当前处于哪种解析模式**”，然后调用对应的解析函数（`parseElement`、`parseInterpolation`、`parseText` 等）。每一个解析函数内部又会根据情况继续调用其他解析函数，形成递归下降。

解析器的“**状态**”由**当前正在执行的解析函数**体现。状态转移则通过**函数返回**和新的**解析函数调用**来实现。

:::code-group

```typescript [parse.ts]
function parseChildren(
  context: ParserContext,
  mode: TextModes,
  ancestors: ElementNode[],
) {
  const nodes = []
  while (!isEnd(context, mode, ancestors)) {
    const s = context.source
    let node
    if (startsWith(s, '{{')) {
      node = parseInterpolation(context, mode) // → 插值状态
    } else if (s[0] === '<') {
      if (/[a-z]/i.test(s[1])) {
        node = parseElement(context, ancestors) // → 元素状态
      } else if (startsWith(s, '<!--')) {
        node = parseComment(context) // → 注释状态
      }
    }
    if (!node) {
      node = parseText(context, mode) // → 保持文本状态
    }
    nodes.push(node)
  }
  return nodes
}
```

:::

**输入模板:**

```js
<div class="box">Hello {{ name }} <!-- 注释 --></div>
```

**生成的 AST:**

```json
{
  "type": 1, // NodeTypes.ELEMENT (根节点的第一个子元素，外层是 ROOT)
  "tag": "div",
  "isSelfClosing": false,
  "props": [
    {
      "type": 6, // NodeTypes.ATTRIBUTE (普通属性)
      "name": "class",
      "value": {
        "type": 2, // NodeTypes.TEXT
        "content": "box"
      }
    }
  ],
  "children": [
    {
      "type": 2, // NodeTypes.TEXT (纯文本)
      "content": "Hello "
    },
    {
      "type": 5, // NodeTypes.INTERPOLATION (插值)
      "content": {
        "type": 4, // NodeTypes.SIMPLE_EXPRESSION (简单表达式)
        "isStatic": false,
        "content": "name"
      }
    },
    {
      "type": 2, // NodeTypes.TEXT (空格)
      "content": " "
    },
    {
      "type": 3, // NodeTypes.COMMENT (注释)
      "content": " 注释 "
    }
  ]
}
```

### 3.4 完整流程图

![Logo](/img/templateToAst.png)

## 4. 转换/优化阶段：从模版AST到Javascript AST

`transform` 阶段位于解析（`parse`）与代码生成（`generate`）之间，它的输入是模板 AST，输出是 JavaScript AST。这一阶段由 `@vue/compiler-core` 包中的 `transform` 函数统一调度，主要完成三件事：

- **语义分析**：识别模板中的内置指令（`v-if`、`v-for`、`v-on` 等），将它们转化为符合运行时期望的 JavaScript 表达式或属性。
- **编译时优化**：通过静态分析标记出模板中的静态部分与动态部分，应用**静态提升**、**PatchFlag**、**Block Tree** 等技术，为运行时提供精确的更新指引。
- **平台适配**：通过插件机制注入平台相关的节点转换逻辑（如浏览器 DOM 的 `transformStyle`、`transformTransition` 等），使得核心编译器可以跨平台复用。

整个 `transform` 过程基于 **深度优先遍历（DFS）** 和 **插件系统**，每个插件可以定义 `enter` 和 `exit` 两个钩子，在遍历到节点时执行相应的逻辑。

- **`enter` 钩子**：在遍历进入节点时调用，适合初始化操作。
- **`exit` 钩子**：在遍历完子节点、即将退出当前节点时调用，适合收集子节点信息并做最终修改。

### 4.1 深度优先遍历与插件系统

#### 4.1.1 深度优先遍历：从上到下的“**探访**”

**transform** 阶段由 `transform` 函数启动，它内部调用 `traverseNode` 递归遍历整棵模板 AST，遵循**深度优先**的原则：先访问父节点，再递归访问子节点，最后在离开父节点时做收尾处理。

```typescript
export function transform(root, options) {
  // 1. 创建全局转换上下文 (存放当前节点、父节点、辅助函数等)
  const context = createTransformContext(root, options)

  // 2. 核心：深度优先遍历并执行插件
  traverseNode(root, context)

  // 3. 后期处理：静态提升
  if (options.hoistStatic) {
    hoistStatic(root, context)
  }

  // 4. 后期处理：创建最终的代码生成节点 (Codegen Node)
  if (!options.ssr) {
    createRootCodegen(root, context)
  }

  // 5. 将收集到的辅助函数 (如 _openBlock, _createElementVNode) 挂载到根节点
  root.helpers = new Set([...context.helpers.keys()])
}
function traverseNode(node, context) {
  // 获取所有插件
  const nodeTransforms = context.nodeTransforms
  const exitFns = []

  // 进入阶段 (Enter)：执行所有插件，并收集它们的退出函数
  for (let i = 0; i < nodeTransforms.length; i++) {
    const onExit = nodeTransforms[i](node, context)
    if (onExit) exitFns.push(onExit)
  }

  // 递归阶段：深度优先处理所有子节点
  switch (node.type) {
    case NodeTypes.ELEMENT:
    case NodeTypes.ROOT:
      traverseChildren(node, context)
      break
    // ...
  }

  // 退出阶段 (Exit)：倒序执行所有插件的退出函数
  let i = exitFns.length
  while (i--) {
    exitFns[i]() // 在这里计算 PatchFlags，构建 Block
  }
}
```

#### 4.1.2 **插件系统：职责分离的转换单元**

每个转换插件都是一个函数（`NodeTransform`），接收当前节点和 `TransformContext`，可以修改节点、向上下文注入信息，或从上下文中读取状态。函数体本身就是 `enter` 阶段，若它返回一个函数，则该函数会在子节点处理完后作为 `exit` 阶段调用。

[width(27,73)]

| 插件                  | 作用                                                        |
| --------------------- | ----------------------------------------------------------- |
| `transformOnce`       | 处理 `v-once` 指令，标记为静态内容，只渲染一次              |
| `transformIf`         | 将 `v-if` / `v-else-if` / `v-else` 编译为三元表达式         |
| `transformFor`        | 将 `v-for` 编译为 `renderList` 函数调用                     |
| `transformExpression` | 处理模板中的 JavaScript 表达式，转为合法的 AST 节点         |
| `transformSlotOutlet` | 处理 `<slot>` 元素，转为相应的插槽渲染逻辑                  |
| `transformElement`    | 处理普通元素，生成 `createVNode` 调用的参数，计算 PatchFlag |
| `trackSlotScopes`     | 追踪插槽作用域，确保正确生成插槽函数                        |
| `transformText`       | 合并相邻的文本和插值节点为复合表达式，提升性能              |

平台专属插件（如 `@vue/compiler-dom`）会在此基础上追加浏览器相关转换，如 `transformStyle`、`transformTransition` 等

### 4.2 指令与语法的“**降级翻译**”

基础 AST 记录的是 Vue 特有的模板语法（如 `v-if`, `v-for`, `@click`），但浏览器 JavaScript 引擎并不认识这些。`transform` 的首要任务就是将模板中的指令编译为标准的 JavaScript 代码。

[width(35,65)]

| 指令/结构                       | 编译行为                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `v-if` / `v-else-if` / `v-else` | 编译为三元表达式 `(condition) ? trueBlock : falseBlock`，并划分 Block 边界            |
| `v-for`                         | 编译为 `_renderList(list, (item, index) => { ... })` 调用，每次循环生成独立 Block     |
| `v-on` / `@`                    | 事件绑定转换为 `onXxx` 属性，并标记 `HYDRATE_EVENTS`（`@click` 例外，只标记 `PROPS`） |
| `v-bind` / `:`                  | 动态属性转换为属性值表达式，可能标记 `PROPS` 或 `FULL_PROPS`                          |
| `v-model`                       | 按平台展开为 `:value` + `@input` 等对应绑定                                           |
| `v-show`                        | 编译为 `v-show` 指令，生成条件展示逻辑                                                |
| `v-once`                        | 标记为静态内容，跳过后续变更                                                          |
| `<slot>`                        | 转换为插槽渲染函数调用                                                                |

### 4.3 编译时优化技术

`transform`阶段的最主要价值在于它能在编译时**看到**模板的静态和动态部分,并注入运行时优化所需的元信息。

#### 4.3.1 静态提升（Static Hoisting)

如果某个节点及其子树完全不依赖于任何响应式数据，则会被标记为“**静态**”。在代码生成阶段，这些节点的创建逻辑会被**提升到渲染函数外部**，无论组件重新渲染（Re-render）多少次，被提升的节点只在初始化时创建一次。后续渲染直接复用同一个内存地址，极大地降低了内存占用和垃圾回收 (GC) 的压力。

```html
<!-- 编译前模板 -->
<div>
  <span>静态文本</span>
  <p>{{ msg }}</p>
</div>
```

```js
// 转换后生成的代码（示意）
const _hoisted_1 = /*#__PURE__*/ _createElementVNode(
  'span',
  null,
  '静态文本',
  -1 /* HOISTED */,
)
export function render(_ctx) {
  return (
    _openBlock(),
    _createElementBlock('div', null, [
      _hoisted_1,
      _createElementVNode('p', null, _toDisplayString(_ctx.msg), 1 /* TEXT */),
    ])
  )
}
```

#### 4.3.2 靶向更新标记 (PatchFlags)

对于动态节点，编译器会分析其**哪些部分是动态的**（文本内容、class、style、props等），并用一个位掩码（`PatchFlag`）标记。运行时 diff 时，渲染器看到这个标记，就只对比对应的部分，跳过无关内容。

- 侦测动态文本：遇到 `<div>{{ message }}</div>`，打上 `1 /* TEXT */`。
- 侦测动态类名：遇到 `<div :class="activeClass">`，打上 `2 /* CLASS */`。
- 侦测动态样式：遇到 `<div :style="bgStyle">`，打上 `4 /* STYLE */`。
- 多重特性叠加：如果既有动态文本又有动态类名，则打上 `1 | 2 = 3`。

[width(26,39,35)]

| PatchFlag 常量         | 含义                                         | 触发示例                                        |
| ---------------------- | -------------------------------------------- | ----------------------------------------------- |
| `TEXT` (1)             | 文本内容是动态的                             | `<p>{{ msg }}</p>`                              |
| `CLASS` (2)            | class 属性是动态的                           | `<div :class="c">`                              |
| `STYLE` (4)            | style 是动态的                               | `<div :style="s">`                              |
| `PROPS` (8)            | 除 class / style 以外的 props 是动态的       | `<div :id="id">`                                |
| `FULL_PROPS` (16)      | 存在动态 key（需要完整 diff props）          | `<div v-bind="obj">`                            |
| `HYDRATE_EVENTS` (32)  | 存在需要水合的事件（`click` 除外）           | `<div @mouseover="handler">`                    |
| `NEED_PATCH` (512)     | 需要额外 patch 的非 props 内容（ref / 指令） | `<div ref="r">`                                 |
| `DYNAMIC_SLOTS` (1024) | 组件存在动态插槽                             | `<Comp><template #[name]>...</template></Comp>` |

#### 4.3.3 块级追踪（Block Tree）

传统的 VNode 树是递归嵌套的，diff 时需要深度遍历整棵树。Block Tree 的核心思想是：**利用** `v-if`、`v-for` **等结构指令作为边界，将模板切分成多个 Block（块）**。每个 Block 在运行时内部维护一个 `dynamicChildren` 数组，记录所有带 `PatchFlag` 的动态后代节点。组件更新时，diff 直接从根 Block 的 `dynamicChildren` 开始，精确地只对比那些动态节点，跳过所有静态部分，从而让 diff 性能与模板大小“**解耦**”。

```js
// Block 的简化结构
{
  type: Fragment,
  children: [ ... ],
  dynamicChildren: [ /* 仅包含该块内的动态后代节点 */ ]
}
```

#### 4.3.4 事件监听缓存 (Cache Event Handlers)

Vue 3 的编译器在 `transform` 阶段会默认启用 **事件处理函数缓存（Cache Event Handlers）**，这是一项“**空间换时间**”的编译时优化。它的核心目的是：**让事件处理函数的引用在多次渲染间保持稳定，从而避免不必要的 DOM 更新与子组件重渲染。** 编译器在生成渲染函数时，利用渲染上下文中的 `_cache` 对象来存储首次创建的**包装函数**。

```javascript
// 编译后的代码示意
export function render(_ctx, _cache) {
  return (
    _openBlock(), // 开启 Block，收集动态子节点
    _createBlock(
      'button',
      {
        // 首次渲染写入缓存，后续复用同一个包装函数，保证事件引用稳定
        onClick: _cache[0] || (_cache[0] = $event => _ctx.handleClick($event)),
      },
      'Click Me',
    )
  )
}
```

### 4.4 完整流程示例

#### 4.4.1 基础示例

**输入模板：**

```js
<div class="box">Hello {{ name }} <!-- 注释 --></div>
```

**生成的AST：**

```json
{
  "type": 1, // NodeTypes.ELEMENT (根节点的第一个子元素，外层是 ROOT)
  "tag": "div",
  "isSelfClosing": false,
  "props": [
    {
      "type": 6, // NodeTypes.ATTRIBUTE (普通属性)
      "name": "class",
      "value": {
        "type": 2, // NodeTypes.TEXT
        "content": "box"
      }
    }
  ],
  "children": [
    {
      "type": 2, // NodeTypes.TEXT (纯文本)
      "content": "Hello "
    },
    {
      "type": 5, // NodeTypes.INTERPOLATION (插值)
      "content": {
        "type": 4, // NodeTypes.SIMPLE_EXPRESSION (简单表达式)
        "isStatic": false,
        "content": "name"
      }
    },
    {
      "type": 2, // NodeTypes.TEXT (空格)
      "content": " "
    },
    {
      "type": 3, // NodeTypes.COMMENT (注释)
      "content": " 注释 "
    }
  ]
}
```

**生成的 JavaScript AST：**

```json
{
  "type": 1, // NodeTypes.ELEMENT (原始元素节点)
  "tag": "div",
  "props": [
    {
      "type": 6, // NodeTypes.ATTRIBUTE (普通属性)
      "name": "class",
      "value": { "type": 2, "content": "box" }
    }
  ],
  // 经过 Transform 阶段后挂载的生成代码节点
  "codegenNode": {
    "type": 13, // NodeTypes.VNODE_CALL (创建 VNode 的调用)
    "tag": "\"div\"", // 标签名被转成了字符串字面量
    // 静态 props 在 hoistStatic 阶段被提升为模块级常量 _hoisted_1
    "props": {
      "type": 4, // NodeTypes.SIMPLE_EXPRESSION
      "content": "_hoisted_1",
      "isStatic": false
    },
    "children": [
      // 1. 文本调用节点 (由 transformText 插件生成)
      {
        "type": 12, // NodeTypes.TEXT_CALL
        "content": {
          "type": 8, // NodeTypes.COMPOUND_EXPRESSION
          "children": [
            "Hello ",
            " + ",
            {
              "type": 14, // NodeTypes.JS_CALL_EXPRESSION (函数调用)
              "callee": "_toDisplayString", // 引入运行时辅助函数
              "arguments": [
                {
                  "type": 4, // NodeTypes.SIMPLE_EXPRESSION
                  "content": "_ctx.name", // 注入了 _ctx 前缀
                  "isStatic": false
                }
              ]
            },
            " + ",
            " " // 紧跟在插值后的空格
          ]
        },
        // codegen 阶段生成 _createTextVNode(..., 1 /* TEXT */)
        "codegenNode": {
          "type": 14, // NodeTypes.JS_CALL_EXPRESSION
          "callee": "_createTextVNode",
          "arguments": [
            { "type": 8 }, // 即上方的 COMPOUND_EXPRESSION
            1 // PatchFlags.TEXT
          ]
        }
      },
      // 2. 注释节点 (由 genComment 生成 _createCommentVNode(" 注释 "))
      {
        "type": 3, // NodeTypes.COMMENT
        "content": " 注释 "
      }
    ],
    "dynamicProps": null,
    "isBlock": true // 因为是根节点，自动成为 Block 收集动态子节点
  }
}
```

#### 4.4.2 完整流程图

![Logo](/img/transformInfo.png)

## 5. 代码生成阶段：从 JavaScript AST 到渲染函数

代码生成阶段的本质是一个**从 AST 到字符串的递归下降翻译器**。它不像解析器那样使用有限状态机，也不像 transform 阶段那样通过插件系统完成复杂分析，而是采用**直接的分支判断**：根据 JavaScript AST 节点的类型，调用对应的代码生成函数（如 `genNode`、`genVNodeCall`、`genCompoundExpression` 等），将每个节点转换成一段 JavaScript 代码字符串，最终拼接成完整的渲染函数, 整个过程主要完成以下事项：

- **生成渲染函数头部**：定义 `render` 函数及其参数（`_ctx`, `_cache`）。
- **生成静态提升常量声明**:将`context.hoists`中的静态节点提取为模块级常量(如 `const _hoisted_1 = .`)。
- **生成渲染函数体**：遍历 AST，生成 `return` 语句以及其中的 VNode 创建调用。
- **生成辅助函数导入语句**：根据 `helpers` 集合，生成从 `vue` 包导入所需辅助函数的代码。
- **处理 PatchFlag 和动态属性**：将 PatchFlag 作为数字参数注入 VNode 创建调用。
- **处理 Block Tree**：生成 `openBlock`、`createElementBlock` 以及 `dynamicChildren` 相关代码。
- **处理事件缓存**：生成 `_cache[x]` 表达式，缓存事件处理函数。
- **生成最终代码字符串**：组合所有片段，返回 `CodegenResult`。

### 5.1 核心入口与上下文

`generate` 函数接收 JavaScript AST 和编译选项，返回 `CodegenResult`，内部创建 `CodegenContext` 来集中管理代码生成过程中的状态（当前缩进级别、辅助函数计数、代码缓冲区等）。

:::code-group

```typescript [codegen.ts]
export function generate(
  ast: RootNode,
  options: CodegenOptions = {},
): CodegenResult {
  // 1. 创建代码生成上下文 (工作台)
  const context = createCodegenContext(ast, options)

  // 2. 解构出上下文中常用的拼接方法
  const { push, newline, indent, deindent, mode } = context

  // 3. 生成前置代码 (Preamble)
  // module 模式由 genModulePreamble 生成 import 语句和 `export ` 前缀
  // function 模式由 genFunctionPreamble 生成 `const _Vue = Vue` 和 `return ` 前缀
  if (mode === 'module') {
    genModulePreamble(ast, context, false)
  } else {
    genFunctionPreamble(ast, context)
  }

  // 4. 生成渲染函数的函数签名
  // module 模式下与前缀拼成：export function render(_ctx, _cache) {
  // function 模式下与前缀拼成：return function render(_ctx, _cache) {
  const args = ['_ctx', '_cache']
  const signature = `function render(${args.join(', ')}) {`
  push(signature)
  indent() // 缩进级别 +1

  // 5. 核心逻辑：生成 return 语句，并触发 AST 节点的递归翻译
  push(`return `)
  if (ast.codegenNode) {
    // 启动多态分发引擎，递归处理整个 AST
    genNode(ast.codegenNode, context)
  } else {
    push(`null`)
  }

  // 6. 收尾：闭合函数
  deindent() // 缩进级别 -1
  push(`}`)

  // 7. 返回最终的生成的代码字符串和 Source Map
  return {
    ast,
    code: context.code, // 这个巨大的字符串就是最终生成的 JS 代码！
  }
}
```

:::

### 5.2 主要工作详解

#### 5.2.1 生成渲染函数头部

在模块模式下，生成类似如下代码，函数接收 `_ctx`（组件上下文）和 `_cache`（渲染缓存）两个参数：

```javascript
export function render(_ctx, _cache) {
```

#### 5.2.2 生成静态提升常量

`transform` 阶段将纯静态节点收集到 `context.hoists` 中。代码生成阶段为每个提升节点生成对应的常量声明，放在渲染函数外部：

```javascript
// 静态节点提升为模块级常量，只创建一次
const _hoisted_1 = /*#__PURE__*/ _createElementVNode(
  'span',
  null,
  '静态文本',
  -1 /* HOISTED */, // 静态提升标记，运行时直接复用
)
```

这些常量只在模块初始化时创建一次，后续每次渲染直接复用，避免重复创建 VNode。

#### 5.2.3 生成渲染函数体

渲染函数体的核心是 `return` 语句。`genNode` 根据根节点的 `codegenNode` 类型，递归生成对应的 JavaScript 代码。`genNode` 是一个大的分支函数，根据节点类型分发到具体的生成函数：

[width(29,30,41)]

| 节点类型                    | 生成函数                   | 输出示例                           |
| --------------------------- | -------------------------- | ---------------------------------- |
| `VNODE_CALL`                | `genVNodeCall`             | `_createElementBlock("div", ...)`  |
| `JS_CALL_EXPRESSION`        | `genCallExpression`        | `_toDisplayString(_ctx.name)`      |
| `JS_OBJECT_EXPRESSION`      | `genObjectExpression`      | `{ class: "box" }`                 |
| `JS_CONDITIONAL_EXPRESSION` | `genConditionalExpression` | `ok ? blockA : blockB`             |
| `JS_CACHE_EXPRESSION`       | `genCacheExpression`       | `_cache[0]`                        |
| `COMPOUND_EXPRESSION`       | `genCompoundExpression`    | `"Hello " + _toDisplayString(...)` |
| `TEXT`                      | `genText`                  | `"Hello "`                         |

#### 5.2.4 生成 VNode 创建调用

`genVNodeCall` 是代码生成阶段最核心的函数之一，负责生成 `createVNode` 或 `createElementBlock` 等 VNode 创建函数的调用代码。

```javascript
_createElementBlock(
  'div', // 元素类型
  { class: 'container' }, // 静态 props
  [_createTextVNode('Hello ' + _toDisplayString(_ctx.name) + ' ')], // 动态文本子节点
  1 /* TEXT */, // PatchFlag：只需更新文本
)
```

#### 5.2.5 生成辅助函数导入

编译过程中使用到的辅助函数（如 `toDisplayString`、`createElementBlock`、`openBlock` 等）会被 `transform` 阶段收集到 `context.helpers` 集合中。代码生成阶段在 module 模式下由 `genModulePreamble` 生成从 `vue` 包按需导入这些辅助函数的 import 语句（用户自定义 import 则由 `genImports` 处理）：

```javascript
import {
  toDisplayString as _toDisplayString, // 插值：把值安全转成字符串
  createElementBlock as _createElementBlock, // 创建元素并标记为 Block
  openBlock as _openBlock, // 开启 Block，收集动态子节点
} from 'vue'
```

每个辅助函数都会使用别名（如 `_toDisplayString`），以避免与用户代码中的变量名冲突。

#### 5.2.6 处理 PatchFlag 和动态属性

在生成 VNode 创建调用时，如果节点带有 `patchFlag`，会将其作为数字参数传入：

```javascript
_createElementBlock('div', null, children, 1 /* TEXT */)
```

如果存在动态属性列表（`dynamicProps`），也会一并传入，以便运行时 diff 时跳过无需检查的属性：

```javascript
_createElementBlock('div', null, children, 10 /* CLASS, PROPS */, ['id'])
```

#### 5.2.7 处理 Block Tree

对于 Block 结构的节点，代码生成阶段会生成 `openBlock` 和 `createElementBlock` 的配合调用：

```javascript
// openBlock 建立动态节点收集作用域，createElementBlock 创建 Block 根节点
;(_openBlock(), _createElementBlock('div', null, []))
```

`openBlock` 会创建一个新的 Block 并将其推入 Block 栈，随后的 VNode 创建调用会自动收集到该 Block 的 `dynamicChildren` 中。这种结构使得运行时可以跳过静态子树，直接定位到动态节点。

#### 5.2.8 处理事件缓存

`transformOn` 插件在转换 `v-on` 指令时，若开启了 `cacheHandlers`（默认开启），会生成 `JS_CACHE_EXPRESSION` 节点。代码生成阶段将其转换为 `_cache[x]` 表达式：

```javascript
// 首次渲染写入缓存，后续直接复用同一个事件函数引用
onClick: _cache[0] || (_cache[0] = $event => _ctx.handleClick($event))
```

这使得事件处理函数的引用在多次渲染间保持稳定，避免子组件因事件 prop 变化而重渲染。

### 5.3 完整流程示例

#### 5.3.1 基础示例

**输入模板：**

```html
<div class="box">Hello {{ name }}</div>
```

**经过 parse 和 transform 后的 JavaScript AST（简化）：**

```json
{
  "type": 0, // NodeTypes.ROOT (AST 的根节点)
  "children": [
    // ... 原始的解析子节点，此处省略
  ],

  // 核心看点 1：全局收集的 Helpers 集合
  // Transform 阶段所有的插件在这里“交接”了它们需要的运行时方法
  "helpers": [
    "Symbol(openBlock)", // 用于开启区块 (Block) 追踪
    "Symbol(createElementBlock)", // 用于创建基础元素区块
    "Symbol(toDisplayString)" // 用于处理 {{ name }} 插值转字符串
  ],
  "components": [],
  "directives": [],
  "hoists": [
    // 被提升的静态 props 对象，即渲染函数外的 const _hoisted_1 = { class: "box" }
    { "type": 15 } // NodeTypes.JS_OBJECT_EXPRESSION
  ],
  "temps": 0,
  "cached": 0,

  // 核心看点 2：专为代码生成准备的 codegenNode
  "codegenNode": {
    "type": 13, // NodeTypes.VNODE_CALL (创建虚拟节点的函数调用)
    "tag": "\"div\"",
    "props": {
      "type": 4, // NodeTypes.SIMPLE_EXPRESSION
      "content": "_hoisted_1",
      "isStatic": false
    },
    "children": [
      // transformText 插件生成的复合表达式
      {
        "type": 8, // NodeTypes.COMPOUND_EXPRESSION
        "children": [
          "Hello ",
          " + ",
          {
            "type": 14, // NodeTypes.JS_CALL_EXPRESSION (JS 函数调用)
            // 注意这里：直接引用了全局 helpers 里的 Symbol
            "callee": "Symbol(toDisplayString)",
            "arguments": [
              {
                "type": 4, // NodeTypes.SIMPLE_EXPRESSION
                "content": "_ctx.name", // transformExpression 注入的作用域前缀
                "isStatic": false
              }
            ]
          }
        ]
      }
    ],
    "patchFlag": "1 /* TEXT */", // 靶向标记：仅文本是动态的
    "dynamicProps": null,
    "isBlock": true // 由于是根节点，自动晋升为 Block，触发 openBlock 和 createElementBlock
  }
}
```

**代码生成`render`函数输出：**

```javascript
import {
  toDisplayString as _toDisplayString, // 插值：把值安全转成字符串
  openBlock as _openBlock, // 开启 Block，收集动态子节点
  createElementBlock as _createElementBlock, // 创建元素并标记为 Block
} from 'vue'

// 静态 props 提升到 render 外，模块初始化时只创建一次
const _hoisted_1 = { class: 'box' }

export function render(_ctx, _cache) {
  return (
    _openBlock(), // 建立动态节点收集上下文
    _createElementBlock(
      'div',
      _hoisted_1, // 复用提升后的静态 props
      'Hello ' + _toDisplayString(_ctx.name), // 只有这段文本是动态的
      1 /* TEXT */, // PatchFlag：运行时只需检查文本变化
    )
  )
}
```

#### 5.3.2 完整流程图

![Logo](/img/generate.png)

## 6. 总结：编译时“**负重前行**”，让运行时“**轻装上阵**”

Vue 3 的编译器并不仅仅是一个模板到渲染函数的“**翻译官**”，它更像一个**编译时优化器**。它遵循的核心设计哲学是：**把能提前做的工作都在编译阶段完成，尽可能减小运行时的负担**。

- **静态提升** 避免重复创建静态 VNode。
- **PatchFlag** 让运行时 diff 能“**靶向更新**”，只检查真正变化的部分。
- **Block Tree** 让 diff 过程绕过整个 VNode 树的递归，直接找到所有动态节点。
- **平台无关的插件体系** 让编译器可以无缝扩展至小程序、SSR 等多种渲染目标。
