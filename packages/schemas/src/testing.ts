import { z } from 'zod';
import { uuid } from './common.js';

export const TEST_CASE_TYPES = [
  'functional',
  'security',
  'ui',
  'api',
  'performance',
  'usability',
] as const;
export const testCaseTypeSchema = z.enum(TEST_CASE_TYPES);

export const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export const prioritySchema = z.enum(PRIORITIES);

export const testCaseSchema = z.object({
  suiteId: uuid.optional(),
  title: z.string().trim().min(3, 'Title is required').max(150),
  module: z
    .enum([
      'auth',
      'appointments',
      'consent',
      'video',
      'prescriptions',
      'payments',
      'ehr',
      'rbac',
      'audit',
      'fhir',
      'testing-dashboard',
    ]),
  priority: prioritySchema,
  type: testCaseTypeSchema,
  preconditions: z.string().trim().max(500).optional().default(''),
  steps: z.array(z.string().trim().min(1).max(400)).min(1, 'At least one step'),
  expectedResult: z.string().trim().min(3, 'Expected result is required').max(500),
});

export const testSuiteSchema = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().max(300).optional().default(''),
});

export const testRunSchema = z.object({
  suiteId: uuid,
});

export const EXECUTION_STATUSES = ['PASS', 'FAIL', 'BLOCKED', 'SKIPPED', 'NOT_RUN'] as const;
export const executionStatusSchema = z.enum(EXECUTION_STATUSES);

export const testExecutionSchema = z.object({
  runId: uuid,
  caseId: uuid,
  status: executionStatusSchema,
  actualResult: z.string().trim().max(500).optional().default(''),
});

export const DEFECT_STATUSES = [
  'NEW',
  'ASSIGNED',
  'FIXED',
  'VERIFIED',
  'CLOSED',
  'REJECTED',
] as const;
export const defectStatusSchema = z.enum(DEFECT_STATUSES);

export const SEVERITIES = ['trivial', 'minor', 'major', 'critical', 'blocker'] as const;
export const severitySchema = z.enum(SEVERITIES);

export const defectSchema = z.object({
  executionId: uuid.optional(),
  caseId: uuid.optional(),
  title: z.string().trim().min(3, 'Title is required').max(150),
  description: z.string().trim().min(5, 'Describe the defect').max(2000),
  severity: severitySchema,
  priority: prioritySchema,
  stepsToReproduce: z.string().trim().max(1000).optional().default(''),
});

export const defectUpdateSchema = z.object({
  status: defectStatusSchema,
  assignedTo: uuid.optional(),
  resolutionNotes: z.string().trim().max(1000).optional().default(''),
});

export type TestCaseInput = z.infer<typeof testCaseSchema>;
export type DefectInput = z.infer<typeof defectSchema>;
