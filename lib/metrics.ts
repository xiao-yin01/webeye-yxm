// ── Types ──────────────────────────────────────────────────────────────────

export type Grade = "A" | "B" | "C" | "D";

export interface DimensionResult {
  score: number;
  grade: Grade;
  label: string;
  description: string;
}

export interface OverallHealth {
  score: number;
  grade: Grade;
  summary: string;
  dimensions: {
    communityHeat: DimensionResult;
    maintenance: DimensionResult;
    engagement: DimensionResult;
    documentation: DimensionResult;
    maturity: DimensionResult;
  };
}

export interface RepoInput {
  stars: number;
  forks: number;
  openIssues: number;
  description: string | null;
  license: string | null;
  topics: string[];
  createdAt: string;
  pushedAt: string;
  homepage?: string;
  contributorsCount: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function grade(score: number): Grade {
  if (score >= 80) return "A";
  if (score >= 60) return "B";
  if (score >= 40) return "C";
  return "D";
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.round(Math.min(max, Math.max(min, n)));
}

function daysSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24);
}

function yearsSince(iso: string): number {
  return daysSince(iso) / 365.25;
}

// ── 1. Community Heat ──────────────────────────────────────────────────────

export function scoreCommunityHeat(stars: number, forks: number): DimensionResult {
  const total = stars + forks;

  // < 100 → 20, 100-1k → 40, 1k-10k → 60, 10k-100k → 80, > 100k → 100
  // Use log10 for smooth interpolation:
  //   log10(1)     = 0   → 20  (baseline)
  //   log10(100)   = 2   → 40
  //   log10(1k)    = 3   → 60
  //   log10(10k)   = 4   → 80
  //   log10(100k)  = 5   → 100
  let score: number;
  if (total < 1) {
    score = 20;
  } else {
    score = 20 + 20 * Math.log10(total); // log10(1)=0 → 20, log10(10)=1 → 40, ...
    score = clamp(score);
  }

  let description: string;
  if (total >= 100_000) description = "现象级项目，社区影响力极大";
  else if (total >= 10_000) description = "高热度项目，广泛使用";
  else if (total >= 1_000) description = "中等热度，有一定社区基础";
  else if (total >= 100) description = "小众项目，社区关注度有限";
  else description = "新项目或关注度很低";

  return { score, grade: grade(score), label: "社区热度", description };
}

// ── 2. Maintenance ─────────────────────────────────────────────────────────

export function scoreMaintenance(pushedAt: string): DimensionResult {
  const days = daysSince(pushedAt);

  let score: number;
  if (days <= 7) score = 100;
  else if (days <= 30) score = 75;
  else if (days <= 90) score = 50;
  else if (days <= 365) score = 25;
  else score = 10;

  let description: string;
  if (days <= 7) description = "非常活跃，本周内有更新";
  else if (days <= 30) description = "维护良好，近月内有更新";
  else if (days <= 90) description = "更新较慢，但仍在维护";
  else if (days <= 365) description = "维护频率较低，可能处于停滞";
  else description = "长期无更新，可能已弃用";

  return { score, grade: grade(score), label: "维护活跃度", description };
}

// ── 3. Engagement ──────────────────────────────────────────────────────────

export function scoreEngagement(
  contributorsCount: number,
  openIssues: number,
): DimensionResult {
  // Contributors base score
  let base: number;
  if (contributorsCount === 0) base = 10;
  else if (contributorsCount <= 5) base = 30;
  else if (contributorsCount <= 20) base = 50;
  else if (contributorsCount <= 100) base = 70;
  else base = 90;

  // Open issues bonus: log-scaled, capped at 10
  const issueBonus = openIssues > 0 ? clamp(10 * Math.log10(openIssues), 0, 10) : 0;

  const score = clamp(base + issueBonus);

  let description: string;
  if (contributorsCount >= 100) description = "大型开源社区，多人协作";
  else if (contributorsCount >= 20) description = "活跃的贡献者群体";
  else if (contributorsCount >= 5) description = "小团队协作开发";
  else if (contributorsCount >= 1) description = "个人或极少人维护";
  else description = "无外部贡献者";

  return { score, grade: grade(score), label: "社区参与度", description };
}

// ── 4. Documentation ───────────────────────────────────────────────────────

export function scoreDocumentation(input: {
  description: string | null;
  homepage?: string;
  license: string | null;
  topics: string[];
}): DimensionResult {
  let score = 0;

  if (input.description) {
    score += 20;
  }
  if (input.homepage) {
    score += 20;
  }
  if (input.license) {
    score += 30;
  }
  if (input.topics.length > 0) {
    score += 15;
  }
  if (input.description && input.description.length > 50) {
    score += 15;
  }

  score = clamp(score);

  let description: string;
  if (score >= 80) description = "文档完善，信息齐全";
  else if (score >= 60) description = "文档较完整，仍有提升空间";
  else if (score >= 40) description = "文档一般，缺少部分关键信息";
  else description = "文档严重不足";

  return { score, grade: grade(score), label: "文档完善度", description };
}

// ── 5. Maturity ────────────────────────────────────────────────────────────

export function scoreMaturity(createdAt: string): DimensionResult {
  const years = yearsSince(createdAt);

  let score: number;
  if (years < 1) score = 20;
  else if (years < 3) score = 40;
  else if (years < 5) score = 60;
  else if (years < 10) score = 80;
  else score = 100;

  let description: string;
  if (years < 1) description = "新项目，尚在早期阶段";
  else if (years < 3) description = "成长期项目，逐步稳定";
  else if (years < 5) description = "成熟项目，有较好的沉淀";
  else if (years < 10) description = "老牌项目，久经考验";
  else description = "历史悠久的旗舰项目";

  return { score, grade: grade(score), label: "成熟度", description };
}

// ── Overall Health ─────────────────────────────────────────────────────────

const WEIGHTS = {
  communityHeat: 0.25,
  maintenance: 0.25,
  engagement: 0.2,
  documentation: 0.15,
  maturity: 0.15,
} as const;

function getSummary(score: number): string {
  if (score >= 85) return "🟢 仓库状态优秀，社区活跃、维护良好，值得信赖";
  if (score >= 70) return "🟡 仓库整体健康，大部分指标表现良好";
  if (score >= 50) return "🟠 仓库存在一定风险，部分指标需要关注";
  return "🔴 仓库健康状况堪忧，建议谨慎使用或寻找替代方案";
}

export function getOverallHealth(input: RepoInput): OverallHealth {
  const communityHeat = scoreCommunityHeat(input.stars, input.forks);
  const maintenance = scoreMaintenance(input.pushedAt);
  const engagement = scoreEngagement(input.contributorsCount, input.openIssues);
  const documentation = scoreDocumentation({
    description: input.description,
    homepage: input.homepage,
    license: input.license,
    topics: input.topics,
  });
  const maturity = scoreMaturity(input.createdAt);

  const score = clamp(
    communityHeat.score * WEIGHTS.communityHeat +
      maintenance.score * WEIGHTS.maintenance +
      engagement.score * WEIGHTS.engagement +
      documentation.score * WEIGHTS.documentation +
      maturity.score * WEIGHTS.maturity,
  );

  return {
    score,
    grade: grade(score),
    summary: getSummary(score),
    dimensions: { communityHeat, maintenance, engagement, documentation, maturity },
  };
}
