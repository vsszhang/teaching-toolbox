import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildServer } from "../src/server/index";

describe("Fastify server", () => {
  it("exposes a health endpoint", async () => {
    const app = buildServer();
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok" });
    await app.close();
  });

  it("accepts a screenshot-shaped workbook through the import API", async () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["三年级成绩"], [], ["学号", "姓名", "性别", "语文", "数学", "英语", "备注"],
      [1, "张三", "男", 80, 81, 82, ""],
    ]), "成绩");
    const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
    const app = buildServer();
    const boundary = "----teacher-classing-test";
    const prefix = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="成绩.xlsx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`;
    const suffix = `\r\n--${boundary}--\r\n`;
    const payloadBytes = Buffer.concat([Buffer.from(prefix), Buffer.from(bytes), Buffer.from(suffix)]);
    const response = await app.inject({
      method: "POST",
      url: "/api/classing/import",
      headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      payload: payloadBytes,
    });
    const payload = response.json() as { jobId?: string; validation?: { valid: boolean }; students?: unknown[] };
    expect(response.statusCode).toBe(200);
    expect(payload.jobId).toBeTypeOf("string");
    expect(payload.validation?.valid).toBe(true);
    expect(payload.students).toHaveLength(1);
    await app.close();
  });
});
