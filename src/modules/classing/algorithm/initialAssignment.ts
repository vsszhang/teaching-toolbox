import type { Assignment, ClassingRules, Student } from "../../../shared/types";
import { preprocessStudents, type AssignmentUnit } from "./preprocess";

function genderImbalance(units: AssignmentUnit[], targetGenderRatio: number): number {
  const totalStudents = units.reduce((sum, unit) => sum + unit.studentIds.length, 0);
  const femaleCount = units.reduce((sum, unit) => sum + (unit.genderCounts["女"] ?? 0), 0);
  const femaleRatio = totalStudents ? femaleCount / totalStudents : 0;
  return Math.abs(femaleRatio - targetGenderRatio);
}

export function assignInitial(students: Student[], rules: ClassingRules): Assignment[] {
  const { units } = preprocessStudents(students, rules);
  const assignments: Assignment[] = Array.from({ length: rules.classCount }, (_, index) => ({ className: `${index + 1}班`, studentIds: [] }));
  const targetFemaleRatio = students.length ? students.filter((student) => student.gender === "女").length / students.length : 0;
  const sortedUnits = [...units].sort((a, b) => b.totalScore - a.totalScore || a.id.localeCompare(b.id));

  for (const unit of sortedUnits) {
    const ranked = assignments.map((assignment, index) => ({
      index,
      assignment,
      count: assignment.studentIds.length,
      genderScore: genderImbalance(units.filter((candidate) => candidate.studentIds.some((id) => assignment.studentIds.includes(id))), targetFemaleRatio),
    })).sort((a, b) => a.count - b.count || a.genderScore - b.genderScore || a.index - b.index);
    ranked[0].assignment.studentIds.push(...unit.studentIds);
  }
  return assignments;
}
