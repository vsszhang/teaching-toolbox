import type { Assignment, CannotLinkGroup, ClassingRules, Student, ValidationIssue } from "../../../shared/types";
import { preprocessStudents } from "./preprocess";

function classByStudent(assignments: Assignment[]): Map<string, string> {
  const result = new Map<string, string>();
  for (const assignment of assignments) for (const studentId of assignment.studentIds) result.set(studentId, assignment.className);
  return result;
}

export function findCannotLinkConflicts(assignments: Assignment[], cannotLinkGroups: CannotLinkGroup[]): ValidationIssue[] {
  const classMap = classByStudent(assignments);
  const issues: ValidationIssue[] = [];
  for (const group of cannotLinkGroups) {
    const classes = group.studentIds.map((studentId) => classMap.get(studentId)).filter((className): className is string => Boolean(className));
    if (new Set(classes).size < classes.length) {
      issues.push({ code: "CANNOT_LINK_VIOLATION", message: `排斥组 ${group.id} 的学生被分到同一班`, studentIds: group.studentIds, severity: "error" });
    }
  }
  return issues;
}

function preservesCannotLinks(assignments: Assignment[], cannotLinkGroups: CannotLinkGroup[]): boolean {
  return findCannotLinkConflicts(assignments, cannotLinkGroups).length === 0;
}

export interface HardConstraintRepairResult {
  assignments: Assignment[];
  conflicts: ValidationIssue[];
}

export function repairHardConstraints(students: Student[], rules: ClassingRules, sourceAssignments: Assignment[]): HardConstraintRepairResult {
  const { units } = preprocessStudents(students, rules);
  const unitByStudent = new Map(units.flatMap((unit) => unit.studentIds.map((studentId) => [studentId, unit] as const)));
  const assignments = sourceAssignments.map((assignment) => ({ className: assignment.className, studentIds: [...assignment.studentIds] }));

  for (let attempt = 0; attempt < Math.max(1, students.length * rules.classCount); attempt += 1) {
    const conflicts = findCannotLinkConflicts(assignments, rules.cannotLinkGroups);
    if (!conflicts.length) return { assignments, conflicts: [] };
    const conflict = conflicts[0];
    if (!conflict?.studentIds?.length) return { assignments, conflicts };
    const conflictUnits = [...new Set(conflict.studentIds.map((studentId) => unitByStudent.get(studentId)))].filter((unit): unit is (typeof units)[number] => Boolean(unit));
    let repaired = false;
    for (const unit of conflictUnits) {
      const current = assignments.find((assignment) => unit.studentIds.some((studentId) => assignment.studentIds.includes(studentId)));
      if (!current) continue;
      for (const target of assignments) {
        if (target.className === current.className) continue;
        const currentIndex = assignments.indexOf(current);
        const targetIndex = assignments.indexOf(target);
        const candidate = assignments.map((assignment) => ({ className: assignment.className, studentIds: [...assignment.studentIds] }));
        candidate[currentIndex].studentIds = candidate[currentIndex].studentIds.filter((studentId) => !unit.studentIds.includes(studentId));
        candidate[targetIndex].studentIds.push(...unit.studentIds);
        if (preservesCannotLinks(candidate, rules.cannotLinkGroups)) {
          assignments.splice(0, assignments.length, ...candidate);
          repaired = true;
          break;
        }
      }
      if (repaired) break;
    }
    if (!repaired) return { assignments, conflicts: findCannotLinkConflicts(assignments, rules.cannotLinkGroups) };
  }
  return { assignments, conflicts: findCannotLinkConflicts(assignments, rules.cannotLinkGroups) };
}
