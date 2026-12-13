type AdminUser = {
  email?: string | null
}

type AdminProfile = {
  role?: string | null
}

/**
 * Returns whether an authenticated user has System Admin access.
 * This helper is runtime-agnostic and safe to use in Edge middleware.
 */
export function isAdmin(
  user: AdminUser | null | undefined,
  profile: AdminProfile | null | undefined,
  adminEmail = process.env.ADMIN_EMAIL
): boolean {
  if (!user) return false

  return (
    profile?.role === 'admin' ||
    (!!adminEmail && user.email?.toLowerCase() === adminEmail.toLowerCase())
  )
}
