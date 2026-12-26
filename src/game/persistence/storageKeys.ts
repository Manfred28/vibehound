/**
 * Single source of truth for all localStorage keys and save schema versions.
 */
export const STORAGE_KEYS = {
  META: 'winghound_roguelike_meta_v1',
  ACTIVE_RUN: 'winghound_roguelike_run_v1',
  SETTINGS: 'winghound_settings_v1',
  PROGRESS: 'winghound_progress_v1',
  SEEN_CHATTER: 'winghound_seen_chatter_v1',
  TELEMETRY_LOG: 'winghound_telemetry_log_v1',
  TELEMETRY_CHOICES: 'winghound_telemetry_choices_v1',
} as const;

export const ROGUELIKE_SAVE_VERSION = 1 as const;
