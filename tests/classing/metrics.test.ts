import { describe, expect, it } from "vitest";
import { calculateMetrics } from "../../src/modules/classing/algorithm/metrics";
import type { Assignment, ClassingRules, Student } from "../../src/shared/types";

const students: Student[] = [
  { id: "1", name: "甲", gender: "男", scores: { chinese: 95, math: 80, english: 59 }, totalScore: 234, remark: "调皮", sourceRow: 1 },
  { id: "2", name: "乙", gender: "女", scores: { chinese: 90, math: 80, english: 60 }, totalScore: 230, remark: "调皮", sourceRow: 2 },
  { id: "3", name: "丙", gender: "男", scores: { chinese: 94, math: 90, english: 80 }, totalScore: 264, remark: "", sourceRow: 3 },
  { id: "4", name: "丁", gender: "女", scores: { chinese: 80, math: 90, english: 60 }, totalScore: 230, remark: "", sourceRow: 4 },
  { id: "5", name: "戊", gender: "男", scores: { chinese: 80, math: 90, english: 60 }, totalScore: 230, remark: "其他备注", sourceRow: 5 },
];
const rules: ClassingRules = { classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true };
const assignments: Assignment[] = [{ className: "1班", studentIds: ["1", "4"] }, { className: "2班", studentIds: ["2", "3"] }];

describe("calculateMetrics", () => {
  it("recalculates class statistics from assignment membership", () => {
    const result = calculateMetrics(students, assignments, rules);
    expect(result.metrics[0]).toMatchObject({ studentCount: 2, genderCounts: { 男: 1, 女: 1 }, subjectAverages: { chinese: 87.5, math: 85, english: 59.5 }, remarkCounts: { 调皮: 1 } });
    expect(result.metrics.flatMap((metric) => Object.keys(metric.remarkCounts))).not.toContain("其他备注");
    expect(result.metrics[0].subjectBands.english["0-59"]).toBe(1);
    expect(result.metrics[0].subjectBands.english["60-69"]).toBe(1);
  });

  it("calculates only enabled subjects when another subject is unavailable", () => {
    const result = calculateMetrics(
      students.map((student) => ({ ...student, scores: { chinese: student.scores.chinese, math: student.scores.math, english: null }, totalScore: student.scores.chinese! + student.scores.math! })),
      assignments,
      { ...rules, enabledSubjects: ["chinese", "math"] },
    );
    expect(result.metrics[0].subjectAverages).toEqual({ chinese: 87.5, math: 85 });
    expect(result.metrics[0].subjectAverages).not.toHaveProperty("english");
    expect(result.summary.subjectAverageDifferences).not.toHaveProperty("english");
    expect(result.summary.goals.map((goal) => goal.code)).not.toContain("english-average");
  });

  it("reports maximum differences and target satisfaction", () => {
    const result = calculateMetrics(students, assignments, rules);
    expect(result.summary.maxStudentCountDifference).toBe(0);
    expect(result.summary.maxGenderCountDifference).toBe(0);
    expect(result.summary.subjectAverageDifferences.chinese).toBe(4.5);
    expect(result.summary.goals.find((goal) => goal.code === "chinese-average")?.satisfied).toBe(false);
  });
});
