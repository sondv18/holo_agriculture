// SPDX-License-Identifier: GPL-3.0-or-later

export const PERMISSIONS = [
  'products.read',
  'products.write',
  'products.price_override',
  'inventory.read',
  'inventory.receive',
  'inventory.count',
  'inventory.adjust',
  'sales.create',
  'sales.discount',
  'sales.void',
  'sales.view_all',
  'customers.read',
  'customers.write',
  'debt.sell',
  'debt.collect',
  'debt.override_limit',
  'shifts.open_close',
  'shifts.view_all',
  'labels.print',
  'reports.view',
  'users.manage',
  'settings.manage',
  'backup.create',
  'backup.restore',
  // Lô, hạn dùng
  'lots.manage',
  'inventory.dispose',
  'inventory.supplier_return',
  // Vật tư nông nghiệp: mùa vụ, công nợ nông hộ, công nợ đại lý
  'seasons.manage',
  'debt.produce',
  'debt.late_fee',
  'debt.adjust',
  'suppliers.debt',
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type RoleCode = 'admin' | 'manager' | 'accountant' | 'cashier';

export const ROLE_NAMES: Record<RoleCode, string> = {
  admin: 'Quản trị',
  manager: 'Quản lý',
  accountant: 'Kế toán công nợ',
  cashier: 'Nhân viên bán hàng',
};

const MANAGER_DENY: Permission[] = ['users.manage', 'backup.restore', 'settings.manage'];

export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  admin: [...PERMISSIONS],
  manager: PERMISSIONS.filter((p) => !MANAGER_DENY.includes(p)),
  // Kế toán công nợ: thu nợ, nông sản trừ nợ, phí chậm trả, điều chỉnh nợ, công nợ đại lý; xem báo cáo. Không bán hàng, không sửa kho.
  accountant: [
    'products.read',
    'inventory.read',
    'customers.read',
    'customers.write',
    'debt.collect',
    'debt.produce',
    'debt.late_fee',
    'debt.adjust',
    'suppliers.debt',
    'shifts.open_close',
    'reports.view',
    'sales.view_all',
  ],
  cashier: [
    'products.read',
    'inventory.read',
    'sales.create',
    'sales.discount',
    'customers.read',
    'customers.write',
    'debt.sell',
    'debt.collect',
    'shifts.open_close',
    'labels.print',
  ],
};

export const PERMISSION_LABELS: Partial<Record<Permission, string>> = {
  'products.price_override': 'Sửa giá bán',
  'sales.discount': 'Giảm giá',
  'sales.void': 'Hủy đơn',
  'debt.override_limit': 'Bán nợ vượt hạn mức',
  'inventory.adjust': 'Điều chỉnh kho',
  'users.manage': 'Quản lý tài khoản',
  'lots.manage': 'Cách ly, thu hồi lô',
  'inventory.dispose': 'Hủy hàng',
  'inventory.supplier_return': 'Trả nhà cung cấp',
  'seasons.manage': 'Quản lý mùa vụ',
  'debt.produce': 'Nhận nông sản trừ nợ',
  'debt.late_fee': 'Tính phí chậm trả',
  'debt.adjust': 'Điều chỉnh công nợ',
  'suppliers.debt': 'Công nợ đại lý / NCC',
};

/** Hạn mức giảm giá theo vai trò. null = không giới hạn. */
export interface DiscountLimit {
  lineBp: number | null;
  orderBp: number | null;
  maxOrderMinor: number | null;
}
export type DiscountLimits = Record<RoleCode, DiscountLimit>;

export const DEFAULT_DISCOUNT_LIMITS: DiscountLimits = {
  cashier: { lineBp: 500, orderBp: 500, maxOrderMinor: null },
  manager: { lineBp: null, orderBp: null, maxOrderMinor: null },
  accountant: { lineBp: 0, orderBp: 0, maxOrderMinor: 0 },
  admin: { lineBp: null, orderBp: null, maxOrderMinor: null },
};
