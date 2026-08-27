import { classingRulesSchema } from "../../../shared/schemas";
import { SUBJECTS, type ClassingRules, type Student, type Subject, type ValidationIssue } from "../../../shared/types";

export function validateClassingRules(students: Student[], rules: ClassingRules, availableSubjects?: Subject[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const studentIds = new Set(students.map((student) => student.id));
  const mustLinkOwner = new Map<string, string>();

  const parsed = classingRulesSchema.safeParse(rules);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push({ code: "INVALID_RULE", message: issue.message, field: issue.path.join("."), severity: "error" });
    }
    return issues;
  }
  if (rules.classCount > students.length) {
    issues.push({ code: "TOO_MANY_CLASSES", message: "班级数量不能超过学生人数", field: "classCount", severity: "error" });
  }
  const detectedSubjects = availableSubjects ?? SUBJECTS.filter((subject) => students.some((student) => student.scores[subject] !== null));
  const unavailableSubjects = rules.enabledSubjects.filter((subject) => !detectedSubjects.includes(subject));
  if (unavailableSubjects.length) issues.push({ code: "UNAVAILABLE_SUBJECT", message: `选择的科目在导入数据中不存在：${unavailableSubjects.join("、")}`, field: "enabledSubjects", severity: "error" });

  for (const group of rules.mustLinkGroups) {
    const distinctIds = new Set(group.studentIds);
    if (distinctIds.size !== group.studentIds.length) {
      issues.push({ code: "DUPLICATE_MUST_LINK", message: `指定同班组 ${group.id} 中存在重复学号`, studentIds: group.studentIds, severity: "error" });
    }
    for (const studentId of distinctIds) {
      if (!studentIds.has(studentId)) {
        issues.push({ code: "UNKNOWN_STUDENT", message: `指定同班组 ${group.id} 包含未知学号 ${studentId}`, studentIds: [studentId], severity: "error" });
      }
      const owner = mustLinkOwner.get(studentId);
      if (owner && owner !== group.id) {
        issues.push({ code: "DUPLICATE_MUST_LINK_OWNER", message: `学号 ${studentId} 出现在多个指定同班组中`, studentIds: [studentId], severity: "error" });
      } else {
        mustLinkOwner.set(studentId, group.id);
      }
    }
  }

  for (const group of rules.cannotLinkGroups) {
    const distinctIds = new Set(group.studentIds);
    if (distinctIds.size > rules.classCount) {
      issues.push({ code: "CANNOT_LINK_TOO_LARGE", message: `排斥组 ${group.id} 有 ${distinctIds.size} 名学生，但当前只有 ${rules.classCount} 个班，无法全部分开`, studentIds: [...distinctIds], severity: "error" });
    }
    if (distinctIds.size !== group.studentIds.length) {
      issues.push({ code: "DUPLICATE_CANNOT_LINK", message: `排斥组 ${group.id} 中存在重复学号`, studentIds: group.studentIds, severity: "error" });
    }
    for (const studentId of distinctIds) {
      if (!studentIds.has(studentId)) {
        issues.push({ code: "UNKNOWN_STUDENT", message: `排斥组 ${group.id} 包含未知学号 ${studentId}`, studentIds: [studentId], severity: "error" });
      }
    }
    const owners = new Set([...distinctIds].map((studentId) => mustLinkOwner.get(studentId)).filter(Boolean));
    if (owners.size === 1 && distinctIds.size > 1) {
      issues.push({ code: "MUST_CANNOT_CONFLICT", message: `排斥组 ${group.id} 与指定同班组冲突`, studentIds: [...distinctIds], severity: "error" });
    }
  }

  return issues;
}

export function validateRulesOrThrow(students: Student[], rules: ClassingRules): void {
  const issues = validateClassingRules(students, rules);
  if (issues.length > 0) throw new Error(issues.map((issue) => issue.message).join("；"));
}
