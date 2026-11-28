import { ValidationPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { UpdateRoleDto } from './update-role.dto';

describe('UpdateRoleDto', () => {
  const permissionId = '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6';

  it.each([
    { name: ' Operator ' },
    { permissionIds: [] },
    { permissionIds: [permissionId] },
    { isActive: false },
  ])('accepts supported partial input %o', async (input) => {
    await expect(
      validate(Object.assign(new UpdateRoleDto(), input)),
    ).resolves.toEqual([]);
  });

  it.each([
    [{ name: 'x' }, 'name'],
    [{ permissionIds: ['not-a-uuid'] }, 'permissionIds'],
    [{ permissionIds: [permissionId, permissionId] }, 'permissionIds'],
    [{ permissionIds: Array.from({ length: 101 }, () => permissionId) }, 'permissionIds'],
    [{ isActive: 'false' }, 'isActive'],
  ])('rejects invalid input %o', async (input, property) => {
    const errors = await validate(Object.assign(new UpdateRoleDto(), input));

    expect(errors.some((error) => error.property === property)).toBe(true);
  });

  it('rejects an empty update', async () => {
    const errors = await validate(new UpdateRoleDto());

    expect(
      errors.some((error) =>
        Object.values(error.constraints ?? {}).includes(
          'At least one update field is required',
        ),
      ),
    ).toBe(true);
  });

  it('trims names and strips identity, tenant, and unknown fields', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const result: unknown = await pipe.transform(
      {
        name: ' Operator ',
        permissionIds: [permissionId],
        isActive: true,
        id: 'attacker-id',
        tenantId: 'attacker-tenant',
      },
      { type: 'body', metatype: UpdateRoleDto },
    );

    expect(result).toEqual({
      name: 'Operator',
      permissionIds: [permissionId],
      isActive: true,
    });
  });
});
