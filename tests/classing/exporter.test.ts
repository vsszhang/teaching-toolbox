import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { exportAssignmentWorkbook } from "../../src/modules/classing/exporters/excelExporter";
import { calculateMetrics } from "../../src/modules/classing/algorithm/metrics";
import type { AssignmentResult, ClassingRules, Student } from "../../src/shared/types";

const students: Student[] = [
  { id: "1", name: "甲", gender: "男", scores: { chinese: 90, math: 90, english: 90 }, totalScore: 270, remark: "", sourceRow: 1 },
  { id: "2", name: "乙", gender: "女", scores: { chinese: 80, math: 80, english: 80 }, totalScore: 240, remark: "调皮", sourceRow: 2 },
];
const assignments = [{ className: "1班", studentIds: ["1"] }, { className: "2班", studentIds: ["2"] }];
const rules: ClassingRules = { classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true };
const calculated = calculateMetrics(students, assignments, rules);
const result: AssignmentResult = { status: "best-effort", assignments, metrics: calculated.metrics, summary: calculated.summary, unmetGoals: [], conflicts: [] };

describe("exportAssignmentWorkbook", () => {
  it("creates the three required worksheets with class-sorted data", async () => {
    const bytes = await exportAssignmentWorkbook(students, result);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(bytes));
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["全部名单", "分班统计", "分班名单"]);
    expect(workbook.getWorksheet("全部名单")?.getRow(2).values).toEqual([, "1", "甲", "男", 90, 90, 90, "", "", "1班"]);
    expect(workbook.getWorksheet("分班统计")?.getRow(1).values).toContain("语文95-100人数");
    expect(workbook.getWorksheet("分班统计")?.getRow(2).values).toContain(1);
    expect(workbook.getWorksheet("分班名单")?.getRow(1).getCell(1).value).toBe("1班");
    const archive = await JSZip.loadAsync(Buffer.from(bytes));
    const classSheetXml = await archive.file("xl/worksheets/sheet3.xml")?.async("string");
    expect(classSheetXml).toContain("<rowBreaks");
  });
});
