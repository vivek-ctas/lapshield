export const allRoles = {
  ADMIN: [
    'viewDashboard',
    'manageProducts',
    'manageBlog',
    'manageOrders',
    'manageLeads',
    'manageContent',
    'manageSettings',
    'getUsers',
    'manageUsers',
    'viewSystemLogs',
  ],
  STAFF: ['viewDashboard', 'manageOrders', 'manageLeads'],
} as const;

export type RoleName = keyof typeof allRoles;

export const roles = Object.keys(allRoles) as RoleName[];

export const roleRights = new Map<string, readonly string[]>(
  Object.entries(allRoles),
);

export const ADMIN_ROLE: RoleName = 'ADMIN';
