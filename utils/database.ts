import { emptyState, type State } from '../src/ledger'
import { supabase } from './supabase'

export async function loadWorkspaceState(): Promise<State> {
  const { data, error } = await supabase.rpc('load_workspace_state')
  if (error) throw error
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
  const { error } = await supabase.rpc('save_workspace_state', { p_state: state })
  if (error) throw error
}
