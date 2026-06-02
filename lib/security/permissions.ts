import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserRole } from '@/lib/supabase/types'
import {
  PERMISSION_KEYS,
  PERMISSION_LABELS,
  ROLE_PERMISSION_DEFAULTS,
  type PermissionKey,
} from '@/lib/security/constants'

export type PermissionOverride = {
  permission_key: string
  granted: boolean
}

export type EffectivePermission = {
  key: PermissionKey
  label: string
  effective: boolean
  source: 'role' | 'grant' | 'deny'
}

export function roleGrantsPermission(role: UserRole, key: PermissionKey): boolean {
  return ROLE_PERMISSION_DEFAULTS[role]?.includes(key) ?? false
}

export function resolveEffectivePermissions(
  role: UserRole,
  overrides: PermissionOverride[]
): EffectivePermission[] {
  const overrideMap = new Map(overrides.map((o) => [o.permission_key, o.granted]))

  return PERMISSION_KEYS.map((key) => {
    const label = PERMISSION_LABELS[key]
    if (overrideMap.has(key)) {
      const granted = overrideMap.get(key)!
      return { key, label, effective: granted, source: granted ? 'grant' : 'deny' }
    }
    const fromRole = roleGrantsPermission(role, key)
    return { key, label, effective: fromRole, source: 'role' }
  })
}

export async function fetchUserPermissionOverrides(
  adminClient: SupabaseClient,
  userId: string
): Promise<PermissionOverride[]> {
  const { data, error } = await adminClient
    .from('user_permissions')
    .select('permission_key, granted')
    .eq('user_id', userId)

  if (error) {
    if (error.message.includes('user_permissions')) {
      throw new Error('Run database/security-management.sql in Supabase first.')
    }
    throw new Error(error.message)
  }

  return (data || []) as PermissionOverride[]
}

export async function saveUserPermissionOverrides(
  adminClient: SupabaseClient,
  userId: string,
  grantedBy: string,
  updates: { key: PermissionKey; granted: boolean | null }[]
): Promise<void> {
  for (const { key, granted } of updates) {
    if (granted === null) {
      await adminClient.from('user_permissions').delete().eq('user_id', userId).eq('permission_key', key)
      continue
    }

    const { error } = await adminClient.from('user_permissions').upsert(
      {
        user_id: userId,
        permission_key: key,
        granted,
        granted_by: grantedBy,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,permission_key' }
    )

    if (error) throw new Error(error.message)
  }
}

export function hasEffectivePermission(
  role: UserRole,
  overrides: PermissionOverride[],
  key: PermissionKey
): boolean {
  const override = overrides.find((o) => o.permission_key === key)
  if (override) return override.granted
  return roleGrantsPermission(role, key)
}
