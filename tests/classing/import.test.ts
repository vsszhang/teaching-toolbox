import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../../src/modules/classing/importers/excel";
import { validateStudents } from "../../src/modules/classing/validation/importValidation";

function makeWorkbookBuffer() {
  const rows = [
    ["三年级成绩"],
    [],
    ["学号", "姓名", "性别", "语文", "数学", "英语", "备注"],
    [1, "班孝森", "男", 89.5, 93, 90, "调皮"],
    [2, "李小红", "女", 95, 94, 96, ""],
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "三年级成绩");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
}

function makeMultiSheetWorkbookBuffer() {
  const workbook = XLSX.utils.book_new();
  for (const [sheetName, studentName] of [["三一", "甲"], ["三二", "乙"]]) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      [`${sheetName}成绩`], [], ["学号", "姓名", "性别", "语文", "数学", "英语", "备注"],
      [1, studentName, "男", 90, 90, 90, ""], [2, "", "", "", "", "", ""],
    ]), sheetName);
  }
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
}

function makeTwoSubjectWorkbookBuffer() {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ["低年级成绩"], [], ["学号", "姓名", "性别", "语文", "数学"],
    [1, "甲", "男", 90, 80], [2, "", "", "", ""],
  ]), "低年级成绩");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
}

describe("Excel import", () => {
  it("finds the business header after a title row and computes total score", () => {
    const parsed = parseWorkbook(makeWorkbookBuffer());
    expect(parsed.headerRow).toBe(3);
    expect(parsed.sheetName).toBe("三年级成绩");
    expect(parsed.sheetNames).toEqual(["三年级成绩"]);
    expect(parsed.availableSubjects).toEqual(["chinese", "math", "english"]);
    expect(parsed.students).toHaveLength(2);
    expect(parsed.students[0]).toMatchObject({ id: "1", name: "班孝森", totalScore: 272.5, remark: "调皮", sourceRow: 4 });
  });

  it("accepts a workbook with only the subjects that are present", () => {
    const parsed = parseWorkbook(makeTwoSubjectWorkbookBuffer());
    expect(parsed.availableSubjects).toEqual(["chinese", "math"]);
    expect(parsed.students).toHaveLength(1);
    expect(parsed.students[0].scores).toEqual({ chinese: 90, math: 80, english: null });
    expect(parsed.students[0].totalScore).toBe(170);
    expect(validateStudents(parsed.students, parsed.availableSubjects).valid).toBe(true);
  });

  it("merges all data sheets and ignores rows without a student name", () => {
    const parsed = parseWorkbook(makeMultiSheetWorkbookBuffer());
    expect(parsed.sheetNames).toEqual(["三一", "三二"]);
    expect(parsed.students).toHaveLength(2);
    expect(parsed.students.map((student) => student.id)).toEqual(["三一-1", "三二-1"]);
    expect(parsed.students.map((student) => student.originalId)).toEqual(["1", "1"]);
    expect(parsed.students.map((student) => student.sourceSheet)).toEqual(["三一", "三二"]);
  });
});

describe("Imported student validation", () => {
  it("reports duplicate ids, invalid scores, and missing names with source rows", () => {
    const students = parseWorkbook(makeWorkbookBuffer()).students;
    students.push({ ...students[0], name: "", scores: { ...students[0].scores, math: 101 }, sourceRow: 8 });
    const report = validateStudents(students);
    expect(report.valid).toBe(false);
    expect(report.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining(["DUPLICATE_ID", "MISSING_NAME", "OUT_OF_RANGE_SCORE"]));
    expect(report.issues.every((issue) => issue.row)).toBe(true);
  });

  it("warns about unsupported remark categories without invalidating the import", () => {
    const students = parseWorkbook(makeWorkbookBuffer()).students;
    students[0].remark = "需要关注";
    const report = validateStudents(students);
    expect(report.valid).toBe(true);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "UNKNOWN_REMARK",
      message: "已发现非‘调皮，不爱学习，身体特殊’这三种类型外的备注，建议按三种备注进行分类",
      severity: "warning",
    }));
  });
});
