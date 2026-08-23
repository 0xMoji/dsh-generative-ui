# @deepseek-ai/dsh-generative-ui

[English](README.md) | 中文

Generative UI Service Definition。它定义 `ctx.generativeUi`，同时拥有面向模型的 UI 工具和可持久化 Surface 事件契约。

## Runtime 合同

- ctx.generativeUi.registerProvider({ present(request) }): () => void 注册一个 UI 提供方。
- ctx.generativeUi.present({ surface, agent?, signal? }) 校验并提交声明式 SurfaceSpec，立即返回 receipt。
- ctx.generativeUi.catalog(query) 返回有界能力目录；ctx.generativeUi.update(request) 与 close(request) 管理带 revision 的持久化 Surface。
- surface 只接受 JSON，包含组件包标识、声明式节点树、具名 action、状态和文本降级内容。
- 提供方传输不放在本包中。Web Host 适配器发送持久化 Surface frame，后续交互通过 Session Event Registry 和 Agent Inbox 路由。
- `GENERATIVE_UI_EVENT_DESCRIPTORS` 定义四个带命名空间的扩展事件；`foldGenerativeUiSurfaces()` 可以从这些事件重建活动 Surface 和已接受的交互，是 Phase 1 runtime 的 projection authority。

本包不渲染 HTML，也不执行模型生成的代码。validateSurface 校验协议版本、节点/action 标识、action 引用以及调用 Agent 的实时所有权。

## 模型体验

通过 @deepseek-ai/dsh-tool-generative-ui 间接提供。用户决策期间 Agent 工具保持 pending，用户交互不会增加 token；成功结果是有类型的 UiInteraction JSON。

#### KV Cache 影响

不会直接使 KV Cache 失效；模型侧消费方负责结果投影。

## 当前边界

- 当前 vertical slice 使用一个受信任 Component Pack 和一个 Host Design Registry；更多组件包和 Figma 映射属于后续工作。
- 每个 Cordis 上下文只支持一个提供方。
- 组件是声明式的、由渲染器负责的；任意 HTML、CSS、JavaScript 和远程代码均有意禁止。
