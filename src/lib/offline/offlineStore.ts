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

export interface OfflineStore {
  blockAccountWrites(accountId: string): void;
  allowAccountWrites(accountId: string): void;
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

  async function requireScopedMutation(accountId: string, mutationId: string) {
    requireAccountId(accountId);
    const databaseInstance = await getDatabase();
    const existing = await databaseInstance.get("pendingMutations", mutationId);
    if (existing && existing.accountId !== accountId) {
      throw new Error("The mutation account scope does not match the caller.");
    }
    return { databaseInstance, existing };
  }

  return {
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
      requireAccountId(accountId);
      const databaseInstance = await getDatabase();
      await databaseInstance.delete(
        "cachedResources",
        accountResourceId(accountId, resourceKey),
      );
    },

    async saveResource<T>(
      accountId: string,
      resourceKey: string,
      value: T,
    ): Promise<CachedResource<T>> {
      const generation = writeGeneration(accountId);
      const record = resource(accountId, resourceKey, value);
      const databaseInstance = await getWritableDatabase(accountId, generation);
      await databaseInstance.put("cachedResources", record);
      return record;
    },

    async saveResourceWithMutations<T>(
      accountId: string,
      resourceKey: string,
      value: T,
      apply: (value: T, mutations: PendingMutation[], cached?: T) => T,
    ): Promise<CachedResource<T>> {
      const generation = writeGeneration(accountId);
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction(
        ["cachedResources", "pendingMutations"],
        "readwrite",
      );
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      await databaseInstance.put("pendingMutations", record);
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
      const generation = writeGeneration(accountId);
      const { databaseInstance, existing } = await requireScopedMutation(
        accountId,
        mutationId,
      );
      await getWritableDatabase(accountId, generation);
      if (!existing) {
        return undefined;
      }

      const next = {
        ...existing,
        ...update,
        updatedAt: now(),
      };
      await databaseInstance.put("pendingMutations", next);
      return next;
    },

    async removeMutation(accountId, mutationId) {
      const { databaseInstance, existing } = await requireScopedMutation(
        accountId,
        mutationId,
      );
      if (existing) {
        await databaseInstance.delete("pendingMutations", mutationId);
      }
    },

    async acquireSyncLease(accountId, ownerId, durationMs) {
      const generation = writeGeneration(accountId);
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction("cachedResources", "readwrite");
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
      const databaseInstance = await getWritableDatabase(accountId, generation);
      const transaction = databaseInstance.transaction("cachedResources", "readwrite");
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
      await transaction.done;
    },
  };
}

export const offlineStore = createOfflineStore();
