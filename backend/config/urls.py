from django.contrib import admin
from django.urls import include, path

admin.site.site_header = 'Departmental Supply & Inventory Manager'
admin.site.site_title = 'Supply & Inventory Admin'
admin.site.index_title = 'Database'

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('inventory.urls')),
]
