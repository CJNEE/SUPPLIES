from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register('users', views.UserViewSet, basename='user')
router.register('categories', views.CategoryViewSet, basename='category')
router.register('items', views.InventoryItemViewSet, basename='item')
router.register('transactions', views.StockTransactionViewSet, basename='transaction')
router.register('requests', views.SupplyRequestViewSet, basename='request')
router.register('activity', views.ActivityLogViewSet, basename='activity')

urlpatterns = [
    path('auth/login/', views.login_view),
    path('auth/logout/', views.logout_view),
    path('auth/me/', views.me_view),
    path('stock-in/', views.stock_in_view),
    path('dashboard/', views.dashboard_view),
    path('', include(router.urls)),
]
