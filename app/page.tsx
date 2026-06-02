"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  GitFork,
  Star,
  Bug,
  Shield,
  Clock,
  Search,
  ArrowRight,
  Heart,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: Star,
    title: "Star & Fork 分析",
    desc: "统计 Star/Fork 数量及增长趋势",
  },
  {
    icon: Bug,
    title: "Issue 健康度",
    desc: "分析 Open/Close 比例与响应速度",
  },
  {
    icon: Shield,
    title: "安全指标",
    desc: "检查依赖漏洞与安全策略配置",
  },
  {
    icon: Clock,
    title: "活跃度评估",
    desc: "提交频率、PR 合并速度与维护状态",
  },
  {
    icon: Activity,
    title: "代码质量",
    desc: "CI/CD 配置、测试覆盖率与文档完整度",
  },
  {
    icon: GitFork,
    title: "社区健康",
    desc: "贡献者分布、Issue 响应与社区活跃度",
  },
];

const shortcuts = [
  { label: "facebook/react", icon: "⚛️" },
  { label: "vuejs/core", icon: "💚" },
  { label: "vercel/next.js", icon: "▲" },
];

function parseRepoFromUrl(input: string): string | null {
  const trimmed = input.trim();
  // Already owner/repo format
  if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  // Full GitHub URL
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "github.com") return null;
    const parts = url.pathname.replace(/\.git\/?$/, "").split("/").filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
  } catch {
    // not a URL
  }
  return null;
}

export default function Home() {
  const [url, setUrl] = useState("");
  const router = useRouter();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    navigateTo(url);
  }

  function navigateTo(input: string) {
    const repo = parseRepoFromUrl(input);
    if (repo) router.push(`/report?repo=${repo}`);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <Heart className="w-6 h-6 text-emerald-400" />
          <span className="text-xl font-bold tracking-tight">Repo Doctor</span>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center mt-16 sm:mt-20 mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-sm mb-6">
            <Activity className="w-4 h-4" />
            GitHub 仓库体检工具
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-6 bg-gradient-to-b from-white to-gray-400 bg-clip-text text-transparent">
            给你的仓库做个<br className="hidden sm:block" />全面体检
          </h1>
          <p className="text-gray-400 text-base sm:text-lg mb-8 sm:mb-10 max-w-xl mx-auto">
            输入任意公开 GitHub 仓库 URL，一键分析 Star 趋势、Issue
            健康度、代码质量、安全指标等关键维度，生成可视化体检报告。
          </p>

          {/* Input form */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto"
          >
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="text"
                placeholder="https://github.com/owner/repo 或 owner/repo"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-gray-900 border border-gray-700 text-gray-100 placeholder:text-gray-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition-all"
              />
            </div>
            <button
              type="submit"
              className="px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex items-center justify-center gap-2 transition-colors"
            >
              开始体检
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Shortcuts */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
            <Zap className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-xs text-gray-500 mr-1">快速体验：</span>
            {shortcuts.map((s) => (
              <button
                key={s.label}
                onClick={() => navigateTo(s.label)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800/80 border border-gray-700 hover:border-gray-600 hover:bg-gray-700 text-sm text-gray-300 transition-colors"
              >
                <span className="text-xs">{s.icon}</span>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Features */}
        <div className="max-w-6xl mx-auto w-full pb-20 sm:pb-24">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="p-5 rounded-xl border border-gray-800 bg-gray-900/50 hover:border-gray-700 transition-colors"
              >
                <f.icon className="w-8 h-8 text-emerald-400 mb-3" />
                <h3 className="font-semibold mb-1">{f.title}</h3>
                <p className="text-sm text-gray-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-6 text-center text-sm text-gray-500 px-4">
        Repo Doctor &mdash; GitHub 仓库健康体检
      </footer>
    </div>
  );
}
