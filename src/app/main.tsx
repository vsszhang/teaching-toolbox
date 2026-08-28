import React, { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { SUBJECTS, type AssignmentResult, type ClassingRules, type Student, type Subject } from "../shared/types";
import { validateClassingRules } from "../modules/classing/validation/rules";
import { SCORE_BANDS } from "../modules/classing/algorithm/preprocess";
import "./styles.css";

export function parseGroups(text: string): string[][] {
  return text.split(/[\n;；]+/).map((line) => line.split(/[，,]/).map((id) => id.trim()).filter(Boolean)).filter((ids) => ids.length > 0);
}

export function App() {
  const [message, setMessage] = useState("请先上传成绩 Excel 文件");
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [jobId, setJobId] = useState("");
  const [assignment, setAssignment] = useState<AssignmentResult | null>(null);
  const [classCount, setClassCount] = useState(2);
  const [availableSubjects, setAvailableSubjects] = useState<Subject[]>([...SUBJECTS]);
  const [enabledSubjects, setEnabledSubjects] = useState<Subject[]>([...SUBJECTS]);
  const [mustLinkText, setMustLinkText] = useState("");
  const [cannotLinkText, setCannotLinkText] = useState("");

  const rules = useMemo<ClassingRules>(() => ({
    classCount,
    enabledSubjects,
    mustLinkGroups: parseGroups(mustLinkText).map((studentIds, index) => ({ id: `must-${index + 1}`, studentIds })),
    cannotLinkGroups: parseGroups(cannotLinkText).map((studentIds, index) => ({ id: `cannot-${index + 1}`, studentIds })),
    remarkBalancingEnabled: true,
  }), [cannotLinkText, classCount, enabledSubjects, mustLinkText]);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setMessage("正在上传并校验 Excel...");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await fetch("/api/classing/import", { method: "POST", body: formData });
      const payload = await response.json() as { jobId?: string; students?: unknown[]; sheetNames?: string[]; availableSubjects?: Subject[]; validation?: { issues: { message: string }[] }; error?: string };
      if (!response.ok && !payload.validation) throw new Error(payload.error ?? "导入失败");
      const issueCount = payload.validation?.issues.length ?? 0;
      setStudents((payload.students ?? []) as Student[]);
      const detectedSubjects = payload.availableSubjects ?? SUBJECTS;
      setAvailableSubjects([...detectedSubjects]);
      setEnabledSubjects([...detectedSubjects]);
      setJobId(payload.jobId ?? "");
      setAssignment(null);
      const sheetMessage = payload.sheetNames?.length ? `，已合并 ${payload.sheetNames.length} 个工作表` : "";
      const validationMessages = [...new Set(payload.validation?.issues.map((issue) => issue.message) ?? [])];
      const detailMessage = validationMessages.length ? ` ${validationMessages.join("；")}` : "";
      setMessage(`已读取 ${payload.students?.length ?? 0} 名学生${sheetMessage}，发现 ${issueCount} 个校验问题。${detailMessage}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导入失败");
    } finally {
      setLoading(false);
    }
  }

  function validateRules() {
    const issues = validateClassingRules(students, rules);
    setMessage(issues.length ? issues.map((issue) => issue.message).join("；") : "分班规则校验通过，可以开始计算。");
  }

  async function runAssignment() {
    const issues = validateClassingRules(students, rules);
    if (issues.length) {
      setMessage(issues.map((issue) => issue.message).join("；"));
      return;
    }
    setLoading(true);
    setMessage("正在计算分班方案...");
    try {
      const response = await fetch("/api/classing/assign", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, rules }) });
      const payload = await response.json() as { assignment?: AssignmentResult; error?: string; issues?: { message: string }[] };
      if (!response.ok || !payload.assignment) throw new Error(payload.error ?? payload.issues?.map((issue) => issue.message).join("；") ?? "分班失败");
      setAssignment(payload.assignment);
      setMessage(payload.assignment.status === "complete" ? "分班完成，所有目标均已满足。" : payload.assignment.status === "best-effort" ? "已生成最佳可行方案，请查看未满足目标。" : "当前规则不可行，请查看冲突信息。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "分班失败");
    } finally {
      setLoading(false);
    }
  }

  async function downloadExport() {
    setLoading(true);
    try {
      const response = await fetch("/api/classing/export", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId }) });
      if (!response.ok) throw new Error("导出失败，请重新计算分班");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "分班结果.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage("Excel 已生成并开始下载。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导出失败");
    } finally {
      setLoading(false);
    }
  }

  const nameById = new Map(students.map((student) => [student.id, student.name]));
  const statusLabel = assignment?.status === "complete" ? "完全满足" : assignment?.status === "best-effort" ? "最佳可行" : "规则不可行";

  return (
    <main className="page-shell">
      <section className="hero">
        <p className="eyebrow">TEACHER TOOLKIT / CLASSING</p>
        <h1>教师分班工具</h1>
        <p className="subtitle">上传成绩表，先完成数据校验，再进入分班规则设置。</p>
        <label className="upload-button">
          {loading ? "正在处理..." : "选择 Excel 文件"}
          <input type="file" accept=".xlsx,.xls" onChange={handleUpload} disabled={loading} />
        </label>
        <p className="status" role="status">{message}</p>
        {students.length > 0 && (
          <section className="rules-panel" aria-label="分班规则设置">
            <h2>分班规则设置</h2>
            <p className="student-preview">已导入 {students.length} 名学生，当前任务可以继续配置。</p>
            <label>分成几个班<input type="number" min="1" max={students.length} value={classCount} onChange={(event) => setClassCount(Number(event.target.value))} /></label>
            <fieldset><legend>参与均衡计算的科目</legend>{availableSubjects.length ? availableSubjects.map((subject) => <label className="checkbox-label" key={subject}><input type="checkbox" checked={enabledSubjects.includes(subject)} onChange={(event) => setEnabledSubjects((current) => event.target.checked ? [...current, subject] : current.filter((item) => item !== subject))} />{subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}</label>) : <p>未检测到科目，将按人数、性别和特殊学生规则分班。</p>}</fieldset>
            <label className="checkbox-label"><input type="checkbox" checked readOnly disabled />按“调皮、不爱学习、身体特殊”类型均衡分配</label>
            <label>指定同班学号（每行一组，逗号分隔）<textarea value={mustLinkText} onChange={(event) => setMustLinkText(event.target.value)} placeholder="例如：1,2\n3,4" /></label>
            <label>不能同班学号（每行一组，逗号分隔）<textarea value={cannotLinkText} onChange={(event) => setCannotLinkText(event.target.value)} placeholder="例如：5,6\n7,8" /></label>
            <div className="action-row"><button type="button" className="secondary-button" onClick={validateRules} disabled={loading}>校验当前规则</button><button type="button" className="primary-button" onClick={runAssignment} disabled={loading || !jobId}>开始分班</button></div>
          </section>
        )}
        {assignment && (
          <section className="result-panel" aria-label="分班结果">
            <div className="result-heading"><div><p className="eyebrow">ASSIGNMENT RESULT</p><h2>分班结果：{statusLabel}</h2></div><button type="button" className="primary-button" onClick={downloadExport} disabled={loading}>导出 Excel</button></div>
            {assignment.unmetGoals.length > 0 && <div className="warning-box"><strong>未满足目标</strong><ul>{assignment.unmetGoals.map((goal) => <li key={goal}>{goal}</li>)}</ul></div>}
            {assignment.conflicts.length > 0 && <div className="error-box"><strong>规则冲突</strong><ul>{assignment.conflicts.map((conflict) => <li key={conflict.code + conflict.message}>{conflict.message}</li>)}</ul></div>}
            <div className="metrics-grid">{assignment.metrics.map((metric) => <article className="metric-card" key={metric.className}><h3>{metric.className}</h3><p>人数：{metric.studentCount}　男：{metric.genderCounts.男}　女：{metric.genderCounts.女}</p><p>{enabledSubjects.map((subject) => `${subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}均分 ${metric.subjectAverages[subject] ?? "-"}`).join("　")}</p><details><summary>查看各科分数段</summary>{enabledSubjects.map((subject) => <p key={subject}>{subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}：{SCORE_BANDS.map((band) => `${band} ${metric.subjectBands[subject]?.[band] ?? 0}人`).join("，")}</p>)}</details><details><summary>查看名单</summary><ul>{assignment.assignments.find((item) => item.className === metric.className)?.studentIds.map((studentId) => <li key={studentId}>{studentId}　{nameById.get(studentId) ?? "未知学生"}</li>)}</ul></details></article>)}</div>
          </section>
        )}
      </section>
    </main>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
