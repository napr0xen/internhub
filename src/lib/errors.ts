/** An expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status = 400, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const notFound = () => new AppError("Not found.", 404);
export const forbidden = () => new AppError("You do not have permission to do that.", 403);
