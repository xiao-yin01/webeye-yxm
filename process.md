# Repo Doctor — Vibe Coding 过程记录

> 使用 Claude Code 全程辅助开发，从零到一构建 GitHub 仓库体检工具。

## 工具

- **AI 助手**：Claude Code（Claude Sonnet）
- **开发环境**：Windows 11 + VS Code + Node.js + npm
- **版本控制**：Git

## 开发步骤

### Step 1：项目初始化

**提示词：**

> 用 create-next-app 创建 Next.js 14 项目（App Router, TypeScript, Tailwind CSS, 不用 src 目录），安装 recharts 和 lucide-react，修改首页为深色主题，运行 dev 确认不报错。

**执行：**

```bash
npx create-next-app@14 . --typescript --tailwind --app --no-src-dir --eslint --import-alias "@/*" --use-npm
npm install recharts lucide-react
```

**遇到问题：** `.claude` 目录与 `create-next-app` 冲突，需要先临时移走再创建。

**解决：** `mv .claude /tmp` → 创建项目 → `mv /tmp/.claude .`

---

### Step 2：API Route — 仓库数据获取

**提示词：**

> 创建 app/api/analyze/route.ts，接收 POST，解析 GitHub URL，调用 GitHub REST API 获取仓库信息、语言分布、贡献者，整合返回。错误处理：400/404/429。写完后用 curl 测试 facebook/react。

**执行：**

- 创建 `app/api/analyze/route.ts`
- `parseGitHubUrl` 处理各种 URL 变体（www、末尾斜杠、.git 后缀）
- 三个 GitHub API 并行调用：`/repos`、`/languages`、`/contributors`
- 完整 TypeScript 类型定义

**验证：** `curl` 测试 facebook/react，返回 245k stars、6 种语言、10 位贡献者。

---

### Step 3：健康度评分系统

**提示词：**

> 创建 lib/metrics.ts，实现五维度评分：社区热度（对数映射）、维护活跃度（pushed_at 时间差）、社区参与度（contributors + open_issues）、文档完善度（checklist）、成熟度（创建年数）。每维度返回 score/grade/label/description，加权平均返回综合分。

**执行：**

- 纯函数实现，无外部依赖
- 社区热度用 `log10` 平滑映射，避免线性分布极端值
- 等级：A≥80、B≥60、C≥40、D<40
- 加权：communityHeat 0.25、maintenance 0.25、engagement 0.2、documentation 0.15、maturity 0.15

**验证：** facebook/react 综合 87 分（A），各维度评分合理。

---

### Step 4：结果展示页

**提示词：**

> 创建 app/report/page.tsx，路由 /report?repo=owner/repo，调用 API 获取数据，用 metrics 计算健康度。页面五部分：概览卡片、图表区（饼图+雷达图）、健康度详情、贡献者 Top 10、返回按钮。加载时骨架屏，错误时友好提示。

**执行：**

- Recharts PieChart（语言分布，GitHub 官方配色）
- Recharts RadarChart（五维度健康度雷达）
- 进度条 + 等级标签（A绿/B黄/C橙/D红）
- 贡献者网格（头像 + 用户名 + commits）

**遇到问题：** 页面崩溃，`useSearchParams()` 在 Next.js 14 中必须包裹在 `<Suspense>` 边界内。

**解决：** 拆分为 `ReportContent` + `ReportPage`（包裹 Suspense），骨架屏作为 fallback。

---

### Step 5：AI 评分引擎

**提示词：**

> 创建 lib/ai-scorer.ts，纯规则实现但设计成可替换。五维度：代码质量（语言多样性+规模）、社区活跃、维护状态、文档完善、生态影响（stars+forks 对数）。返回总分、等级、总结、评语、改进建议。在 report 页面底部新增 AI 评分区块。

**执行：**

- `scoreRepo(repoData, metrics)` 接口设计，后续替换为 LLM 调用即可
- 根据最弱维度生成 2-3 条改进建议
- 特殊情况：已归档、无 License 触发额外建议
- 页面左侧大数字+等级，右侧五维度进度条+评语，底部灯泡图标建议列表

**验证：** facebook/react 综合 84 分（优秀），建议"持续完善 README 和文档"。

---

### Step 6：交互打磨

**提示词：**

> 1. 首页输入框支持回车提交
> 2. 三个快捷按钮跳转 /report
> 3. 结果页显示分析时间和数据来源
> 4. API 报错友好中文提示
> 5. 加载时旋转圆环动画
> 6. 375px 手机适配
> 7. 仓库名旁 GitHub 链接图标

**执行：**

- 首页：`<form onSubmit>` 替代裸按钮，支持 `owner/repo` 格式输入
- 快捷按钮：`facebook/react`、`vuejs/core`、`vercel/next.js`
- API：所有错误消息改为中文友好提示
- 加载态：`border-t-emerald-400 animate-spin` 旋转圆环 + "正在分析仓库..."
- 响应式：`px-4 sm:px-6`、`text-4xl sm:text-5xl md:text-6xl` 全面适配
- GitHub 链接：标题旁独立 ExternalLink 小图标，hover 变蓝

---

### Step 7：文档生成

**提示词：**

> 生成 README.md（中文，功能列表、技术栈、快速开始、项目结构、API 说明、MIT License）和 process.md（Vibe Coding 过程记录）。

## 遇到的问题与解决方案

| 问题 | 原因 | 解决方案 |
|------|------|----------|
| create-next-app 目录冲突 | `.claude` 目录已存在 | 临时移走再创建 |
| 结果页客户端崩溃 | `useSearchParams()` 需要 Suspense 边界 | 拆分组件，外层包裹 `<Suspense>` |
| 端口占用 | 多次启动 dev server 残留进程 | `lsof -ti :PORT` 查找并 kill |
| Recharts Tooltip 类型错误 | TypeScript 泛型推断不匹配 | 移除显式类型标注，用 `as` 断言 |

## 总结与收获

1. **Vibe Coding 有效**：通过自然语言描述需求，AI 能快速生成高质量代码骨架，开发者聚焦于业务逻辑和体验打磨。

2. **迭代式开发**：从空项目到完整应用，每步只做一件事（初始化 → API → 评分 → 页面 → 打磨），降低复杂度。

3. **AI 是搭档不是替代**：AI 生成的代码需要开发者验证（类型检查、实际运行、边界测试），特别是框架特定行为（如 Next.js 的 Suspense 要求）。

4. **快速原型能力**：从零到完整可运行的体检工具，总计约 7 轮对话，每轮聚焦明确，开发效率远超传统方式。

5. **设计可扩展性**：`ai-scorer.ts` 的 `scoreRepo` 接口保持不变，后续替换为 LLM 调用即可升级为真正的 AI 评分，体现了良好的架构设计。
