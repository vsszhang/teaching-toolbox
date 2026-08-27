export const SUBJECTS = ["chinese", "math", "english"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SPECIAL_REMARK_TYPES = ["调皮", "不爱学习", "身体特殊"] as const;
export type SpecialRemarkType = (typeof SPECIAL_REMARK_TYPES)[number];

export type Gender = "男" | "女" | "其他";

export interface Student {
  id: string;
  originalId?: string;
  sourceSheet?: string;
  name: string;
  gender: Gender;
  scores: Record<Subject, number | null>;
  totalScore: number;
  remark: string;
  sourceRow: number;
}

export interface MustLinkGroup {
  id: string;
  studentIds: string[];
}

export interface CannotLinkGroup {
  id: string;
  studentIds: string[];
}

export interface ClassingRules {
  classCount: number;
  enabledSubjects: Subject[];
  mustLinkGroups: MustLinkGroup[];
  cannotLinkGroups: CannotLinkGroup[];
  remarkBalancingEnabled: boolean;
}

export interface ValidationIssue {
  code: string;
  message: string;
  row?: number;
  field?: string;
  studentIds?: string[];
  severity: "error" | "warning";
}

export interface ValidationReport {
  valid: boolean;
  issues: ValidationIssue[];
  students: Student[];
}

export interface ClassMetrics {
  className: string;
  studentCount: number;
  genderCounts: Record<Gender, number>;
  subjectAverages: Partial<Record<Subject, number>>;
  subjectBands: Partial<Record<Subject, Record<string, number>>>;
  remarkCounts: Record<string, number>;
}

export interface MetricGoal {
  code: string;
  label: string;
  satisfied: boolean;
  actual: number;
  target: number;
}

export interface MetricSummary {
  maxStudentCountDifference: number;
  maxGenderCountDifference: number;
  maxGenderRatioDifference: number;
  subjectAverageDifferences: Partial<Record<Subject, number>>;
  subjectBandDifferences: Partial<Record<Subject, number>>;
  maxRemarkDifference: number;
  goals: MetricGoal[];
}

export interface Assignment {
  className: string;
  studentIds: string[];
}

export interface AssignmentResult {
  status: "complete" | "best-effort" | "infeasible";
  assignments: Assignment[];
  metrics: ClassMetrics[];
  summary: MetricSummary;
  unmetGoals: string[];
  conflicts: ValidationIssue[];
}

export interface JobContext {
  jobId: string;
  createdAt: string;
  expiresAt: string;
  students: Student[];
  availableSubjects: Subject[];
  validation: ValidationReport;
  assignment?: AssignmentResult;
}
