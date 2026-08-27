import ExcelJS from "exceljs";
import type { AssignmentResult, ClassMetrics, Student, Subject } from "../../../shared/types";
import { SUBJECTS } from "../../../shared/types";
import { SCORE_BANDS } from "../algorithm/preprocess";

const SUBJECT_LABELS: Record<Subject, string> = { chinese: "语文", math: "数学", english: "英语" };
const BASE_HEADERS = ["学号", "姓名", "性别"];

function setHeaderStyle(row: ExcelJS.Row): void {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF155EEF" } };
  row.alignment = { vertical: "middle", horizontal: "center" };
}

function setupSheet(sheet: ExcelJS.Worksheet, widths: number[]): void {
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalDpi: 200, verticalDpi: 200 };
  sheet.columns.forEach((column, index) => { column.width = widths[index] ?? 14; });
}

function studentMap(students: Student[], result: AssignmentResult): Map<string, { student: Student; className: string }> {
  const resultMap = new Map<string, string>(result.assignments.flatMap((assignment) => assignment.studentIds.map((studentId) => [studentId, assignment.className] as const)));
  return new Map(students.map((student) => [student.id, { student, className: resultMap.get(student.id) ?? "未分班" }]));
}

function availableSubjects(students: Student[]): Subject[] {
  return SUBJECTS.filter((subject) => students.some((student) => student.scores[subject] !== null));
}

function headers(subjects: Subject[]): string[] {
  return [...BASE_HEADERS, ...subjects.map((subject) => SUBJECT_LABELS[subject]), "备注", "来源工作表", "班级"];
}

function addStudentRow(sheet: ExcelJS.Worksheet, student: Student, className: string, subjects: Subject[]): ExcelJS.Row {
  return sheet.addRow([student.originalId ?? student.id, student.name, student.gender, ...subjects.map((subject) => student.scores[subject]), student.remark, student.sourceSheet ?? "", className]);
}

export async function exportAssignmentWorkbook(students: Student[], result: AssignmentResult): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "教师分班工具";
  workbook.created = new Date();
  const lookup = studentMap(students, result);
  const subjects = availableSubjects(students);
  const outputHeaders = headers(subjects);

  const allSheet = workbook.addWorksheet("全部名单");
  allSheet.addRow(outputHeaders);
  setHeaderStyle(allSheet.getRow(1));
  for (const assignment of result.assignments) for (const studentId of assignment.studentIds) {
    const item = lookup.get(studentId);
    if (item) addStudentRow(allSheet, item.student, assignment.className, subjects);
  }
  setupSheet(allSheet, [14, 14, 10, ...subjects.map(() => 10), 18, 16, 12]);

  const statistics = workbook.addWorksheet("分班统计");
  const bandHeaders = subjects.flatMap((subject) => SCORE_BANDS.map((band) => `${SUBJECT_LABELS[subject]}${band}人数`));
  statistics.addRow(["班级", "人数", "男生", "女生", ...subjects.map((subject) => `${SUBJECT_LABELS[subject]}均分`), ...bandHeaders, "特殊类别数"]);
  setHeaderStyle(statistics.getRow(1));
  for (const metric of result.metrics) {
    statistics.addRow([metric.className, metric.studentCount, metric.genderCounts.男, metric.genderCounts.女, ...subjects.map((subject) => metric.subjectAverages[subject] ?? ""), ...subjects.flatMap((subject) => SCORE_BANDS.map((band) => metric.subjectBands[subject]?.[band] ?? 0)), Object.values(metric.remarkCounts).reduce((sum, count) => sum + count, 0)]);
  }
  statistics.addRow([]);
  statistics.addRow(["指标", "实际最大差值", "目标", "是否满足"]);
  setHeaderStyle(statistics.getRow(statistics.rowCount));
  const summaryRows = [
    ["班级人数", result.summary.maxStudentCountDifference, 1, result.summary.maxStudentCountDifference <= 1],
    ["男女生人数", result.summary.maxGenderCountDifference, 1, result.summary.maxGenderCountDifference <= 1],
    ...subjects.flatMap((subject) => [[`${SUBJECT_LABELS[subject]}平均分`, result.summary.subjectAverageDifferences[subject] ?? "", 0.5, (result.summary.subjectAverageDifferences[subject] ?? 0) <= 0.5], [`${SUBJECT_LABELS[subject]}分段人数`, result.summary.subjectBandDifferences[subject] ?? "", 1, (result.summary.subjectBandDifferences[subject] ?? 0) <= 1]]),
    ["特殊类别人数", result.summary.maxRemarkDifference, 1, result.summary.maxRemarkDifference <= 1],
  ];
  for (const row of summaryRows) statistics.addRow(row);
  setupSheet(statistics, [22, 16, 12, 14, ...subjects.map(() => 14), ...bandHeaders.map(() => 14), 16]);

  const classSheet = workbook.addWorksheet("分班名单");
  let rowNumber = 1;
  for (const assignment of result.assignments) {
    const title = classSheet.addRow([assignment.className]);
    title.font = { bold: true, size: 14 };
    rowNumber += 1;
    const header = classSheet.addRow(outputHeaders);
    setHeaderStyle(header);
    rowNumber += 1;
    for (const studentId of assignment.studentIds) {
      const item = lookup.get(studentId);
      if (item) { addStudentRow(classSheet, item.student, assignment.className, subjects); rowNumber += 1; }
    }
    classSheet.addRow([]);
    rowNumber += 1;
    classSheet.lastRow?.addPageBreak();
    rowNumber += 1;
  }
  setupSheet(classSheet, [14, 14, 10, ...subjects.map(() => 10), 18, 16, 12]);

  const output = await workbook.xlsx.writeBuffer();
  return output as unknown as Uint8Array;
}
