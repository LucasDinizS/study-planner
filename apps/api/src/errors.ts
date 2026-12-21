import type { ErrorCode } from '@study-planner/shared';

export class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
