// Shared constants used by API, web, and desktop.
// Never import anything from `pg`, `express`, or Node built-ins here.

export const APP_NAME = 'BS Supplies Business Management System';
export const APP_VERSION = '0.1.0';

export const API_PREFIX = '/api/v1';

export const ROLES = Object.freeze({
  PLATFORM_ADMIN: 'platform_admin',
  COMPANY_ADMIN: 'company_admin',
  BRANCH_MANAGER: 'branch_manager',
  SALESPERSON: 'salesperson',
  STOREKEEPER: 'storekeeper',
  ACCOUNTANT: 'accountant',
  PURCHASING_OFFICER: 'purchasing_officer',
  CUSTOM: 'custom',
});

export const PERMISSIONS = Object.freeze({
  PRODUCTS_VIEW: 'products:view',
  PRODUCTS_CREATE: 'products:create',
  PRODUCTS_EDIT: 'products:edit',
  PRODUCTS_ARCHIVE: 'products:archive',

  STOCK_VIEW: 'stock:view',
  STOCK_ADD: 'stock:add',
  STOCK_ADJUST: 'stock:adjust',

  SALES_VIEW: 'sales:view',
  SALES_CREATE: 'sales:create',
  SALES_CANCEL: 'sales:cancel',
  SALES_REFUND: 'sales:refund',

  PURCHASES_VIEW: 'purchases:view',
  PURCHASES_CREATE: 'purchases:create',

  CUSTOMERS_VIEW: 'customers:view',
  CUSTOMERS_EDIT: 'customers:edit',

  SUPPLIERS_VIEW: 'suppliers:view',
  SUPPLIERS_EDIT: 'suppliers:edit',

  REPORTS_VIEW: 'reports:view',
  FINANCIALS_VIEW: 'financials:view',

  EMPLOYEES_MANAGE: 'employees:manage',
  BRANCHES_MANAGE: 'branches:manage',
  SETTINGS_MANAGE: 'settings:manage',

  MESSAGES_SEND: 'messages:send',
  AUDIT_VIEW: 'audit:view',
});

export const DEFAULT_LOCALE = 'en';
export const SUPPORTED_LOCALES = Object.freeze(['en', 'sw']);
export const DEFAULT_CURRENCY = 'TZS';