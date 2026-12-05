import { useEffect, useState, type ReactNode } from 'react';
import { addDays, todayISO } from '../lib/date';
import { PRIORITIES, PROJECT_STATUSES, priorityLabel, projectStatusLabel } from '../lib/labels';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import type { Priority, Project, ProjectStatus } from '../lib/types';
import { clamp } from '../lib/utils';
import { Button, Field, Input, Modal, Select, Textarea } from './ui';

interface FormState {
  name: string;
  code: string;
  client: string;
  owner: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  startDate: string;
  endDate: string;
  budget: string;
  progress: string;
  tags: string;
}

function emptyForm(code: string): FormState {
  const today = todayISO();
  return {
    name: '',
    code,
    client: '',
    owner: '',
    description: '',
    status: 'planning',
    priority: 'medium',
    startDate: today,
    endDate: addDays(today, 90),
    budget: '',
    progress: '0',
    tags: '',
  };
}

export function ProjectFormModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
}): ReactNode {
  const state = useAppState();
  const store = useStore();
  const [form, setForm] = useState<FormState>(() =>
    emptyForm(`PRJ-${120 + state.projects.length}`),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (project) {
      setForm({
        name: project.name,
        code: project.code,
        client: project.client,
        owner: project.owner,
        description: project.description,
        status: project.status,
        priority: project.priority,
        startDate: project.startDate,
        endDate: project.endDate,
        budget: String(project.budget),
        progress: String(project.progress),
        tags: project.tags.join(', '),
      });
    } else {
      setForm(emptyForm(`PRJ-${120 + state.projects.length}`));
    }
    setErrors({});
  }, [open, project, state.projects.length]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = 'A project name is required.';
    if (!form.code.trim()) nextErrors.code = 'A project code is required.';
    if (!form.startDate) nextErrors.startDate = 'Choose a start date.';
    if (!form.endDate) nextErrors.endDate = 'Choose an end date.';
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      nextErrors.endDate = 'The end date must be after the start date.';
    }
    if (form.budget !== '' && (Number.isNaN(Number(form.budget)) || Number(form.budget) < 0)) {
      nextErrors.budget = 'Enter a budget of zero or more.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const values = {
      name: form.name,
      code: form.code,
      client: form.client,
      owner: form.owner,
      description: form.description,
      status: form.status,
      priority: form.priority,
      startDate: form.startDate,
      endDate: form.endDate,
      budget: Number(form.budget) || 0,
      progress: clamp(Number(form.progress) || 0, 0, 100),
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    if (project) {
      store.updateProject(project.id, values);
      toast({ title: 'Project updated', description: `${values.code} saved.`, tone: 'success' });
    } else {
      store.addProject(values);
      toast({
        title: 'Project created',
        description: `${values.code} added to the portfolio.`,
        tone: 'success',
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit project' : 'New project'}
      description="Projects are the shared spine for tasks, spend, intelligence and reporting."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" error={errors.name} className="sm:col-span-2">
          <Input
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="e.g. Harbour Point redevelopment"
            autoFocus
          />
        </Field>
        <Field label="Project code" error={errors.code} hint="Short identifier used across finance and reports.">
          <Input
            value={form.code}
            onChange={(event) => update('code', event.target.value)}
            placeholder="PRJ-120"
            className="num"
          />
        </Field>
        <Field label="Client">
          <Input
            value={form.client}
            onChange={(event) => update('client', event.target.value)}
            placeholder="Client or business unit"
          />
        </Field>
        <Field label="Owner">
          <Input
            value={form.owner}
            onChange={(event) => update('owner', event.target.value)}
            placeholder="Accountable lead"
          />
        </Field>
        <Field label="Status">
          <Select
            value={form.status}
            onChange={(event) => update('status', event.target.value as ProjectStatus)}
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {projectStatusLabel[status]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select
            value={form.priority}
            onChange={(event) => update('priority', event.target.value as Priority)}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priorityLabel[priority]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Start date" error={errors.startDate}>
          <Input
            type="date"
            value={form.startDate}
            onChange={(event) => update('startDate', event.target.value)}
          />
        </Field>
        <Field label="End date" error={errors.endDate}>
          <Input
            type="date"
            value={form.endDate}
            onChange={(event) => update('endDate', event.target.value)}
          />
        </Field>
        <Field label="Budget" error={errors.budget} hint="Used for burn rate, forecast and variance.">
          <Input
            type="number"
            min={0}
            step={1000}
            value={form.budget}
            onChange={(event) => update('budget', event.target.value)}
            placeholder="0"
            className="num"
          />
        </Field>
        <Field label="Progress" hint="Your reported completion, 0–100%.">
          <Input
            type="number"
            min={0}
            max={100}
            value={form.progress}
            onChange={(event) => update('progress', event.target.value)}
            className="num"
          />
        </Field>
        <Field label="Tags" hint="Comma separated." className="sm:col-span-2">
          <Input
            value={form.tags}
            onChange={(event) => update('tags', event.target.value)}
            placeholder="Infrastructure, Capital"
          />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            rows={3}
            placeholder="Scope, outcome and key constraints"
          />
        </Field>
      </div>
    </Modal>
  );
}
