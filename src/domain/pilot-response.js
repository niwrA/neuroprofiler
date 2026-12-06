// Storage codes, not options offered to the respondent. Older draft records
// did not distinguish an untouched field from an explicit decline.
export const STORED_MISSING_RESPONSES = Object.freeze([
  Object.freeze({ id:'unanswered', label:'Not answered' }),
  Object.freeze({ id:'skipped', label:'Missing (reason unavailable)' }),
]);

export function recordedResponseOptions(options) {
  return [...options, ...STORED_MISSING_RESPONSES];
}

export function recordedResponseLabel(options, responseId) {
  return recordedResponseOptions(options).find(option=>option.id===responseId)?.label ?? '';
}
