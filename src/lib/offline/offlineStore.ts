import {
  type CachedResource,
  type OfflineMutationState,
  OFFLINE_DATABASE_NAME,
  openOfflineDatabase,
  type PendingMutation,
} from "./db";

export type {
  CachedResource,
  OfflineMutationState,
  PendingMutation,
} from "./db";

export interface PendingMutationInput {
  id: string;
  accountId: string;
  kind: string;
  operation: string;
  resourceId: string;
  resourceKey?: string;
  payload: unknown;
  baseUpdatedAt?: string | null;
}

export interface MutationUpdate {
  operation?: string;
  state?: OfflineMutationState;
  payload?: unknown;
  resourceId?: string;
  resourceKey?: string;
  baseUpdatedAt?: string | null;
  retryCount?: number;
  lastError?: string;
}

export class AccountRoleFenceError extends Error {}
const ROLE_FENCE_KEY = "__offline-role-fence__";

// The synchronous transform runs inside one read/write transaction. Do not await
// network work here: queue decisions and cache overlays must share its snapshot.
export type ResourceMutationChange<T, R> = {
  value?: T;
  putMutations?: PendingMutation[];
  removeMutationIds?: string[];
  result: R;
};

export interface OfflineStore {
  transactResourceAndMutations<T, R>(
    accountId: string,
    resourceKey: string,
    apply: (
      cached: T | undefined,
      mutations: PendingMutation[],
      createMutation: (input: PendingMutationInput) => PendingMutation,
    ) => ResourceMutationChange<T, R>,
  ): Promise<R>;
  withAccountRoleFence(accountId: string): Promise<OfflineStore>;
  blockAccountWrites(accountId: string): void;
  allowAccountWrites(accountId: string): void;
  flagAccountRoleChange(accountId: string, nextRole: string): Promise<void>;
  getAccountWriteGeneration(accountId: string): number;
  assertAccountWriteGeneration(accountId: string, generation: number): void;
  loadResource<T>(
    accountId: string,
    resourceKey: string,
  ): Promise<CachedResource<T> | undefined>;
  removeResource(accountId: string, resourceKey: string): Promise<void>;
  saveResource<T>(
    accountId: string,
    resourceKey: string,
    value: T,
  ): Promise<CachedResource<T>>;
  saveResourceWithMutations<T>(
    accountId: string,
    resourceKey: string,
    value: T,
    apply: (value: T, mutations: PendingMutation[], cached?: T) => T,
  ): Promise<CachedResource<T>>;
  saveResourceAndEnqueueMutation<T>(
    accountId: string,
    resourceKey: string,
    value: T,
    mutation: PendingMutationInput,
    mergeCached?: (cached: T) => T,
  ): Promise<PendingMutation>;
  saveResourceAndUpdateMutation<T>(
    accountId: string,
    resourceKey: string,
    value: T,
    mutationId: string,
    update: MutationUpdate,
  ): Promise<PendingMutation | undefined>;
  saveResourceAndRemoveMutation<T>(
    accountId: string,
    resourceKey: string,
    value: T | undefined,
    mutationIds: string | readonly string[],
    relatedResources?: readonly { resourceKey: string; update: (current: unknown) => unknown }[],
  ): Promise<void>;
  saveResourceAndReplaceMutation<T>(
    accountId: string,
    resourceKey: string,
    value: T,
    replacedMutationIds: string | readonly string[],
    mutation: PendingMutationInput,
  ): Promise<PendingMutation | undefined>;
  enqueueMutation(
    accountId: string,
    mutation: PendingMutationInput,
  ): Promise<PendingMutation>;
  listMutations(
    accountId: string,
    state?: OfflineMutationState,
  ): Promise<PendingMutation[]>;
  updateMutation(
    accountId: string,
    mutationId: string,
    update: MutationUpdate,
  ): Promise<PendingMutation | undefined>;
  removeMutation(accountId: string, mutationId: string): Promise<void>;
  acquireSyncLease(accountId: string, ownerId: string, durationMs: number): Promise<boolean>;
  renewSyncLease(accountId: string, ownerId: string, durationMs: number): Promise<boolean>;
  releaseSyncLease(accountId: string, ownerId: string): Promise<void>;
  purgeAccount(accountId: string): Promise<void>;
}

export interface OfflineStoreOptions {
  databaseName?: string;
  now?: () => number;
}

function accountResourceId(accountId: string, resourceKey: string) {
  return `${accountId}\u0000${resourceKey}`;
}

function requireAccountId(accountId: string) {
  if (!accountId) {
    throw new Error("An account scope is required for offline storage.");
  }
}

function assertMutationScope(
  accountId: string,
  mutation: Pick<PendingMutationInput, "accountId">,
) {
  requireAccountId(accountId);
  if (mutation.accountId !== accountId) {
    throw new Error("The mutation account scope does not match the caller.");
  }
}

export function createOfflineStore({
  databaseName = OFFLINE_DATABASE_NAME,
  now = Date.now,
}: OfflineStoreOptions = {}): OfflineStore {
  let lastQueueOrder = 0;
  let database: ReturnType<typeof openOfflineDatabase> | undefined;
  const writeGenerations = new Map<string, number>();
  const blockedAccounts = new Set<string>();

  function getDatabase() {
    database ??= openOfflineDatabase(databaseName);
    return database;
  }

  function writeGeneration(accountId: string) {
    requireAccountId(accountId);
    if (blockedAccounts.has(accountId)) {
      throw new Error("Cannot save offline changes for a signed-out account.");
    }
    return writeGenerations.get(accountId) ?? 0;
  }

  async function getWritableDatabase(accountId: string, generation: number) {
    const databaseInstance = await getDatabase();
    if (blockedAccounts.has(accountId) || (writeGenerations.get(accountId) ?? 0) !== generation) {
      throw new Error("Cannot save offline changes for a signed-out account.");
    }
    return databaseInstance;
  }

  function blockAccountWrites(accountId: string) {
    requireAccountId(accountId);
    writeGenerations.set(accountId, (writeGenerations.get(accountId) ?? 0) + 1);
    blockedAccounts.add(accountId);
  }

  function nextQueueOrder() {
    lastQueueOrder = Math.max(now(), lastQueueOrder + 1);
    return lastQueueOrder;
  }

  function resource<T>(
    accountId: string,
    resourceKey: string,
    value: T,
  ): CachedResource<T> {
    requireAccountId(accountId);
    return {
      id: accountResourceId(accountId, resourceKey),
      accountId,
      resourceKey,
      value,
      updatedAt: now(),
    };
  }

  function mutation(
    accountId: string,
    input: PendingMutationInput,
  ): PendingMutation {
    assertMutationScope(accountId, input);
    const timestamp = now();
    return {
      ...input,
      createdAt: timestamp,
      updatedAt: timestamp,
      queueOrder: nextQueueOrder(),
      retryCount: 0,
      state: "pending",
    };
  }

  function scoped(fence?: { accountId: string; epoch: string | null }): OfflineStore {
    async function writeTransaction(accountId: string, generation: number) {
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(["cachedResources", "pendingMutations"], "readwrite");
      if (fence) {
        const current = await transaction.objectStore("cachedResources").get(accountResourceId(accountId, ROLE_FENCE_KEY));
        if (fence.accountId !== accountId || (current?.value ?? null) !== fence.epoch) {
          transaction.abort();
          await transaction.done.catch(() => undefined);
          throw new AccountRoleFenceError("The account changed while this sync was running.");
        }
      }
      return transaction;
    }
    return {
    async transactResourceAndMutations<T, R>(accountId: string, resourceKey: string,
      apply: (cached: T | undefined, mutations: PendingMutation[], createMutation: (input: PendingMutationInput) => PendingMutation) => ResourceMutationChange<T, R>,
    ): Promise<R> {
      const transaction = await writeTransaction(accountId, writeGeneration(accountId));
      try {
        const resources = transaction.objectStore("cachedResources");
        const mutations = transaction.objectStore("pendingMutations");
        const cached = await resources.get(accountResourceId(accountId, resourceKey)) as CachedResource<T> | undefined;
        const pending = await mutations.index("by-account-queue-order").getAll(IDBKeyRange.bound(
          [accountId, Number.NEGATIVE_INFINITY], [accountId, Number.POSITIVE_INFINITY],
        ));
        const change = apply(cached?.value, pending, input => {
          lastQueueOrder = pending.reduce((latest, candidate) => Math.max(latest, candidate.queueOrder), lastQueueOrder);
          return mutation(accountId, input);
        });
        const writes = change.putMutations ?? [];
        const removals = change.removeMutationIds ?? [];
        for (const candidate of writes) assertMutationScope(accountId, candidate);
        for (const id of [...writes.map(candidate => candidate.id), ...removals]) {
          const existing = await mutations.get(id);
          if (existing && existing.accountId !== accountId) throw new Error("The mutation account scope does not match the caller.");
        }
        if (change.value !== undefined) await resources.put(resource(accountId, resourceKey, change.value));
        for (const id of removals) await mutations.delete(id);
        for (const candidate of writes) await mutations.put(candidate);
        await transaction.done;
        return change.result;
      } catch (error) {
        try { transaction.abort(); } catch { /* Already completed or aborted. */ }
        await transaction.done.catch(() => undefined);
        throw error;
      }
    },

    async withAccountRoleFence(accountId) {
      requireAccountId(accountId);
      const databaseInstance = await getDatabase();
      const current = await databaseInstance.get("cachedResources", accountResourceId(accountId, ROLE_FENCE_KEY));
      return scoped({ accountId, epoch: typeof current?.value === "string" ? current.value : null });
    },
    blockAccountWrites,

    getAccountWriteGeneration: writeGeneration,

    assertAccountWriteGeneration(accountId, generation) {
      if (writeGeneration(accountId) !== generation) {
        throw new Error("Cannot save offline changes for a signed-out account.");
      }
    },

    allowAccountWrites(accountId) {
      requireAccountId(accountId);
      blockedAccounts.delete(accountId);
    },

    async loadResource<T>(
      accountId: string,
      resourceKey: string,
    ): Promise<CachedResource<T> | undefined> {
      requireAccountId(accountId);
      const databaseInstance = await getDatabase();
      return databaseInstance.get(
        "cachedResources",
        accountResourceId(accountId, resourceKey),
      ) as Promise<CachedResource<T> | undefined>;
    },

    async removeResource(accountId: string, resourceKey: string): Promise<void> {
      const transaction = await writeTransaction(accountId, writeGeneration(accountId));
      await transaction.objectStore("cachedResources").delete(accountResourceId(accountId, resourceKey));
      await transaction.done;
    },

    async saveResource<T>(
      accountId: string,
      resourceKey: string,
      value: T,
    ): Promise<CachedResource<T>> {
      const generation = writeGeneration(accountId);
      const record = resource(accountId, resourceKey, value);
      const transaction = await writeTransaction(accountId, generation);
      await transaction.objectStore("cachedResources").put(record);
      await transaction.done;
      return record;
    },

    async saveResourceWithMutations<T>(
      accountId: string,
      resourceKey: string,
      value: T,
      apply: (value: T, mutations: PendingMutation[], cached?: T) => T,
    ): Promise<CachedResource<T>> {
      const generation = writeGeneration(accountId);
      const transaction = await writeTransaction(accountId, generation);
      const mutations = await transaction.objectStore("pendingMutations")
        .index("by-account-queue-order")
        .getAll(IDBKeyRange.bound(
          [accountId, Number.NEGATIVE_INFINITY],
          [accountId, Number.POSITIVE_INFINITY],
        ));
      const resourceStore = transaction.objectStore("cachedResources");
      const cached = await resourceStore.get(accountResourceId(accountId, resourceKey)) as CachedResource<T> | undefined;
      const record = resource(accountId, resourceKey, apply(value, mutations, cached?.value));
      await resourceStore.put(record);
      await transaction.done;
      return record;
    },

    async saveResourceAndEnqueueMutation<T>(
      accountId: string,
      resourceKey: string,
      value: T,
      input: PendingMutationInput,
      mergeCached?: (cached: T) => T,
    ): Promise<PendingMutation> {
      const generation = writeGeneration(accountId);
      const mutationRecord = mutation(accountId, input);
      const transaction = await writeTransaction(accountId, generation);
      const resourceStore = transaction.objectStore("cachedResources");
      const cached = mergeCached
        ? await resourceStore.get(accountResourceId(accountId, resourceKey)) as CachedResource<T> | undefined
        : undefined;
      const resourceRecord = resource(accountId, resourceKey, cached && mergeCached ? mergeCached(cached.value) : value);
      await resourceStore.put(resourceRecord);
      await transaction.objectStore("pendingMutations").put(mutationRecord);
      await transaction.done;
      return mutationRecord;
    },

    async saveResourceAndUpdateMutation<T>(
      accountId: string,
      resourceKey: string,
      value: T,
      mutationId: string,
      update: MutationUpdate,
    ) {
      const generation = writeGeneration(accountId);
      const resourceRecord = resource(accountId, resourceKey, value);
      const transaction = await writeTransaction(accountId, generation);
      const mutationStore = transaction.objectStore("pendingMutations");
      const existing = await mutationStore.get(mutationId);
      if (!existing) {
        await transaction.done;
        return undefined;
      }
      if (existing.accountId !== accountId) {
        throw new Error(
          "The mutation account scope does not match the caller.",
        );
      }
      const next = { ...existing, ...update, updatedAt: now() };
      await transaction.objectStore("cachedResources").put(resourceRecord);
      await mutationStore.put(next);
      await transaction.done;
      return next;
    },

    async saveResourceAndRemoveMutation<T>(
      accountId: string,
      resourceKey: string,
      value: T | undefined,
      mutationIds: string | readonly string[],
      relatedResources: readonly { resourceKey: string; update: (current: unknown) => unknown }[] = [],
    ) {
      const generation = writeGeneration(accountId);
      const ids = Array.isArray(mutationIds) ? mutationIds : [mutationIds];
      const resourceRecord = value === undefined ? undefined : resource(accountId, resourceKey, value);
      const transaction = await writeTransaction(accountId, generation);
      const mutationStore = transaction.objectStore("pendingMutations");
      const existing = await Promise.all(
        ids.map((id) => mutationStore.get(id)),
      );
      if (!existing[0]) {
        await transaction.done;
        return;
      }
      for (const candidate of existing) {
        if (candidate && candidate.accountId !== accountId) {
          throw new Error(
            "The mutation account scope does not match the caller.",
          );
        }
      }
      const resourceStore = transaction.objectStore("cachedResources");
      if (resourceRecord) await resourceStore.put(resourceRecord);
      for (const related of relatedResources) {
        const cached = await resourceStore.get(accountResourceId(accountId, related.resourceKey));
        if (cached) {
          await resourceStore.put(resource(accountId, related.resourceKey, related.update(cached.value)));
        }
      }
      await Promise.all(
        ids.map((id, index) =>
          existing[index] ? mutationStore.delete(id) : undefined,
        ),
      );
      await transaction.done;
    },

    async saveResourceAndReplaceMutation<T>(
      accountId: string,
      resourceKey: string,
      value: T,
      replacedMutationIds: string | readonly string[],
      input: PendingMutationInput,
    ) {
      const generation = writeGeneration(accountId);
      assertMutationScope(accountId, input);
      const ids = Array.isArray(replacedMutationIds)
        ? replacedMutationIds
        : [replacedMutationIds];
      const resourceRecord = resource(accountId, resourceKey, value);
      const mutationRecord = mutation(accountId, input);
      const transaction = await writeTransaction(accountId, generation);
      const mutationStore = transaction.objectStore("pendingMutations");
      const replaced = await Promise.all(
        ids.map((id) => mutationStore.get(id)),
      );
      if (!replaced[0]) {
        await transaction.done;
        return undefined;
      }
      for (const candidate of replaced) {
        if (candidate && candidate.accountId !== accountId) {
          throw new Error(
            "The mutation account scope does not match the caller.",
          );
        }
      }
      await transaction.objectStore("cachedResources").put(resourceRecord);
      await Promise.all(
        ids.map((id, index) =>
          replaced[index] ? mutationStore.delete(id) : undefined,
        ),
      );
      await mutationStore.put(mutationRecord);
      await transaction.done;
      return mutationRecord;
    },

    async enqueueMutation(accountId, input) {
      const generation = writeGeneration(accountId);
      const record = mutation(accountId, input);
      const transaction = await writeTransaction(accountId, generation);
      await transaction.objectStore("pendingMutations").put(record);
      await transaction.done;
      return record;
    },

    async listMutations(accountId, state) {
      requireAccountId(accountId);
      const databaseInstance = await getDatabase();
      const mutations = await databaseInstance.getAllFromIndex(
        "pendingMutations",
        "by-account-queue-order",
        IDBKeyRange.bound(
          [accountId, Number.NEGATIVE_INFINITY],
          [accountId, Number.POSITIVE_INFINITY],
        ),
      );
      return state
        ? mutations.filter((mutation) => mutation.state === state)
        : mutations;
    },

    async updateMutation(accountId, mutationId, update) {
      const transaction = await writeTransaction(accountId, writeGeneration(accountId));
      const mutations = transaction.objectStore("pendingMutations");
      const existing = await mutations.get(mutationId);
      if (existing && existing.accountId !== accountId) {
        transaction.abort();
        await transaction.done.catch(() => undefined);
        throw new Error("The mutation account scope does not match the caller.");
      }
      if (!existing) { await transaction.done; return undefined; }
      const next = { ...existing, ...update, updatedAt: now() };
      await mutations.put(next);
      await transaction.done;
      return next;
    },

    async removeMutation(accountId, mutationId) {
      const transaction = await writeTransaction(accountId, writeGeneration(accountId));
      const mutations = transaction.objectStore("pendingMutations");
      const existing = await mutations.get(mutationId);
      if (existing && existing.accountId !== accountId) {
        transaction.abort();
        await transaction.done.catch(() => undefined);
        throw new Error("The mutation account scope does not match the caller.");
      }
      if (existing) await mutations.delete(mutationId);
      await transaction.done;
    },

    async acquireSyncLease(accountId, ownerId, durationMs) {
      const generation = writeGeneration(accountId);
      const transaction = await writeTransaction(accountId, generation);
      const resources = transaction.objectStore("cachedResources");
      const id = accountResourceId(accountId, "__offline-sync-lease__");
      const existing = await resources.get(id) as CachedResource<{ ownerId: string; expiresAt: number }> | undefined;
      const timestamp = now();
      if (existing && existing.value.expiresAt > timestamp && existing.value.ownerId !== ownerId) {
        await transaction.done;
        return false;
      }
      await resources.put(resource(accountId, "__offline-sync-lease__", {
        ownerId,
        expiresAt: timestamp + durationMs,
      }));
      await transaction.done;
      return true;
    },

    async renewSyncLease(accountId, ownerId, durationMs) {
      const generation = writeGeneration(accountId);
      const transaction = await writeTransaction(accountId, generation);
      const resources = transaction.objectStore("cachedResources");
      const id = accountResourceId(accountId, "__offline-sync-lease__");
      const existing = await resources.get(id) as CachedResource<{ ownerId: string; expiresAt: number }> | undefined;
      if (!existing || existing.value.ownerId !== ownerId) {
        await transaction.done;
        return false;
      }
      await resources.put(resource(accountId, "__offline-sync-lease__", {
        ownerId,
        expiresAt: now() + durationMs,
      }));
      await transaction.done;
      return true;
    },

    async releaseSyncLease(accountId, ownerId) {
      requireAccountId(accountId);
      const databaseInstance = await getDatabase();
      const transaction = databaseInstance.transaction("cachedResources", "readwrite");
      const resources = transaction.objectStore("cachedResources");
      const id = accountResourceId(accountId, "__offline-sync-lease__");
      const existing = await resources.get(id) as CachedResource<{ ownerId: string; expiresAt: number }> | undefined;
      if (existing?.value.ownerId === ownerId) await resources.delete(id);
      await transaction.done;
    },

    async flagAccountRoleChange(accountId, nextRole) {
      blockAccountWrites(accountId);
      const generation = writeGenerations.get(accountId);
      const databaseInstance = await getDatabase();
      if (generation !== writeGenerations.get(accountId)) throw new Error("Account changed during role reconciliation.");
      const transaction = databaseInstance.transaction(["cachedResources", "pendingMutations"], "readwrite");
      const resources = transaction.objectStore("cachedResources");
      const mutations = transaction.objectStore("pendingMutations");
      const [cached, drafts] = await Promise.all([
        resources.index("by-account").getAll(accountId),
        mutations.index("by-account").getAll(accountId),
      ]);
      if (generation !== writeGenerations.get(accountId)) { transaction.abort(); throw new Error("Account changed during role reconciliation."); }
      const personalDrafts = new Map<string, Record<string, unknown>>();
      const personalMutationIds = new Set(drafts.filter(draft => draft.kind === "personal-task").map(draft => draft.resourceId));
      const nextTaskKey = `tasks:all:${nextRole}`;
      for (const entry of [...cached].sort((a, b) => a.updatedAt - b.updatedAt)) {
        const value = entry.value;
        if (!entry.resourceKey.startsWith("tasks:") || !value || typeof value !== "object" || !("tasks" in value) || !Array.isArray(value.tasks)) continue;
        for (const candidate of value.tasks as unknown[]) {
          if (!candidate || typeof candidate !== "object") continue;
          const draft = candidate as Record<string, unknown>;
          if (typeof draft.id === "string" && draft.created_by === accountId && draft.project_id == null && draft.section_id == null) {
            if (personalMutationIds.has(draft.id)) personalDrafts.set(draft.id, { ...draft, offlineMutationState: "needs-attention" });
            else if (draft.offlineMutationState === "draft") personalDrafts.set(draft.id, draft);
          }
        }
      }
      await Promise.all([
        ...cached.map(entry => resources.delete(entry.id)),
        ...drafts.map(draft => mutations.put({ ...draft, ...(draft.kind === "personal-task" ? { resourceKey: nextTaskKey } : {}), state: "needs-attention" as const, updatedAt: now(), lastError: "Your account role changed. Review this saved change before retrying it." })),
      ]);
      if (personalDrafts.size) await resources.put(resource(accountId, nextTaskKey, { tasks: [...personalDrafts.values()], submissions: {} }));
      await resources.put(resource(accountId, ROLE_FENCE_KEY, crypto.randomUUID()));
      await transaction.done;
    },

    async purgeAccount(accountId) {
      blockAccountWrites(accountId);
      const databaseInstance = await getDatabase();
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
      const resourceStore = transaction.objectStore("cachedResources");
      const mutationStore = transaction.objectStore("pendingMutations");
      const [resourceKeys, mutationKeys] = await Promise.all([
        resourceStore.index("by-account").getAllKeys(accountId),
        mutationStore.index("by-account").getAllKeys(accountId),
      ]);
      await Promise.all([
        ...resourceKeys.map((key) => resourceStore.delete(key)),
        ...mutationKeys.map((key) => mutationStore.delete(key)),
      ]);
      await resourceStore.put(resource(accountId, ROLE_FENCE_KEY, crypto.randomUUID()));
      await transaction.done;
    },
  };
  }
  return scoped();
}

export const offlineStore = createOfflineStore();
