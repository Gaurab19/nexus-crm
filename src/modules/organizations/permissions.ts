export const ROLES = ["owner", "admin", "member"] as const;
export type Role = (typeof ROLES)[number];

/** Each permission lists the roles that have it. Anything not listed is denied. */
const PERMISSIONS = {
  "organization:read": ["owner", "admin", "member"],
  "organization:update": ["owner", "admin"],
  "members:read": ["owner", "admin", "member"],
  "members:manage": ["owner", "admin"],
  "records:read": ["owner", "admin", "member"],
  "records:write": ["owner", "admin", "member"],
  "records:archive": ["owner", "admin"],
  /** Reading one contact at a time is everyday work. Taking all of them away in one file isn't. */
  "records:export": ["owner", "admin"],
  "pipeline:manage": ["owner", "admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

/** Shown on the Team page, so what people read there is what the server enforces. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  "organization:read": "Open the workspace",
  "members:read": "See who is on the team",
  "records:read": "See contacts, companies, deals and tasks",
  "records:write": "Add and edit contacts, companies, deals and tasks",
  "records:archive": "Archive and restore records",
  "records:export": "Download records as a file",
  "pipeline:manage": "Change the deal stages",
  "members:manage": "Invite and remove members",
  "organization:update": "Change the workspace name and currency",
};

export function can(role: Role, permission: Permission): boolean {
  const allowed: readonly Role[] = PERMISSIONS[permission];
  return allowed.includes(role);
}

/**
 * Owners manage everyone. Admins manage only plain members, and can't promote them, or an admin could make a friend an
 * admin or remove the people above them.
 */
export function canManageMember(actor: Role, target: Role, newRole: Role = target): boolean {
  if (actor === "owner") return true;
  return actor === "admin" && target === "member" && newRole === "member";
}
