/** The API answers with codes, and the web app turns them into the reader's language. */
export const ERROR_CODES = [
  'already_settled',
  'email_taken',
  'exam_not_future',
  'exam_too_far',
  'forbidden',
  'invalid_email',
  'invalid_request',
  'invalid_study_time',
  'no_questions',
  'no_study_day',
  'no_topics',
  'not_found',
  'rating_required',
  'session_gone',
  'sign_in_required',
  'too_many_attempts',
  'too_many_plans',
  'too_many_questions',
  'unknown',
  'weak_password',
  'wrong_credentials',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const isErrorCode = (value: unknown): value is ErrorCode => ERROR_CODES.includes(value as ErrorCode);
