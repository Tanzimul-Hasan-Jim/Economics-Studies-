/** Only approved student accounts that are not currently suspended count as registered active students. */
export function activeStudentAccountCountWhere(now: Date) {
  return {
    role: "STUDENT" as const,
    accountStatus: "APPROVED" as const,
    OR: [
      { suspendedUntil: null },
      { suspendedUntil: { lte: now } },
    ],
  }
}
