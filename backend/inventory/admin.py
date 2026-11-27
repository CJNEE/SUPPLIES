from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.html import format_html

from .models import (ActivityLog, Category, InventoryItem, ReleaseVerification, RequestApproval,
                     StockTransaction, SupplyRequest, SupplyRequestItem, User)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'name', 'email', 'department', 'position', 'role', 'is_active')
    list_filter = ('role', 'is_active', 'department')
    search_fields = ('username', 'name', 'email', 'department')
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Department profile', {'fields': ('name', 'department', 'position', 'role')}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Department profile', {'fields': ('name', 'email', 'department', 'position', 'role')}),
    )


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'item_count')

    @admin.display(description='Items')
    def item_count(self, obj):
        return obj.items.count()


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ('item_code', 'name', 'category', 'unit', 'available_quantity', 'reorder_level',
                    'stock_status', 'updated_at')
    list_filter = ('category',)
    search_fields = ('item_code', 'name')

    @admin.display(description='Status')
    def stock_status(self, obj):
        color = {'In Stock': 'green', 'Low Stock': '#d97706', 'Out of Stock': 'red'}[obj.status]
        return format_html('<b style="color:{}">{}</b>', color, obj.status)


class SupplyRequestItemInline(admin.TabularInline):
    model = SupplyRequestItem
    extra = 0


class RequestApprovalInline(admin.TabularInline):
    model = RequestApproval
    extra = 0


@admin.register(SupplyRequest)
class SupplyRequestAdmin(admin.ModelAdmin):
    list_display = ('request_no', 'requester', 'department', 'request_date', 'status', 'purpose',
                    'rejection_reason')
    list_filter = ('status', 'department')
    search_fields = ('request_no', 'requester__name', 'purpose')
    inlines = [SupplyRequestItemInline, RequestApprovalInline]


@admin.register(SupplyRequestItem)
class SupplyRequestItemAdmin(admin.ModelAdmin):
    list_display = ('request', 'item', 'requested_quantity', 'released_quantity')
    search_fields = ('request__request_no', 'item__name')


@admin.register(RequestApproval)
class RequestApprovalAdmin(admin.ModelAdmin):
    list_display = ('request', 'decision', 'decided_by', 'decided_at', 'reason')
    list_filter = ('decision',)


@admin.register(ReleaseVerification)
class ReleaseVerificationAdmin(admin.ModelAdmin):
    list_display = ('request', 'id_type_presented', 'id_number', 'verified_by', 'released_at', 'confirmed',
                    'requester_sig', 'releasing_sig')
    readonly_fields = ('requester_sig', 'releasing_sig')

    @admin.display(description='Requester signature')
    def requester_sig(self, obj):
        return format_html('<img src="{}" style="height:40px;background:#fff;border:1px solid #ddd">',
                           obj.requester_signature)

    @admin.display(description='Releasing signature')
    def releasing_sig(self, obj):
        return format_html('<img src="{}" style="height:40px;background:#fff;border:1px solid #ddd">',
                           obj.releasing_signature)


@admin.register(StockTransaction)
class StockTransactionAdmin(admin.ModelAdmin):
    list_display = ('reference_no', 'date', 'type', 'item', 'quantity', 'previous_quantity',
                    'updated_quantity', 'source_or_recipient', 'responsible_person', 'related_request')
    list_filter = ('type', 'item__category')
    search_fields = ('reference_no', 'item__name', 'source_or_recipient')


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ('timestamp', 'user', 'action', 'details')
    list_filter = ('action',)
    search_fields = ('details',)
