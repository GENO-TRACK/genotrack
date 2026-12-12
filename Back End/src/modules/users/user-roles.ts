export const ASSIGNABLE_USER_ROLES = [
  'admin',
  'hospital_staff',
  'lab_technician',
  'police_investigator',
] as const;

export type AssignableUserRole =
  (typeof ASSIGNABLE_USER_ROLES)[number];

export const HOSPITAL_ROLES = [
  'hospital_admin',
  'geneticist',
  'staff',
] as const;

export type HospitalRole = (typeof HOSPITAL_ROLES)[number];

export const USER_ROLES = ['pending', ...ASSIGNABLE_USER_ROLES] as const;
export type UserRole = (typeof USER_ROLES)[number];
