import { ValidationPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { CreateRoleDto } from './create-role.dto';

describe('CreateRoleDto', () => {
  const permissionId = '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6';

  it('accepts a trimmed name and an empty permission list', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const result: unknown = await pipe.transform(
      { name: '  Operator  ', permissionIds: [] },
      { type: 'body', metatype: CreateRoleDto },
    );

    expect(result).toEqual({ name: 'Operator', permissionIds: [] });
  });

  it.each([
    [{ name: 'A', permissionIds: [] }, 'name'],
    [{ name: 'x'.repeat(81), permissionIds: [] }, 'name'],
    [{ name: 'Operator' }, 'permissionIds'],
    [{ name: 'Operator', permissionIds: 'invalid' }, 'permissionIds'],
    [{ name: 'Operator', permissionIds: ['invalid'] }, 'permissionIds'],
    [
      { name: 'Operator', permissionIds: [permissionId, permissionId] },
      'permissionIds',
    ],
    [
      { name: 'Operator', permissionIds: Array(101).fill(permissionId) },
      'permissionIds',
    ],
  ])('rejects invalid input %o', async (input, property) => {
    const errors = await validate(Object.assign(new CreateRoleDto(), input));

    expect(errors.some((error) => error.property === property)).toBe(true);
  });

  it('strips tenant-owned and persistence-owned fields', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const result: unknown = await pipe.transform(
      {
        name: 'Operator',
        permissionIds: [permissionId],
        tenantId: 'attacker-tenant',
        isActive: false,
      },
      { type: 'body', metatype: CreateRoleDto },
    );

    expect(result).toEqual({ name: 'Operator', permissionIds: [permissionId] });
  });
});
