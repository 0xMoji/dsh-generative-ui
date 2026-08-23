# @deepseek-ai/dsh-tool-generative-ui

[English](README.md) | 中文

@deepseek-ai/dsh-generative-ui 的面向模型 Consumer。开发者把本包加入 Agent preset 后，才会注册 ui_catalog、ui_present、ui_update 和 ui_close。

工具接受 GenUI Protocol 0.1 声明式 Surface，不接受可执行标记。`ui_catalog` 向 Agent 提供紧凑能力目录；`ui_present` 提交 Surface，后续交互通过普通 Agent 输入路径返回。它不会被全局工具包自动挂载，能力选择由开发者/preset 决定。

## 模型体验

Agent 可以在纯文本不是最佳交互方式时选择结构化审核、表单、表格或审批 surface。UI 响应以普通 tool-result JSON 回到下一步，Agent 无需识别 DOM。

#### KV Cache 影响

工具参数和结果只属于当前 turn；不会直接使缓存失效。

## 当前边界

当前垂直闭环使用一个受信任 Component Pack。Agent 仍然在运行时选择组件树；评估场景是输入，不是页面模板。
