import fs from "node:fs";
import path from "node:path";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { parseWorkbook } from "../modules/classing/importers/excel";
import { validateStudents } from "../modules/classing/validation/importValidation";
import { validateClassingRules } from "../modules/classing/validation/rules";
import { assignInitial } from "../modules/classing/algorithm/initialAssignment";
import { repairHardConstraints } from "../modules/classing/algorithm/hardConstraints";
import { optimizeAssignment } from "../modules/classing/algorithm/optimizer";
import { createJob, getJob, updateJob } from "./jobStore";
import { assignRequestSchema } from "../shared/schemas";
import type { AssignmentResult } from "../shared/types";
import { exportAssignmentWorkbook } from "../modules/classing/exporters/excelExporter";

export function buildServer() {
  const app = Fastify({ logger: true });
  app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
  const distRoot = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(distRoot)) {
    app.register(fastifyStatic, { root: distRoot, prefix: "/" });
    app.setNotFoundHandler((request, reply) => {
      if (request.method === "GET" && !request.url.startsWith("/api/")) return reply.sendFile("index.html");
      return reply.code(404).send({ error: "Not Found" });
    });
  }

  app.get("/api/health", async () => ({ status: "ok", service: "teacher-classing-tool" }));

  app.post("/api/classing/import", async (request, reply) => {
    const file = await request.file();
    if (!file) return reply.code(400).send({ error: "请上传 Excel 文件" });
    if (!/\.(xlsx|xls)$/i.test(file.filename)) {
      return reply.code(400).send({ error: "仅支持 .xlsx 或 .xls 文件" });
    }
    try {
      const parsed = parseWorkbook(await file.toBuffer());
      const validation = validateStudents(parsed.students, parsed.availableSubjects);
      const job = createJob(parsed.students, validation, parsed.availableSubjects);
      return reply.code(validation.valid ? 200 : 422).send({
        jobId: job.jobId,
        headerRow: parsed.headerRow,
        sheetName: parsed.sheetName,
        sheetNames: parsed.sheetNames,
        availableSubjects: parsed.availableSubjects,
        students: parsed.students,
        validation,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "无法解析 Excel 文件";
      return reply.code(422).send({ error: message });
    }
  });

  app.post("/api/classing/assign", async (request, reply) => {
    const parsedRequest = assignRequestSchema.safeParse(request.body);
    if (!parsedRequest.success) {
      return reply.code(400).send({ error: "分班请求格式不正确", issues: parsedRequest.error.issues });
    }
    const { jobId, rules } = parsedRequest.data;
    const job = getJob(jobId);
    if (!job) return reply.code(404).send({ error: "任务不存在或已过期，请重新导入 Excel" });
    if (!job.validation.valid) return reply.code(422).send({ error: "导入数据存在错误，不能开始分班", validation: job.validation });
    const ruleIssues = validateClassingRules(job.students, rules, job.availableSubjects);
    if (ruleIssues.length) return reply.code(422).send({ error: "分班规则无法执行", issues: ruleIssues });

    const initial = assignInitial(job.students, rules);
    const repaired = repairHardConstraints(job.students, rules, initial);
    const optimized = optimizeAssignment(job.students, rules, repaired.assignments);
    const assignment: AssignmentResult = {
      status: optimized.status,
      assignments: optimized.assignments,
      metrics: optimized.metrics,
      summary: optimized.summary,
      unmetGoals: optimized.unmetGoals,
      conflicts: [...repaired.conflicts, ...optimized.conflicts],
    };
    job.assignment = assignment;
    updateJob(job);
    return reply.code(200).send({ jobId, students: job.students, assignment });
  });

  app.post("/api/classing/export", async (request, reply) => {
    const body = request.body as { jobId?: unknown };
    if (typeof body?.jobId !== "string") return reply.code(400).send({ error: "缺少 jobId" });
    const job = getJob(body.jobId);
    if (!job) return reply.code(404).send({ error: "任务不存在或已过期，请重新导入 Excel" });
    if (!job.assignment) return reply.code(409).send({ error: "当前任务尚未完成分班" });
    const workbook = await exportAssignmentWorkbook(job.students, job.assignment);
    return reply
      .header("content-type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent("分班结果.xlsx")}`)
      .send(workbook);
  });

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  app.listen({ host: process.env.HOST ?? "127.0.0.1", port: Number(process.env.PORT ?? 3100) }).catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
}
