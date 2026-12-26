import { emptyState, type State } from '../src/ledger'
import { supabase } from './supabase'

function databaseError(error: { message?: string; details?: string; code?: string; hint?: string }): Error {
  const parts = [error.message, error.details, error.hint, error.code].filter(Boolean)
  return new Error(parts.join(' · ') || 'Supabase request failed.')
}

export async function databaseRpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20_000)
  try {
    const request = args === undefined ? supabase.rpc(name) : supabase.rpc(name, args)
    const { data, error } = await request.abortSignal(controller.signal)
    if (controller.signal.aborted) throw new Error('Database request timed out after 20 seconds. Check the Supabase project and database status, then retry.')
    if (error) throw databaseError(error)
    return data as T
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Database request timed out after 20 seconds. Check the Supabase project and database status, then retry.')
    throw error instanceof Error ? error : new Error('Supabase request failed.')
  } finally {
    clearTimeout(timeout)
  }
}

export async function loadWorkspaceState(): Promise<State> {
  const data = await databaseRpc<unknown>('load_workspace_state')
  if (!data || typeof data !== 'object') return emptyState()
  const loaded = data as Partial<State>
  return {
    customers: Array.isArray(loaded.customers) ? loaded.customers : [],
    products: Array.isArray(loaded.products) ? loaded.products : [],
    transactions: Array.isArray(loaded.transactions) ? loaded.transactions : [],
    rates: Array.isArray(loaded.rates) ? loaded.rates : [],
    language: loaded.language === 'hi' ? 'hi' : 'en',
    reminders: typeof loaded.reminders === 'boolean' ? loaded.reminders : true,
  }
}

export async function saveWorkspaceState(state: State): Promise<void> {
  await databaseRpc<void>('save_workspace_state', { p_state: state })
}
