import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useAuth from "./useAuth";
import useOnlineStatus from "./useOnlineStatus";
import {
  offlineStore,
  type PendingMutation,
} from "../lib/offline/offlineStore";
import {
  discardRejectedPersonalTaskMutation,
  refreshRejectedPersonalTaskMutation,
  keepRejectedPersonalTaskAsDraft,
  retryRejectedPersonalTaskMutation,
  syncPendingMutations,
  type SyncResult,
} from "../features/tasks/offlineTaskCommands";
import {
  discardRejectedProjectMutation,
  refreshRejectedProjectMutation,
  retryRejectedProjectMutation,
} from "../features/projects/offlineProjectCommands";

export type OfflineSyncState = SyncResult & {
  syncing: boolean;
  syncStartedAt: number | null;
  needsAttentionMutations: PendingMutation[];
  retiredChanges: PendingMutation[];
};

type AccountScopedOfflineSyncState = OfflineSyncState & { accountId?: string };

type OfflineSyncOptions = {
  suppressFeedback?: boolean;
};

type DeferredSyncFeedback = {
  accountId: string;
  completed: number;
};

function emptyState(): OfflineSyncState {
  return {
    completed: 0,
    pending: 0,
    needsAttention: 0,
    needsAttentionMutations: [],
    retiredChanges: [],
    syncing: false,
    syncStartedAt: null,
  };
}

export function useOfflineSync({ suppressFeedback = false }: OfflineSyncOptions = {}) {
  const { user } = useAuth();
  const userId = user?.id;
  const isOnline = useOnlineStatus();
  const activeAccountId = useRef(userId);
  const knownCounts = useRef<({ accountId: string } & SyncResult) | null>(null);
  const suppressFeedbackRef = useRef(suppressFeedback);
  const deferredFeedback = useRef<DeferredSyncFeedback | null>(null);
  useLayoutEffect(() => {
    activeAccountId.current = userId;
    if (knownCounts.current?.accountId !== userId) knownCounts.current = null;
    suppressFeedbackRef.current = suppressFeedback;
  }, [suppressFeedback, userId]);
  const inFlight = useRef<{
    accountId: string;
    operation: Promise<SyncResult>;
  } | null>(null);
  const syncRequestedDuringFlight = useRef(new Set<string>());
  const [state, setState] = useState<AccountScopedOfflineSyncState>(emptyState);

  const updateStateForAccount = useCallback(
    (
      accountId: string,
      update: (current: OfflineSyncState) => OfflineSyncState,
    ) => {
      if (activeAccountId.current !== accountId) return;
      setState((current) => {
        if (activeAccountId.current !== accountId) return current;
        const scoped =
          current.accountId === accountId
            ? current
            : { ...emptyState(), accountId };
        return { ...update(scoped), accountId };
      });
    },
    [],
  );

  const isActiveAccount = useCallback(
    (accountId: string) => activeAccountId.current === accountId,
    [],
  );

  const refreshCounts = useCallback(async () => {
    const accountId = userId;
    if (!accountId) return;
    try {
      const saved = await offlineStore.listMutations(accountId);
      const mutations = saved.filter(m => m.kind !== "personal-task");
      const retiredChanges = saved.filter(m => m.kind === "personal-task");
      const needsAttentionMutations = mutations.filter(
        (mutation) => mutation.state === "needs-attention",
      );
      const counts = {
        completed: 0,
        pending: mutations.filter(mutation => mutation.state === "pending" || mutation.state === "syncing").length,
        needsAttention: needsAttentionMutations.length,
      };
      if (activeAccountId.current === accountId) knownCounts.current = { accountId, ...counts };
      updateStateForAccount(accountId, (current) => ({
        ...current,
        retiredChanges,
        pending: counts.pending,
        needsAttention: counts.needsAttention,
        needsAttentionMutations,
      }));
      return counts;
    } catch {
      // An unreadable queue is not evidence that previously saved work vanished.
      return undefined;
    }
  }, [updateStateForAccount, userId]);

  const sync = useCallback(
    async function sync(): Promise<SyncResult> {
      const accountId = userId;
      if (!accountId || !isOnline)
        return { completed: 0, pending: 0, needsAttention: 0 };
      const activeSync = inFlight.current;
      if (activeSync?.accountId === accountId) {
        syncRequestedDuringFlight.current.add(accountId);
        return activeSync.operation;
      }

      updateStateForAccount(accountId, (current) => ({
        ...current,
        syncing: true,
        syncStartedAt: Date.now(),
      }));
      const operation = syncPendingMutations(accountId, {
        projectOnly: true,
        isAccountActive: () => isActiveAccount(accountId),
      });
      inFlight.current = { accountId, operation };
      try {
        const result = await operation;
        const needsAttentionMutations = (await offlineStore.listMutations(
          accountId,
          "needs-attention",
        )).filter(m => m.kind !== "personal-task");
        updateStateForAccount(accountId, current => ({
          ...current,
          ...result,
          needsAttentionMutations,
          syncing: false,
          syncStartedAt: null,
        }));
        if (isActiveAccount(accountId)) {
          knownCounts.current = { accountId, ...result };
          if (result.completed) {
            if (suppressFeedbackRef.current) {
              const priorFeedback = deferredFeedback.current;
              deferredFeedback.current = {
                accountId,
                completed:
                  priorFeedback?.accountId === accountId
                    ? priorFeedback.completed + result.completed
                    : result.completed,
              };
            } else {
              toast.success(
                `${result.completed} saved change${result.completed === 1 ? "" : "s"} synced`,
              );
            }
          }
          window.dispatchEvent(new Event("devsched-offline-sync-updated"));
        }
        return result;
      } catch {
        const counts = await refreshCounts();
        const prior = knownCounts.current;
        return counts ?? (prior?.accountId === accountId
          ? { completed: 0, pending: prior.pending, needsAttention: prior.needsAttention }
          : { completed: 0, pending: 0, needsAttention: 0 });
      } finally {
        const ownsActiveSync = inFlight.current?.operation === operation;
        const followUpRequested =
          ownsActiveSync && syncRequestedDuringFlight.current.delete(accountId);
        if (ownsActiveSync) inFlight.current = null;
        updateStateForAccount(accountId, (current) => ({
          ...current,
          syncing: false,
          syncStartedAt: null,
        }));
        if (followUpRequested && isActiveAccount(accountId) && isOnline) {
          queueMicrotask(() => void sync());
        }
      }
    },
    [isActiveAccount, isOnline, refreshCounts, updateStateForAccount, userId],
  );

  useEffect(() => {
    const feedback = deferredFeedback.current;
    if (!feedback) return;
    if (feedback.accountId !== userId) {
      deferredFeedback.current = null;
      return;
    }
    if (suppressFeedback) return;

    deferredFeedback.current = null;
    toast.success(
      `${feedback.completed} saved change${feedback.completed === 1 ? "" : "s"} synced`,
    );
  }, [suppressFeedback, userId]);

  const refreshMutation = useCallback(
    async (mutationId: string) => {
      const accountId = userId;
      if (!accountId || !isOnline) return;
      const refreshed = (await refreshRejectedPersonalTaskMutation(
        accountId,
        mutationId,
      )) || (await refreshRejectedProjectMutation(accountId, mutationId));
      if (!refreshed) {
        if (isActiveAccount(accountId))
          toast.error("Could not refresh the saved change", {
            description: "The latest record is unavailable. It may have been deleted or you may no longer have access. Discard the saved change if you no longer need it.",
          });
        return;
      }
      await refreshCounts();
      if (isActiveAccount(accountId))
        window.dispatchEvent(new Event("devsched-offline-sync-updated"));
    },
    [isActiveAccount, isOnline, refreshCounts, userId],
  );

  const discardMutation = useCallback(
    async (mutationId: string) => {
      const accountId = userId;
      if (!accountId) return;
      const discarded = (await discardRejectedPersonalTaskMutation(
        accountId,
        mutationId,
      )) || (await discardRejectedProjectMutation(accountId, mutationId));
      if (!discarded) return;
      await refreshCounts();
      if (isActiveAccount(accountId))
        window.dispatchEvent(new Event("devsched-offline-sync-discarded"));
    },
    [isActiveAccount, refreshCounts, userId],
  );

  const retryMutation = useCallback(
    async (mutationId: string) => {
      const accountId = userId;
      if (!accountId || !isOnline) return;
      const retried = (await retryRejectedPersonalTaskMutation(
        accountId,
        mutationId,
      )) || (await retryRejectedProjectMutation(accountId, mutationId));
      if (!retried) return;
      await refreshCounts();
      if (isActiveAccount(accountId))
        window.dispatchEvent(new Event("devsched-offline-sync-updated"));
      await sync();
    },
    [isActiveAccount, isOnline, refreshCounts, sync, userId],
  );

  const keepMutationAsDraft = useCallback(
    async (mutationId: string) => {
      const accountId = userId;
      if (!accountId) return;
      const draft = await keepRejectedPersonalTaskAsDraft(
        accountId,
        mutationId,
      );
      if (!draft) return;
      await refreshCounts();
      if (isActiveAccount(accountId))
        window.dispatchEvent(new Event("devsched-offline-sync-discarded"));
    },
    [isActiveAccount, refreshCounts, userId],
  );

  useEffect(() => {
    queueMicrotask(() => {
      void refreshCounts();
      if (isOnline) void sync();
    });
  }, [isOnline, refreshCounts, sync]);

  useEffect(() => {
    const handleFocus = () => {
      if (isOnline) void sync();
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [isOnline, sync]);

  useEffect(() => {
    const handleMutationEnqueued = () => {
      void refreshCounts().then(() => {
        if (isOnline) void sync();
      });
    };
    window.addEventListener(
      "devsched-offline-mutation-enqueued",
      handleMutationEnqueued,
    );
    return () =>
      window.removeEventListener(
        "devsched-offline-mutation-enqueued",
        handleMutationEnqueued,
      );
  }, [isOnline, refreshCounts, sync]);

  async function clearRetiredChanges() {
    if (!userId || activeAccountId.current !== userId || state.accountId !== userId) return;
    try {
      for (const change of state.retiredChanges) {
        if (!isActiveAccount(userId)) return;
        await offlineStore.removeMutation(userId, change.id);
      }
    } catch {
      toast.error("Could not clear all saved changes. Please try again.");
    } finally {
      await refreshCounts();
    }
  }

  const visibleState = state.accountId === userId ? state : emptyState();
  useEffect(() => {
    // A competing tab's lease or transient failure can leave valid work pending.
    // Retry without requiring focus/manual sync; leases and revision checks
    // remain enforced by syncPendingMutations. Account changes cancel this timer.
    if (!userId || !isOnline || visibleState.syncing || !visibleState.pending || visibleState.needsAttention) return;
    const timer = window.setTimeout(() => void sync(), 5000);
    return () => window.clearTimeout(timer);
  }, [isOnline, sync, userId, visibleState.needsAttention, visibleState.pending, visibleState.syncing]);
  return {
    ...visibleState,
    clearRetiredChanges,
    sync,
    refreshCounts,
    discardMutation,
    refreshMutation,
    retryMutation,
    keepMutationAsDraft,
    isOnline,
  };
}
