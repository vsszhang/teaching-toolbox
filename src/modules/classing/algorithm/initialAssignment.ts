import type { Assignment, ClassingRules, Student } from "../../../shared/types";
import { SCORE_BANDS, preprocessStudents, type AssignmentUnit, type ScoreBand } from "./preprocess";

function genderImbalance(units: AssignmentUnit[], targetGenderRatio: number): number {
  const totalStudents = units.reduce((sum, unit) => sum + unit.studentIds.length, 0);
  const femaleCount = units.reduce((sum, unit) => sum + (unit.genderCounts["女"] ?? 0), 0);
  const femaleRatio = totalStudents ? femaleCount / totalStudents : 0;
  return Math.abs(femaleRatio - targetGenderRatio);
}

function bandPenalty(assignments: Assignment[], unitByStudent: Map<string, AssignmentUnit>, units: AssignmentUnit[], rules: ClassingRules, classCount: number): number {
  let penalty = 0;
  for (const assignment of assignments) {
    for (const subject of rules.enabledSubjects) {
      const counts = Object.fromEntries(SCORE_BANDS.map((band) => [band, 0])) as Record<ScoreBand, number>;
      const assignedUnits = [...new Set(assignment.studentIds.map((studentId) => unitByStudent.get(studentId)).filter((member): member is AssignmentUnit => Boolean(member)))];
      for (const member of assignedUnits) {
        for (const band of SCORE_BANDS) counts[band] += member?.bandCounts[subject]?.[band] ?? 0;
      }
      for (const band of SCORE_BANDS) {
        const targetCount = units.reduce((sum, candidate) => sum + (candidate.bandCounts[subject]?.[band] ?? 0), 0) / classCount;
        penalty += (counts[band] - targetCount) ** 2;
      }
    }
  }
  return penalty;
}

export function assignInitial(students: Student[], rules: ClassingRules): Assignment[] {
  const { units } = preprocessStudents(students, rules);
  const unitByStudent = new Map(units.flatMap((unit) => unit.studentIds.map((studentId) => [studentId, unit] as const)));
  const assignments: Assignment[] = Array.from({ length: rules.classCount }, (_, index) => ({ className: `${index + 1}班`, studentIds: [] }));
  const targetFemaleRatio = students.length ? students.filter((student) => student.gender === "女").length / students.length : 0;
  const sortedUnits = [...units].sort((a, b) => b.totalScore - a.totalScore || a.id.localeCompare(b.id));

  for (const unit of sortedUnits) {
    const ranked = assignments.map((assignment, index) => ({
      index,
      assignment,
      count: assignment.studentIds.length,
      genderScore: genderImbalance(units.filter((candidate) => candidate.studentIds.some((id) => assignment.studentIds.includes(id))), targetFemaleRatio),
      bandScore: bandPenalty(assignments.map((candidate) => candidate === assignment ? { ...candidate, studentIds: [...candidate.studentIds, ...unit.studentIds] } : candidate), unitByStudent, units, rules, rules.classCount),
    })).sort((a, b) => a.count - b.count || a.bandScore - b.bandScore || a.genderScore - b.genderScore || a.index - b.index);
    ranked[0].assignment.studentIds.push(...unit.studentIds);
  }
  return assignments;
}
