import { supabase } from "../../lib/supabase";
import {
  offlineStore,
  AccountRoleFenceError,
  type OfflineStore,
  type PendingMutation,
  type PendingMutationInput,
} from "../../lib/offline/offlineStore";
import type { Task, TaskUpdateInput } from "../../hooks/useTasks";
import {
  isProjectMutation,
  markProjectMutationNeedsAttention,
  syncProjectMutation,
  type ProjectMutationSyncClient,
} from "../projects/offlineProjectCommands";

type CommandResult<T> = { data: T | null; error: unknown | null };

export type PersonalTaskSyncClient = {
  getTask?: (taskId: string) => Promise<CommandResult<Task>>;
  insertTask: (task: Task) => Promise<CommandResult<Task> & { recoveredExisting?: boolean }>;
  updateTask: (
    taskId: string,
    updates: TaskUpdateInput,
    baseUpdatedAt: string | null | undefined,
  ) => Promise<CommandResult<Task> & { recoveredExisting?: boolean }>;
  deleteTask: (
    taskId: string,
    baseUpdatedAt: string | null | undefined,
  ) => Promise<CommandResult<unknown>>;
};

type QueuedCommand = {
  task: Task;
  mutation?: PendingMutation;
};

type PersonalTaskPersistence = {
  resourceKey: string;
  snapshot: unknown | ((task: Task) => unknown);
};

type PersonalTaskCreateInput = {
  accountId: string;
  title: string;
  options?: {
    description?: string | null;
    status?: Task["status"];
    priority?: Task["priority"];
    dueDate?: string | null;
    course?: string | null;
  };
  store?: OfflineStore;
  now?: () => Date;
  taskId?: string;
  persistence?: PersonalTaskPersistence;
};

type PersonalTaskUpdateInput = {
  accountId: string;
  task: Task;
  updates: TaskUpdateInput;
  store?: OfflineStore;
  persistence?: PersonalTaskPersistence;
};

type PersonalTaskDeleteInput = {
  accountId: string;
  task: Task;
  store?: OfflineStore;
  persistence?: PersonalTaskPersistence;
};

export type SyncResult = {
  completed: number;
  pending: number;
  needsAttention: number;
};

class MutationRejectedError extends Error {}

function mutationId() {
  return crypto.randomUUID();
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error &&
    "message" in error &&
    typeof error.message === "string"
  )
    return error.message;
  return String(error);
}

export function isTransientError(error: unknown) {
  if (error instanceof TypeError) return true;
  if (error && typeof error === "object") {
    const { status, code } = error as { status?: unknown; code?: unknown };
    if (typeof status === "number" && status >= 500 && status < 600) return true;
    if (typeof code === "string" && (/^PGRST00[0-3]$/.test(code) || /^(08|53|57|58|XX)/.test(code))) return true;
  }
  return /network|offline|failed to fetch|timeout/i.test(errorMessage(error));
}

export function isStalePersonalTaskMutation(
  mutation: Pick<PendingMutation, "operation" | "lastError">,
) {
  return (
    (mutation.operation === "update" || mutation.operation === "delete") &&
    /^Task changed or was deleted before this (update|deletion) could sync\.$/.test(
      mutation.lastError ?? "",
    )
  );
}

async function rebasePendingPersonalTaskMutations(
  store: OfflineStore,
  accountId: string,
  taskId: string,
  updatedAt: string,
) {
  const mutations = await store.listMutations(accountId, "pending");
  await Promise.all(
    mutations
      .filter(
        (mutation) =>
          mutation.kind === "personal-task" && mutation.resourceId === taskId,
      )
      .map((mutation) =>
        store.updateMutation(accountId, mutation.id, {
          baseUpdatedAt: updatedAt,
        }),
      ),
  );
}

async function syncCounts(
  store: OfflineStore,
  accountId: string,
  projectOnly = false,
): Promise<Pick<SyncResult, "pending" | "needsAttention">> {
  const mutations = (await store.listMutations(accountId)).filter(m => !projectOnly || isProjectMutation(m));
  return {
    pending: mutations.filter(
      (mutation) =>
        mutation.state === "pending" || mutation.state === "syncing",
    ).length,
    needsAttention: mutations.filter(
      (mutation) => mutation.state === "needs-attention",
    ).length,
  };
}

function hasTaskSnapshot(value: unknown): value is { tasks: Task[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "tasks" in value &&
    Array.isArray((value as { tasks?: unknown }).tasks)
  );
}

async function markMutationNeedsAttention(
  store: OfflineStore,
  accountId: string,
  mutation: PendingMutation,
  lastError: string,
) {
  const update = { state: "needs-attention" as const, lastError };
  if (!mutation.resourceKey) {
    await store.updateMutation(accountId, mutation.id, update);
    return;
  }

  const cached = await store.loadResource(accountId, mutation.resourceKey);
  if (!cached || !hasTaskSnapshot(cached.value)) {
    await store.updateMutation(accountId, mutation.id, update);
    return;
  }

  const value = {
    ...cached.value,
    tasks: cached.value.tasks.map((task) =>
      task.id === mutation.resourceId
        ? { ...task, offlineMutationState: "needs-attention" as const }
        : task,
    ),
  };
  await store.saveResourceAndUpdateMutation(
    accountId,
    mutation.resourceKey,
    value,
    mutation.id,
    update,
  );
}

function applyPendingPersonalTaskOverlay(
  task: Task | null,
  mutation: PendingMutation,
): Task | null {
  if (mutation.operation === "delete") return null;
  if (mutation.operation === "create") {
    return {
      ...(task ?? {}),
      ...(mutation.payload as { task: Task }).task,
      offlineMutationState: "pending",
    };
  }
  if (!task || mutation.operation !== "update") return task;
  return {
    ...task,
    ...(mutation.payload as { updates: TaskUpdateInput }).updates,
    offlineMutationState: "pending",
  };
}

async function laterPendingPersonalTaskMutations(
  store: OfflineStore,
  accountId: string,
  mutation: PendingMutation,
) {
  const pending = await store.listMutations(accountId);
  return pending
    .filter(
      (candidate) =>
        (candidate.state === "pending" || candidate.state === "needs-attention") &&
        candidate.kind === "personal-task" &&
        candidate.resourceId === mutation.resourceId &&
        candidate.queueOrder > mutation.queueOrder,
    )
    .sort((left, right) => left.queueOrder - right.queueOrder);
}

function personalTaskCommandKey(taskId: string, resourceKey?: string) {
  return resourceKey ?? `__personal-task-command:${taskId}`;
}

async function reconcileSyncedTaskSnapshot(
  store: OfflineStore,
  accountId: string,
  mutation: PendingMutation,
  syncedTask: Task | null,
  confirmedWrite = false,
) {
  await store.transactResourceAndMutations<unknown, void>(
    accountId, personalTaskCommandKey(mutation.resourceId, mutation.resourceKey),
    (cached, mutations) => {
      if (!mutations.some(candidate => candidate.id === mutation.id)) return { result: undefined };
      const later = mutations.filter(candidate =>
        candidate.kind === "personal-task" && candidate.resourceId === mutation.resourceId &&
        candidate.queueOrder > mutation.queueOrder &&
        (candidate.state === "pending" || candidate.state === "needs-attention"),
      );
      const authoritative = syncedTask && { ...syncedTask };
      if (authoritative) {
        delete authoritative.offlineMutationState;
        const previousRevision = mutation.operation === "create"
          ? (mutation.payload as { task: Task }).task.updated_at
          : mutation.baseUpdatedAt;
        if (confirmedWrite && previousRevision) {
          authoritative.confirmedLocalRevision = {
            previousRevision,
            serverRevision: authoritative.updated_at,
          };
        }
      }
      const reconciled = later.reduce(applyPendingPersonalTaskOverlay, authoritative);
      let value: unknown;
      if (mutation.resourceKey && hasTaskSnapshot(cached)) {
        const found = cached.tasks.some(task => task.id === mutation.resourceId);
        value = {
          ...cached,
          tasks: reconciled
            ? found ? cached.tasks.map(task => task.id === mutation.resourceId ? reconciled : task) : [...cached.tasks, reconciled]
            : cached.tasks.filter(task => task.id !== mutation.resourceId),
        };
      }
      return {
        value,
        putMutations: confirmedWrite && syncedTask?.updated_at
          ? later.filter(candidate => candidate.state === "pending").map(candidate => ({ ...candidate, baseUpdatedAt: syncedTask.updated_at }))
          : [],
        removeMutationIds: syncedTask ? [mutation.id] : [mutation.id, ...later.map(candidate => candidate.id)],
        result: undefined,
      };
    },
  );
}

function taskSnapshot(task: Task): Task {
  const snapshot = { ...task } as Task & Record<string, unknown>;
  delete snapshot.assigneeName;
  delete snapshot.projectSectionId;
  delete snapshot.effectiveStatus;
  delete snapshot.submissionStatus;
  delete snapshot.offlineMutationState;
  delete snapshot.confirmedLocalRevision;
  return snapshot;
}

function taskRecord(task: Task) {
  const record = taskSnapshot(task) as Omit<Task, "created_at" | "updated_at"> &
    Record<string, unknown>;
  Reflect.deleteProperty(record, "created_at");
  Reflect.deleteProperty(record, "updated_at");
  return record;
}

function taskMatchesUpdates(task: Task, updates: TaskUpdateInput) {
  return Object.entries(updates).every(
    ([key, value]) => (task as Record<string, unknown>)[key] === value,
  );
}

function persistenceValue(persistence: PersonalTaskPersistence, task: Task) {
  return typeof persistence.snapshot === "function"
    ? persistence.snapshot(task)
    : persistence.snapshot;
}

async function enqueuePersonalTaskMutation(
  store: OfflineStore,
  accountId: string,
  task: Task,
  persistence: PersonalTaskPersistence | undefined,
  input: PendingMutationInput,
) {
  const mutation = persistence
    ? await store.saveResourceAndEnqueueMutation(
        accountId,
        persistence.resourceKey,
        persistenceValue(persistence, task),
        { ...input, resourceKey: persistence.resourceKey },
      )
    : await store.enqueueMutation(accountId, input);
  return mutation;
}


export const personalTaskSyncClient: PersonalTaskSyncClient = {
  async getTask(taskId) {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("id", taskId)
      .maybeSingle();
    return { data: data as Task | null, error };
  },
  async insertTask(task) {
    const { data, error } = await supabase
      .from("tasks")
      .insert(taskRecord(task))
      .select()
      .single();
    if (error) {
      const confirmed = await supabase
        .from("tasks")
        .select("*")
        .eq("id", task.id)
        .maybeSingle();
      if (confirmed.data) {
        return { data: confirmed.data as Task, error: null, recoveredExisting: true };
      }
    }
    return { data: data as Task | null, error };
  },
  async updateTask(taskId, updates, baseUpdatedAt) {
    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", taskId)
      .eq("updated_at", baseUpdatedAt ?? "")
      .select()
      .maybeSingle();
    if (!error && !data) {
      const confirmed = await supabase
        .from("tasks")
        .select("*")
        .eq("id", taskId)
        .maybeSingle();
      if (confirmed.error) return { data: null, error: confirmed.error };
      if (
        confirmed.data &&
        taskMatchesUpdates(confirmed.data as Task, updates)
      ) {
        return { data: confirmed.data as Task, error: null, recoveredExisting: true };
      }
    }
    return { data: data as Task | null, error };
  },
  async deleteTask(taskId, baseUpdatedAt) {
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("updated_at", baseUpdatedAt ?? "")
      .select("id")
      .maybeSingle();
    if (!error && !data) {
      const confirmed = await supabase
        .from("tasks")
        .select("id")
        .eq("id", taskId)
        .maybeSingle();
      if (confirmed.error) return { data: null, error: confirmed.error };
      // RLS can hide an existing row, so an empty SELECT cannot confirm DELETE.
    }
    return { data, error };
  },
};

export async function queuePersonalTaskCreate({
  accountId,
  title,
  options,
  store = offlineStore,
  now = () => new Date(),
  taskId = mutationId(),
  persistence,
}: PersonalTaskCreateInput): Promise<QueuedCommand> {
  const timestamp = now().toISOString();
  const task: Task = {
    id: taskId,
    title,
    description: options?.description ?? null,
    status: options?.status ?? "todo",
    priority: options?.priority ?? "medium",
    due_date: options?.dueDate ?? null,
    assigned_to: null,
    created_by: accountId,
    course: options?.course ?? null,
    section_id: null,
    project_id: null,
    created_at: timestamp,
    updated_at: timestamp,
    offlineMutationState: "pending",
  };
  const mutation = await enqueuePersonalTaskMutation(
    store,
    accountId,
    task,
    persistence,
    {
      id: mutationId(),
      accountId,
      kind: "personal-task",
      operation: "create",
      resourceId: task.id,
      payload: { task: taskSnapshot(task) },
    },
  );
  return { task, mutation };
}

export async function retryRejectedPersonalTaskMutation(
  accountId: string,
  mutationId: string,
  {
    store = offlineStore,
  }: {
    store?: OfflineStore;
    client?: Pick<PersonalTaskSyncClient, "getTask">;
  } = {},
): Promise<boolean> {
  const rejected = await store.listMutations(accountId, "needs-attention");
  const mutation = rejected.find(
    (candidate) =>
      candidate.id === mutationId && candidate.kind === "personal-task",
  );
  if (!mutation) return false;
  if (isStalePersonalTaskMutation(mutation)) return false;

  const update: Parameters<OfflineStore["updateMutation"]>[2] = {
    state: "pending",
    lastError: undefined,
  };

  if (!mutation.resourceKey) {
    await store.updateMutation(accountId, mutation.id, update);
    return true;
  }

  const cached = await store.loadResource(
    mutation.accountId,
    mutation.resourceKey,
  );
  if (!cached || !hasTaskSnapshot(cached.value)) {
    await store.updateMutation(accountId, mutation.id, update);
    return true;
  }

  const tasks = cached.value.tasks.map((task) =>
    task.id === mutation.resourceId
      ? {
          ...task,
          offlineMutationState:
            mutation.operation === "delete"
              ? ("pending-delete" as const)
              : ("pending" as const),
        }
      : task,
  );

  await store.saveResourceAndUpdateMutation(
    accountId,
    mutation.resourceKey,
    { ...cached.value, tasks },
    mutation.id,
    update,
  );
  return true;
}

export async function refreshRejectedPersonalTaskMutation(
  accountId: string,
  mutationId: string,
  {
    store = offlineStore,
    client = personalTaskSyncClient,
  }: {
    store?: OfflineStore;
    client?: Pick<PersonalTaskSyncClient, "getTask">;
  } = {},
): Promise<boolean> {
  if (!client.getTask) return false;
  const rejected = await store.listMutations(accountId, "needs-attention");
  const mutation = rejected.find(
    (candidate) =>
      candidate.id === mutationId && candidate.kind === "personal-task",
  );
  if (!mutation) return false;

  const { data: latestTask, error } = await client.getTask(mutation.resourceId);
  if (error || !latestTask) return false;
  if (latestTask.updated_at) {
    await rebasePendingPersonalTaskMutations(
      store,
      accountId,
      mutation.resourceId,
      latestTask.updated_at,
    );
  }
  await reconcileSyncedTaskSnapshot(store, accountId, mutation, latestTask);
  return true;
}

export async function discardRejectedPersonalTaskMutation(
  accountId: string,
  mutationId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<boolean> {
  const rejected = await store.listMutations(accountId, "needs-attention");
  const mutation = rejected.find(
    (candidate) =>
      candidate.id === mutationId && candidate.kind === "personal-task",
  );
  if (!mutation) return false;

  if (!mutation.resourceKey) {
    await store.removeMutation(accountId, mutation.id);
    return true;
  }

  const cached = await store.loadResource(
    mutation.accountId,
    mutation.resourceKey,
  );
  if (!cached || !hasTaskSnapshot(cached.value)) {
    await store.removeMutation(accountId, mutation.id);
    return true;
  }

  const clearOfflineState = (task: Task) => {
    const restored = { ...task };
    delete restored.offlineMutationState;
    return restored;
  };
  const replacement =
    mutation.operation === "create"
      ? null
      : mutation.operation === "update"
        ? (mutation.payload as { previousTask?: Task }).previousTask
        : (mutation.payload as { task?: Task }).task;
  const currentTask = cached.value.tasks.find(
    (task) => task.id === mutation.resourceId,
  );
  const restoredTask = replacement
    ? clearOfflineState(replacement)
    : mutation.operation === "delete" && currentTask
      ? clearOfflineState(currentTask)
      : null;
  const laterMutations = await laterPendingPersonalTaskMutations(
    store,
    accountId,
    mutation,
  );
  const reconciledTask = laterMutations.reduce(
    (task, laterMutation) =>
      applyPendingPersonalTaskOverlay(task, laterMutation),
    restoredTask,
  );
  const currentIndex = cached.value.tasks.findIndex(
    (task) => task.id === mutation.resourceId,
  );
  const tasks = reconciledTask
    ? currentIndex === -1
      ? [...cached.value.tasks, reconciledTask]
      : cached.value.tasks.map((task) =>
          task.id === mutation.resourceId ? reconciledTask : task,
        )
    : cached.value.tasks.filter((task) => task.id !== mutation.resourceId);

  await store.saveResourceAndRemoveMutation(
    accountId,
    mutation.resourceKey,
    { ...cached.value, tasks },
    mutation.operation === "create"
      ? [
          mutation.id,
          ...laterMutations.map((laterMutation) => laterMutation.id),
        ]
      : mutation.id,
  );
  return true;
}

export async function keepRejectedPersonalTaskAsDraft(
  accountId: string,
  rejectedMutationId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<Task | undefined> {
  const rejected = await store.listMutations(accountId, "needs-attention");
  const mutation = rejected.find(
    (candidate) =>
      candidate.id === rejectedMutationId &&
      candidate.kind === "personal-task" &&
      candidate.operation !== "delete" &&
      candidate.resourceKey,
  );
  if (!mutation?.resourceKey) return undefined;

  const cached = await store.loadResource(
    mutation.accountId,
    mutation.resourceKey,
  );
  if (!cached || !hasTaskSnapshot(cached.value)) return undefined;

  const snapshot = cached.value;
  const task = snapshot.tasks.find(
    (candidate) => candidate.id === mutation.resourceId,
  );
  if (!task) return undefined;

  const laterMutations = await laterPendingPersonalTaskMutations(
    store,
    accountId,
    mutation,
  );
  const timestamp = new Date().toISOString();
  const draft: Task = {
    id: mutationId(),
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    due_date: task.due_date,
    assigned_to: null,
    created_by: accountId,
    course: task.course,
    section_id: null,
    project_id: null,
    created_at: timestamp,
    updated_at: timestamp,
    offlineMutationState: "draft",
  };
  const previousTask = mutation.operation === "update"
    ? (mutation.payload as { previousTask?: Task }).previousTask
    : undefined;
  await store.saveResourceAndRemoveMutation(
    accountId,
    mutation.resourceKey,
    {
      ...snapshot,
      tasks: [
        draft,
        ...(previousTask ? [taskSnapshot(previousTask)] : []),
        ...snapshot.tasks.filter((candidate) => candidate.id !== task.id),
      ],
    },
    [mutation.id, ...laterMutations.map((laterMutation) => laterMutation.id)],
  );
  return draft;
}

export async function publishPersonalTaskDraft(
  accountId: string,
  resourceKey: string,
  draftId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<Task | undefined> {
  const generation = store.getAccountWriteGeneration(accountId);
  const cached = await store.loadResource(accountId, resourceKey);
  store.assertAccountWriteGeneration(accountId, generation);
  if (!cached || !hasTaskSnapshot(cached.value)) return undefined;
  const draft = cached.value.tasks.find(
    (task) => task.id === draftId && task.created_by === accountId && task.offlineMutationState === "draft",
  );
  if (!draft) return undefined;
  const pending = { ...draft, offlineMutationState: "pending" as const };
  await store.saveResourceAndEnqueueMutation(
    accountId,
    resourceKey,
    { ...cached.value, tasks: cached.value.tasks.map((task) => task.id === draftId ? pending : task) },
    {
      id: mutationId(),
      accountId,
      kind: "personal-task",
      operation: "create",
      resourceId: draftId,
      resourceKey,
      payload: { task: taskSnapshot(draft) },
    },
  );
  return pending;
}

export async function discardPersonalTaskDraft(
  accountId: string,
  resourceKey: string,
  draftId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<boolean> {
  const generation = store.getAccountWriteGeneration(accountId);
  const cached = await store.loadResource(accountId, resourceKey);
  store.assertAccountWriteGeneration(accountId, generation);
  if (!cached || !hasTaskSnapshot(cached.value)) return false;
  if (!cached.value.tasks.some((task) => task.id === draftId && task.created_by === accountId && task.offlineMutationState === "draft")) return false;
  await store.saveResource(accountId, resourceKey, {
    ...cached.value,
    tasks: cached.value.tasks.filter((task) => task.id !== draftId),
  });
  return true;
}

// Accept our own sync's authoritative timestamp only when no editable content
// changed since this caller's baseline. A genuinely competing edit must conflict.
function samePersonalTaskContent(left: Task, right: Task) {
  const fields: (keyof Task)[] = ["id", "title", "description", "status", "priority", "due_date", "assigned_to", "created_by", "course", "section_id", "project_id"];
  return fields.every(field => left[field] === right[field]);
}

function personalTaskBaseRevision(task: Task, cached: unknown) {
  const current = hasTaskSnapshot(cached) ? cached.tasks.find(candidate => candidate.id === task.id) : undefined;
  const confirmation = current?.confirmedLocalRevision;
  return current && task.offlineMutationState === "pending" &&
    confirmation?.previousRevision === task.updated_at &&
    confirmation.serverRevision === current.updated_at &&
    samePersonalTaskContent(current, task)
    ? current.updated_at
    : task.updated_at;
}

export async function queuePersonalTaskUpdate({
  accountId, task, updates, store = offlineStore, persistence,
}: PersonalTaskUpdateInput): Promise<QueuedCommand> {
  const generation = store.getAccountWriteGeneration(accountId);
  return store.transactResourceAndMutations<unknown, QueuedCommand>(
    accountId, personalTaskCommandKey(task.id, persistence?.resourceKey),
    (cached, mutations, createMutation) => {
      store.assertAccountWriteGeneration(accountId, generation);
      // An earlier request can return to pending behind a later local edit.
      // Coalesce at the tail so replay cannot overwrite the newest intent.
      const pending = mutations.filter(candidate => candidate.state === "pending" && candidate.kind === "personal-task" && candidate.resourceId === task.id);
      const latest = pending.at(-1);
      // Retrying a create can confirm an earlier server write without applying
      // a changed create payload. Preserve later edits as dependent updates.
      const existing = latest?.operation === "create" && (latest.retryCount > 0 || latest.lastError)
        ? undefined : latest;
      if (existing?.operation === "delete") throw new Error("This task is already queued for deletion.");
      const prior = existing?.operation === "update"
        ? existing.payload as { updates: TaskUpdateInput; previousTask?: Task }
        : undefined;
      const localTask: Task = {
        ...task,
        ...(existing?.operation === "create" ? (existing.payload as { task: Task }).task : prior?.updates),
        ...updates,
        updated_at: existing ? task.updated_at : personalTaskBaseRevision(task, cached),
        offlineMutationState: "pending",
      };
      const mutation = existing
        ? { ...existing, resourceKey: persistence?.resourceKey ?? existing.resourceKey, updatedAt: Date.now(), payload: existing.operation === "create"
          ? { task: taskSnapshot(localTask) }
          : { updates: { ...prior?.updates, ...updates }, previousTask: taskSnapshot(prior?.previousTask ?? task) } }
        : createMutation({
          id: mutationId(), accountId, kind: "personal-task", operation: "update", resourceId: task.id,
          resourceKey: persistence?.resourceKey,
          payload: { updates, previousTask: taskSnapshot(task) },
          baseUpdatedAt: personalTaskBaseRevision(task, cached),
        });
      return {
        value: persistence ? persistenceValue(persistence, localTask) : undefined,
        putMutations: [mutation], result: { task: localTask, mutation },
      };
    },
  );
}

export async function queuePersonalTaskDelete({
  accountId, task, store = offlineStore, persistence,
}: PersonalTaskDeleteInput): Promise<QueuedCommand> {
  const generation = store.getAccountWriteGeneration(accountId);
  return store.transactResourceAndMutations<unknown, QueuedCommand>(
    accountId, personalTaskCommandKey(task.id, persistence?.resourceKey),
    (cached, mutations, createMutation) => {
      store.assertAccountWriteGeneration(accountId, generation);
      const pending = mutations.filter(candidate => candidate.state === "pending" && candidate.kind === "personal-task" && candidate.resourceId === task.id);
      let existing = pending.at(-1);
      const pendingDeleteTask: Task = { ...task, offlineMutationState: "pending-delete" };
      const value = persistence ? persistenceValue(persistence, pendingDeleteTask) : undefined;
      if (existing?.operation === "create") {
        if (pending.length === 1 && existing.retryCount === 0 && !existing.lastError) return {
          value, removeMutationIds: [existing.id], result: { task: pendingDeleteTask },
        };
        // A failed/interrupted create may already exist remotely. Keep its
        // retry before a separate delete; never strand dependent updates.
        existing = undefined;
      }
      const priorTask = existing?.operation === "update"
        ? (existing.payload as { previousTask?: Task }).previousTask ?? task : task;
      const payload = { task: taskSnapshot(priorTask) };
      const mutation = existing
        ? { ...existing, resourceKey: persistence?.resourceKey ?? existing.resourceKey, updatedAt: Date.now(), operation: "delete", payload }
        : createMutation({
          id: mutationId(), accountId, kind: "personal-task", operation: "delete", resourceId: task.id,
          resourceKey: persistence?.resourceKey, payload,
          baseUpdatedAt: personalTaskBaseRevision(task, cached),
        });
      return { value, putMutations: [mutation], result: { task: pendingDeleteTask, mutation } };
    },
  );
}

async function syncPendingMutationsWithLease(
  accountId: string,
  {
    store = offlineStore,
    client = personalTaskSyncClient,
    projectClient,
    projectOnly = false,
    isAccountActive = () => true,
  }: {
    store?: OfflineStore;
    client?: PersonalTaskSyncClient;
    projectOnly?: boolean;
    projectClient?: ProjectMutationSyncClient;
    isAccountActive?: () => boolean;
  } = {},
): Promise<SyncResult> {
  const result: SyncResult = { completed: 0, pending: 0, needsAttention: 0 };
  if (!isAccountActive()) return result;
  const existing = (await store.listMutations(accountId)).filter(m => !projectOnly || isProjectMutation(m));
  if (!isAccountActive()) return result;
  // A rejected command may be a dependency of a later local edit. Leave the
  // whole ordered queue untouched until the user resolves that rejection.
  if (existing.some((mutation) => mutation.state === "needs-attention")) {
    return { ...result, ...(await syncCounts(store, accountId, projectOnly)) };
  }
  const interrupted = await store.listMutations(accountId, "syncing");
  if (!isAccountActive()) return result;
  await Promise.all(
    interrupted.filter(m => !projectOnly || isProjectMutation(m)).map((mutation) =>
      store.updateMutation(accountId, mutation.id, {
        state: "pending",
        lastError: "The previous sync was interrupted. Retrying.",
      }),
    ),
  );
  if (!isAccountActive()) return result;
  const mutations = await store.listMutations(accountId, "pending");
  const syncedRevisions = new Map<string, string>();

  for (const queuedMutation of mutations) {
    if (projectOnly && !isProjectMutation(queuedMutation)) continue;
    if (!isAccountActive()) return result;
    // Claim and read the payload together; an edit may coalesce while this
    // loop is awaiting storage, so its earlier queue snapshot is not a claim.
    const mutation = await store.transactResourceAndMutations<unknown, PendingMutation | undefined>(
      accountId, personalTaskCommandKey(queuedMutation.resourceId, queuedMutation.resourceKey),
      (_cached, mutations) => {
        const current = mutations.find(candidate => candidate.id === queuedMutation.id && candidate.state === "pending");
        if (!current) return { result: undefined };
        const claimed = { ...current, state: "syncing" as const, lastError: undefined };
        return { putMutations: [claimed], result: claimed };
      },
    );
    if (!isAccountActive()) return result;
    if (!mutation) continue;
    if (!isAccountActive()) return result;

    try {
      if (isProjectMutation(mutation)) {
        await syncProjectMutation({
          accountId,
          mutation,
          store,
          client: projectClient,
        });
        if (!isAccountActive()) return result;
        result.completed++;
        continue;
      }

      if (mutation.kind !== "personal-task") {
        throw new MutationRejectedError(
          `Unsupported offline mutation kind: ${mutation.kind}`,
        );
      }
      let syncedTask: Task | null = null;
      let confirmedWrite = true;
      if (mutation.operation === "create") {
        const requested = (mutation.payload as { task: Task }).task;
        const response = await client.insertTask(requested);
        if (response.error) throw response.error;
        if (!response.data)
          throw new MutationRejectedError("Task could not be created.");
        syncedTask = response.data;
        // A recovered row can contain edits made since the original insert.
        confirmedWrite = !response.recoveredExisting || samePersonalTaskContent(syncedTask, requested);
      } else if (mutation.operation === "update") {
        const { updates, previousTask } = mutation.payload as { updates: TaskUpdateInput; previousTask?: Task };
        const response = await client.updateTask(
          mutation.resourceId,
          updates,
          syncedRevisions.get(mutation.resourceId) ?? mutation.baseUpdatedAt,
        );
        if (response.error) throw response.error;
        if (!response.data)
          throw new MutationRejectedError(
            "Task changed or was deleted before this update could sync.",
          );
        syncedTask = response.data;
        // A retry can recover a lost response. Require the entire expected row
        // before advancing dependent commands to the recovered revision.
        confirmedWrite = !response.recoveredExisting ||
          (mutation.retryCount > 0 && previousTask !== undefined &&
            samePersonalTaskContent(syncedTask, { ...previousTask, ...updates }));
      } else if (mutation.operation === "delete") {
        const response = await client.deleteTask(
          mutation.resourceId,
          syncedRevisions.get(mutation.resourceId) ?? mutation.baseUpdatedAt,
        );
        if (response.error) throw response.error;
        if (!response.data)
          throw new MutationRejectedError(
            "Task changed or was deleted before this deletion could sync.",
          );
      } else {
        throw new MutationRejectedError(
          `Unsupported personal task operation: ${mutation.operation}`,
        );
      }

      if (!isAccountActive()) return result;
      if (confirmedWrite && syncedTask?.updated_at) {
        syncedRevisions.set(mutation.resourceId, syncedTask.updated_at);
      } else if (!confirmedWrite) {
        syncedRevisions.delete(mutation.resourceId);
      }
      await reconcileSyncedTaskSnapshot(store, accountId, mutation, syncedTask, confirmedWrite);
      if (!isAccountActive()) return result;
      result.completed++;
    } catch (error) {
      if (error instanceof AccountRoleFenceError) return { ...result, ...(await syncCounts(store, accountId, projectOnly)) };
      if (!isAccountActive()) return result;
      if (isTransientError(error)) {
        await store.updateMutation(accountId, mutation.id, {
          state: "pending",
          retryCount: mutation.retryCount + 1,
          lastError: errorMessage(error),
        });
      } else {
        if (isProjectMutation(mutation)) {
          await markProjectMutationNeedsAttention(
            store,
            accountId,
            mutation,
            errorMessage(error),
          );
        } else {
          await markMutationNeedsAttention(
            store,
            accountId,
            mutation,
            errorMessage(error),
          );
        }
      }
      // The queue is ordered. A later command may depend on this one (a local
      // create followed by an edit, for example), so defer the remaining work.
      break;
    }
  }

  if (!isAccountActive()) return result;
  return { ...result, ...(await syncCounts(store, accountId, projectOnly)) };
}

export async function syncPendingMutations(
  accountId: string,
  options: Parameters<typeof syncPendingMutationsWithLease>[1] = {},
): Promise<SyncResult> {
  const store = options.store ?? offlineStore;
  const skipped = async (): Promise<SyncResult> => ({
    completed: 0,
    ...(await syncCounts(store, accountId, options.projectOnly)),
  });
  if (options.isAccountActive?.() === false) return { completed: 0, pending: 0, needsAttention: 0 };
  const generation = store.getAccountWriteGeneration(accountId);
  const isCurrent = () => {
    try { store.assertAccountWriteGeneration(accountId, generation); }
    catch { return false; }
    return options.isAccountActive?.() ?? true;
  };
  // Fence every nested cache/queue write, including project sync and error
  // recovery, against the generation that started this network operation.
  const syncStore = new Proxy(await store.withAccountRoleFence(accountId), {
    get(target, key, receiver) {
      const member = Reflect.get(target, key, receiver);
      if (typeof member !== "function" || key === "listMutations" || key === "loadResource") return member;
      return (...args: unknown[]) => {
        store.assertAccountWriteGeneration(accountId, generation);
        return Reflect.apply(member, target, args);
      };
    },
  });

  const run = async (): Promise<SyncResult> => {
    if (!isCurrent()) return skipped();
    const ownerId = mutationId();
    const leaseDurationMs = 120_000;
    if (!await store.acquireSyncLease(accountId, ownerId, leaseDurationMs)) return skipped();
    let leaseHeld = true;
    const heartbeat = setInterval(() => {
      if (!isCurrent()) { leaseHeld = false; return; }
      void store.renewSyncLease(accountId, ownerId, leaseDurationMs)
        .then(renewed => { leaseHeld = renewed })
        .catch(() => { leaseHeld = false });
    }, 15_000);
    try {
      const result = await syncPendingMutationsWithLease(accountId, {
        ...options,
        store: syncStore,
        isAccountActive: () => leaseHeld && isCurrent(),
      });
      return isCurrent() ? result : skipped();
    } catch (error) {
      if (error instanceof AccountRoleFenceError) return skipped();
      throw error;
    } finally {
      clearInterval(heartbeat);
      await store.releaseSyncLease(accountId, ownerId);
    }
  };

  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(`devsched:offline-sync:${accountId}`, { ifAvailable: true },
      lock => lock ? run() : skipped());
  }
  return run();
}
