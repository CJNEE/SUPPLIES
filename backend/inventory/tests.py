from django.core.management import call_command
from rest_framework.test import APITestCase

from .models import InventoryItem, StockTransaction, SupplyRequest

SIG = 'data:image/png;base64,' + 'A' * 300


class FlowTests(APITestCase):
    def setUp(self):
        call_command('seed', verbosity=0)
        self.paper = InventoryItem.objects.get(item_code='PAP-001')
        self.pen = InventoryItem.objects.get(item_code='WRT-001')

    def login(self, username, pw):
        r = self.client.post('/api/auth/login/', {'username': username, 'password': pw})
        self.assertEqual(r.status_code, 200, r.data)
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + r.data['token'])
        return r.data['user']

    def test_full_flow_request_approve_release_deducts_stock(self):
        self.login('faculty1', 'faculty123')
        r = self.client.post('/api/requests/', {
            'purpose': 'Test', 'remarks': '',
            'items': [{'item': self.paper.pk, 'requested_quantity': 5},
                      {'item': self.pen.pk, 'requested_quantity': 3}]}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertRegex(r.data['request_no'], r'^REQ-\d{4}-\d{4}$')
        self.assertEqual(r.data['status'], 'Pending')
        rid = r.data['id']
        self.paper.refresh_from_db()
        self.assertEqual(self.paper.available_quantity, 150)  # submit doesn't deduct

        # Faculty cannot approve
        self.assertEqual(self.client.post(f'/api/requests/{rid}/approve/').status_code, 403)

        self.login('custodian', 'custodian123')
        self.assertEqual(self.client.post(f'/api/requests/{rid}/review/').data['status'], 'Under Review')
        self.assertEqual(self.client.post(f'/api/requests/{rid}/approve/').data['status'], 'Approved')
        self.paper.refresh_from_db()
        self.assertEqual(self.paper.available_quantity, 150)  # approve doesn't deduct

        lines = {li['item']: li['id'] for li in self.client.get(f'/api/requests/{rid}/').data['items']}
        payload = {'id_type_presented': 'School ID', 'id_number': '123', 'recipient_matches': True,
                   'requester_signature': SIG, 'releasing_signature': SIG,
                   'items': [{'id': lines[self.paper.pk], 'released_quantity': 4},
                             {'id': lines[self.pen.pk], 'released_quantity': 3}]}

        # Missing signature fails
        bad = dict(payload, requester_signature='')
        self.assertEqual(self.client.post(f'/api/requests/{rid}/release/', bad, format='json').status_code, 400)
        # Over-stock fails
        over = dict(payload, items=[{'id': lines[self.paper.pk], 'released_quantity': 4},
                                    {'id': lines[self.pen.pk], 'released_quantity': 999}])
        self.assertEqual(self.client.post(f'/api/requests/{rid}/release/', over, format='json').status_code, 400)

        r = self.client.post(f'/api/requests/{rid}/release/', payload, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['status'], 'Released')
        self.paper.refresh_from_db(); self.pen.refresh_from_db()
        self.assertEqual(self.paper.available_quantity, 146)  # actual released qty used
        self.assertEqual(self.pen.available_quantity, 32)
        tx = StockTransaction.objects.filter(related_request_id=rid, item=self.paper).get()
        self.assertEqual((tx.type, tx.previous_quantity, tx.updated_quantity), ('OUT', 150, 146))

        # Cannot release twice
        self.assertEqual(self.client.post(f'/api/requests/{rid}/release/', payload, format='json').status_code, 400)

    def test_reject_requires_reason_and_rejected_cannot_release(self):
        self.login('custodian', 'custodian123')
        req = SupplyRequest.objects.filter(status='Pending').first()
        self.assertEqual(self.client.post(f'/api/requests/{req.pk}/reject/', {'reason': ''}).status_code, 400)
        r = self.client.post(f'/api/requests/{req.pk}/reject/', {'reason': 'No budget'})
        self.assertEqual(r.data['status'], 'Rejected')
        r = self.client.post(f'/api/requests/{req.pk}/release/', {}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('Rejected', str(r.data))

    def test_faculty_cannot_modify_inventory_and_sees_only_own_requests(self):
        user = self.login('faculty1', 'faculty123')
        self.assertEqual(self.client.patch(f'/api/items/{self.paper.pk}/', {'name': 'X'}).status_code, 403)
        self.assertEqual(self.client.post('/api/items/', {'name': 'X'}).status_code, 403)
        self.assertEqual(self.client.post('/api/stock-in/', {'item': self.paper.pk, 'quantity': 5,
                                                             'source': 'x'}).status_code, 403)
        self.assertEqual(self.client.get('/api/transactions/').status_code, 403)
        self.assertEqual(self.client.get('/api/users/').status_code, 403)
        self.assertEqual(self.client.get('/api/items/').status_code, 200)
        reqs = self.client.get('/api/requests/').data
        self.assertTrue(reqs)
        self.assertTrue(all(r['requester_name'] == user['name'] for r in reqs))
        other = SupplyRequest.objects.exclude(requester__username='faculty1').first()
        self.assertEqual(self.client.get(f'/api/requests/{other.pk}/').status_code, 404)

    def test_stock_in_records_transaction(self):
        self.login('custodian', 'custodian123')
        r = self.client.post('/api/stock-in/', {'item': self.pen.pk, 'quantity': 20, 'source': 'Supplier'})
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual((r.data['previous_quantity'], r.data['updated_quantity']), (35, 55))
        # Custodian cannot manage users
        self.assertEqual(self.client.get('/api/users/').status_code, 403)
