# Brainstorm 设计 Skill

用于移动端界面头脑风暴：澄清需求、默认生成并比较两种方向（按需可扩展至最多 4 种），并通过本地预览与点选批注持续迭代；选定方向后可交给产品档案声明的后续分支。

Skill 内置一份可直接运行的产品档案。项目根目录存在 `wld-design-profile/` 时优先使用该工作区档案，否则使用内置 `profile/`；一次运行始终只使用一份档案，不会混合两者。

## 效果预览

内置档案：

![Brainstorm 多方案预览](./screenshots/screenshot1.png)

替换产品档案后：

![Brainstorm 多方案预览](./screenshots/screenshot2.png)

## 目录结构

```text
brainstorm/
├── SKILL.md                 # Agent 执行的通用方法
├── agents/openai.yaml       # Skill 展示信息
├── assets/                  # 页面壳、预览样式、热更新与批注客户端
├── references/              # 方案发散方法与档案维护说明
├── scripts/                 # 预览、workflow、QA、遥测和验证
├── platforms/               # 平台预览外壳
└── profile/                 # 内置默认产品档案
```

三层边界：

- `profile/` 保存产品名、设计 token、组件、生产模板、产品规则、passes 和确定性工具。
- `platforms/` 只保存平台预览外壳；由档案的 `platform` 字段选择。
- 其余目录是产品、平台中立的共享机制。

## 工作方式

1. `scripts/serve-preview.cjs` 创建 `wld-design-brainstorms/<时间戳>-<run-label>/`，返回本次运行、档案诊断和预览 URL。
2. `scripts/workflow.mjs` 的 `prepare` 命令为当前 stage 生成隔离的 worker brief、分角色上下文与可编辑 fragments；两种生成方式都包含档案的设计语言、方案发散方法和完整生产页面语料，并提供档案内可选的视觉参考图。
3. Agent 默认生成三个方案的混合方案集：前两个方案从 archetype 目录中滚出，各自保持生产页面原样，只加一个不同的常规引导手段（气泡、标签或提示条）指向本次需求关注的内容，可直接落地；第三个方案是实验方向，为当前页面即时构思——先写出页面的「一秒信息」，再为它定一个有形的物件、它为什么能表达这条信息，以及它打破的一个生产惯例和具体数值，并避开本项目以往已展示过的方向。构思结果只随本次运行保存，不进入 skill 或产品档案。用户只想要保守、贴近生产的方案，或想比较不同的任务结构时，全部方案改用按种子滚动的 archetype 目录（支持 `--register safer|bolder` 与 `--reroll` 排除已展示方向）。每个方案由一个独立 worker 并行制作：它只编辑自己的页面 fragment 与 `.option-N.css`，并用 `look` 命令单独渲染自己的方案、查看 2 倍截图后再修改，反复 3–5 次；`assemble` 使用 `assets/page-template.html` 确定性组装完整 HTML。
4. `validate` 检查页面壳、必需文案与资源、各方案样式作用域、CSS 变量、产品 QA、浏览器布局与计算样式工艺规则（嵌套卡片、对比度、字号层级、均质间距、触控热区），并生成带标注截图与无 caption 盲拍图。独立只读评审子 Agent 先基于盲拍图给出结构化结论与 `keep` 约束，必要时修稿一次，保留修改前后的截图；DOM 差异只作诊断。
5. 用户选择方案后，`select` 写入紧凑 handoff；Brainstorm 到此停止扩展页面或流程。
6. 用户可继续修改同一组方案，或选择产品档案声明的后续分支。

预览页右下角可开启点选批注。Agent 修改 fragments、重新组装和验证后，再通过 `scripts/acknowledge-annotations.cjs` 确认本轮实际读取的批注。

## 使用

把整个 `skills/brainstorm/` 目录复制到 Codex skills 目录，然后调用：

```text
$brainstorm 为当前移动端页面探索两种不同的信息层级方案
```

若项目需要自己的档案，使用同级 `setup-profile` Skill 创建或增量维护项目根目录的 `wld-design-profile/`。工作区档案存在但不完整时，预览服务会返回诊断并尽力运行；只有当前任务无法完成时，才显式使用 `--use-bundled-profile`。

## 开发与验证

在本目录运行：

```bash
bun run validate
bun run test
```

- `bun run validate` 检查自包含性、文档路径、模板清单、workflow contracts 和静态资源引用。
- `bun run test` 覆盖档案选择、run 目录、预览、批注、QA、workflow 和会话遥测。

手工编辑模板时，可在仓库根目录运行：

```bash
npm run screens:dev
```

## 更换内置产品档案

维护者需要完整替换内置档案时，按 [references/setup-profile.md](references/setup-profile.md) 执行。产品事实只进入 `profile/`：

1. 重写 `profile/PROFILE.md` 的 frontmatter、模板表、路由、设计语言、产品规则、passes 和分支表。
2. 替换 `profile/screens/` 的生产模板。
3. 替换 `profile/design-system/` 的 token、组件样式和图标。
4. 重写或删除 `profile/quality/` 中不属于新产品的规则、passes 和工具。
5. 运行完整验证，并通过真实预览检查 workflow 截图。

不要为换产品修改 `SKILL.md`、`scripts/`、`assets/` 或 `platforms/`；只有新产品暴露出通用缺陷时，才单独修共享机制。
