---
outline: [2, 3] # 这个页面将显示 h2 和 h3 标题
---

# **[`useActionState`](https://zh-hans.react.dev/reference/react/useActionState)：现代表单状态处理的终极解法**

_(注意：`useActionState` 是 React 19 引入的全新核心 Hook。在 React 18 的早期实验版本中，它曾被称为 `useFormState`。本文基于 React 19 最新标准编写。)_

## 1. 核心概念与时代背景

> **核心使命**：
> `useActionState` 专门用于**优雅地管理和追踪一个“异步动作（Action）”的生命周期和返回值**。它将表单提交的等待状态、报错信息、成功结果，全部收敛到一个极其清爽的 Hook 中，并**在底层自动处理了并发提交的竞态冲突和防抖**。

## 2. 核心 API 实战：彻底告别冗余 State

`useActionState` 接收三个参数，返回一个包含三个元素的数组。

```javascript
const [state, formAction, isPending] = useActionState(fn, initialState, permalink?);
```

[width(18,82)]

| 返回值           | 核心职责                                                                                                          |
| :--------------- | :---------------------------------------------------------------------------------------------------------------- |
| **`state`**      | 那个执行函数 (`fn`) 上一次 **`return` 回来的最新结果**。如果函数还没执行过，它的值就是你传进去的 `initialState`。 |
| **`formAction`** | **用来绑定在 `<form action={}>` 上的新动作函数**。当你触发表单提交时，就是通过调用它来启动整个异步流程。          |
| **`isPending`**  | 一个布尔值。当内部的异步函数正在执行 (Promise 尚未 resolve) 时，它为 `true`。极其适合用来做 Loading 动画。        |

[width(22,78)]

| 参数                  | 核心职责                                                                                                                                       |
| :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **`fn`**              | **真正干活的业务逻辑函数。** 它可以是异步的。它会接收两个参数：一个是当前的 `state`，另一个是表单提交传过来的 `formData`（或你手动传的参数）。 |
| **`initialState`**    | 初始状态（比如 `null` 或者 `{ error: null }`）。                                                                                               |
| **`permalink(可选)`** | 一个包含了在特定情况下（后述）表单提交后将跳转到的独立 `URL` 的字符串。                                                                        |

### 2.1 工业级实战：重构一个极简登录表单

在没有 `useActionState` 之前，你要写三个 `useState` 和复杂的 `try/catch/finally`。

```jsx
import { useActionState } from 'react'

// 1. 抽离纯粹的异步业务逻辑 (通常可以放在组件外部，甚至结合 Server Actions)
// 它接收两个参数：上一轮的 state，以及本次提交的表单数据 formData
async function submitLoginAction(previousState, formData) {
  const email = formData.get('email') // 原生 FormData API 获取输入框的值
  const password = formData.get('password')

  try {
    // 模拟网络请求
    const res = await fakeApiLogin(email, password)
    // 成功：返回带有成功标志和用户信息的 state
    return { success: true, user: res.user, error: null }
  } catch (error) {
    // 失败：返回报错信息的 state
    return { success: false, user: null, error: error.message }
  }
}

export default function LoginForm() {
  // 2. 绑定 Hook，初始状态设定为 { success: false, error: null }
  const [loginState, loginAction, isPending] = useActionState(
    submitLoginAction,
    { success: false, error: null },
  )

  // 3. 如果成功，直接渲染成功界面
  if (loginState.success) {
    return <h2>欢迎回来，{loginState.user.name}！</h2>
  }

  return (
    // 4. 将 Hook 返回的 loginAction 绑定到表单的 action 属性上！
    <form action={loginAction} className="login-form">
      {/* 5. 注意：输入框必须有 name 属性，formData 才能抓取到它的值 */}
      <input type="email" name="email" placeholder="邮箱" required />
      <input type="password" name="password" placeholder="密码" required />

      {/* 6. 利用 isPending 极其优雅地控制按钮的 Loading 状态和防抖 */}
      <button type="submit" disabled={isPending}>
        {isPending ? '正在疯狂登录中...' : '立即登录'}
      </button>

      {/* 7. 渲染从 Action 返回的报错信息 */}
      {loginState.error && <p style={{ color: 'red' }}>{loginState.error}</p>}
    </form>
  )
}
```

## 3. 高阶进阶：超越 `<form>` 的局限

虽然 `useActionState` 的名字里带个 Action，而且最常和 `<form>` 连用，但**它绝对不仅限于表单提交！**
你可以把它当成一个“**自带 Loading 状态与顺序排队能力的异步 Action 包装器**”，配合 `startTransition` 应用在非表单的按钮交互场景。

### 3.1 绑定在普通的 `<button>` 或非表单交互上

假设你有一个点赞按钮，点击后要发网络请求，你需要管理 Loading 状态并按序处理点击。

```jsx
import { useActionState, startTransition } from 'react'

// 模拟极其复杂的异步点赞动作
async function toggleLikeAction(previousState, articleId) {
  await fetch(`/api/like/${articleId}`, { method: 'POST' })
  // 返回新的点赞状态和点赞数
  return {
    liked: !previousState.liked,
    count: previousState.liked
      ? previousState.count - 1
      : previousState.count + 1,
  }
}

function ArticleCard({ article }) {
  // 初始状态传入文章当前的点赞信息
  const [likeState, executeLike, isLiking] = useActionState(toggleLikeAction, {
    liked: article.isLiked,
    count: article.likeCount,
  })

  return (
    <div className="card">
      <h3>{article.title}</h3>

      {/* 在 <form action> 之外手动调用 action 时，必须包裹在 startTransition 中，否则 React 会报错 */}
      <button
        onClick={() => startTransition(() => executeLike(article.id))}
        disabled={isLiking}
      >
        {isLiking ? '处理中...' : likeState.liked ? '💔 取消点赞' : '❤️ 点赞'}(
        {likeState.count})
      </button>
    </div>
  )
}
```

## 4. 常见问题 (FAQ) 与避坑指南

### 4.1 既然它能处理异步状态，那它和 `useEffect` 发请求有什么区别？

- **触发机制**：`useEffect` 是“**被动防御**”。它是生命周期钩子，只要组件挂载了或者某个依赖变量（如 `userId`）变了，它就自动触发去发请求拉数据（通常用于页面初次加载获取展示数据）。
- **触发机制**：`useActionState` 是“**主动出击**”。它包裹的是一个因为 **用户进行了某种特定交互动作（如点击提交、点击点赞）** 而触发的副作用。
- **总结**：页面加载要看的数据用 `useEffect`（或 React Query），用户点击按钮要发的数据/命令用 `useActionState`。

### 4.2 如果我连续点击提交按钮多次，`useActionState` 会自动防抖或取消旧请求吗？

**不会！`useActionState` 并不内置防抖或竞态取消，它的机制是“按顺序排队依次执行”。**

- 当你连续触发多次 Action 时，React 不会丢弃或取消正在进行的请求，而是把所有调用放入队列，**等上一次 Action 执行完成并产出新的 `state` 后，再将这个新 `state` 作为 `previousState` 传给下一次 Action 依次执行**。
- 这样做的好处是状态演进严格有序，不会出现后发先至导致的状态错乱；但每一次点击最终仍会发出对应的请求。
- 如果你想阻止用户重复点击（例如防止重复下单），仍需要结合 `disabled={isPending}` 禁用按钮，或在业务层自行做防抖 / 幂等校验。

### 4.3 我必须要用原生的 `formData.get('email')` 来拿表单数据吗？我用受控组件（`useState` 绑在 `value` 上）不行吗？

**完全可以混用，但官方在强推原生 `FormData`。**

- 如果你依然在每一个 `<input>` 上挂着 `value={email} onChange={...}`，你在 `useActionState` 的执行函数里，完全可以无视传过来的 `formData`，直接去读你组件里的 `email` state。
- **趋势背景**：React 19 在大力推行**非受控组件表单 (Uncontrolled Forms)** 的复兴。因为在 Server Actions（服务端执行 Action）的宏大愿景下，表单的提交应该越原生越好。利用原生 HTML 的 `name` 属性和原生的 `FormData` 对象，你可以省去写十几个 `useState` 的痛苦，极大减轻运行时的内存和重渲染负担。除非你需要极其复杂的实时校验，否则建议拥抱原生表单取值法。

```jsx
function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, null)

  return (
    <form action={formAction}>
      {/* 原生表单：写好 name，提交时会自动进入 FormData */}
      <input name="email" type="email" />
      <button disabled={isPending}>登录</button>
    </form>
  )
}
```

### 4.4 它能在 React 18 里用吗？为什么我 import 不到？

- `useActionState` 是 **React 19 的正式核心特性**。
- 如果你在用 React 18 的最新版本（比如 18.3），你可能会在 `react-dom` 包里找到一个叫 **`useFormState`** 的 Hook，那正是它的早期实验版（前身）。但在 React 19 正式发布时，官方把它重命名并移入了核心的 `react` 包中，使其能力不再仅限于 Form 表单。如果要使用最新形态，必须升级项目到 React 19。
