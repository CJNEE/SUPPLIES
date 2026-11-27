"""Seed demo data.  Safe to re-run.

    python manage.py seed          # create anything missing; never duplicates
    python manage.py seed --reset  # wipe inventory/requests/transactions/logs and rebuild them

Final quantities after the seeded history (opening stock + restocks - releases):
    Bond Paper 150 (In Stock), Ballpen 35 (Low Stock), Folder 0 (Out of Stock), Stapler 15 (In Stock)
"""
import base64
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from inventory import services
from inventory.models import (ActivityLog, Category, InventoryItem, ReleaseVerification, RequestApproval,
                              StockTransaction, SupplyRequest, SupplyRequestItem, User)

USERS = [
    # username, password, role, name, email, department, position, is_superuser
    ('admin', 'admin123', 'admin', 'Elena Ramirez', 'admin@school.edu.ph', 'Administration Office',
     'System Administrator', True),
    ('custodian', 'custodian123', 'custodian', 'Roberto Reyes', 'custodian@school.edu.ph', 'Supply Office',
     'Inventory Custodian', False),
    ('faculty1', 'faculty123', 'faculty', 'Maria Santos', 'msantos@school.edu.ph',
     'Computer Science Department', 'Instructor I', False),
    ('faculty2', 'faculty123', 'faculty', 'Juan Dela Cruz', 'jdelacruz@school.edu.ph',
     'Business Administration Department', 'Assistant Professor', False),
]

CATEGORIES = ['Paper Supplies', 'Writing Supplies', 'Office Supplies', 'Office Equipment', 'Cleaning Supplies']

# code, name, category, unit, FINAL quantity, reorder level, description
ITEMS = [
    ('PAP-001', 'Bond Paper', 'Paper Supplies', 'reams', 150, 50, 'A4 size, 70 gsm, 500 sheets per ream'),
    ('WRT-001', 'Ballpen', 'Writing Supplies', 'pieces', 35, 40, 'Black ink, 0.5 mm'),
    ('OFC-001', 'Folder', 'Office Supplies', 'pieces', 0, 20, 'Long brown folder'),
    ('EQP-001', 'Stapler', 'Office Equipment', 'pieces', 15, 5, 'Standard desk stapler, No. 35'),
    ('PAP-002', 'Yellow Pad', 'Paper Supplies', 'pads', 60, 20, 'Ruled yellow pad paper, 80 leaves'),
    ('WRT-002', 'Whiteboard Marker', 'Writing Supplies', 'pieces', 48, 30, 'Refillable, black/blue/red'),
    ('EQP-002', 'Printer Ink (Black)', 'Office Equipment', 'bottles', 8, 10, 'Ink tank refill, 70 mL'),
    ('OFC-002', 'Staple Wire', 'Office Supplies', 'boxes', 40, 15, 'No. 35, 5000 pcs per box'),
    ('WRT-003', 'Correction Tape', 'Writing Supplies', 'pieces', 25, 10, '5 mm x 8 m'),
    ('CLN-001', 'Alcohol', 'Cleaning Supplies', 'bottles', 30, 12, '70% isopropyl, 500 mL'),
    ('CLN-002', 'Tissue Paper', 'Cleaning Supplies', 'rolls', 0, 24, '2-ply bathroom tissue'),
    ('OFC-003', 'Paper Clips', 'Office Supplies', 'boxes', 18, 10, 'Jumbo, 100 pcs per box'),
]

# Restocks after opening balance: (days_ago, code, qty, supplier)
RESTOCKS = [
    (12, 'PAP-001', 50, 'Office Warehouse Inc.'),
    (9, 'WRT-002', 24, 'National Book Store - Bulk Sales'),
    (6, 'CLN-001', 12, 'Mercury Drug Supply'),
    (2, 'OFC-002', 10, 'Office Warehouse Inc.'),
]

# Requests in chronological order.
# (days_ago, requester, purpose, remarks, final_status, [(code, requested, released)], reject_reason)
REQUESTS = [
    (14, 'faculty1', 'Printing of midterm examinations for CS 101 (4 sections)', 'Needed before Oct exam week',
     'Released', [('PAP-001', 10, 10), ('WRT-001', 15, 15), ('OFC-001', 20, 20)], ''),
    (11, 'faculty2', 'Classroom use for BA 201 case-study presentations', '',
     'Released', [('WRT-002', 12, 10), ('CLN-001', 5, 5)], ''),
    (8, 'faculty2', 'Printing of department forms', 'Urgent',
     'Rejected', [('EQP-002', 6, None)], 'Printer ink allocation for this quarter has already been used. '
                                         'Please coordinate with the IT Office for printing.'),
    (5, 'faculty1', 'Thesis defense panel materials', '',
     'Approved', [('PAP-002', 10, None), ('WRT-003', 5, None)], ''),
    (4, 'faculty2', 'Faculty room supplies replenishment', '',
     'For Verification and Release', [('WRT-001', 10, None), ('PAP-002', 5, None)], ''),
    (3, 'faculty1', 'Laboratory documentation and filing', '',
     'Under Review', [('EQP-001', 2, None), ('OFC-002', 4, None)], ''),
    (1, 'faculty2', 'Printing of final exam test papers', 'For 3 sections',
     'Pending', [('PAP-001', 20, None), ('OFC-003', 3, None)], ''),
    (0, 'faculty1', 'Comfort room supplies for CS building faculty restroom', '',
     'Pending', [('CLN-002', 12, None)], ''),
]


def fake_signature(name):
    """A simple SVG 'signature' as a data URL, so seeded releases have both signatures."""
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100">'
           f'<path d="M10 70 C 40 10, 60 90, 90 40 S 140 80, 170 35 S 230 75, 290 45" '
           f'stroke="#1e3a8a" stroke-width="3" fill="none"/>'
           f'<text x="20" y="95" font-family="cursive" font-size="16" fill="#1e3a8a">{name}</text></svg>')
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()


class Command(BaseCommand):
    help = 'Seed demo users, categories, items, requests and transactions (safe to re-run).'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true',
                            help='Delete existing inventory, requests, transactions and logs first.')

    @transaction.atomic
    def handle(self, *args, **opts):
        if opts['reset']:
            for m in (ActivityLog, StockTransaction, ReleaseVerification, RequestApproval, SupplyRequestItem,
                      SupplyRequest, InventoryItem, Category):
                m.objects.all().delete()
            self.stdout.write(self.style.WARNING('Existing data cleared.'))

        users = self.seed_users()
        cats = {name: Category.objects.get_or_create(name=name)[0] for name in CATEGORIES}
        self.stdout.write(f'Categories: {len(cats)}')

        if SupplyRequest.objects.exists() or StockTransaction.objects.exists():
            # Items/requests already seeded (or real data exists): only add missing catalogue items.
            for code, name, cat, unit, qty, reorder, desc in ITEMS:
                InventoryItem.objects.get_or_create(item_code=code, defaults=dict(
                    name=name, category=cats[cat], unit=unit, available_quantity=qty,
                    reorder_level=reorder, description=desc))
            self.stdout.write(self.style.WARNING(
                'Requests/transactions already exist - skipped history. Use "seed --reset" to rebuild it.'))
        else:
            self.seed_history(users, cats)

        self.stdout.write(self.style.SUCCESS(
            f'Done. Users={User.objects.count()} Items={InventoryItem.objects.count()} '
            f'Requests={SupplyRequest.objects.count()} Transactions={StockTransaction.objects.count()} '
            f'Logs={ActivityLog.objects.count()}'))

    def seed_users(self):
        users = {}
        for username, pw, role, name, email, dept, pos, su in USERS:
            u, created = User.objects.get_or_create(username=username)
            u.role, u.name, u.email, u.department, u.position = role, name, email, dept, pos
            u.first_name, u.last_name = name.split(' ', 1)[0], name.split(' ', 1)[-1]
            u.is_active = True
            u.is_staff = u.is_superuser = su  # admin can also log into /admin/
            u.set_password(pw)
            u.save()
            users[username] = u
            self.stdout.write(f'User {"created" if created else "updated"}: {username} / {pw} ({role})')
        return users

    def at(self, when, fn, *args, **kwargs):
        """Run fn and back-date the ActivityLog rows it created to `when`."""
        last = ActivityLog.objects.order_by('-id').values_list('id', flat=True).first() or 0
        result = fn(*args, **kwargs)
        ActivityLog.objects.filter(id__gt=last).update(timestamp=when)
        return result

    def seed_history(self, users, cats):
        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        custodian, admin = users['custodian'], users['admin']
        ago = lambda d, h=9: now - timedelta(days=d) + timedelta(hours=h - now.hour)

        # Opening balance = final - restocks + releases (so the history ends at the required quantities).
        released = {}
        for r in REQUESTS:
            if r[4] == 'Released':
                for code, _req, rel in r[5]:
                    released[code] = released.get(code, 0) + rel
        restocked = {}
        for _d, code, qty, _s in RESTOCKS:
            restocked[code] = restocked.get(code, 0) + qty

        items = {}
        for code, name, cat, unit, final, reorder, desc in ITEMS:
            items[code] = InventoryItem.objects.create(
                item_code=code, name=name, category=cats[cat], unit=unit, available_quantity=0,
                reorder_level=reorder, description=desc)
            opening = final - restocked.get(code, 0) + released.get(code, 0)
            if opening > 0:
                self.at(ago(20, 8), services.stock_in, item_id=items[code].pk, quantity=opening, user=custodian,
                        source='Opening inventory count', date=ago(20, 8), receiver_name='Roberto Reyes',
                        remarks='Beginning balance from physical count')
        self.stdout.write(f'Items: {len(items)}')

        events = [('restock', r[0], r) for r in RESTOCKS] + [('request', r[0], r) for r in REQUESTS]
        events.sort(key=lambda e: (-e[1], e[0] == 'restock'))  # oldest first; requests before restocks same day

        for kind, days, data in events:
            if kind == 'restock':
                _d, code, qty, supplier = data
                self.at(ago(days, 10), services.stock_in, item_id=items[code].pk, quantity=qty, user=custodian,
                        source=supplier, date=ago(days, 10), receiver_name='Roberto Reyes',
                        remarks='Delivery received, DR checked')
                continue

            _d, uname, purpose, remarks, final, lines, reason = data
            u = users[uname]
            req = SupplyRequest.objects.create(requester=u, department=u.department, request_date=ago(days, 8),
                                               purpose=purpose, remarks=remarks)
            for code, qty, _rel in lines:
                SupplyRequestItem.objects.create(request=req, item=items[code], requested_quantity=qty)
            ActivityLog.objects.create(user=u, action='Request Submitted', timestamp=ago(days, 8),
                                       details=f'{req.request_no} ({len(lines)} item(s))')
            if final == 'Pending':
                continue
            self.at(ago(days, 9), services.mark_under_review, req, custodian)
            if final == 'Under Review':
                continue
            if final == 'Rejected':
                self.at(ago(days, 11), services.reject_request, req, custodian, reason)
                req.approvals.update(decided_at=ago(days, 11))
                continue
            approver = admin if days % 2 else custodian
            self.at(ago(days, 11), services.approve_request, req, approver)
            req.approvals.update(decided_at=ago(days, 11))
            if final == 'Approved':
                continue
            self.at(ago(days, 13), services.mark_for_release, req, custodian)
            if final == 'For Verification and Release':
                continue
            req.refresh_from_db()
            qmap = {li.pk: next(rel for c, _q, rel in lines if c == li.item.item_code)
                    for li in req.items.select_related('item')}
            self.at(ago(days - 1, 14), services.release_request, req, custodian,
                    id_type='School ID', id_number=f'EMP-{1000 + u.pk}',
                    requester_signature=fake_signature(u.name),
                    releasing_signature=fake_signature(custodian.name),
                    recipient_matches=True, quantities=qmap, released_at=ago(days - 1, 14))

        self.stdout.write(f'Requests: {SupplyRequest.objects.count()}')
        mismatch = [(i[0], i[4], InventoryItem.objects.get(item_code=i[0]).available_quantity)
                    for i in ITEMS if InventoryItem.objects.get(item_code=i[0]).available_quantity != i[4]]
        if mismatch:
            raise RuntimeError(f'Seed quantities do not match targets: {mismatch}')
