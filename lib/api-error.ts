export type ApiValidationIssue = {
  path?: Array<string | number>
  field?: string
  fieldLabel?: string
  message: string
}

export type ApiOperationError = Error & { code?: string; issues?: ApiValidationIssue[] }

export function apiOperationError(message: string, details?: { code?: string; issues?: unknown }): ApiOperationError {
  const error = new Error(message) as ApiOperationError
  if (details?.code) error.code = details.code
  if (Array.isArray(details?.issues)) {
    error.issues = details.issues.filter((issue): issue is ApiValidationIssue => Boolean(issue && typeof issue === "object" && "message" in issue && typeof issue.message === "string"))
  }
  return error
}
