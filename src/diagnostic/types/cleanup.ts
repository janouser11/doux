export interface OrphanedRecord {
  id: string;
  reason: 'not_found_in_lemon_squeezy' | 'invalid_format' | 'deleted_remotely';
  localData: {
    user_id?: string;
    customer_id?: string;
    status?: string;
    created_at?: string;
    updated_at?: string;
  };
}

export interface CleanupReport {
  timestamp: string;
  operation: 'cleanup_orphaned' | 'cleanup_single' | 'dry_run';
  mode: 'dry_run' | 'execute';
  summary: {
    total_local_subscriptions: number;
    total_remote_subscriptions: number;
    orphaned_found: number;
    orphaned_removed: number;
    backup_created?: string;
    errors?: string[];
  };
  orphaned_records: Array<OrphanedRecord & { action: 'would_remove' | 'removed' | 'error' }>;
  prevention_measures_added?: string[];
}

export interface AuditReport {
  audit_timestamp: string;
  local_subscriptions: number;
  remote_subscriptions: number;
  status_breakdown: {
    synced: number;
    orphaned: number;
    format_mismatches: number;
  };
  orphaned_details: OrphanedRecord[];
  synced_details: Array<{
    id: string;
    local_status: string;
    remote_status: string;
    last_sync: string;
  }>;
  recommendations: string[];
}

export interface BackupMetadata {
  timestamp: string;
  filename: string;
  records_backed_up: number;
  backup_type: 'subscriptions' | 'full';
}
