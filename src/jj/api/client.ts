/** Failure raised by a workflows transport; `code` matches the jj-store API codes. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
