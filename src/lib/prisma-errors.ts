export function isPrismaConflict(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: string }).code;

    // P2002 = unique constraint violation, P2034 = write conflict / deadlock
    return code === "P2002" || code === "P2034";
  }

  return false;
}
