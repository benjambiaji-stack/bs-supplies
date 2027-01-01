export const ADMIN_ROLES = ['owner', 'admin'];

export const can = {
  admin: (role) => ADMIN_ROLES.includes(role),
  users: (role) => ADMIN_ROLES.includes(role),
  branches: (role) => ADMIN_ROLES.includes(role) || role === 'manager',
  roles: (role) => ADMIN_ROLES.includes(role),
  settings: (role) => ADMIN_ROLES.includes(role),
  audit: (role) => ADMIN_ROLES.includes(role),
  products: {
    view: () => true,
    create: (role) => ADMIN_ROLES.includes(role) || ['manager', 'storekeeper'].includes(role),
    edit: (role) => ADMIN_ROLES.includes(role) || ['manager', 'storekeeper'].includes(role),
    delete: (role) => ADMIN_ROLES.includes(role),
  },
  categories: {
    create: (role) => ADMIN_ROLES.includes(role) || role === 'manager',
    delete: (role) => ADMIN_ROLES.includes(role),
  },
  sales: {
    view: (role) => ADMIN_ROLES.includes(role) || ['manager', 'seller', 'accountant'].includes(role),
    create: (role) => ADMIN_ROLES.includes(role) || ['manager', 'seller'].includes(role),
  },
  stock: {
    view: (role) => ADMIN_ROLES.includes(role) || ['manager', 'storekeeper'].includes(role),
    adjust: (role) => ADMIN_ROLES.includes(role) || ['manager', 'storekeeper'].includes(role),
  },
  reports: {
    view: (role) => ADMIN_ROLES.includes(role) || ['manager', 'accountant'].includes(role),
  },
  chat: (role) => ADMIN_ROLES.includes(role) || ['manager', 'seller'].includes(role),
};
