import { z } from "zod";
import { SUBJECTS } from "./types";

const subjectSchema = z.enum(SUBJECTS);

export const studentSchema = z.object({
  id: z.string().min(1),
  originalId: z.string().min(1).optional(),
  sourceSheet: z.string().min(1).optional(),
  name: z.string().min(1),
  gender: z.enum(["男", "女", "其他"]),
  scores: z.object({
    chinese: z.number().min(0).max(100).nullable(),
    math: z.number().min(0).max(100).nullable(),
    english: z.number().min(0).max(100).nullable(),
  }),
  totalScore: z.number().min(0).max(300),
  remark: z.string(),
  sourceRow: z.number().int().positive(),
});

export const classingRulesSchema = z.object({
  classCount: z.number().int().positive(),
  enabledSubjects: z.array(subjectSchema),
  mustLinkGroups: z.array(z.object({
    id: z.string().min(1),
    studentIds: z.array(z.string().min(1)).min(2, "每个指定同班组至少需要 2 个学号"),
  })),
  cannotLinkGroups: z.array(z.object({
    id: z.string().min(1),
    studentIds: z.array(z.string().min(1)).min(2, "每个排斥组至少需要 2 个学号"),
  })),
  remarkBalancingEnabled: z.boolean(),
});

export const assignRequestSchema = z.object({
  jobId: z.string().uuid(),
  rules: classingRulesSchema,
});
