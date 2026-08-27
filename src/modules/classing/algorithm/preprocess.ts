import { SPECIAL_REMARK_TYPES, type ClassingRules, type Student, type Subject } from "../../../shared/types";

export const SCORE_BANDS = ["95-100", "90-94", "80-89", "70-79", "60-69", "0-59"] as const;
export type ScoreBand = (typeof SCORE_BANDS)[number];

export interface AssignmentUnit {
  id: string;
  studentIds: string[];
  totalScore: number;
  genderCounts: Record<string, number>;
  scores: Record<Subject, number>;
  bandCounts: Partial<Record<Subject, Record<ScoreBand, number>>>;
  remarks: string[];
}

export interface PreprocessedStudents {
  units: AssignmentUnit[];
  studentById: Map<string, Student>;
}

export function scoreBand(score: number): ScoreBand {
  if (score >= 95) return "95-100";
  if (score >= 90) return "90-94";
  if (score >= 80) return "80-89";
  if (score >= 70) return "70-79";
  if (score >= 60) return "60-69";
  return "0-59";
}

export function preprocessStudents(students: Student[], rules: ClassingRules): PreprocessedStudents {
  const studentById = new Map(students.map((student) => [student.id, student]));
  const linkedIds = new Set(rules.mustLinkGroups.flatMap((group) => group.studentIds));
  const units: AssignmentUnit[] = [];
  const makeUnit = (id: string, studentIds: string[]) => {
    const members = studentIds.map((studentId) => studentById.get(studentId)).filter((student): student is Student => Boolean(student));
    if (!members.length) return;
    const scoreTotals = { chinese: 0, math: 0, english: 0 };
    const bandCounts: Partial<Record<Subject, Record<ScoreBand, number>>> = {};
    const genderCounts: Record<string, number> = {};
    for (const member of members) {
      for (const subject of ["chinese", "math", "english"] as Subject[]) scoreTotals[subject] += member.scores[subject] ?? 0;
      for (const subject of rules.enabledSubjects) {
        const score = member.scores[subject];
        if (score === null) continue;
        const band = scoreBand(score);
        bandCounts[subject] ??= Object.fromEntries(SCORE_BANDS.map((item) => [item, 0])) as Record<ScoreBand, number>;
        bandCounts[subject]![band] += 1;
      }
      genderCounts[member.gender] = (genderCounts[member.gender] ?? 0) + 1;
    }
    units.push({
      id,
      studentIds,
      totalScore: members.reduce((sum, member) => sum + member.totalScore, 0),
      genderCounts,
      scores: scoreTotals,
      bandCounts,
      remarks: members.map((member) => member.remark).filter((remark): remark is (typeof SPECIAL_REMARK_TYPES)[number] => SPECIAL_REMARK_TYPES.includes(remark as (typeof SPECIAL_REMARK_TYPES)[number])),
    });
  };

  for (const group of rules.mustLinkGroups) makeUnit(`must:${group.id}`, group.studentIds);
  for (const student of students) {
    if (!linkedIds.has(student.id)) makeUnit(`student:${student.id}`, [student.id]);
  }
  return { units, studentById };
}
