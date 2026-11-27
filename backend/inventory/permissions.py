from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsAdminRole(BasePermission):
    message = 'Administrator access required.'

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.role == 'admin')


class IsManager(BasePermission):
    """Administrator or Inventory Custodian."""
    message = 'Administrator or Inventory Custodian access required.'

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.role in ('admin', 'custodian'))


class IsManagerOrReadOnly(BasePermission):
    """Everyone logged in can read; only admin/custodian can write."""
    message = 'Only Administrators and Inventory Custodians can modify inventory.'

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return u.role in ('admin', 'custodian')
