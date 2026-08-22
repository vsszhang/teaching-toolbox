import { describe, expect, it } from "vitest";
import { validateClassingRules } from "../../src/modules/classing/validation/rules";
import type { ClassingRules, Student } from "../../src/shared/types";

const students: Student[] = [1, 2, 3].map((id) => ({
  id: String(id), name: `学生${id}`, gender: id === 1 ? "男" : "女",
  scores: { chinese: 80, math: 80, english: 80 }, totalScore: 240, remark: "", sourceRow: id + 2,
}));

const baseRules: ClassingRules = {
  classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true,
};

describe("classing rule validation", () => {
  it("rejects unknown students and duplicate must-link ownership", () => {
    const issues = validateClassingRules(students, {
      ...baseRules,
      mustLinkGroups: [{ id: "must-1", studentIds: ["1", "2"] }, { id: "must-2", studentIds: ["2", "9"] }],
    });
    expect(issues.map((issue) => issue.code)).toEqual(expect.arrayContaining(["DUPLICATE_MUST_LINK_OWNER", "UNKNOWN_STUDENT"]));
  });

  it("rejects a cannot-link pair contained in one must-link group", () => {
    const issues = validateClassingRules(students, {
      ...baseRules,
      mustLinkGroups: [{ id: "must-1", studentIds: ["1", "2"] }],
      cannotLinkGroups: [{ id: "cannot-1", studentIds: ["1", "2"] }],
    });
    expect(issues.some((issue) => issue.code === "MUST_CANNOT_CONFLICT")).toBe(true);
  });

  it("rejects a cannot-link group larger than the available class count", () => {
    const issues = validateClassingRules(students, {
      ...baseRules,
      cannotLinkGroups: [{ id: "cannot-1", studentIds: ["1", "2", "3"] }],
    });
    expect(issues.some((issue) => issue.code === "CANNOT_LINK_TOO_LARGE")).toBe(true);
  });
});
