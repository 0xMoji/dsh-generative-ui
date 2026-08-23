# @deepseek-ai/dsh-client-ui-generative-ui

[English](README.md) | 中文

持久化 Generative UI Surface 的可选 Web 渲染器。将它与 @deepseek-ai/dsh-client-ui-tool 一起组合后，它会渲染 ui_present 以及后续 Surface revision。

生产基线渲染器支持布局、Metric、Progress、折线/柱状/面积图、Table、Form、Input、Filter、Status、Evidence、Approval、Loading、Empty、Error 和 action。Modern、Minimal、Bold 通过受信任的语义 token 应用。未知节点会降级为可见文本。它只用 React 元素渲染声明式树，不解释模型生成的 HTML、CSS、JavaScript 或 URL。

每个 action 都会转换成有类型的 UiInteraction，通过 `generativeUi.interact` 发送；Session、surface、revision、action 成员关系和响应形状仍由 Host 最终校验。Management preview 复用同一套 renderer。

## 模型体验

工具 pending 时，surface 直接出现在对话中。用户点击 action 后，pending tool 完成，Agent 继续读取语义事件 JSON。

#### KV Cache 影响

没有直接影响。渲染器只运行在客户端，不会自行发送 prompt 文本。

## 当前边界

- 第一条垂直闭环支持 inline 和 workspace；side_panel、modal 仍保留为兼容协议词汇。
- Component Pack 和 Figma 映射属于受信任 release 输入，不是模型运行时生成的代码。
