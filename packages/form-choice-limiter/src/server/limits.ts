import type {
  FormLimits,
  LimitCheckResult,
  StorageAdapter,
} from "@extend-addons/shared";

const LIMITS_KEY_PREFIX = "limits_";

/** Get all limits for a form */
export function getFormLimits(
  storage: StorageAdapter,
  formId: string,
): FormLimits {
  const raw = storage.get(LIMITS_KEY_PREFIX + formId);
  if (!raw) {
    return { formId, limits: [] };
  }
  return JSON.parse(raw) as FormLimits;
}

/** Save limits for a form */
export function saveFormLimits(
  storage: StorageAdapter,
  formLimits: FormLimits,
): void {
  storage.set(LIMITS_KEY_PREFIX + formLimits.formId, JSON.stringify(formLimits));
}

/** Set a limit for a specific choice */
export function setChoiceLimit(
  storage: StorageAdapter,
  formId: string,
  itemId: number,
  choiceValue: string,
  limit: number,
): void {
  const formLimits = getFormLimits(storage, formId);
  const existing = formLimits.limits.find(
    (l) => l.itemId === itemId && l.choiceValue === choiceValue,
  );
  if (existing) {
    existing.limit = limit;
  } else {
    formLimits.limits.push({ itemId, choiceValue, limit, current: 0 });
  }
  saveFormLimits(storage, formLimits);
}

/** Increment count for selected choices and check limits */
export function processSubmission(
  storage: StorageAdapter,
  formId: string,
  selections: Array<{ itemId: number; choiceValue: string }>,
): LimitCheckResult {
  const formLimits = getFormLimits(storage, formId);
  const exceeded: LimitCheckResult["exceeded"] = [];

  for (const selection of selections) {
    const limit = formLimits.limits.find(
      (l) =>
        l.itemId === selection.itemId &&
        l.choiceValue === selection.choiceValue,
    );
    if (limit) {
      limit.current++;
      if (limit.current > limit.limit) {
        exceeded.push({
          itemId: limit.itemId,
          choiceValue: limit.choiceValue,
          limit: limit.limit,
          current: limit.current,
        });
      }
    }
  }

  saveFormLimits(storage, formLimits);
  return { allowed: exceeded.length === 0, exceeded };
}

/** Get remaining spots for all limited choices in a form */
export function getRemainingSpots(
  storage: StorageAdapter,
  formId: string,
): Array<{ itemId: number; choiceValue: string; remaining: number }> {
  const formLimits = getFormLimits(storage, formId);
  return formLimits.limits.map((l) => ({
    itemId: l.itemId,
    choiceValue: l.choiceValue,
    remaining: Math.max(0, l.limit - l.current),
  }));
}
