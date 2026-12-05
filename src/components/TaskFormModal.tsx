import { useEffect, useState, type ReactNode } from 'react';
import { todayISO } from '../lib/date';
import { PRIORITIES, TASK_STATUSES, priorityLabel, taskStatusLabel } from '../lib/labels';
import { useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import type { Priority, Task, TaskStatus } from '../lib/types';
import { Button, Field, Input, Modal, Select } from './ui';

interface FormState {
  title: string;
  status: TaskStatus;
  assignee: string;
  dueDate: string;
  estimateHours: string;
  priority: Priority;
}

const initialForm: FormState = {
  title: '',
  status: 'todo',
  assignee: '',
  dueDate: '',
  estimateHours: '',
  priority: 'medium',
};

export function TaskFormModal({
  open,
  onClose,
  projectId,
  task,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  task?: Task | null;
}): ReactNode {
  const store = useStore();
  const [form, setForm] = useState<FormState>(initialForm);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (task) {
      setForm({
        title: task.title,
        status: task.status,
        assignee: task.assignee,
        dueDate: task.dueDate ?? '',
        estimateHours: task.estimateHours ? String(task.estimateHours) : '',
        priority: task.priority,
      });
    } else {
      setForm(initialForm);
    }
    setError('');
  }, [open, task]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = () => {
    if (!form.title.trim()) {
      setError('A task title is required.');
      return;
    }
    const values = {
      projectId,
      title: form.title,
      status: form.status,
      assignee: form.assignee,
      dueDate: form.dueDate || null,
      estimateHours: Number(form.estimateHours) || 0,
      priority: form.priority,
      tags: [],
    };
    if (task) {
      store.updateTask(task.id, values);
      toast({ title: 'Task updated', description: form.title, tone: 'success' });
    } else {
      store.addTask(values);
      toast({ title: 'Task added', description: form.title, tone: 'success' });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      description="Tasks roll up into project health and delivery analytics."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            {task ? 'Save task' : 'Add task'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Task title" error={error} className="sm:col-span-2">
          <Input
            value={form.title}
            onChange={(event) => update('title', event.target.value)}
            placeholder="What needs to happen?"
            autoFocus
          />
        </Field>
        <Field label="Status">
          <Select
            value={form.status}
            onChange={(event) => update('status', event.target.value as TaskStatus)}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {taskStatusLabel[status]}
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
        <Field label="Assignee">
          <Input
            value={form.assignee}
            onChange={(event) => update('assignee', event.target.value)}
            placeholder="Who owns it?"
          />
        </Field>
        <Field label="Due date">
          <Input
            type="date"
            value={form.dueDate}
            min={todayISO()}
            onChange={(event) => update('dueDate', event.target.value)}
          />
        </Field>
        <Field label="Estimate" hint="Estimated effort in hours." className="sm:col-span-2">
          <Input
            type="number"
            min={0}
            step={0.5}
            value={form.estimateHours}
            onChange={(event) => update('estimateHours', event.target.value)}
            placeholder="0"
            className="num"
          />
        </Field>
      </div>
    </Modal>
  );
}
