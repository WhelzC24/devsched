import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export type OfflineMutationState = 'pending' | 'syncing' | 'needs-attention'

export interface CachedResource<T = unknown> {
  id: string
  accountId: string
  resourceKey: string
  value: T
  updatedAt: number
}

export interface PendingMutation {
  id: string
  accountId: string
  kind: string
  operation: string
  resourceId: string
  resourceKey?: string
  payload: unknown
  baseUpdatedAt?: string | null
  createdAt: number
  updatedAt: number
  queueOrder: number
  retryCount: number
  state: OfflineMutationState
  lastError?: string
}

export interface DevSchedOfflineDatabase extends DBSchema {
  cachedResources: {
    key: string
    value: CachedResource
    indexes: { 'by-account': string }
  }
  pendingMutations: {
    key: string
    value: PendingMutation
    indexes: {
      'by-account': string
      'by-account-queue-order': [string, number]
      'by-account-state': [string, OfflineMutationState]
    }
  }
}

export const OFFLINE_DATABASE_NAME = 'devsched-offline'

export function openOfflineDatabase(databaseName = OFFLINE_DATABASE_NAME): Promise<IDBPDatabase<DevSchedOfflineDatabase>> {
  return openDB<DevSchedOfflineDatabase>(databaseName, 1, {
    upgrade(database) {
      const resources = database.createObjectStore('cachedResources', { keyPath: 'id' })
      resources.createIndex('by-account', 'accountId')

      const mutations = database.createObjectStore('pendingMutations', { keyPath: 'id' })
      mutations.createIndex('by-account', 'accountId')
      mutations.createIndex('by-account-queue-order', ['accountId', 'queueOrder'])
      mutations.createIndex('by-account-state', ['accountId', 'state'])
    },
    blocking(_currentVersion, _newVersion, event) {
      ;(event.target as IDBDatabase).close()
    },
  })
}
