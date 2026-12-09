import { Router, type Request, type Response } from 'express';
import {
  testCaseSchema,
  testSuiteSchema,
  testRunSchema,
  testExecutionSchema,
  defectSchema,
  defectUpdateSchema,
} from '@telemed/schemas';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, badRequest, parseBody } from '../lib/http.js';

export const testingRouter = Router();

testingRouter.use(requireAuth, requireRole('admin'));

/** GET /api/testing/overview — dashboard metrics (computed live) */
testingRouter.get('/overview', async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const [cases, suites, runs, executions, defects] = await Promise.all([
      supabase.from('test_cases').select('id, module, priority, type'),
      supabase.from('test_suites').select('id', { count: 'exact', head: true }),
      supabase.from('test_runs').select('id, status, started_at, completed_at, suite_id'),
      supabase.from('test_executions').select('id, run_id, case_id, status, executed_at'),
      supabase.from('defects').select('id, severity, status, created_at'),
    ]);

    const caseRows = cases.data ?? [];
    const execRows = executions.data ?? [];
    const defectRows = defects.data ?? [];

    const passed = execRows.filter((e) => e.status === 'PASS').length;
    const failed = execRows.filter((e) => e.status === 'FAIL').length;
    const blocked = execRows.filter((e) => e.status === 'BLOCKED').length;

    const byModule: Record<string, { total: number; passed: number; failed: number }> = {};
    const caseById = new Map(caseRows.map((c) => [c.id, c]));
    for (const e of execRows) {
      const mod = caseById.get(e.case_id)?.module ?? 'unknown';
      const m = (byModule[mod] ??= { total: 0, passed: 0, failed: 0 });
      m.total += 1;
      if (e.status === 'PASS') m.passed += 1;
      if (e.status === 'FAIL') m.failed += 1;
    }

    const openDefects = defectRows.filter(
      (d) => !['CLOSED', 'REJECTED'].includes(d.status),
    ).length;

    res.json({
      totals: {
        cases: caseRows.length,
        suites: suites.count ?? 0,
        runs: (runs.data ?? []).length,
        executions: execRows.length,
        passed,
        failed,
        blocked,
        defects: defectRows.length,
        openDefects,
        passRate: execRows.length ? +((passed / execRows.length) * 100).toFixed(1) : 0,
      },
      byModule,
      defectDensity: caseRows.length
        ? +((defectRows.length / caseRows.length).toFixed(2))
        : 0,
    });
  } catch (err) {
    serverError(res, err);
  }
});

/** ── Test suites ── */

testingRouter.get('/suites', async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_suites')
      .select('id, name, description, created_at, test_cases(count)')
      .order('created_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ suites: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.post('/suites', async (req, res) => {
  try {
    const parsed = parseBody(res, testSuiteSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_suites')
      .insert({ name: parsed.name, description: parsed.description, created_by: req.user!.id })
      .select()
      .single();
    if (error) return serverError(res, error);
    res.status(201).json({ suite: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** ── Test cases ── */

testingRouter.get('/cases', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('test_cases')
      .select('*, suites:test_suites(id, name)')
      .order('created_at', { ascending: false });
    if (typeof req.query.module === 'string' && req.query.module) query = query.eq('module', req.query.module);
    if (typeof req.query.priority === 'string' && req.query.priority) query = query.eq('priority', req.query.priority);
    if (typeof req.query.suiteId === 'string' && req.query.suiteId) query = query.eq('suite_id', req.query.suiteId);
    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ cases: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.get('/cases/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_cases')
      .select('*, suites:test_suites(id, name)')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Test case not found');
    res.json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.post('/cases', async (req, res) => {
  try {
    const parsed = parseBody(res, testCaseSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_cases')
      .insert({
        suite_id: parsed.suiteId ?? null,
        title: parsed.title,
        module: parsed.module,
        priority: parsed.priority,
        type: parsed.type,
        preconditions: parsed.preconditions,
        steps: parsed.steps,
        expected_result: parsed.expectedResult,
        created_by: req.user!.id,
      })
      .select()
      .single();
    if (error) return serverError(res, error);
    res.status(201).json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.put('/cases/:id', async (req, res) => {
  try {
    const parsed = parseBody(res, testCaseSchema, { ...req.body, suiteId: req.body?.suiteId || undefined });
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_cases')
      .update({
        suite_id: parsed.suiteId ?? null,
        title: parsed.title,
        module: parsed.module,
        priority: parsed.priority,
        type: parsed.type,
        preconditions: parsed.preconditions,
        steps: parsed.steps,
        expected_result: parsed.expectedResult,
      })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) return serverError(res, error);
    res.json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.delete('/cases/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('test_cases').delete().eq('id', req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: 'Test case deleted' });
  } catch (err) {
    serverError(res, err);
  }
});

/** ── Test runs ── */

testingRouter.get('/runs', async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_runs')
      .select(`
        id, suite_id, status, started_at, completed_at,
        suites:test_suites(name),
        executions:test_executions(status)
      `)
      .order('started_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ runs: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.post('/runs', async (req, res) => {
  try {
    const parsed = parseBody(res, testRunSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();

    // Verify the suite exists
    const { data: suite } = await supabase
      .from('test_suites')
      .select('id')
      .eq('id', parsed.suiteId)
      .single();
    if (!suite) return notFound(res, 'Test suite not found');

    const { data: run, error } = await supabase
      .from('test_runs')
      .insert({ suite_id: parsed.suiteId, run_by: req.user!.id, status: 'RUNNING' })
      .select()
      .single();
    if (error) return serverError(res, error);

    // Pre-create NOT_RUN executions for every case in the suite
    const { data: cases } = await supabase
      .from('test_cases')
      .select('id')
      .eq('suite_id', parsed.suiteId);
    if (cases?.length) {
      await supabase.from('test_executions').insert(
        cases.map((c) => ({ run_id: run.id, case_id: c.id, status: 'NOT_RUN' })),
      );
    }

    res.status(201).json({ run });
  } catch (err) {
    serverError(res, err);
  }
});

/** PUT /api/testing/runs/:id/complete */
testingRouter.put('/runs/:id/complete', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: execs } = await supabase
      .from('test_executions')
      .select('status')
      .eq('run_id', req.params.id);
    const unfinished = (execs ?? []).some((e) => e.status === 'NOT_RUN');
    const { error } = await supabase
      .from('test_runs')
      .update({ status: unfinished ? 'PARTIAL' : 'COMPLETED', completed_at: new Date().toISOString() })
      .eq('id', req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: unfinished ? 'Run closed with unexecuted cases' : 'Run completed' });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/testing/runs/:id/executions */
testingRouter.get('/runs/:id/executions', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('test_executions')
      .select('*, test_cases(id, title, module, priority, type, steps, expected_result)')
      .eq('run_id', req.params.id)
      .order('created_at');
    if (error) return serverError(res, error);
    res.json({ executions: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** PUT /api/testing/executions/:id — record result */
testingRouter.put('/executions/:id', async (req, res) => {
  try {
    const { status, actualResult } = req.body ?? {};
    if (!['PASS', 'FAIL', 'BLOCKED', 'SKIPPED'].includes(status)) {
      return badRequest(res, 'status must be PASS, FAIL, BLOCKED, or SKIPPED');
    }
    if (actualResult != null && typeof actualResult !== 'string') {
      return badRequest(res, 'actualResult must be a string');
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('test_executions')
      .select('id, run_id, case_id')
      .eq('id', req.params.id)
      .single();
    if (!existing) return notFound(res, 'Execution not found');

    const { error } = await supabase
      .from('test_executions')
      .update({
        status,
        actual_result: actualResult ?? '',
        executed_by: req.user!.id,
        executed_at: new Date().toISOString(),
      })
      .eq('id', req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: `Execution recorded: ${status}` });
  } catch (err) {
    serverError(res, err);
  }
});

/** ── Defects ── */

testingRouter.get('/defects', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('defects')
      .select(`
        id, title, description, severity, priority, status, steps_to_reproduce,
        resolution_notes, created_at, updated_at,
        case_id, execution_id,
        cases:test_cases(title, module),
        assignee:profiles!defects_assigned_to_fkey(id, display_name)
      `)
      .order('created_at', { ascending: false });
    if (typeof req.query.status === 'string' && req.query.status) query = query.eq('status', req.query.status);
    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ defects: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.get('/defects/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('defects')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Defect not found');
    res.json({ defect: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.post('/defects', async (req, res) => {
  try {
    const parsed = parseBody(res, defectSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();

    if (parsed.executionId) {
      const { data: exec } = await supabase
        .from('test_executions')
        .select('id, case_id')
        .eq('id', parsed.executionId)
        .single();
      if (!exec) return notFound(res, 'Linked execution not found');
    }

    const { data, error } = await supabase
      .from('defects')
      .insert({
        execution_id: parsed.executionId ?? null,
        case_id: parsed.caseId ?? null,
        title: parsed.title,
        description: parsed.description,
        severity: parsed.severity,
        priority: parsed.priority,
        steps_to_reproduce: parsed.stepsToReproduce,
        status: 'NEW',
        created_by: req.user!.id,
      })
      .select()
      .single();
    if (error) return serverError(res, error);
    res.status(201).json({ defect: data });
  } catch (err) {
    serverError(res, err);
  }
});

testingRouter.put('/defects/:id', async (req, res) => {
  try {
    const parsed = parseBody(res, defectUpdateSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();

    const { error } = await supabase
      .from('defects')
      .update({
        status: parsed.status,
        assigned_to: parsed.assignedTo ?? null,
        resolution_notes: parsed.resolutionNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: 'Defect updated' });
  } catch (err) {
    serverError(res, err);
  }
});
