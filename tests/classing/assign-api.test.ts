import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { buildServer } from "../../src/server/index";

function multipartWorkbook() {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ["三年级成绩"], [], ["学号", "姓名", "性别", "语文", "数学", "英语", "备注"],
    [1, "张三", "男", 90, 90, 90, ""], [2, "李四", "女", 80, 80, 80, ""],
    [3, "王五", "男", 70, 70, 70, ""], [4, "赵六", "女", 60, 60, 60, ""],
  ]), "成绩");
  const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
  const boundary = "----assign-api-test";
  const prefix = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="成绩.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`;
  const suffix = `\r\n--${boundary}--\r\n`;
  return { boundary, payload: Buffer.concat([Buffer.from(prefix), Buffer.from(bytes), Buffer.from(suffix)]) };
}

describe("assign API", () => {
  it("rejects malformed and unknown jobs before running the algorithm", async () => {
    const app = buildServer();
    const malformed = await app.inject({ method: "POST", url: "/api/classing/assign", payload: {} });
    expect(malformed.statusCode).toBe(400);
    const unknown = await app.inject({ method: "POST", url: "/api/classing/assign", payload: { jobId: "00000000-0000-4000-8000-000000000000", rules: { classCount: 2, enabledSubjects: ["chinese"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true } } });
    expect(unknown.statusCode).toBe(404);
    await app.close();
  });

  it("runs the validated pipeline and returns assignments, metrics and unmet goals", async () => {
    const app = buildServer();
    const workbook = multipartWorkbook();
    const imported = await app.inject({ method: "POST", url: "/api/classing/import", headers: { "content-type": `multipart/form-data; boundary=${workbook.boundary}` }, payload: workbook.payload });
    const jobId = imported.json().jobId as string;
    const response = await app.inject({ method: "POST", url: "/api/classing/assign", payload: { jobId, rules: { classCount: 2, enabledSubjects: ["chinese", "math", "english"], mustLinkGroups: [], cannotLinkGroups: [], remarkBalancingEnabled: true } } });
    const body = response.json() as { assignment: { assignments: unknown[]; metrics: unknown[]; summary: { goals: unknown[] }; status: string } };
    expect(response.statusCode).toBe(200);
    expect(body.assignment.assignments).toHaveLength(2);
    expect(body.assignment.metrics).toHaveLength(2);
    expect(body.assignment.summary.goals.length).toBeGreaterThan(0);
    expect(["complete", "best-effort", "infeasible"]).toContain(body.assignment.status);
    const exported = await app.inject({ method: "POST", url: "/api/classing/export", payload: { jobId } });
    expect(exported.statusCode).toBe(200);
    expect(exported.headers["content-type"]).toContain("spreadsheetml");
    expect(exported.rawPayload.subarray(0, 2).toString()).toBe("PK");
    const invalidExport = await app.inject({ method: "POST", url: "/api/classing/export", payload: { jobId: "00000000-0000-4000-8000-000000000000" } });
    expect(invalidExport.statusCode).toBe(404);
    await app.close();
  });
});
