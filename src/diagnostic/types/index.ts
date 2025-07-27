export interface HealthCheckResult {
  apiKeyValid: boolean;
  storeAccess: string[];
  environment: 'test' | 'production';
}

export interface SubscriptionLookupResult {
  found: boolean;
  store?: string;
  details?: any;
  searchedStores: string[];
}

export interface LocalDatabaseRecord {
  exists: boolean;
  storeId?: string;
  lastSync?: string;
  customerId?: string;
  status?: string;
}

export interface DiagnosticReport {
  timestamp: string;
  subscriptionId: string;
  status: 'FOUND' | 'NOT_FOUND' | 'ERROR';
  searchResults: {
    storesChecked: string[];
    apiKeyValid: boolean;
    apiKeyStoreAccess: string[];
    localDatabaseRecord: LocalDatabaseRecord;
  };
  diagnosis: string;
  recommendedActions: string[];
  error?: string;
}
