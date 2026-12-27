from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class ProblemSubmissionCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    description: str = Field(..., min_length=15)
    affected_users: str = ""
    location_context: str = ""
    constraints: str = ""
    evidence_links: list[str] = Field(default_factory=list)
    team_skills: list[str] = Field(default_factory=list)
    gemini_api_key: str | None = None


class ProblemBrief(BaseModel):
    problem_statement: str
    affected_users: list[str]
    core_pain_points: list[str]
    context_and_constraints: list[str]
    desired_outcome: str
    theme_category: str


class ResearchSource(BaseModel):
    title: str
    url: str
    snippet: str
    source_type: Literal["web", "github", "wikipedia", "curated_fallback"] = "web"
    retrieved_at: str


class ExistingSolution(BaseModel):
    name: str
    what_it_does: str
    limitation_for_user: str
    source_url: str | None = None


class ValidationResult(BaseModel):
    existing_solutions: list[ExistingSolution]
    identified_gaps: list[str]
    hypotheses_to_validate: list[str]
    validation_caveat: str


class CriterionScore(BaseModel):
    name: str
    score: int = Field(..., ge=1, le=10)
    rationale: str


class OpportunityAssessment(BaseModel):
    overall_score: float
    confidence: Literal["High", "Medium", "Low"]
    criteria: list[CriterionScore]
    key_assumptions: list[str]
    recommendation: str


class ArchitectureLayer(BaseModel):
    layer: str
    technology: str
    purpose: str


class MilestoneItem(BaseModel):
    id: str
    title: str
    target_window: str
    deliverables: list[str]
    status: Literal["pending", "in_progress", "completed"] = "pending"


class TaskItem(BaseModel):
    id: str
    milestone_id: str
    title: str
    description: str
    priority: Literal["High", "Medium", "Low"] = "Medium"
    status: Literal["todo", "in_progress", "done", "blocked"] = "todo"
    github_issue_url: str | None = None
    github_issue_number: int | None = None


class RiskItem(BaseModel):
    risk: str
    mitigation: str


class ProjectBlueprint(BaseModel):
    project_name: str
    tagline: str
    mvp_features: list[str]
    architecture: list[ArchitectureLayer]
    milestones: list[MilestoneItem]
    tasks: list[TaskItem]
    risks: list[RiskItem]
    success_metrics: list[str]


class SkillGapItem(BaseModel):
    skill: str
    required_level: str
    team_status: Literal["covered", "partial", "missing"]
    learning_resource: str
    resource_url: str


class SkillGapAnalysis(BaseModel):
    team_skills_provided: list[str]
    required_capabilities: list[SkillGapItem]
    readiness_score: int
    recommended_next_step: str


class NodeLog(BaseModel):
    node: str
    label: str
    status: Literal["pending", "running", "completed", "awaiting_approval", "error"]
    summary: str
    timestamp: str
    duration_ms: int | None = None


class ActionApprovalRequest(BaseModel):
    task_ids: list[str]
    github_repo: str | None = None
    github_token: str | None = None
    simulate: bool = True


class TaskStatusUpdate(BaseModel):
    status: Literal["todo", "in_progress", "done", "blocked"]


class BriefUpdate(BaseModel):
    problem_statement: str
    affected_users: list[str]
    core_pain_points: list[str]
    context_and_constraints: list[str]
    desired_outcome: str
    theme_category: str


class RuntimeConfigUpdate(BaseModel):
    gemini_api_key: str | None = None
    tavily_api_key: str | None = None
    github_token: str | None = None
    github_default_repo: str | None = None
