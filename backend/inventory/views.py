from datetime import datetime, time

from django.contrib.auth import authenticate
from django.db.models import F, Q, Sum
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from . import services
from .models import ActivityLog, Category, InventoryItem, StockTransaction, SupplyRequest, User
from .permissions import IsAdminRole, IsManager, IsManagerOrReadOnly
from .serializers import (ActivityLogSerializer, CategorySerializer, InventoryItemSerializer,
                          InventoryItemUpdateSerializer, ProfileSerializer, StockInSerializer,
                          StockTransactionSerializer, SupplyRequestListSerializer, SupplyRequestSerializer,
                          UserSerializer)


def run(fn, *args, **kwargs):
    """Call a service function, converting BusinessError to a 400 response."""
    try:
        return fn(*args, **kwargs)
    except services.BusinessError as e:
        raise ValidationError({'detail': str(e)})


# --- Auth --------------------------------------------------------------------

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    user = authenticate(username=request.data.get('username', ''), password=request.data.get('password', ''))
    if not user:
        return Response({'detail': 'Invalid username or password, or the account is inactive.'},
                        status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    services.log(user, 'Login', f'{user.username} logged in')
    return Response({'token': token.key, 'user': ProfileSerializer(user).data})


@api_view(['POST'])
def logout_view(request):
    services.log(request.user, 'Logout', f'{request.user.username} logged out')
    Token.objects.filter(user=request.user).delete()
    return Response({'detail': 'Logged out.'})


@api_view(['GET', 'PATCH'])
def me_view(request):
    if request.method == 'PATCH':
        s = ProfileSerializer(request.user, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        services.log(request.user, 'Profile Updated', request.user.username)
        return Response(s.data)
    return Response(ProfileSerializer(request.user).data)


# --- Users (admin only) ------------------------------------------------------

class UserViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.RetrieveModelMixin,
                  mixins.UpdateModelMixin, viewsets.GenericViewSet):
    queryset = User.objects.all().order_by('role', 'username')
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]

    def perform_create(self, serializer):
        u = serializer.save()
        services.log(self.request.user, 'User Created', f'{u.username} ({u.get_role_display()})')

    def perform_update(self, serializer):
        if serializer.instance == self.request.user and serializer.validated_data.get('is_active') is False:
            raise ValidationError({'detail': 'You cannot deactivate your own account.'})
        u = serializer.save()
        services.log(self.request.user, 'User Updated',
                     f'{u.username} role={u.role} active={u.is_active}')


# --- Inventory ---------------------------------------------------------------

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsManagerOrReadOnly]
    pagination_class = None
    http_method_names = ['get', 'post', 'patch', 'put', 'head', 'options']


def filter_by_status(qs, status_value):
    if status_value == 'Out of Stock':
        return qs.filter(available_quantity=0)
    if status_value == 'Low Stock':
        return qs.filter(available_quantity__gt=0, available_quantity__lte=F('reorder_level'))
    if status_value == 'In Stock':
        return qs.filter(available_quantity__gt=F('reorder_level'))
    return qs


class InventoryItemViewSet(viewsets.ModelViewSet):
    queryset = InventoryItem.objects.select_related('category')
    permission_classes = [IsManagerOrReadOnly]
    http_method_names = ['get', 'post', 'patch', 'put', 'head', 'options']

    def get_serializer_class(self):
        if self.action in ('update', 'partial_update'):
            return InventoryItemUpdateSerializer
        return InventoryItemSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        if p.get('search'):
            s = p['search']
            qs = qs.filter(Q(name__icontains=s) | Q(item_code__icontains=s) | Q(description__icontains=s))
        if p.get('category'):
            qs = qs.filter(category_id=p['category'])
        if p.get('status'):
            qs = filter_by_status(qs, p['status'])
        return qs

    def perform_create(self, serializer):
        item = serializer.save()
        services.log(self.request.user, 'Item Added', f'{item.item_code} {item.name} (qty {item.available_quantity})')
        if item.available_quantity:
            # Record the opening balance as a Stock In so history stays consistent.
            qty = item.available_quantity
            item.available_quantity = 0
            item.save(update_fields=['available_quantity'])
            services.stock_in(item_id=item.pk, quantity=qty, user=self.request.user,
                              source='Opening balance', remarks='Initial quantity on item creation')

    def perform_update(self, serializer):
        item = serializer.save()
        services.log(self.request.user, 'Item Updated', f'{item.item_code} {item.name}')

    @action(detail=False, methods=['get'], permission_classes=[IsManager])
    def reorder(self, request):
        qs = InventoryItem.objects.select_related('category').filter(available_quantity__lte=F('reorder_level'))
        return Response(InventoryItemSerializer(qs.order_by('available_quantity', 'name'), many=True).data)


@api_view(['POST'])
@permission_classes([IsManager])
def stock_in_view(request):
    s = StockInSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    d = s.validated_data
    tx = run(services.stock_in, item_id=d['item'].pk, quantity=d['quantity'], user=request.user,
             source=d['source'], date=d.get('date'), remarks=d.get('remarks', ''),
             receiver_name=d.get('receiving_personnel', ''))
    return Response(StockTransactionSerializer(tx).data, status=status.HTTP_201_CREATED)


class StockTransactionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = StockTransactionSerializer
    permission_classes = [IsManager]

    def get_queryset(self):
        qs = StockTransaction.objects.select_related('item', 'responsible_person', 'related_request')
        p = self.request.query_params
        if p.get('type') in ('IN', 'OUT'):
            qs = qs.filter(type=p['type'])
        if p.get('search'):
            s = p['search']
            qs = qs.filter(Q(reference_no__icontains=s) | Q(item__name__icontains=s) |
                           Q(item__item_code__icontains=s) | Q(source_or_recipient__icontains=s) |
                           Q(related_request__request_no__icontains=s))
        tz = timezone.get_current_timezone()
        if p.get('date_from'):
            d = datetime.strptime(p['date_from'], '%Y-%m-%d').date()
            qs = qs.filter(date__gte=timezone.make_aware(datetime.combine(d, time.min), tz))
        if p.get('date_to'):
            d = datetime.strptime(p['date_to'], '%Y-%m-%d').date()
            qs = qs.filter(date__lte=timezone.make_aware(datetime.combine(d, time.max), tz))
        if p.get('item'):
            qs = qs.filter(item_id=p['item'])
        return qs


# --- Supply requests ---------------------------------------------------------

class SupplyRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                           viewsets.GenericViewSet):
    """Faculty: create + see only their own. Admin/custodian: see all + workflow actions."""
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        return SupplyRequestListSerializer if self.action == 'list' else SupplyRequestSerializer

    def get_queryset(self):
        qs = SupplyRequest.objects.select_related('requester', 'release').prefetch_related(
            'items__item', 'approvals__decided_by')
        user = self.request.user
        if not user.is_manager:
            qs = qs.filter(requester=user)
        p = self.request.query_params
        st = p.get('status')
        if st == 'Approved':  # "Approved" tab = approved but not yet released
            qs = qs.filter(status__in=[SupplyRequest.APPROVED, SupplyRequest.FOR_RELEASE])
        elif st == 'Pending':  # Pending tab includes items under review (still awaiting decision)
            qs = qs.filter(status__in=[SupplyRequest.PENDING, SupplyRequest.UNDER_REVIEW])
        elif st:
            qs = qs.filter(status=st)
        if p.get('search'):
            s = p['search']
            qs = qs.filter(Q(request_no__icontains=s) | Q(requester__name__icontains=s) |
                           Q(department__icontains=s) | Q(purpose__icontains=s))
        return qs

    def perform_create(self, serializer):
        req = serializer.save()
        services.log(self.request.user, 'Request Submitted', f'{req.request_no} ({req.items.count()} item(s))')

    def _respond(self, req):
        req = self.get_queryset().get(pk=req.pk)
        return Response(SupplyRequestSerializer(req).data)

    @action(detail=True, methods=['post'], permission_classes=[IsManager])
    def review(self, request, pk=None):
        return self._respond(run(services.mark_under_review, self.get_object(), request.user))

    @action(detail=True, methods=['post'], permission_classes=[IsManager])
    def approve(self, request, pk=None):
        return self._respond(run(services.approve_request, self.get_object(), request.user,
                                 request.data.get('reason', '')))

    @action(detail=True, methods=['post'], permission_classes=[IsManager])
    def reject(self, request, pk=None):
        return self._respond(run(services.reject_request, self.get_object(), request.user,
                                 request.data.get('reason', '')))

    @action(detail=True, methods=['post'], url_path='for-release', permission_classes=[IsManager])
    def for_release(self, request, pk=None):
        return self._respond(run(services.mark_for_release, self.get_object(), request.user))

    @action(detail=True, methods=['post'], permission_classes=[IsManager])
    def release(self, request, pk=None):
        d = request.data
        quantities = {str(x.get('id')): x.get('released_quantity') for x in d.get('items', [])}
        req = run(services.release_request, self.get_object(), request.user,
                  id_type=d.get('id_type_presented', ''), id_number=d.get('id_number', ''),
                  requester_signature=d.get('requester_signature', ''),
                  releasing_signature=d.get('releasing_signature', ''),
                  recipient_matches=bool(d.get('recipient_matches')), quantities=quantities)
        return self._respond(req)


# --- Dashboard & activity ----------------------------------------------------

@api_view(['GET'])
def dashboard_view(request):
    user = request.user
    if user.is_manager:
        items = InventoryItem.objects.all()
        recent = StockTransaction.objects.select_related('item', 'responsible_person', 'related_request')[:8]
        return Response({
            'total_items': items.count(),
            'total_stock': items.aggregate(s=Sum('available_quantity'))['s'] or 0,
            'low_stock': filter_by_status(items, 'Low Stock').count(),
            'out_of_stock': filter_by_status(items, 'Out of Stock').count(),
            'pending_requests': SupplyRequest.objects.filter(
                status__in=[SupplyRequest.PENDING, SupplyRequest.UNDER_REVIEW]).count(),
            'approved_requests': SupplyRequest.objects.filter(
                status__in=[SupplyRequest.APPROVED, SupplyRequest.FOR_RELEASE]).count(),
            'recent_transactions': StockTransactionSerializer(recent, many=True).data,
        })
    mine = SupplyRequest.objects.filter(requester=user)
    return Response({
        'total': mine.count(),
        'pending': mine.filter(status__in=[SupplyRequest.PENDING, SupplyRequest.UNDER_REVIEW]).count(),
        'approved': mine.filter(status__in=[SupplyRequest.APPROVED, SupplyRequest.FOR_RELEASE]).count(),
        'rejected': mine.filter(status=SupplyRequest.REJECTED).count(),
        'released': mine.filter(status=SupplyRequest.RELEASED).count(),
        'recent_requests': SupplyRequestListSerializer(mine[:5], many=True).data,
        'recent_activity': ActivityLogSerializer(
            ActivityLog.objects.filter(user=user).exclude(action__in=['Login', 'Logout'])[:8], many=True).data,
    })


class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ActivityLogSerializer
    permission_classes = [IsManager]
    queryset = ActivityLog.objects.select_related('user')
