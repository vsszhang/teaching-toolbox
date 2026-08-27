import type { Assignment, AssignmentResult, ClassingRules, MetricSummary, Student } from "../../../shared/types";
import { assignmentStatus, calculateMetrics } from "./metrics";
import { preprocessStudents } from "./preprocess";
import { findCannotLinkConflicts } from "./hardConstraints";

export interface OptimizationOptions {
  maxIterations?: number;
}

export interface OptimizationResult {
  assignments: Assignment[];
  metrics: AssignmentResult["metrics"];
  summary: MetricSummary;
  status: AssignmentResult["status"];
  unmetGoals: string[];
  conflicts: AssignmentResult["conflicts"];
  iterations: number;
}

function objective(summary: MetricSummary, rules: ClassingRules): number[] {
  const maxAverageDifference = Math.max(0, ...rules.enabledSubjects.map((subject) => summary.subjectAverageDifferences[subject] ?? 0));
  const maxBandDifference = Math.max(0, ...rules.enabledSubjects.map((subject) => summary.subjectBandDifferences[subject] ?? 0));
  return [summary.maxStudentCountDifference, maxBandDifference, maxAverageDifference, summary.maxGenderCountDifference, summary.maxRemarkDifference];
}

function compare(left: number[], right: number[]): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

function cloneAssignments(assignments: Assignment[]): Assignment[] {
  return assignments.map((assignment) => ({ className: assignment.className, studentIds: [...assignment.studentIds] }));
}

export function optimizeAssignment(students: Student[], rules: ClassingRules, sourceAssignments: Assignment[], options: OptimizationOptions = {}): OptimizationResult {
  const maxIterations = options.maxIterations ?? 500;
  const { units } = preprocessStudents(students, rules);
  const unitByStudent = new Map(units.flatMap((unit) => unit.studentIds.map((studentId) => [studentId, unit] as const)));
  let assignments = cloneAssignments(sourceAssignments);
  let calculated = calculateMetrics(students, assignments, rules);
  let currentObjective = objective(calculated.summary, rules);
  const initialConflicts = findCannotLinkConflicts(assignments, rules.cannotLinkGroups);
  if (initialConflicts.length) {
    return { assignments, ...calculated, status: "infeasible", unmetGoals: calculated.summary.goals.filter((goal) => !goal.satisfied).map((goal) => goal.label), conflicts: initialConflicts, iterations: 0 };
  }

  let iterations = 0;
  while (iterations < maxIterations) {
    let improved = false;
    for (let leftIndex = 0; leftIndex < assignments.length && !improved; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < assignments.length && !improved; rightIndex += 1) {
        const leftUnits = [...new Set(assignments[leftIndex].studentIds.map((id) => unitByStudent.get(id)).filter(Boolean))];
        const rightUnits = [...new Set(assignments[rightIndex].studentIds.map((id) => unitByStudent.get(id)).filter(Boolean))];
        for (const leftUnit of leftUnits) {
          for (const rightUnit of rightUnits) {
            if (!leftUnit || !rightUnit || leftUnit.id === rightUnit.id) continue;
            const candidate = cloneAssignments(assignments);
            candidate[leftIndex].studentIds = candidate[leftIndex].studentIds.filter((id) => !leftUnit.studentIds.includes(id));
            candidate[rightIndex].studentIds = candidate[rightIndex].studentIds.filter((id) => !rightUnit.studentIds.includes(id));
            candidate[leftIndex].studentIds.push(...rightUnit.studentIds);
            candidate[rightIndex].studentIds.push(...leftUnit.studentIds);
            if (findCannotLinkConflicts(candidate, rules.cannotLinkGroups).length) continue;
            const candidateMetrics = calculateMetrics(students, candidate, rules);
            const candidateObjective = objective(candidateMetrics.summary, rules);
            if (compare(candidateObjective, currentObjective) < 0) {
              assignments = candidate;
              calculated = candidateMetrics;
              currentObjective = candidateObjective;
              improved = true;
              break;
            }
          }
          if (improved) break;
        }
      }
    }
    iterations += 1;
    if (!improved) break;
  }

  const conflicts = findCannotLinkConflicts(assignments, rules.cannotLinkGroups);
  return {
    assignments,
    ...calculated,
    status: assignmentStatus(calculated.summary, conflicts),
    unmetGoals: calculated.summary.goals.filter((goal) => !goal.satisfied).map((goal) => `${goal.label}（实际 ${goal.actual}）`),
    conflicts,
    iterations,
  };
}
