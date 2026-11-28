import { PERMISSION_KEY, RequirePermission } from './require-permission.decorator';

describe('RequirePermission', () => {
  it('stores the canonical exact permission as route metadata', () => {
    class TestController {
      @RequirePermission('users', 'read')
      findAll(this: void) {}
    }

    const permission: unknown = Reflect.getMetadata(
      PERMISSION_KEY,
      TestController.prototype.findAll,
    );

    expect(permission).toBe('users:read');
  });

  it('does not normalize the resource or action', () => {
    class TestController {
      @RequirePermission('Users', 'READ')
      findAll(this: void) {}
    }

    const permission: unknown = Reflect.getMetadata(
      PERMISSION_KEY,
      TestController.prototype.findAll,
    );

    expect(permission).toBe('Users:READ');
  });
});
