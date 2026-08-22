import { describe, expect, it } from "vitest";
import { optimizeAssignment } from "../../src/modules/classing/algorithm/optimizer";
import { findCannotLinkConflicts } from "../../src/modules/classing/algorithm/hardConstraints";
import type { Assignment, ClassingRules, Student } from "../../src/shared/types";

const students: Student[] = [
  { id: "1", name: "高一", gender: "男", scores: { chinese: 100, math: 100, english: 100 }, totalScore: 300, remark: "调皮", sourceRow: 1 },
  { id: "2", name: "高二", gender: "女", scores: { chinese: 98, math: 98, english: 98 }, totalScore: 294, remark: "", sourceRow: 2 },
  { id: "3", name: "低一", gender: "男", scores: { chinese: 60, math: 60, english: 60 }, totalScore: 180, remark: "", sourceRow: 3 },
  { id: "4", name: "低二", gender: "女", scores: { chinese: 62, math: 62, english: 62 }, totalScore: 186, remark: "调皮", sourceRow: 4 },
];
const rules: ClassingRules = { classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [{ id: "c1", studentIds: ["1", "3"] }], remarkBalancingEnabled: true };
const source: Assignment[] = [{ className: "1班", studentIds: ["1", "2"] }, { className: "2班", studentIds: ["3", "4"] }];

describe("optimizeAssignment", () => {
  it("improves score balance through cross-class swaps", () => {
    const result = optimizeAssignment(students, rules, source, { maxIterations: 20 });
    expect(result.iterations).toBeGreaterThan(0);
    expect(result.summary.subjectAverageDifferences.chinese).toBeLessThan(38);
    expect(result.conflicts).toHaveLength(0);
    expect(findCannotLinkConflicts(result.assignments, rules.cannotLinkGroups)).toHaveLength(0);
  });

  it("preserves a best-effort result and reports unmet goals", () => {
    const result = optimizeAssignment(students, { ...rules, classCount: 1 }, [{ className: "1班", studentIds: ["1", "2", "3", "4"] }], { maxIterations: 2 });
    expect(result.status).toBe("infeasible");
    expect(result.conflicts).not.toHaveLength(0);
  });
});
