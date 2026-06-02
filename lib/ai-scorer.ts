import type { OverallHealth } from "./metrics";

// ── Types ──────────────────────────────────────────────────────────────────

export type Level = "优秀" | "良好" | "一般" | "较差";

export interface AiDimension {
  name: string;
  score: number;
  comment: string;
}

export interface AiScore {
  totalScore: number;
  level: Level;
  summary: string;
  dimensions: AiDimension[];
  suggestions: string[];
}

export interface RepoDataForAi {
  stars: number;
  forks: number;
  openIssues: number;
  description: string | null;
  license: string | null;
  topics: string[];
  size: number;
  archived: boolean;
  language: string | null;
  languages: Record<string, number>;
  contributorsCount: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function clamp(n: number, min = 0, max = 100): number {
  return Math.round(Math.min(max, Math.max(min, n)));
}

function levelOf(score: number): Level {
  if (score >= 80) return "优秀";
  if (score >= 60) return "良好";
  if (score >= 40) return "一般";
  return "较差";
}

function logScore(value: number, max: number): number {
  if (value <= 0) return 0;
  return clamp((Math.log10(value + 1) / Math.log10(max + 1)) * 100);
}

function commentFor(name: string, score: number): string {
  const tables: Record<string, { threshold: number; text: string }[]> = {
    代码质量: [
      { threshold: 80, text: "代码库规模大且语言多样，工程化程度高" },
      { threshold: 60, text: "项目有一定规模，技术栈较为合理" },
      { threshold: 40, text: "项目规模偏小，技术栈单一" },
      { threshold: 0, text: "项目体量很小，尚处于早期阶段" },
    ],
    社区活跃: [
      { threshold: 80, text: "社区参与度极高，多人协作开发" },
      { threshold: 60, text: "社区有一定活跃度，贡献者数量可观" },
      { threshold: 40, text: "社区活跃度一般，参与者较少" },
      { threshold: 0, text: "社区几乎无参与，单人维护项目" },
    ],
    维护状态: [
      { threshold: 80, text: "维护非常积极，持续有更新推送" },
      { threshold: 60, text: "维护状态良好，定期有更新" },
      { threshold: 40, text: "维护频率偏低，更新间隔较长" },
      { threshold: 0, text: "长期未更新，可能已停止维护" },
    ],
    文档完善: [
      { threshold: 80, text: "文档信息齐全，License 与描述完善" },
      { threshold: 60, text: "文档较完整，关键信息基本具备" },
      { threshold: 40, text: "文档不够完善，缺少部分关键信息" },
      { threshold: 0, text: "文档严重缺失，使用门槛较高" },
    ],
    生态影响: [
      { threshold: 80, text: "生态影响力极大，被广泛引用和关注" },
      { threshold: 60, text: "有较好的生态影响力，社区认可度较高" },
      { threshold: 40, text: "影响力有限，受众面较窄" },
      { threshold: 0, text: "影响力很小，尚未形成社区效应" },
    ],
  };

  const entries = tables[name] || tables["代码质量"];
  for (const entry of entries) {
    if (score >= entry.threshold) return entry.text;
  }
  return entries[entries.length - 1].text;
}

// ── Scoring Logic ──────────────────────────────────────────────────────────

/**
 * Pure rule-based scorer. Replace the body of this function with an LLM call
 * to upgrade to AI-powered scoring — the interface stays the same.
 */
export function scoreRepo(
  repo: RepoDataForAi,
  metrics: OverallHealth,
): AiScore {
  // 1. 代码质量：语言多样性 + 项目规模
  const langCount = Object.keys(repo.languages).length;
  const langDiversity = clamp(langCount * 12); // 8 languages → 96
  const sizeScore = logScore(repo.size, 500_000); // 500MB → ~100
  const codeQuality = clamp(langDiversity * 0.4 + sizeScore * 0.6);

  // 2. 社区活跃：基于 metrics.engagement + contributors
  const communityActive = metrics.dimensions.engagement.score;

  // 3. 维护状态：直接复用 metrics.maintenance
  const maintenance = metrics.dimensions.maintenance.score;

  // 4. 文档完善：直接复用 metrics.documentation
  const documentation = metrics.dimensions.documentation.score;

  // 5. 生态影响：stars + forks 对数评分
  const starScore = logScore(repo.stars, 100_000);
  const forkScore = logScore(repo.forks, 50_000);
  const ecosystem = clamp(starScore * 0.6 + forkScore * 0.4);

  // 加权综合分
  const weights = {
    codeQuality: 0.2,
    communityActive: 0.25,
    maintenance: 0.25,
    documentation: 0.1,
    ecosystem: 0.2,
  };

  const totalScore = clamp(
    codeQuality * weights.codeQuality +
      communityActive * weights.communityActive +
      maintenance * weights.maintenance +
      documentation * weights.documentation +
      ecosystem * weights.ecosystem,
  );

  const dimensions: AiDimension[] = [
    { name: "代码质量", score: codeQuality, comment: commentFor("代码质量", codeQuality) },
    { name: "社区活跃", score: communityActive, comment: commentFor("社区活跃", communityActive) },
    { name: "维护状态", score: maintenance, comment: commentFor("维护状态", maintenance) },
    { name: "文档完善", score: documentation, comment: commentFor("文档完善", documentation) },
    { name: "生态影响", score: ecosystem, comment: commentFor("生态影响", ecosystem) },
  ];

  return {
    totalScore,
    level: levelOf(totalScore),
    summary: buildSummary(totalScore, dimensions, repo),
    dimensions,
    suggestions: buildSuggestions(dimensions, repo),
  };
}

// ── Summary & Suggestions ──────────────────────────────────────────────────

function buildSummary(
  totalScore: number,
  dims: AiDimension[],
  repo: RepoDataForAi,
): string {
  const stars = repo.stars;

  if (totalScore >= 80) {
    return `这是一个成熟且高度活跃的开源项目，社区认可度极高${stars > 10000 ? "，拥有数万 Star" : ""}`;
  }
  if (totalScore >= 60) {
    return "该项目整体表现良好，具备一定的社区基础和维护投入";
  }
  if (totalScore >= 40) {
    return "该项目处于中等水平，部分维度仍有提升空间";
  }
  return "该项目整体健康度偏低，建议关注维护和社区建设";
}

function buildSuggestions(dims: AiDimension[], repo: RepoDataForAi): string[] {
  const suggestions: string[] = [];
  const sorted = [...dims].sort((a, b) => a.score - b.score);
  const weakest = sorted[0];
  const second = sorted[1];

  const ideaMap: Record<string, (r: RepoDataForAi) => string> = {
    文档完善: () => "补充项目描述、添加 License 声明、设置 topics 标签以提高可发现性",
    维护状态: () => "定期推送更新、及时处理 Issue 和 PR，保持项目活跃度",
    社区活跃: () => "积极回应社区 Issue，鼓励外部贡献，建立 Contributing 指南",
    代码质量: () => "引入 CI/CD 流程、增加测试覆盖率、完善代码规范",
    生态影响: () => "撰写技术博客、参加社区分享、在 Awesome 列表中推广项目",
  };

  if (weakest.score < 60) {
    suggestions.push(ideaMap[weakest.name]?.(repo) ?? "关注该维度的改善");
  }
  if (second.score < 60) {
    suggestions.push(ideaMap[second.name]?.(repo) ?? "关注该维度的改善");
  }

  // 通用建议
  if (repo.archived) {
    suggestions.unshift("项目已归档，建议明确标注维护状态或推荐替代方案");
  }
  if (!repo.license) {
    suggestions.push("添加开源 License 以降低使用门槛，提升企业采用意愿");
  }

  // 保证至少 2 条
  if (suggestions.length < 2) {
    suggestions.push("持续完善 README 和文档，提升项目专业度");
  }

  return suggestions.slice(0, 3);
}
