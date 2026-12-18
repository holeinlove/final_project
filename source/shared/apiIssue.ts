export class ApiIssue extends Error {
  constructor(
    message: string,
    public status: number,
    public retry: number,
  ) {
    super(message)
  }
}
