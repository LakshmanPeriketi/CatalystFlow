export interface ProblemBrief {
  problem_statement: string;
  affected_users: string[];
  core_pain_points: string[];
  context_and_constraints: string[];
  desired_outcome: string;
  theme_category: string;
}

export interface ResearchSource {
  title: string;
  url: string;
  snippet: string;
  source_type: 'web' | 'github' | 'wikipedia' | 'curated_fallback';
  retrieved_at: string;
}

export interface ExistingSolution {
  name: string;
  what_it_does: string;
  limitation_for_user: string;
  source_url?: string | null;
}

export interface ValidationResult {
  existing_solutions: ExistingSolution[];
  identified_gaps: string[];
  hypotheses_to_validate: string[];
  validation_caveat: string;
}

export interface CriterionScore {
  name: string;
  score: number;
  rationale: string;
}

export interface OpportunityAssessment {
  overall_score: number;
  confidence: 'High' | 'Medium' | 'Low';
  criteria: CriterionScore[];
  key_assumptions: string[];
  recommendation: string;
}

export interface ArchitectureLayer {
  layer: string;
  technology: string;
  purpose: string;
}

export interface MilestoneItem {
  id: string;
  title: string;
  target_window: string;
  deliverables: string[];
  status: 'pending' | 'in_progress' | 'completed';
}

export interface TaskItem {
  id: string;
  milestone_id: string;
  title: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'todo' | 'in_progress' | 'done' | 'blocked';
  github_issue_url?: string | null;
  github_issue_number?: number | null;
}

export interface RiskItem {
  risk: string;
  mitigation: string;
}

export interface ProjectBlueprint {
  project_name: string;
  tagline: string;
  mvp_features: string[];
  architecture: ArchitectureLayer[];
  milestones: MilestoneItem[];
  tasks: TaskItem[];
  risks: RiskItem[];
  success_metrics: string[];
}

export interface SkillGapItem {
  skill: string;
  required_level: string;
  team_status: 'covered' | 'partial' | 'missing';
  learning_resource: string;
  resource_url: string;
}

export interface SkillGapAnalysis {
  team_skills_provided: string[];
  required_capabilities: SkillGapItem[];
  readiness_score: number;
  recommended_next_step: string;
}

export interface NodeLog {
  node: string;
  label: string;
  status: 'pending' | 'running' | 'completed' | 'awaiting_approval' | 'error';
  summary: string;
  timestamp: string;
  duration_ms?: number | null;
}

export interface ActionResult {
  task_id: string;
  status: string;
  issue_number: number;
  url: string;
  title: string;
}

export interface SubmissionSummary {
  id: string;
  title: string;
  description: string;
  affected_users: string;
  location_context: string;
  constraints: string;
  team_skills: string[];
  created_at: string;
  run_id: string;
  run_status: string;
  run_mode: string;
  overall_score?: number | null;
  project_name?: string | null;
  theme_category?: string | null;
}

export interface AgentRun {
  id: string;
  submission_id: string;
  status: 'running' | 'awaiting_approval' | 'completed' | 'error';
  current_node: string;
  mode: 'live_gemini' | 'demo';
  node_logs: NodeLog[];
  problem_brief: ProblemBrief | null;
  research_sources: ResearchSource[];
  validation_result: ValidationResult | null;
  opportunity_assessment: OpportunityAssessment | null;
  project_blueprint: ProjectBlueprint | null;
  skill_gap_analysis: SkillGapAnalysis | null;
  action_results: ActionResult[];
  error_message?: string | null;
  created_at: string;
  updated_at: string;
  submission?: {
    id: string;
    title: string;
    description: string;
    affected_users: string;
    location_context: string;
    constraints: string;
    team_skills: string[];
    created_at: string;
  };
}

export interface InsightsData {
  total_problems: number;
  avg_opportunity_score: number;
  themes: { theme: string; count: number; avg_score: number }[];
  underserved_gaps: { problem: string; theme: string; gap: string }[];
}

export interface RuntimeSettings {
  gemini_configured: boolean;
  tavily_configured: boolean;
  github_configured: boolean;
  github_default_repo: string;
}
