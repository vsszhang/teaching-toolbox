import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, parseGroups } from "../../src/app/main";
import type { Student } from "../../src/shared/types";

const student: Student = {
  id: "1", name: "张三", gender: "男", scores: { chinese: 80, math: 81, english: 82 }, totalScore: 243, remark: "", sourceRow: 4,
};
const secondStudent: Student = { ...student, id: "2", name: "李四", gender: "女", sourceRow: 5 };

describe("rules configuration UI", () => {
  afterEach(() => cleanup());

  it("parses Chinese and English delimiters in rule groups", () => {
    expect(parseGroups("135，148,154；200\n201, 202")).toEqual([["135", "148", "154"], ["200"], ["201", "202"]]);
  });

  it("shows rule controls after import and validates must/cannot conflicts", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ students: [student], validation: { issues: [] }, jobId: "job-1" }),
    }));
    render(<App />);

    const fileInput = screen.getByLabelText("选择 Excel 文件") as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [new File(["xlsx"], "成绩.xlsx")] } });
    expect(await screen.findByRole("heading", { name: "分班规则设置" })).toBeTruthy();

    const classCountInput = screen.getByLabelText("分成几个班") as HTMLInputElement;
    fireEvent.change(classCountInput, { target: { value: "2" } });
    const mustLinkInput = screen.getByLabelText(/指定同班学号/);
    const cannotLinkInput = screen.getByLabelText(/不能同班学号/);
    fireEvent.change(mustLinkInput, { target: { value: "1,2" } });
    fireEvent.change(cannotLinkInput, { target: { value: "1,2" } });
    fireEvent.click(screen.getByRole("button", { name: "校验当前规则" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("排斥组 cannot-1 与指定同班组冲突"));
    expect((screen.getByLabelText("按“调皮、不爱学习、身体特殊”类型均衡分配") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("语文") as HTMLInputElement).checked).toBe(true);
  });

  it("runs the assignment flow and displays a result state", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ students: [student, secondStudent], validation: { issues: [] }, jobId: "job-2" }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ assignment: { status: "complete", assignments: [{ className: "1班", studentIds: ["1"] }, { className: "2班", studentIds: ["2"] }], metrics: [{ className: "1班", studentCount: 1, genderCounts: { 男: 1, 女: 0, 其他: 0 }, subjectAverages: { chinese: 80, math: 81, english: 82 }, subjectBands: { chinese: {}, math: {}, english: {} }, remarkCounts: {} }, { className: "2班", studentCount: 1, genderCounts: { 男: 0, 女: 1, 其他: 0 }, subjectAverages: { chinese: 80, math: 81, english: 82 }, subjectBands: { chinese: {}, math: {}, english: {} }, remarkCounts: {} }], summary: { maxStudentCountDifference: 0, maxGenderCountDifference: 1, maxGenderRatioDifference: 1, subjectAverageDifferences: { chinese: 0, math: 0, english: 0 }, subjectBandDifferences: { chinese: 0, math: 0, english: 0 }, maxRemarkDifference: 0, goals: [] }, unmetGoals: [], conflicts: [] } }) }));
    render(<App />);
    fireEvent.change(screen.getByLabelText("选择 Excel 文件"), { target: { files: [new File(["xlsx"], "成绩.xlsx")] } });
    expect(await screen.findByRole("heading", { name: "分班规则设置" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "开始分班" }));
    expect(await screen.findByRole("heading", { name: "分班结果：完全满足" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "导出 Excel" })).toBeTruthy();
  });
});
