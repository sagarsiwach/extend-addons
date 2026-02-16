/** Configuration for a single choice limit */
export interface ChoiceLimit {
  /** The form item (question) ID */
  itemId: number;
  /** The choice value string */
  choiceValue: string;
  /** Maximum allowed responses for this choice */
  limit: number;
  /** Current count of responses */
  current: number;
}

/** All limits for a form */
export interface FormLimits {
  formId: string;
  limits: ChoiceLimit[];
}

/** Result of checking a form submission against limits */
export interface LimitCheckResult {
  allowed: boolean;
  /** Which choices exceeded their limit */
  exceeded: Array<{
    itemId: number;
    choiceValue: string;
    limit: number;
    current: number;
  }>;
}

/** Storage interface -- abstracts PropertiesService for testing */
export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
}
