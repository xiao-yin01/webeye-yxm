"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Star,
  GitFork,
  Eye,
  AlertCircle,
  Flame,
  Wrench,
  Users,
  FileText,
  Clock,
  ExternalLink,
  ArrowLeft,
  Heart,
  Calendar,
  Scale,
  Lightbulb,
  Brain,
  Info,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import { getOverallHealth, type OverallHealth, type DimensionResult, type Grade } from "@/lib/metrics";
import { scoreRepo, type AiScore } from "@/lib/ai-scorer";

// ── Types ──────────────────────────────────────────────────────────────────

interface AnalyzeResult {
  repo: {
    name: string;
    fullName: string;
    description: string | null;
    url: string;
    stars: number;
    forks: number;
    openIssues: number;
    watchers: number;
    language: string | null;
    license: string | null;
    topics: string[];
    size: number;
    archived: boolean;
    disabled: boolean;
    createdAt: string;
    updatedAt: string;
    pushedAt: string;
    defaultBranch: string;
  };
  languages: Record<string, number>;
  contributors: {
    login: string;
    contributions: number;
    avatarUrl: string;
    url: string;
  }[];
}

// ── GitHub Language Colors ──────────────────────────────────────────────────

const LANG_COLORS: Record<string, string> = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572A5",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Scala: "#c22d40",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Lua: "#000080",
  Haskell: "#5e5086",
  R: "#198CE7",
  Perl: "#0298c3",
  Elixir: "#6e4a7e",
  Clojure: "#db5855",
  CoffeeScript: "#244776",
  Zig: "#ec915c",
  Nim: "#ffc200",
  OCaml: "#3be133",
  Erlang: "#B83998",
};

function langColor(lang: string): string {
  return LANG_COLORS[lang] || "#8b8b8b";
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "k";
  return n.toString();
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function friendlyError(raw: string): string {
  if (raw.includes("请输入有效") || raw.includes("格式")) return raw;
  if (raw.includes("未找到") || raw.includes("not found")) return "未找到该仓库，请检查地址是否正确";
  if (raw.includes("rate") || raw.includes("频繁")) return "请求过于频繁，请稍后再试";
  if (raw.includes("缺少")) return raw;
  return "分析失败，请检查网络或稍后重试";
}

const GRADE_COLORS: Record<Grade, string> = {
  A: "text-emerald-400 bg-emerald-400/10 border-emerald-400/30",
  B: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30",
  C: "text-orange-400 bg-orange-400/10 border-orange-400/30",
  D: "text-red-400 bg-red-400/10 border-red-400/30",
};

const PROGRESS_COLORS: Record<Grade, string> = {
  A: "bg-emerald-500",
  B: "bg-yellow-500",
  C: "bg-orange-500",
  D: "bg-red-500",
};

const DIMENSION_ICONS = {
  communityHeat: Flame,
  maintenance: Wrench,
  engagement: Users,
  documentation: FileText,
  maturity: Clock,
} as const;

const DIMENSION_KEYS = [
  "communityHeat",
  "maintenance",
  "engagement",
  "documentation",
  "maturity",
] as const;

// ── Loading Spinner ────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <Heart className="w-6 h-6 text-emerald-400" />
          <span className="text-xl font-bold tracking-tight">Repo Doctor</span>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-gray-700" />
            <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-emerald-400 animate-spin" />
          </div>
          <p className="text-gray-400 text-sm">正在分析仓库...</p>
        </div>
      </main>
    </div>
  );
}

// ── Skeleton ───────────────────────────────────────────────────────────────

function Skeleton() {
  const pulse = "animate-pulse bg-gray-800 rounded";
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <Heart className="w-6 h-6 text-emerald-400" />
          <span className="text-xl font-bold tracking-tight">Repo Doctor</span>
        </div>
      </header>
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-8 space-y-4">
          <div className={`${pulse} h-8 sm:h-10 w-48 sm:w-64`} />
          <div className={`${pulse} h-5 w-64 sm:w-96`} />
          <div className="flex gap-3">
            <div className={`${pulse} h-6 w-20`} />
            <div className={`${pulse} h-6 w-16`} />
            <div className={`${pulse} h-6 w-28`} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className={`${pulse} h-20`} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`${pulse} h-64 sm:h-80 rounded-2xl`} />
          <div className={`${pulse} h-64 sm:h-80 rounded-2xl`} />
        </div>
        <div className={`${pulse} h-80 sm:h-96 rounded-2xl`} />
        <div className={`${pulse} h-40 sm:h-48 rounded-2xl`} />
      </main>
    </div>
  );
}

// ── Error State ────────────────────────────────────────────────────────────

function ErrorState({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <Heart className="w-6 h-6 text-emerald-400" />
          <span className="text-xl font-bold tracking-tight">Repo Doctor</span>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto" />
          <h2 className="text-2xl font-bold">分析失败</h2>
          <p className="text-gray-400">{friendlyError(message)}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            返回首页
          </Link>
        </div>
      </main>
    </div>
  );
}

// ── Stat Card ──────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col items-center p-3 sm:p-4 rounded-xl bg-gray-800/50 border border-gray-700/50">
      <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 mb-1" />
      <span className="text-xl sm:text-2xl font-bold">{value}</span>
      <span className="text-[10px] sm:text-xs text-gray-500">{label}</span>
    </div>
  );
}

// ── Dimension Row ──────────────────────────────────────────────────────────

function DimensionRow({
  dimKey,
  dim,
}: {
  dimKey: (typeof DIMENSION_KEYS)[number];
  dim: DimensionResult;
}) {
  const Icon = DIMENSION_ICONS[dimKey];
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 shrink-0" />
      <span className="w-16 sm:w-24 text-xs sm:text-sm text-gray-300 shrink-0">{dim.label}</span>
      <div className="flex-1 h-2 sm:h-2.5 bg-gray-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${PROGRESS_COLORS[dim.grade]}`}
          style={{ width: `${dim.score}%` }}
        />
      </div>
      <span className="w-7 sm:w-8 text-right text-xs sm:text-sm font-mono font-bold">
        {dim.score}
      </span>
      <span
        className={`w-7 sm:w-8 text-center text-[10px] sm:text-xs font-bold px-1 sm:px-1.5 py-0.5 rounded border ${GRADE_COLORS[dim.grade]}`}
      >
        {dim.grade}
      </span>
    </div>
  );
}

// ── Report Content ─────────────────────────────────────────────────────────

function ReportContent() {
  const searchParams = useSearchParams();
  const repo = searchParams.get("repo");

  const [data, setData] = useState<AnalyzeResult | null>(null);
  const [health, setHealth] = useState<OverallHealth | null>(null);
  const [aiScore, setAiScore] = useState<AiScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!repo) {
      setError("缺少仓库参数");
      setLoading(false);
      return;
    }

    const url = `https://github.com/${repo}`;

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `请求失败 (${res.status})`);
        }
        return res.json() as Promise<AnalyzeResult>;
      })
      .then((result) => {
        setData(result);
        const h = getOverallHealth({
          stars: result.repo.stars,
          forks: result.repo.forks,
          openIssues: result.repo.openIssues,
          description: result.repo.description,
          license: result.repo.license,
          topics: result.repo.topics,
          createdAt: result.repo.createdAt,
          pushedAt: result.repo.pushedAt,
          contributorsCount: result.contributors.length,
        });
        setHealth(h);
        setAiScore(
          scoreRepo(
            {
              stars: result.repo.stars,
              forks: result.repo.forks,
              openIssues: result.repo.openIssues,
              description: result.repo.description,
              license: result.repo.license,
              topics: result.repo.topics,
              size: result.repo.size,
              archived: result.repo.archived,
              language: result.repo.language,
              languages: result.languages,
              contributorsCount: result.contributors.length,
            },
            h,
          ),
        );
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [repo]);

  if (loading) return <LoadingSpinner />;
  if (error || !data || !health || !aiScore) return <ErrorState message={error || "未知错误"} />;

  // ── Language pie data ──────────────────────────────────────────────────

  const langEntries = Object.entries(data.languages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8);
  const langTotal = langEntries.reduce((s, [, v]) => s + v, 0);
  const langPieData = langEntries.map(([name, value]) => ({
    name,
    value,
    percent: ((value / langTotal) * 100).toFixed(1),
  }));

  // ── Radar data ────────────────────────────────────────────────────────

  const radarData = DIMENSION_KEYS.map((k) => ({
    dimension: health.dimensions[k].label,
    score: health.dimensions[k].score,
    fullMark: 100,
  }));

  // ── Render ────────────────────────────────────────────────────────────

  const { repo: r } = data;
  const now = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <Heart className="w-6 h-6 text-emerald-400" />
          <span className="text-xl font-bold tracking-tight">Repo Doctor</span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
        {/* ── Section 1: Overview ──────────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-8">
          {/* Repo name + external link */}
          <div className="flex items-start gap-2">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">
              {r.fullName}
            </h1>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 sm:mt-2 p-1 rounded-md hover:bg-gray-800 transition-colors text-gray-500 hover:text-blue-400"
              title="在 GitHub 中打开"
            >
              <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
            </a>
          </div>

          {r.description && (
            <p className="mt-3 text-gray-400 text-sm sm:text-base max-w-2xl">{r.description}</p>
          )}

          {/* Meta line */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[11px] sm:text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              分析时间: {now}
            </span>
            <span className="inline-flex items-center gap-1">
              <Info className="w-3 h-3" />
              数据来源: GitHub API
            </span>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-4 text-xs sm:text-sm text-gray-500">
            {r.language && (
              <span className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-gray-800 border border-gray-700">
                <span
                  className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full"
                  style={{ backgroundColor: langColor(r.language) }}
                />
                {r.language}
              </span>
            )}
            {r.license && (
              <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-gray-800 border border-gray-700">
                <Scale className="w-3 h-3" />
                {r.license}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-gray-800 border border-gray-700">
              <Calendar className="w-3 h-3" />
              {formatDate(r.createdAt)}
            </span>
            {r.archived && (
              <span className="px-2 sm:px-2.5 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400">
                已归档
              </span>
            )}
            {r.topics.map((t) => (
              <span
                key={t}
                className="px-2 sm:px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400"
              >
                {t}
              </span>
            ))}
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6 sm:mt-8">
            <StatCard icon={Star} label="Stars" value={formatNum(r.stars)} />
            <StatCard icon={GitFork} label="Forks" value={formatNum(r.forks)} />
            <StatCard icon={Eye} label="Watchers" value={formatNum(r.watchers)} />
            <StatCard icon={AlertCircle} label="Open Issues" value={formatNum(r.openIssues)} />
          </div>
        </section>

        {/* ── Section 2: Charts ────────────────────────────────────────── */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Language Pie */}
          <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold mb-4">语言分布</h2>
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={langPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                  >
                    {langPieData.map((entry) => (
                      <Cell key={entry.name} fill={langColor(entry.name)} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: 8,
                      color: "#e5e7eb",
                      fontSize: 12,
                    }}
                    formatter={(value, name, props) => [
                      `${(props.payload as { percent: string }).percent}%`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-x-3 sm:gap-x-4 gap-y-1 mt-2 text-[10px] sm:text-xs text-gray-400">
              {langPieData.map((e) => (
                <span key={e.name} className="inline-flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: langColor(e.name) }}
                  />
                  {e.name}
                </span>
              ))}
            </div>
          </div>

          {/* Health Radar */}
          <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold mb-4">健康度雷达</h2>
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="#374151" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fill: "#9ca3af", fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={{ fill: "#6b7280", fontSize: 9 }}
                  />
                  <Radar
                    dataKey="score"
                    stroke="#8b5cf6"
                    fill="url(#radarGradient)"
                    fillOpacity={0.4}
                  />
                  <defs>
                    <linearGradient id="radarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{
                      background: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: 8,
                      color: "#e5e7eb",
                      fontSize: 12,
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* ── Section 3: Health Details ────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-8">
          <h2 className="text-base sm:text-lg font-semibold mb-5 sm:mb-6">健康度详情</h2>
          <div className="space-y-4 sm:space-y-5">
            {DIMENSION_KEYS.map((k) => (
              <DimensionRow key={k} dimKey={k} dim={health.dimensions[k]} />
            ))}
          </div>

          {/* Overall score */}
          <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-gray-400 text-sm">综合评分</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
                  {health.score}
                </span>
                <span
                  className={`text-base sm:text-lg font-bold px-2 py-0.5 rounded border ${GRADE_COLORS[health.grade]}`}
                >
                  {health.grade}
                </span>
              </div>
            </div>
            <p className="text-gray-300 text-base sm:text-lg text-center sm:text-right">{health.summary}</p>
          </div>
        </section>

        {/* ── Section 4: Contributors ──────────────────────────────────── */}
        {data.contributors.length > 0 && (
          <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-8">
            <h2 className="text-base sm:text-lg font-semibold mb-5 sm:mb-6">
              贡献者 Top {data.contributors.length}
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 sm:gap-4">
              {data.contributors.map((c) => (
                <a
                  key={c.login}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center p-2 sm:p-3 rounded-xl hover:bg-gray-800 transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.avatarUrl}
                    alt={c.login}
                    width={48}
                    height={48}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border border-gray-700"
                  />
                  <span className="mt-2 text-xs sm:text-sm font-medium truncate max-w-full">
                    {c.login}
                  </span>
                  <span className="text-[10px] sm:text-xs text-gray-500">
                    {formatNum(c.contributions)} commits
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ── Section 5: AI Scoring ───────────────────────────────────── */}
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-8">
          <div className="flex items-center gap-2 mb-5 sm:mb-6">
            <Brain className="w-5 h-5 text-purple-400" />
            <h2 className="text-base sm:text-lg font-semibold">AI 评分</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] sm:grid-cols-[240px_1fr] gap-6 sm:gap-8">
            {/* Left: big score */}
            <div className="flex flex-col items-center justify-center text-center">
              <span className="text-6xl sm:text-7xl font-bold bg-gradient-to-br from-blue-500 to-purple-500 bg-clip-text text-transparent">
                {aiScore.totalScore}
              </span>
              <span className="mt-2 text-xs sm:text-sm text-gray-400">综合评分</span>
              <span
                className={`mt-2 text-sm sm:text-base font-semibold px-3 py-1 rounded-full border ${
                  aiScore.level === "优秀"
                    ? "text-emerald-400 bg-emerald-400/10 border-emerald-400/30"
                    : aiScore.level === "良好"
                      ? "text-yellow-400 bg-yellow-400/10 border-yellow-400/30"
                      : aiScore.level === "一般"
                        ? "text-orange-400 bg-orange-400/10 border-orange-400/30"
                        : "text-red-400 bg-red-400/10 border-red-400/30"
                }`}
              >
                {aiScore.level}
              </span>
              <p className="mt-4 text-xs sm:text-sm text-gray-400 max-w-[200px]">
                {aiScore.summary}
              </p>
            </div>

            {/* Right: dimension bars */}
            <div className="space-y-3 sm:space-y-4">
              {aiScore.dimensions.map((d) => {
                const barColor =
                  d.score >= 80
                    ? "bg-emerald-500"
                    : d.score >= 60
                      ? "bg-yellow-500"
                      : d.score >= 40
                        ? "bg-orange-500"
                        : "bg-red-500";
                return (
                  <div key={d.name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs sm:text-sm text-gray-300">{d.name}</span>
                      <span className="text-xs sm:text-sm font-mono font-bold text-gray-400">
                        {d.score}
                      </span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                        style={{ width: `${d.score}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] sm:text-xs text-gray-500">{d.comment}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Suggestions */}
          {aiScore.suggestions.length > 0 && (
            <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-gray-800">
              <h3 className="text-xs sm:text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-yellow-400" />
                改进建议
              </h3>
              <ul className="space-y-2">
                {aiScore.suggestions.map((s, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs sm:text-sm text-gray-400"
                  >
                    <span className="mt-0.5 w-5 h-5 shrink-0 rounded-full bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 flex items-center justify-center text-[10px] sm:text-xs font-bold">
                      {i + 1}
                    </span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ── Section 6: Back ──────────────────────────────────────────── */}
        <div className="flex justify-center pb-6 sm:pb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            返回首页
          </Link>
        </div>
      </main>
    </div>
  );
}

// ── Page Export ────────────────────────────────────────────────────────────

export default function ReportPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <ReportContent />
    </Suspense>
  );
}
