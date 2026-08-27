import * as XLSX from "xlsx";
import { SUBJECTS, type Gender, type Student, type Subject } from "../../../shared/types";

const FIELD_ALIASES: Record<string, string[]> = {
  id: ["学号", "学生编号", "编号", "id"],
  name: ["姓名", "学生姓名", "名字", "name"],
  gender: ["性别", "gender"],
  chinese: ["语文", "语文成绩", "chinese"],
  math: ["数学", "数学成绩", "math"],
  english: ["英语", "英文", "英语成绩", "english"],
  remark: ["备注", "特殊情况", "说明", "remark"],
};

type FieldKey = keyof typeof FIELD_ALIASES;
type RawCell = string | number | boolean | Date | null | undefined;

function cleanText(value: RawCell): string {
  return value === null || value === undefined ? "" : String(value).trim();
}

function normalizeHeader(value: RawCell): string {
  return cleanText(value).replace(/[\s　]/g, "").toLowerCase();
}

function getHeaderMap(row: RawCell[]): Partial<Record<FieldKey, number>> {
  const normalized = row.map(normalizeHeader);
  const result: Partial<Record<FieldKey, number>> = {};
  for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [FieldKey, string[]][]) {
    const aliasSet = new Set(aliases.map((alias) => normalizeHeader(alias)));
    const index = normalized.findIndex((cell) => aliasSet.has(cell));
    if (index >= 0) result[field] = index;
  }
  return result;
}

export function findHeaderRow(rows: RawCell[][]): { rowIndex: number; headerMap: Partial<Record<FieldKey, number>> } | null {
  for (let index = 0; index < rows.length; index += 1) {
    const map = getHeaderMap(rows[index]);
    if (map.id !== undefined && map.name !== undefined && map.gender !== undefined) {
      return { rowIndex: index, headerMap: map };
    }
  }
  return null;
}

function parseScore(value: RawCell): number | null {
  const text = cleanText(value);
  if (!text) return null;
  const score = Number(text.replace(/,/g, ""));
  return Number.isFinite(score) ? score : Number.NaN;
}

function normalizeGender(value: RawCell): Gender | null {
  const gender = cleanText(value).toLowerCase();
  if (["男", "male", "m"].includes(gender)) return "男";
  if (["女", "female", "f"].includes(gender)) return "女";
  if (["其他", "other"].includes(gender)) return "其他";
  return null;
}

export interface ParsedWorkbook {
  students: Student[];
  headerRow: number;
  sheetName: string;
  sheetNames: string[];
  availableSubjects: Subject[];
}

export function parseWorkbook(buffer: Uint8Array): ParsedWorkbook {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  if (!workbook.SheetNames.length) throw new Error("Excel 中没有可读取的工作表");

  const records: Array<{ student: Student; originalId: string; sheetName: string }> = [];
  const readableSheetNames: string[] = [];
  const availableSubjectSet = new Set<Subject>();
  let firstHeaderRow: number | null = null;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<RawCell[]>(sheet, { header: 1, defval: null, raw: true });
    const header = findHeaderRow(rows);
    if (!header) continue;
    readableSheetNames.push(sheetName);
    if (firstHeaderRow === null) firstHeaderRow = header.rowIndex + 1;
    for (const subject of SUBJECTS) if (header.headerMap[subject] !== undefined) availableSubjectSet.add(subject);

    for (let index = header.rowIndex + 1; index < rows.length; index += 1) {
      const row = rows[index];
      const id = cleanText(row[header.headerMap.id!]);
      const name = cleanText(row[header.headerMap.name!]);
      // Excel 常会保留只填了学号的空尾行，这类行不属于学生记录。
      if (!name) continue;
      const gender = normalizeGender(row[header.headerMap.gender!]) ?? "其他";
      const scoreFor = (subject: Subject): number | null => {
        const column = header.headerMap[subject];
        return column === undefined ? null : parseScore(row[column]);
      };
      const scores = { chinese: scoreFor("chinese"), math: scoreFor("math"), english: scoreFor("english") };
      const totalScore = Object.values(scores).reduce<number>((sum, score) => sum + (score ?? 0), 0);
      const remark = header.headerMap.remark === undefined ? "" : cleanText(row[header.headerMap.remark]);
      records.push({
        originalId: id,
        sheetName,
        student: {
          id,
          originalId: id,
          sourceSheet: sheetName,
          name,
          gender,
          scores,
          totalScore,
          remark,
          sourceRow: index + 1,
        },
      });
    }
  }

  if (!readableSheetNames.length || firstHeaderRow === null) {
    throw new Error("未找到包含学号、姓名、性别的表头行");
  }

  const idCounts = new Map<string, number>();
  for (const record of records) idCounts.set(record.originalId, (idCounts.get(record.originalId) ?? 0) + 1);
  const students = records.map(({ student, originalId, sheetName }) => ({
    ...student,
    id: (idCounts.get(originalId) ?? 0) > 1 ? `${sheetName}-${originalId}` : originalId,
  }));

  return {
    students,
    headerRow: firstHeaderRow,
    sheetName: readableSheetNames[0],
    sheetNames: readableSheetNames,
    availableSubjects: SUBJECTS.filter((subject) => availableSubjectSet.has(subject)),
  };
}
