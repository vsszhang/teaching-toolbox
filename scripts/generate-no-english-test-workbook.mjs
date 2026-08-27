import * as XLSX from "xlsx";
import { mkdirSync, readFileSync } from "node:fs";

const outputPath = "/Users/zhangyifu/Desktop/teaching-toolbox/docs/测试数据-无英语成绩.xlsx";
const headers = ["学号", "姓名", "性别", "语文", "数学", "备注"];
const classes = [
  ["原一班", [[1, "张晨", "男", 92, 88, "调皮"], [2, "李欣", "女", 87, 94, ""], [3, "王浩", "男", 78, 83, "不爱学习"], [4, "赵悦", "女", 96, 91, "身体特殊"], [5, "陈宇", "男", 84, 76, ""], [6, "刘妍", "女", 90, 89, "调皮"], [7, "周凯", "男", 68, 72, ""], [8, "孙倩", "女", 99, 97, ""]]],
  ["原二班", [[9, "吴昊", "男", 91, 90, "不爱学习"], [10, "郑琳", "女", 88, 86, ""], [11, "何俊", "男", 79, 81, "身体特殊"], [12, "徐静", "女", 95, 93, "调皮"], [13, "高远", "男", 83, 85, ""], [14, "林娜", "女", 89, 92, "不爱学习"], [15, "马超", "男", 61, 66, ""], [16, "杨雪", "女", 98, 96, ""]]],
  ["原三班", [[17, "朱涛", "男", 93, 87, "调皮"], [18, "沈月", "女", 86, 90, ""], [19, "胡磊", "男", 75, 79, "身体特殊"], [20, "唐敏", "女", 94, 95, "不爱学习"], [21, "罗成", "男", 82, 84, ""], [22, "叶婷", "女", 90, 88, "调皮"], [23, "蒋伟", "男", 58, 63, ""], [24, "杜娟", "女", 97, 99, ""]]],
];

mkdirSync("/Users/zhangyifu/Desktop/teaching-toolbox/docs", { recursive: true });
const workbook = XLSX.utils.book_new();
for (const [sheetName, students] of classes) {
  const rows = [[`${sheetName}成绩`], [], headers, ...students, [students.at(-1)[0] + 1, "", "", "", "", ""]];
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = [{ wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
}
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ["测试说明"],
  ["本文件不包含英语成绩列，用于验证动态科目识别。"],
  ["前三个工作表均应被合并，每个工作表末尾包含只有学号的空尾行。"],
  ["预期有效学生数：24；预期可用科目：语文、数学。"],
]), "使用说明");
XLSX.writeFile(workbook, outputPath);

const check = XLSX.read(readFileSync(outputPath), { type: "buffer", cellDates: false });
const sheetNames = check.SheetNames;
const dataSheets = sheetNames.filter((name) => name !== "使用说明");
const students = dataSheets.flatMap((name) => {
  const rows = XLSX.utils.sheet_to_json(check.Sheets[name], { header: 1, defval: null });
  return rows.slice(3).filter((row) => row[1]);
});
if (dataSheets.length !== 3 || students.length !== 24 || students.some((row) => row.length > 6)) {
  throw new Error(`测试文件校验失败：工作表 ${dataSheets.length}，学生 ${students.length}`);
}
console.log(`Generated ${outputPath}: ${dataSheets.length} data sheets, ${students.length} students, no English column.`);
