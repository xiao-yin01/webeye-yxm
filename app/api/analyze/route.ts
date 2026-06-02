import { NextRequest, NextResponse } from "next/server";

// ── Types ──────────────────────────────────────────────────────────────────

interface GitHubRepo {
  name: string;
  full_name: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  watchers_count: number;
  language: string | null;
  license: { spdx_id: string; name: string } | null;
  topics: string[];
  created_at: string;
  updated_at: string;
  pushed_at: string;
  default_branch: string;
  archived: boolean;
  disabled: boolean;
  size: number;
  html_url: string;
}

interface GitHubContributor {
  login: string;
  contributions: number;
  avatar_url: string;
  html_url: string;
}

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

// ── Helpers ────────────────────────────────────────────────────────────────

function parseGitHubUrl(raw: string): { owner: string; repo: string } | null {
  try {
    const url = new URL(raw.trim());
    // normalise host: strip www., accept github.com only
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "github.com") return null;

    // /owner/repo  — drop empty segments, trailing .git, trailing slash
    const parts = url.pathname
      .replace(/\.git\/?$/, "")
      .split("/")
      .filter(Boolean);

    if (parts.length < 2) return null;

    const [owner, repo] = parts;
    if (!owner || !repo) return null;

    return { owner, repo };
  } catch {
    return null;
  }
}

// ── Route handler ──────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json(
      { error: "请输入有效的 GitHub 仓库地址" },
      { status: 400 },
    );
  }

  const parsed = parseGitHubUrl(body.url);
  if (!parsed) {
    return NextResponse.json(
      {
        error:
          "请输入有效的 GitHub 仓库地址，格式如 https://github.com/owner/repo",
      },
      { status: 400 },
    );
  }

  const { owner, repo } = parsed;
  const ghBase = `https://api.github.com/repos/${owner}/${repo}`;
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(process.env.GITHUB_TOKEN
      ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
      : {}),
  };

  // Fire all three requests in parallel
  const [repoRes, langRes, contribRes] = await Promise.all([
    fetch(ghBase, { headers }),
    fetch(`${ghBase}/languages`, { headers }),
    fetch(`${ghBase}/contributors?per_page=10`, { headers }),
  ]);

  // ── Handle GitHub errors ───────────────────────────────────────────────

  if (repoRes.status === 404 || langRes.status === 404 || contribRes.status === 404) {
    return NextResponse.json(
      { error: "未找到该仓库，请检查地址是否正确" },
      { status: 404 },
    );
  }

  if (repoRes.status === 403 || langRes.status === 403 || contribRes.status === 403) {
    return NextResponse.json(
      { error: "请求过于频繁，请稍后再试" },
      { status: 429 },
    );
  }

  if (!repoRes.ok || !langRes.ok) {
    return NextResponse.json(
      { error: "获取仓库数据失败，请稍后重试" },
      { status: 502 },
    );
  }

  const repoData: GitHubRepo = await repoRes.json();
  const languages: Record<string, number> = await langRes.json();

  // contributors endpoint may return 204 or [] for repos with no contributors
  let contributors: GitHubContributor[] = [];
  if (contribRes.ok) {
    const raw = await contribRes.json();
    if (Array.isArray(raw)) contributors = raw;
  }

  // ── Build response ─────────────────────────────────────────────────────

  const result: AnalyzeResult = {
    repo: {
      name: repoData.name,
      fullName: repoData.full_name,
      description: repoData.description,
      url: repoData.html_url,
      stars: repoData.stargazers_count,
      forks: repoData.forks_count,
      openIssues: repoData.open_issues_count,
      watchers: repoData.watchers_count,
      language: repoData.language,
      license: repoData.license?.spdx_id ?? null,
      topics: repoData.topics,
      size: repoData.size,
      archived: repoData.archived,
      disabled: repoData.disabled,
      createdAt: repoData.created_at,
      updatedAt: repoData.updated_at,
      pushedAt: repoData.pushed_at,
      defaultBranch: repoData.default_branch,
    },
    languages,
    contributors: contributors.map((c) => ({
      login: c.login,
      contributions: c.contributions,
      avatarUrl: c.avatar_url,
      url: c.html_url,
    })),
  };

  return NextResponse.json(result);
}
