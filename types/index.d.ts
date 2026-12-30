/** One limit as the account reports it; never an estimate. */
export type Limit = { percentUsed: number; resetsAt?: string }

/** `app`: the desktop app's live plan limits. `session`: Claude's last reply. */
export type Reading = {
  source: 'app' | 'session' | 'none'
  fiveHour?: Limit
  weekly?: Limit
}

declare module 'claude-code' {
  interface PluginState {
    'usage-monitor': { reading: Shaped<Reading> }
  }
}
