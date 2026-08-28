import { describe, expect, it } from "vitest";
import { assignInitial } from "../../src/modules/classing/algorithm/initialAssignment";
import { findCannotLinkConflicts, repairHardConstraints } from "../../src/modules/classing/algorithm/hardConstraints";
import { preprocessStudents, scoreBand } from "../../src/modules/classing/algorithm/preprocess";
import type { ClassingRules, Student } from "../../src/shared/types";

const students: Student[] = [1, 2, 3, 4].map((id) => ({
  id: String(id), name: `学生${id}`, gender: id % 2 ? "男" : "女",
  scores: { chinese: 60 + id, math: 70 + id, english: 80 + id }, totalScore: 210 + id * 3, remark: "", sourceRow: id + 1,
}));

const baseRules: ClassingRules = {
  classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true,
};

describe("classing preprocessing and initial assignment", () => {
  it("uses the specified score band boundaries", () => {
    expect([100, 95, 94.9, 90, 89.9, 80, 70, 60, 59.9].map(scoreBand)).toEqual(["95-100", "95-100", "90-94", "90-94", "80-89", "80-89", "70-79", "60-69", "0-59"]);
  });

  it("keeps must-link students in one assignment unit and balances simple counts", () => {
    const rules = { ...baseRules, mustLinkGroups: [{ id: "g1", studentIds: ["1", "2"] }] };
    const prepared = preprocessStudents(students, rules);
    expect(prepared.units.find((unit) => unit.id === "must:g1")?.studentIds).toEqual(["1", "2"]);
    const assignments = assignInitial(students, rules);
    expect(assignments.map((assignment) => assignment.studentIds.length)).toEqual([2, 2]);
    expect(assignments.flatMap((assignment) => assignment.studentIds).sort()).toEqual(["1", "2", "3", "4"]);
  });

  it("disperses high and low score bands during initial assignment", () => {
    const bandStudents: Student[] = Array.from({ length: 12 }, (_, index) => {
      const high = index < 6;
      const score = high ? 96 : 65;
      return { id: String(index + 1), name: `分段学生${index + 1}`, gender: index % 2 ? "女" : "男", scores: { chinese: score, math: score, english: score }, totalScore: score * 3, remark: "", sourceRow: index + 2 };
    });
    const assignments = assignInitial(bandStudents, { ...baseRules, classCount: 3 });
    expect(assignments.map((assignment) => assignment.studentIds.filter((id) => Number(id) <= 6))).toEqual([["1", "4"], ["2", "5"], ["3", "6"]]);
  });

  it("treats every pair in a cannot-link group as mutually exclusive", () => {
    const assignments = [{ className: "1班", studentIds: ["1", "2"] }, { className: "2班", studentIds: ["3"] }];
    expect(findCannotLinkConflicts(assignments, [{ id: "cannot-1", studentIds: ["1", "2", "3"] }])).toHaveLength(1);
    expect(findCannotLinkConflicts([{ className: "1班", studentIds: ["1"] }, { className: "2班", studentIds: ["2"] }, { className: "3班", studentIds: ["3"] }], [{ id: "cannot-1", studentIds: ["1", "2", "3"] }])).toHaveLength(0);
  });
});

describe("hard constraint repair", () => {
  it("moves a student to resolve a cannot-link conflict", () => {
    const rules = { ...baseRules, cannotLinkGroups: [{ id: "c1", studentIds: ["1", "2"] }] };
    const result = repairHardConstraints(students, rules, [{ className: "1班", studentIds: ["1", "2"] }, { className: "2班", studentIds: ["3", "4"] }]);
    expect(result.conflicts).toHaveLength(0);
    expect(result.assignments.find((assignment) => assignment.studentIds.includes("1"))?.className).not.toBe(result.assignments.find((assignment) => assignment.studentIds.includes("2"))?.className);
  });

  it("returns a conflict when one class cannot separate a cannot-link group", () => {
    const rules = { ...baseRules, classCount: 1, cannotLinkGroups: [{ id: "c1", studentIds: ["1", "2"] }] };
    const result = repairHardConstraints(students, rules, [{ className: "1班", studentIds: ["1", "2", "3", "4"] }]);
    expect(result.conflicts[0]?.code).toBe("CANNOT_LINK_VIOLATION");
  });
});
