import { studentSchema } from "../../../shared/schemas";
import { SPECIAL_REMARK_TYPES, SUBJECTS, type Student, type Subject, type ValidationIssue, type ValidationReport } from "../../../shared/types";

export function validateStudents(students: Student[], availableSubjects: readonly Subject[] = SUBJECTS): ValidationReport {
  const issues: ValidationIssue[] = [];
  const seenIds = new Map<string, number>();
  const warnedRemarks = new Set<string>();
  const warnedMissingScores = new Set<Subject>();

  students.forEach((student) => {
    const parsed = studentSchema.safeParse(student);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        issues.push({
          code: "INVALID_VALUE",
          message: issue.message,
          row: student.sourceRow,
          field: issue.path.join("."),
          severity: "error",
        });
      }
    }
    if (!student.id) issues.push({ code: "MISSING_ID", message: "学号不能为空", row: student.sourceRow, field: "学号", severity: "error" });
    if (!student.name) issues.push({ code: "MISSING_NAME", message: "姓名不能为空", row: student.sourceRow, field: "姓名", severity: "error" });
    if (seenIds.has(student.id)) {
      issues.push({ code: "DUPLICATE_ID", message: `学号 ${student.id} 重复`, row: student.sourceRow, field: "学号", severity: "error" });
    } else if (student.id) {
      seenIds.set(student.id, student.sourceRow);
    }
    if (!["男", "女", "其他"].includes(student.gender)) {
      issues.push({ code: "INVALID_GENDER", message: "性别必须是男、女或其他", row: student.sourceRow, field: "性别", severity: "error" });
    }
    for (const [subject, score] of Object.entries(student.scores) as [Subject, number | null][]) {
      if (score === null) {
        if (availableSubjects.includes(subject) && !warnedMissingScores.has(subject)) {
          warnedMissingScores.add(subject);
          issues.push({ code: "MISSING_SCORE", message: `部分学生缺少${subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}成绩，将按已有成绩计算`, field: subject, severity: "warning" });
        }
      } else if (!Number.isFinite(score)) {
        issues.push({ code: "INVALID_SCORE", message: `${subject} 分数不是有效数字`, row: student.sourceRow, field: subject, severity: "error" });
      } else if (score < 0 || score > 100) {
        issues.push({ code: "OUT_OF_RANGE_SCORE", message: `${subject} 分数必须在 0–100 之间`, row: student.sourceRow, field: subject, severity: "error" });
      }
    }
    if (student.remark && !SPECIAL_REMARK_TYPES.includes(student.remark as (typeof SPECIAL_REMARK_TYPES)[number]) && !warnedRemarks.has(student.remark)) {
      warnedRemarks.add(student.remark);
      issues.push({
        code: "UNKNOWN_REMARK",
        message: "已发现非‘调皮，不爱学习，身体特殊’这三种类型外的备注，建议按三种备注进行分类",
        row: student.sourceRow,
        field: "备注",
        severity: "warning",
      });
    }
  });

  return { valid: !issues.some((issue) => issue.severity === "error"), issues, students };
}
