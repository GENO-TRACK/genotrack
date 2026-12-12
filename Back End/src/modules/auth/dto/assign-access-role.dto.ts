import { IsIn, IsOptional } from 'class-validator';

import {
  ASSIGNABLE_USER_ROLES,
  HOSPITAL_ROLES,
  type AssignableUserRole,
  type HospitalRole,
} from '../../users/user-roles.js';

export class AssignAccessRoleDto {
  @IsIn(ASSIGNABLE_USER_ROLES)
  role: AssignableUserRole;

  @IsOptional()
  @IsIn(HOSPITAL_ROLES)
  hospitalRole?: HospitalRole;
}
