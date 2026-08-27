import type { Assignment, AssignmentResult, ClassMetrics, ClassingRules, Gender, MetricGoal, MetricSummary, Student, Subject } from "../../../shared/types";
import { SUBJECTS, SPECIAL_REMARK_TYPES } from "../../../shared/types";
import { SCORE_BANDS, scoreBand } from "./preprocess";

const emptyGenderCounts = (): Record<Gender, number> => ({ 男: 0, 女: 0, 其他: 0 });
const round = (value: number): number => Math.round(value * 1000) / 1000;

function range(values: number[]): number {
  if (!values.length) return 0;
  return round(Math.max(...values) - Math.min(...values));
}

function maxRecordDifference(records: Record<string, number>[], keys: string[]): number {
  return Math.max(0, ...keys.map((key) => range(records.map((record) => record[key] ?? 0))));
}

function subjectAverageDifference(metrics: ClassMetrics[], subject: Subject): number {
  return range(metrics.map((metric) => metric.subjectAverages[subject] ?? 0));
}

function subjectBandDifference(metrics: ClassMetrics[], subject: Subject): number {
  return Math.max(0, ...SCORE_BANDS.map((band) => range(metrics.map((metric) => metric.subjectBands[subject]?.[band] ?? 0))));
}

function makeGoals(summary: Omit<MetricSummary, "goals">, rules: ClassingRules): MetricGoal[] {
  const goals: MetricGoal[] = [
    { code: "class-count", label: "班级人数最大差不超过 1 人", actual: summary.maxStudentCountDifference, target: 1, satisfied: summary.maxStudentCountDifference <= 1 },
    { code: "gender-count", label: "男女人数最大差不超过 1 人", actual: summary.maxGenderCountDifference, target: 1, satisfied: summary.maxGenderCountDifference <= 1 },
  ];
  for (const subject of rules.enabledSubjects) {
    const averageDifference = summary.subjectAverageDifferences[subject] ?? 0;
    const bandDifference = summary.subjectBandDifferences[subject] ?? 0;
    goals.push({ code: `${subject}-average`, label: `${subject}平均分最大差不超过 0.5 分`, actual: averageDifference, target: 0.5, satisfied: averageDifference <= 0.5 });
    goals.push({ code: `${subject}-bands`, label: `${subject}各分段人数最大差不超过 1 人`, actual: bandDifference, target: 1, satisfied: bandDifference <= 1 });
  }
  goals.push({ code: "remarks", label: "相同备注类别最大差不超过 1 人", actual: summary.maxRemarkDifference, target: 1, satisfied: summary.maxRemarkDifference <= 1 });
  return goals;
}

export function calculateMetrics(students: Student[], assignments: Assignment[], rules: ClassingRules): { metrics: ClassMetrics[]; summary: MetricSummary } {
  const studentMap = new Map(students.map((student) => [student.id, student]));
  const metrics = assignments.map((assignment): ClassMetrics => {
    const members = assignment.studentIds.map((studentId) => studentMap.get(studentId)).filter((student): student is Student => Boolean(student));
    const genderCounts = emptyGenderCounts();
    const subjectAverages: Partial<Record<Subject, number>> = {};
    const subjectBands: Partial<Record<Subject, Record<string, number>>> = {};
    for (const subject of rules.enabledSubjects) {
      subjectAverages[subject] = 0;
      subjectBands[subject] = Object.fromEntries(SCORE_BANDS.map((band) => [band, 0]));
    }
    const remarkCounts: Record<string, number> = {};
    for (const student of members) {
      genderCounts[student.gender] += 1;
      for (const subject of rules.enabledSubjects) {
        const score = student.scores[subject];
        if (score === null) continue;
        subjectAverages[subject] = (subjectAverages[subject] ?? 0) + score;
        subjectBands[subject]![scoreBand(score)] += 1;
      }
      if (SPECIAL_REMARK_TYPES.includes(student.remark as (typeof SPECIAL_REMARK_TYPES)[number])) {
        remarkCounts[student.remark] = (remarkCounts[student.remark] ?? 0) + 1;
      }
    }
    for (const subject of rules.enabledSubjects) {
      const validCount = members.filter((member) => member.scores[subject] !== null).length;
      subjectAverages[subject] = validCount ? round((subjectAverages[subject] ?? 0) / validCount) : 0;
    }
    return { className: assignment.className, studentCount: members.length, genderCounts, subjectAverages, subjectBands, remarkCounts };
  });

  const maxGenderCountDifference = maxRecordDifference(metrics.map((metric) => metric.genderCounts), ["男", "女"]);
  const maxGenderRatioDifference = range(metrics.map((metric) => metric.studentCount ? metric.genderCounts.女 / metric.studentCount : 0));
  const subjectAverageDifferences = Object.fromEntries(rules.enabledSubjects.map((subject) => [subject, subjectAverageDifference(metrics, subject)])) as Partial<Record<Subject, number>>;
  const subjectBandDifferences = Object.fromEntries(rules.enabledSubjects.map((subject) => [subject, subjectBandDifference(metrics, subject)])) as Partial<Record<Subject, number>>;
  const remarkKeys = [...new Set(metrics.flatMap((metric) => Object.keys(metric.remarkCounts)))];
  const maxRemarkDifference = maxRecordDifference(metrics.map((metric) => metric.remarkCounts), remarkKeys);
  const baseSummary = { maxStudentCountDifference: range(metrics.map((metric) => metric.studentCount)), maxGenderCountDifference, maxGenderRatioDifference: round(maxGenderRatioDifference), subjectAverageDifferences, subjectBandDifferences, maxRemarkDifference };
  return { metrics, summary: { ...baseSummary, goals: makeGoals(baseSummary, rules) } };
}

export function assignmentStatus(summary: MetricSummary, conflicts: AssignmentResult["conflicts"]): AssignmentResult["status"] {
  if (conflicts.length) return "infeasible";
  return summary.goals.every((goal) => goal.satisfied) ? "complete" : "best-effort";
}
