# Repo Doctor

> 一个 GitHub 仓库健康体检工具 —— 输入任意公开仓库 URL，一键生成可视化体检报告。

## 功能特性

- 🔍 **仓库概览** — Star、Fork、Watchers、Issues 等核心指标一目了然
- 📊 **语言分布** — 饼图展示项目语言构成，支持 GitHub 官方配色
- 🎯 **健康度雷达** — 五维度雷达图：社区热度、维护活跃度、社区参与度、文档完善度、成熟度
- 📈 **量化评分** — 每个维度 0-100 分，A/B/C/D 四档评级，进度条可视化
- 🤖 **AI 评分** — 基于规则引擎的智能评分，给出综合分数、等级、评语和改进建议
- 👥 **贡献者 Top 10** — 展示核心贡献者头像、用户名和提交数
- ⚡ **快速体验** — 首页提供 facebook/react、vuejs/core、vercel/next.js 一键体验
- 📱 **移动端适配** — 375px 起完美适配，深色主题

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 14 (App Router) |
| 语言 | TypeScript |
| 样式 | Tailwind CSS |
| 图表 | Recharts |
| 图标 | Lucide React |
| 数据 | GitHub REST API |

## 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/your-username/repo-doctor.git
cd repo-doctor

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)

## 项目结构

```
repo-doctor/
├── app/
│   ├── api/
│   │   └── analyze/
│   │       └── route.ts          # API Route：调用 GitHub API 获取仓库数据
│   ├── report/
│   │   └── page.tsx              # 结果展示页：图表 + 评分 + 贡献者
│   ├── layout.tsx                # 根布局：深色主题、全局字体
│   ├── page.tsx                  # 首页：输入框 + 快捷按钮 + 功能介绍
│   └── globals.css               # Tailwind 全局样式
├── lib/
│   ├── metrics.ts                # 健康度评分系统（五维度 + 加权综合分）
│   └── ai-scorer.ts             # AI 评分引擎（规则驱动，可替换为 LLM）
├── tailwind.config.ts            # Tailwind 配置（darkMode: "class"）
├── tsconfig.json                 # TypeScript 配置
└── package.json
```

## API 说明

### `POST /api/analyze`

分析指定 GitHub 仓库。

**请求体：**

```json
{
  "url": "https://github.com/facebook/react"
}
```

**成功响应 (200)：**

```json
{
  "repo": {
    "name": "react",
    "fullName": "facebook/react",
    "description": "The library for web and native user interfaces.",
    "url": "https://github.com/facebook/react",
    "stars": 245371,
    "forks": 51155,
    "openIssues": 1306,
    "watchers": 245371,
    "language": "JavaScript",
    "license": "MIT",
    "topics": ["declarative", "frontend", "javascript", "library", "react", "ui"],
    "createdAt": "2013-05-24T16:15:54Z",
    "pushedAt": "2026-06-01T18:03:17Z"
  },
  "languages": {
    "JavaScript": 5419066,
    "TypeScript": 2307149,
    "HTML": 116065
  },
  "contributors": [
    {
      "login": "sebmarkbage",
      "contributions": 1939,
      "avatarUrl": "https://avatars.githubusercontent.com/u/63648?v=4",
      "url": "https://github.com/sebmarkbage"
    }
  ]
}
```

**错误响应：**

| 状态码 | 含义 | 示例消息 |
|--------|------|----------|
| 400 | URL 格式错误 | 请输入有效的 GitHub 仓库地址 |
| 404 | 仓库不存在 | 未找到该仓库，请检查地址是否正确 |
| 429 | 请求频率限制 | 请求过于频繁，请稍后再试 |
| 502 | GitHub API 异常 | 获取仓库数据失败，请稍后重试 |

**支持的 URL 格式：**

- `https://github.com/owner/repo`
- `https://www.github.com/owner/repo`
- `https://github.com/owner/repo/`
- `https://github.com/owner/repo.git`

## License

MIT
