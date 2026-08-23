# Generative UI Protocol 0.1

[English](README.md) | 中文

本目录维护与框架无关的 Agent 交互式 UI wire contract。DSH 适配器消费这份合同；renderer 和 domain pack 不应另行定义第二套协议。

## 闭环

协议描述一条完整路径：

```text
Agent tool call
  -> SurfaceSpec
  -> Host validation and revision assignment
  -> Client render
  -> semantic UiInteraction
  -> Host validation and idempotency check
  -> Agent input / tool result
```

`UiInteraction` 是语义事件。它标识 surface、组件、action、已提交的 revision 以及经过校验的 payload。Agent 不需要截图、DOM selector 或 renderer 专属事件。

## 文件

- `schemas/surface.schema.json` — 声明式组件树、状态、action、presentation 和 fallback。
- `schemas/interaction.schema.json` — 提交给 Host 供 Agent 消费的用户 action。
- `schemas/patch.schema.json` — Host 或 Agent 对已有 surface 的带 revision 更新。
- `schemas/receipt.schema.json` — Host 对 accepted、duplicate、stale 或 rejected interaction 的确认。
- `fixtures/expense-review.surface.json` — 会计场景 lighthouse surface。
- `fixtures/expense-review.interaction.json` — 该 surface 的语义批准 interaction。
- `fixtures/expense-review.patch.json` — 批准后的带 revision 状态更新。

## DSH 映射

第一版 DSH 适配器把 `SurfaceSpec` 映射到模型可见 `ui_present` tool 的参数，并把 `UiInteraction` 映射为该 tool call 的 pending interaction response。适配器可以使用 DSH 现有的 Tool presentation 和 pending-wait transport，但 wire 字段仍由本目录负责。

适配器必须保持以下性质：

- Host 在渲染前校验每个模型生成的 surface；
- Client 只提交白名单内的组件和 action 值；
- 本地 draft 变化不会成为 Agent 输入；
- accepted interaction 以 Agent 可见的 tool result 或持久 session event 表示；
- stale 或 duplicate interaction 绝不能让业务 action 执行两次；
- renderer 或 component pack 不可用时，fallback 仍然可用。

## 版本管理

每个持久化对象都必须携带 `protocol_version`。`revision` 属于 Host 所有的 surface 实例，只在一次被接受的状态转换后递增。`event_id` 与 `idempotency_key` 不同：前者标识发出的 interaction，后者用于对同一用户 action 的重试去重。

JSON Schema 是字段存在性和值域的事实来源。DSH 适配器在自己的执行边界补充 domain 校验、权限检查、action capability 检查和业务 tool 授权。
