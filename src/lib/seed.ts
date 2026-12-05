import {
  addDays,
  addMonthsToKey,
  daysBetween,
  monthKeyOf,
  monthKeysBetween,
  monthLabel,
  todayISO,
} from './date';
import { round, uid } from './utils';
import { SCHEMA_VERSION } from './storage';
import type {
  Activity,
  AppState,
  Dataset,
  DatasetColumn,
  DatasetRow,
  Decision,
  Priority,
  Project,
  Task,
  TaskStatus,
  Transaction,
  TransactionStatus,
  TransactionType,
  Workspace,
} from './types';

export interface SeedResult {
  state: AppState;
  datasetRows: Record<string, DatasetRow[]>;
}

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EXPENSE_CATEGORIES = [
  'Contractors',
  'Equipment',
  'Materials',
  'Software',
  'Travel',
  'Office',
];

export function createSeedData(): SeedResult {
  const random = mulberry32(20261205);
  const between = (min: number, max: number) => min + random() * (max - min);
  const intBetween = (min: number, max: number) => Math.floor(between(min, max + 1));
  const now = new Date();
  const today = todayISO();
  const todayDay = now.getDate();
  const dayOffset = (offset: number) => addDays(today, offset);
  const stamp = (daysAgo: number, hoursAgo = 0) =>
    new Date(now.getTime() - daysAgo * 86_400_000 - hoursAgo * 3_600_000).toISOString();

  const workspace: Workspace = {
    name: 'Jatin',
    currency: 'USD',
    locale: 'en-US',
    fiscalYearStartMonth: 1,
    createdAt: stamp(420),
  };

  const projects: Project[] = [
    {
      id: uid('prj'),
      code: 'PRJ-104',
      name: 'Metro Line Extension — Phase 2',
      description:
        'Design-build delivery of 4.2 km of light rail, three stations and a signalling upgrade for the eastern corridor.',
      client: 'City Transit Authority',
      owner: 'Dana Whitfield',
      status: 'active',
      priority: 'critical',
      startDate: dayOffset(-640),
      endDate: dayOffset(-66),
      budget: 2_400_000,
      progress: 62,
      tags: ['Infrastructure', 'Capital', 'Civic'],
      createdAt: stamp(660),
      updatedAt: stamp(1, 3),
    },
    {
      id: uid('prj'),
      code: 'PRJ-108',
      name: 'Aurora ERP Rollout',
      description:
        'Consolidate finance, procurement and HR onto a single ERP with a staged regional cutover.',
      client: 'Aurora Holdings',
      owner: 'Marcus Chen',
      status: 'active',
      priority: 'high',
      startDate: dayOffset(-157),
      endDate: dayOffset(146),
      budget: 480_000,
      progress: 41,
      tags: ['Transformation', 'Enterprise'],
      createdAt: stamp(190),
      updatedAt: stamp(0, 6),
    },
    {
      id: uid('prj'),
      code: 'PRJ-112',
      name: 'Helios Solar Farm',
      description:
        '88 MW utility-scale photovoltaic farm with battery storage, grid connection and 20-year O&M model.',
      client: 'Helios Energy',
      owner: 'Priya Nair',
      status: 'planning',
      priority: 'medium',
      startDate: dayOffset(41),
      endDate: dayOffset(573),
      budget: 5_200_000,
      progress: 8,
      tags: ['Energy', 'Capital', 'ESG'],
      createdAt: stamp(52),
      updatedAt: stamp(2, 5),
    },
    {
      id: uid('prj'),
      code: 'PRJ-097',
      name: 'Halcyon Brand System',
      description:
        'End-to-end identity system, editorial guidelines and a reusable component library for Halcyon Studios.',
      client: 'Halcyon Studios',
      owner: 'Elena Rossi',
      status: 'active',
      priority: 'medium',
      startDate: dayOffset(-248),
      endDate: dayOffset(15),
      budget: 145_000,
      progress: 78,
      tags: ['Brand', 'Design'],
      createdAt: stamp(270),
      updatedAt: stamp(0, 2),
    },
    {
      id: uid('prj'),
      code: 'PRJ-101',
      name: 'Cobalt Data Platform',
      description:
        'Lakehouse foundation, governed metric layer and self-serve analytics for Cobalt Labs product teams.',
      client: 'Cobalt Labs',
      owner: 'Jonas Berg',
      status: 'on_hold',
      priority: 'high',
      startDate: dayOffset(-307),
      endDate: dayOffset(481),
      budget: 620_000,
      progress: 34,
      tags: ['Data', 'Platform'],
      createdAt: stamp(330),
      updatedAt: stamp(4, 1),
    },
    {
      id: uid('prj'),
      code: 'PRJ-089',
      name: 'Evergreen Retail Fit-out',
      description:
        'Flagship store fit-out including joinery, lighting, AV and back-of-house works across two floors.',
      client: 'Evergreen Retail',
      owner: 'Aisha Rahman',
      status: 'completed',
      priority: 'low',
      startDate: dayOffset(-552),
      endDate: dayOffset(-280),
      budget: 310_000,
      progress: 100,
      tags: ['Retail', 'Delivery'],
      createdAt: stamp(575),
      updatedAt: stamp(268),
    },
    {
      id: uid('prj'),
      code: 'PRJ-115',
      name: 'Lumen Customer Portal',
      description:
        'Self-service portal with billing, support and account insights, connected to the existing billing core.',
      client: 'Lumen Utilities',
      owner: 'Tom Okafor',
      status: 'active',
      priority: 'high',
      startDate: dayOffset(-187),
      endDate: dayOffset(57),
      budget: 275_000,
      progress: 38,
      tags: ['Digital', 'Customer'],
      createdAt: stamp(210),
      updatedAt: stamp(0, 9),
    },
    {
      id: uid('prj'),
      code: 'PRJ-093',
      name: 'Terra Analytics Retainer',
      description:
        'Ongoing analytics partner: monthly insight packs, board reporting and data quality assurance.',
      client: 'Terra Capital',
      owner: 'Lena Fischer',
      status: 'active',
      priority: 'medium',
      startDate: dayOffset(-338),
      endDate: dayOffset(26),
      budget: 96_000,
      progress: 88,
      tags: ['Retainer', 'Analytics'],
      createdAt: stamp(355),
      updatedAt: stamp(1, 1),
    },
  ];

  const projectByCode = new Map(projects.map((project) => [project.code, project]));
  const projectId = (code: string): string => projectByCode.get(code)?.id ?? projects[0].id;

  const tasks: Task[] = [];
  const addTask = (
    code: string,
    title: string,
    status: TaskStatus,
    assignee: string,
    dueOffset: number | null,
    estimateHours: number,
    priority: Priority,
  ): void => {
    const completedDaysAgo = status === 'done' ? intBetween(1, 36) : null;
    const createdDaysAgo =
      completedDaysAgo !== null ? completedDaysAgo + intBetween(5, 34) : intBetween(18, 95);
    tasks.push({
      id: uid('tsk'),
      projectId: projectId(code),
      title,
      status,
      assignee,
      dueDate: dueOffset === null ? null : dayOffset(dueOffset),
      estimateHours,
      priority,
      tags: [],
      createdAt: stamp(createdDaysAgo, intBetween(0, 18)),
      completedAt: completedDaysAgo !== null ? stamp(completedDaysAgo, intBetween(0, 7)) : null,
    });
  };

  addTask('PRJ-104', 'Utility diversion permits', 'done', 'Dana Whitfield', -160, 42, 'high');
  addTask('PRJ-104', 'Segment 4 excavation', 'done', 'Marcus Chen', -84, 120, 'critical');
  addTask('PRJ-104', 'Tunnel lining QA sign-off', 'in_progress', 'Priya Nair', 6, 56, 'high');
  addTask('PRJ-104', 'Track bed concrete pour', 'in_progress', 'Tom Okafor', -2, 88, 'critical');
  addTask('PRJ-104', 'Signalling integration plan', 'review', 'Jonas Berg', 12, 34, 'high');
  addTask('PRJ-104', 'Station canopy steel order', 'todo', 'Aisha Rahman', 18, 16, 'medium');
  addTask('PRJ-104', 'Safety audit — zone B', 'todo', 'Elena Rossi', -5, 24, 'high');
  addTask('PRJ-104', 'Vibration monitoring report', 'done', 'Lena Fischer', -30, 12, 'medium');
  addTask('PRJ-104', 'Contractor milestone claim #4', 'review', 'Dana Whitfield', 4, 10, 'high');
  addTask('PRJ-104', 'Community liaison update', 'todo', 'Priya Nair', 9, 8, 'low');
  addTask('PRJ-104', 'Systems interface workshop', 'done', 'Jonas Berg', -18, 16, 'medium');
  addTask('PRJ-104', 'Handover runbook draft', 'todo', 'Marcus Chen', 25, 22, 'medium');

  addTask('PRJ-108', 'Discovery workshops', 'done', 'Marcus Chen', -110, 60, 'medium');
  addTask('PRJ-108', 'Process mapping — finance', 'done', 'Lena Fischer', -72, 48, 'high');
  addTask('PRJ-108', 'Data migration dry run', 'in_progress', 'Jonas Berg', 8, 64, 'critical');
  addTask('PRJ-108', 'Finance module configuration', 'in_progress', 'Aisha Rahman', 15, 52, 'high');
  addTask('PRJ-108', 'Security review', 'todo', 'Priya Nair', 22, 20, 'high');
  addTask('PRJ-108', 'Training plan review', 'review', 'Elena Rossi', -3, 12, 'medium');
  addTask('PRJ-108', 'UAT script authoring', 'todo', 'Tom Okafor', 28, 36, 'medium');
  addTask('PRJ-108', 'Cutover plan', 'todo', 'Marcus Chen', 40, 24, 'high');

  addTask('PRJ-097', 'Brand audit', 'done', 'Elena Rossi', -200, 36, 'medium');
  addTask('PRJ-097', 'Moodboard exploration', 'done', 'Lena Fischer', -150, 28, 'medium');
  addTask('PRJ-097', 'Identity system refinement', 'in_progress', 'Elena Rossi', 3, 40, 'high');
  addTask('PRJ-097', 'Web component library review', 'review', 'Tom Okafor', 10, 18, 'medium');
  addTask('PRJ-097', 'Guidelines draft', 'todo', 'Aisha Rahman', 14, 30, 'high');
  addTask('PRJ-097', 'Asset export & packaging', 'done', 'Priya Nair', -22, 14, 'low');
  addTask('PRJ-097', 'Client presentation', 'todo', 'Elena Rossi', -1, 6, 'high');

  addTask('PRJ-101', 'Platform assessment', 'done', 'Jonas Berg', -180, 60, 'high');
  addTask('PRJ-101', 'Architecture draft', 'in_progress', 'Jonas Berg', 30, 48, 'high');
  addTask('PRJ-101', 'Vendor evaluation', 'review', 'Priya Nair', 45, 24, 'medium');
  addTask('PRJ-101', 'Security model', 'todo', 'Marcus Chen', 60, 32, 'high');
  addTask('PRJ-101', 'Migration plan', 'todo', 'Dana Whitfield', 75, 28, 'medium');
  addTask('PRJ-101', 'Cost model review', 'todo', 'Lena Fischer', -4, 10, 'medium');

  addTask('PRJ-089', 'Demolition & strip-out', 'done', 'Aisha Rahman', -430, 80, 'high');
  addTask('PRJ-089', 'Joinery installation', 'done', 'Tom Okafor', -380, 120, 'high');
  addTask('PRJ-089', 'Lighting & AV commissioning', 'done', 'Jonas Berg', -330, 60, 'medium');
  addTask('PRJ-089', 'Back-of-house works', 'done', 'Marcus Chen', -315, 90, 'medium');
  addTask('PRJ-089', 'Snagging & handover', 'done', 'Aisha Rahman', -285, 40, 'high');

  addTask('PRJ-115', 'Requirements workshops', 'done', 'Tom Okafor', -150, 44, 'medium');
  addTask('PRJ-115', 'Information architecture review', 'done', 'Elena Rossi', -96, 30, 'medium');
  addTask('PRJ-115', 'Design system components', 'in_progress', 'Lena Fischer', 6, 48, 'high');
  addTask('PRJ-115', 'Portal shell build', 'in_progress', 'Jonas Berg', 20, 80, 'critical');
  addTask('PRJ-115', 'Authentication integration', 'todo', 'Priya Nair', -2, 36, 'high');
  addTask('PRJ-115', 'Accessibility audit', 'todo', 'Aisha Rahman', 15, 24, 'medium');
  addTask('PRJ-115', 'Beta launch plan', 'todo', 'Tom Okafor', 30, 16, 'medium');

  addTask('PRJ-093', 'Monthly insight pack — November', 'done', 'Lena Fischer', -8, 16, 'medium');
  addTask('PRJ-093', 'Q4 model refresh', 'in_progress', 'Priya Nair', 5, 24, 'high');
  addTask('PRJ-093', 'Board pack review', 'review', 'Dana Whitfield', -2, 8, 'high');
  addTask('PRJ-093', 'Data quality audit', 'done', 'Jonas Berg', -25, 20, 'medium');
  addTask('PRJ-093', '2027 planning workshop', 'todo', 'Lena Fischer', 21, 12, 'low');

  // ---- Transactions -------------------------------------------------------
  const transactions: Transaction[] = [];
  const addTransaction = (
    linkedProjectId: string | null,
    type: TransactionType,
    category: string,
    amount: number,
    date: string,
    description: string,
    reference: string,
    status?: TransactionStatus,
  ): void => {
    const isRecent = daysBetween(date, today) <= 20;
    const resolvedStatus: TransactionStatus =
      status ??
      (isRecent
        ? random() < 0.45
          ? 'pending'
          : 'cleared'
        : random() < 0.82
          ? 'reconciled'
          : 'cleared');
    transactions.push({
      id: uid('txn'),
      projectId: linkedProjectId,
      type,
      category,
      amount: round(Math.abs(amount), 2),
      date,
      description,
      status: resolvedStatus,
      reference,
      createdAt: stamp(Math.max(0, daysBetween(date, today)), intBetween(0, 12)),
    });
  };

  const spendPlans: Array<{ code: string; factor: number; monthLimit?: number }> = [
    { code: 'PRJ-104', factor: 0.8 },
    { code: 'PRJ-108', factor: 1.02 },
    { code: 'PRJ-097', factor: 1.06 },
    { code: 'PRJ-101', factor: 1.0, monthLimit: 6 },
    { code: 'PRJ-089', factor: 1.04 },
    { code: 'PRJ-115', factor: 0.62 },
    { code: 'PRJ-093', factor: 1.02 },
  ];

  for (const plan of spendPlans) {
    const project = projectByCode.get(plan.code);
    if (!project) continue;
    const durationMonths = Math.max(1, (daysBetween(project.startDate, project.endDate) + 1) / 30.4375);
    const monthlyBase = project.budget / durationMonths;
    const windowEnd = project.endDate < today ? project.endDate : today;
    const keys = monthKeysBetween(project.startDate, windowEnd).slice(0, plan.monthLimit ?? 999);
    keys.forEach((key, index) => {
      const day =
        key === monthKeyOf(today)
          ? intBetween(1, Math.max(1, todayDay - 1))
          : intBetween(4, 24);
      const date = `${key}-${String(day).padStart(2, '0')}`;
      const amount = monthlyBase * plan.factor * between(0.9, 1.12);
      addTransaction(
        project.id,
        'expense',
        EXPENSE_CATEGORIES[index % EXPENSE_CATEGORIES.length],
        amount,
        date,
        `${project.name} — ${monthLabel(key)} project costs`,
        `EXP-${project.code.replace('PRJ-', '')}-${String(index + 1).padStart(3, '0')}`,
      );
    });
  }

  // One-off capital commitment
  addTransaction(
    projectId('PRJ-104'),
    'expense',
    'Equipment',
    185_000,
    dayOffset(-48),
    'Tunnel boring consumables & spares',
    'EXP-104-901',
  );
  addTransaction(
    projectId('PRJ-115'),
    'expense',
    'Software',
    18_400,
    dayOffset(-26),
    'Customer portal licences — annual',
    'EXP-115-902',
  );
  addTransaction(
    projectId('PRJ-112'),
    'expense',
    'Contractors',
    25_000,
    dayOffset(-35),
    'Grid connection feasibility study',
    'EXP-112-001',
    'cleared',
  );

  const incomeLabels = [
    'Mobilisation & design acceptance',
    'Delivery milestone',
    'Final acceptance & handover',
  ];
  for (const project of projects) {
    if (project.code === 'PRJ-112') continue;
    const duration = daysBetween(project.startDate, project.endDate);
    [0.25, 0.55, 0.85].forEach((fraction, index) => {
      const milestoneProgress = fraction * 100;
      if (project.progress + 0.5 < milestoneProgress) return;
      const date = addDays(project.startDate, Math.round(duration * fraction));
      if (date > today) return;
      addTransaction(
        project.id,
        'income',
        'Milestone',
        project.budget * 0.48,
        date,
        `${incomeLabels[index]} — ${project.name}`,
        `INV-${project.code.replace('PRJ-', '')}-${index + 1}`,
        'reconciled',
      );
    });
  }

  // Operating overheads, unlinked to projects
  const overheads = [
    { category: 'Office', amount: 8_400, description: 'Studio rent & facilities' },
    { category: 'Software', amount: 5_200, description: 'Platform subscriptions' },
    { category: 'Utilities', amount: 2_100, description: 'Utilities & connectivity' },
    { category: 'Travel', amount: 3_100, description: 'Client travel & accommodation' },
  ];
  const overheadMonthKeys = Array.from({ length: 12 }, (_, index) =>
    addMonthsToKey(monthKeyOf(today), -(11 - index)),
  );
  overheadMonthKeys.forEach((key) => {
    const day = key === monthKeyOf(today) ? intBetween(1, Math.max(1, todayDay - 1)) : intBetween(3, 20);
    overheads.forEach((overhead, index) => {
      addTransaction(
        null,
        'expense',
        overhead.category,
        overhead.amount * between(0.92, 1.08),
        `${key}-${String(day).padStart(2, '0')}`,
        overhead.description,
        `OPS-${key.replace('-', '')}-${index + 1}`,
      );
    });
  });

  // ---- Decisions ----------------------------------------------------------
  const makeDecision = (
    title: string,
    question: string,
    criteriaSpec: Array<[string, number]>,
    optionsSpec: Array<[string, number[]]>,
    notes: string,
    chosenIndex: number | null,
    status: 'draft' | 'decided',
    daysAgo: number,
  ): Decision => {
    const criteria = criteriaSpec.map(([label, weight]) => ({
      id: uid('crit'),
      label,
      weight,
    }));
    const options = optionsSpec.map(([label, scores]) => ({
      id: uid('opt'),
      label,
      scores: Object.fromEntries(criteria.map((criterion, index) => [criterion.id, scores[index] ?? 5])),
    }));
    return {
      id: uid('dec'),
      title,
      question,
      criteria,
      options,
      status,
      chosenOptionId: chosenIndex !== null ? options[chosenIndex]?.id ?? null : null,
      notes,
      createdAt: stamp(daysAgo),
      updatedAt: stamp(Math.max(0, daysAgo - 12), 4),
    };
  };

  const decisions: Decision[] = [
    makeDecision(
      'Q1 analytics warehouse',
      'Which data warehouse should anchor the Q1 analytics platform?',
      [
        ['Total cost of ownership', 5],
        ['Time to value', 4],
        ['Team fit', 3],
        ['Scale ceiling', 4],
      ],
      [
        ['Snowflake', [6, 7, 8, 9]],
        ['BigQuery', [8, 8, 7, 8]],
        ['Databricks', [4, 4, 6, 10]],
        ['Postgres + DuckDB', [10, 9, 8, 4]],
      ],
      'BigQuery leads on cost and speed; Databricks only wins if the ML roadmap hardens. Validate egress assumptions before the final call.',
      null,
      'draft',
      9,
    ),
    makeDecision(
      'Office lease renewal',
      'Should we renew the current office lease, relocate, or move to a hybrid hub model?',
      [
        ['Total occupancy cost', 5],
        ['Flexibility', 3],
        ['Employee experience', 4],
        ['Growth headroom', 2],
      ],
      [
        ['Renew — 3 year term', [7, 4, 7, 5]],
        ['Relocate to Harbour Point', [4, 8, 9, 9]],
        ['Hybrid hub + remote', [9, 8, 5, 7]],
        ['Short renewal — 12 months', [6, 9, 6, 4]],
      ],
      'Renewed for three years with a break option at month 24. Move cost avoided; revisit the footprint after the 2027 headcount plan.',
      0,
      'decided',
      46,
    ),
    makeDecision(
      'Managed detection & response',
      'Which MDR partner should take over 24/7 security monitoring?',
      [
        ['Coverage', 5],
        ['Response SLA', 4],
        ['Cost', 3],
        ['Integration effort', 3],
      ],
      [
        ['NorthPeak MDR', [8, 9, 5, 7]],
        ['Vantage SOC', [7, 7, 8, 8]],
        ['In-house + tooling', [5, 6, 6, 3]],
      ],
      'NorthPeak scores best on coverage and SLA. Request references for a comparable hybrid cloud estate before committing.',
      null,
      'draft',
      4,
    ),
  ];

  // ---- Datasets -----------------------------------------------------------
  const datasets: Dataset[] = [];
  const datasetRows: Record<string, DatasetRow[]> = {};

  const spendColumns: DatasetColumn[] = [
    { key: 'c0', label: 'Project', type: 'string' },
    { key: 'c1', label: 'Code', type: 'string' },
    { key: 'c2', label: 'Owner', type: 'string' },
    { key: 'c3', label: 'Month', type: 'date' },
    { key: 'c4', label: 'Plan', type: 'number' },
    { key: 'c5', label: 'Actual', type: 'number' },
    { key: 'c6', label: 'Variance', type: 'number' },
  ];

  const spendRows: DatasetRow[] = [];
  const planProjects = projects.filter((project) => project.code !== 'PRJ-112');
  const monthKeys = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`);
  for (const project of planProjects) {
    const durationMonths = Math.max(1, (daysBetween(project.startDate, project.endDate) + 1) / 30.4375);
    const monthlyPlan = project.budget / durationMonths;
    for (const key of monthKeys) {
      const actual = transactions
        .filter(
          (transaction) =>
            transaction.projectId === project.id &&
            transaction.type === 'expense' &&
            monthKeyOf(transaction.date) === key,
        )
        .reduce((total, transaction) => total + transaction.amount, 0);
      spendRows.push({
        c0: project.name,
        c1: project.code,
        c2: project.owner,
        c3: `${key}-01`,
        c4: round(monthlyPlan, 2),
        c5: round(actual, 2),
        c6: round(actual - monthlyPlan, 2),
      });
    }
  }
  const spendDatasetId = uid('ds');
  datasetRows[spendDatasetId] = spendRows;
  datasets.push({
    id: spendDatasetId,
    name: 'FY26 Project Spend Plan',
    description:
      'Monthly operating plan versus actual project spend, generated from the live ledger at workspace setup.',
    source: 'import',
    fileName: 'fy26-project-spend-plan.xlsx',
    fileType: 'XLSX',
    projectId: null,
    columns: spendColumns,
    rowCount: spendRows.length,
    createdAt: stamp(11),
  });

  const ledgerColumns: DatasetColumn[] = [
    { key: 'c0', label: 'Description', type: 'string' },
    { key: 'c1', label: 'Date', type: 'date' },
    { key: 'c2', label: 'Amount', type: 'number' },
    { key: 'c3', label: 'Category', type: 'string' },
    { key: 'c4', label: 'Status', type: 'string' },
    { key: 'c5', label: 'Project', type: 'string' },
  ];
  const ledgerRows: DatasetRow[] = transactions
    .filter(
      (transaction) =>
        transaction.type === 'expense' && daysBetween(transaction.date, today) <= 90,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 40)
    .map((transaction) => ({
      c0: transaction.description,
      c1: transaction.date,
      c2: transaction.amount,
      c3: transaction.category,
      c4: transaction.status,
      c5:
        projects.find((project) => project.id === transaction.projectId)?.code ?? 'Unlinked',
    }));
  const ledgerDatasetId = uid('ds');
  datasetRows[ledgerDatasetId] = ledgerRows;
  datasets.push({
    id: ledgerDatasetId,
    name: 'AP Ledger — Last 90 Days',
    description: 'Accounts payable extract used for category and vendor review.',
    source: 'import',
    fileName: 'ap-ledger-q4.csv',
    fileType: 'CSV',
    projectId: null,
    columns: ledgerColumns,
    rowCount: ledgerRows.length,
    createdAt: stamp(6),
  });

  // ---- Activity -----------------------------------------------------------
  const metro = projectByCode.get('PRJ-104');
  const halcyon = projectByCode.get('PRJ-097');
  const activities: Activity[] = [
    {
      id: uid('act'),
      at: stamp(0, 2),
      kind: 'system',
      message: 'Health engine flagged Metro Line Extension — Phase 2 as critical',
      entityId: metro?.id ?? null,
    },
    {
      id: uid('act'),
      at: stamp(0, 6),
      kind: 'finance',
      message: 'Invoice INV-097-2 reconciled for Halcyon Brand System',
      entityId: halcyon?.id ?? null,
    },
    {
      id: uid('act'),
      at: stamp(1, 4),
      kind: 'task',
      message: 'Task "Track bed concrete pour" passed its due date',
      entityId: metro?.id ?? null,
    },
    {
      id: uid('act'),
      at: stamp(2, 1),
      kind: 'data',
      message: 'Dataset "AP Ledger — Last 90 Days" imported (40 rows)',
      entityId: ledgerDatasetId,
    },
    {
      id: uid('act'),
      at: stamp(3, 5),
      kind: 'decision',
      message: 'Decision "Q1 analytics warehouse" updated with new cost scores',
      entityId: decisions[0].id,
    },
    {
      id: uid('act'),
      at: stamp(4, 2),
      kind: 'project',
      message: 'Helios Solar Farm entered planning',
      entityId: projectByCode.get('PRJ-112')?.id ?? null,
    },
    {
      id: uid('act'),
      at: stamp(6, 3),
      kind: 'report',
      message: 'Portfolio review pack generated for FY26 Q4',
      entityId: null,
    },
    {
      id: uid('act'),
      at: stamp(8, 1),
      kind: 'finance',
      message: 'Contractor milestone claim #4 submitted for review',
      entityId: metro?.id ?? null,
    },
  ];

  const state: AppState = {
    version: SCHEMA_VERSION,
    workspace,
    projects,
    tasks,
    transactions,
    decisions,
    datasets,
    activities,
  };

  return { state, datasetRows };
}
