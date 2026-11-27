"""Business rules for stock movement and the request workflow.

All stock changes go through stock_in() / release_request() so every movement
creates a StockTransaction with previous/updated quantities, inside
transaction.atomic() with row locks (select_for_update).
"""
from django.db import transaction
from django.utils import timezone

from .models import (ActivityLog, InventoryItem, ReleaseVerification, RequestApproval,
                     StockTransaction, SupplyRequest)


class BusinessError(Exception):
    """Raised when a business rule is violated. Converted to HTTP 400 by the API."""


def log(user, action, details=''):
    ActivityLog.objects.create(user=user, action=action, details=details)


@transaction.atomic
def stock_in(*, item_id, quantity, user, source='', date=None, remarks='', receiver_name=''):
    if quantity is None or int(quantity) <= 0:
        raise BusinessError('Quantity must be greater than zero.')
    quantity = int(quantity)
    item = InventoryItem.objects.select_for_update().get(pk=item_id)
    prev = item.available_quantity
    item.available_quantity = prev + quantity
    item.save(update_fields=['available_quantity', 'updated_at'])
    note = remarks
    if receiver_name:
        note = f'Received by: {receiver_name}' + (f' | {remarks}' if remarks else '')
    tx = StockTransaction.objects.create(
        reference_no=StockTransaction.next_reference_no(StockTransaction.IN),
        item=item, type=StockTransaction.IN, quantity=quantity,
        previous_quantity=prev, updated_quantity=item.available_quantity,
        source_or_recipient=source, responsible_person=user,
        date=date or timezone.now(), remarks=note,
    )
    log(user, 'Stock In', f'{tx.reference_no}: +{quantity} {item.unit} {item.name} from {source or "N/A"} '
                          f'({prev} -> {item.available_quantity})')
    return tx


# --- Request workflow --------------------------------------------------------

REVIEWABLE = (SupplyRequest.PENDING,)
DECIDABLE = (SupplyRequest.PENDING, SupplyRequest.UNDER_REVIEW)
RELEASABLE = (SupplyRequest.APPROVED, SupplyRequest.FOR_RELEASE)


def mark_under_review(req, user):
    if req.status not in REVIEWABLE:
        raise BusinessError(f'Only Pending requests can be marked Under Review (current: {req.status}).')
    req.status = SupplyRequest.UNDER_REVIEW
    req.save(update_fields=['status'])
    log(user, 'Request Under Review', req.request_no)
    return req


@transaction.atomic
def approve_request(req, user, reason=''):
    if req.status not in DECIDABLE:
        raise BusinessError(f'Only Pending or Under Review requests can be approved (current: {req.status}).')
    req.status = SupplyRequest.APPROVED
    req.save(update_fields=['status'])
    RequestApproval.objects.create(request=req, decision='approved', decided_by=user, reason=reason)
    log(user, 'Request Approved', req.request_no)
    # NOTE: approval does NOT deduct stock.
    return req


@transaction.atomic
def reject_request(req, user, reason):
    if not (reason or '').strip():
        raise BusinessError('A rejection reason is required.')
    if req.status not in DECIDABLE:
        raise BusinessError(f'Only Pending or Under Review requests can be rejected (current: {req.status}).')
    req.status = SupplyRequest.REJECTED
    req.rejection_reason = reason.strip()
    req.save(update_fields=['status', 'rejection_reason'])
    RequestApproval.objects.create(request=req, decision='rejected', decided_by=user, reason=reason.strip())
    log(user, 'Request Rejected', f'{req.request_no}: {reason.strip()}')
    return req


def mark_for_release(req, user):
    if req.status != SupplyRequest.APPROVED:
        raise BusinessError('Only Approved requests can be moved to For Verification and Release.')
    req.status = SupplyRequest.FOR_RELEASE
    req.save(update_fields=['status'])
    log(user, 'Request For Release', req.request_no)
    return req


@transaction.atomic
def release_request(req, user, *, id_type, id_number, requester_signature, releasing_signature,
                    recipient_matches, quantities, released_at=None):
    """quantities: dict {request_item_id: released_qty}"""
    # Lock the request row so two people can't release it at the same time.
    req = SupplyRequest.objects.select_for_update().get(pk=req.pk)
    if req.status == SupplyRequest.REJECTED:
        raise BusinessError('Rejected requests can never be released.')
    if req.status not in RELEASABLE:
        raise BusinessError(f'Only Approved requests can be released (current: {req.status}).')

    errors = []
    if not (id_type or '').strip():
        errors.append('ID type presented is required.')
    if not (id_number or '').strip():
        errors.append('ID number is required.')
    if not recipient_matches:
        errors.append('You must confirm that the recipient matches the request.')
    for label, sig in (('Requester', requester_signature), ('Releasing personnel', releasing_signature)):
        if not sig or not str(sig).startswith('data:image') or len(sig) < 200:
            errors.append(f'{label} signature is required.')
    if errors:
        raise BusinessError(' '.join(errors))

    lines = list(req.items.select_related('item'))
    quantities = {int(k): v for k, v in (quantities or {}).items()}
    # Lock all the inventory rows involved, in a stable order.
    items = {i.pk: i for i in InventoryItem.objects.select_for_update()
             .filter(pk__in=[l.item_id for l in lines]).order_by('pk')}

    plan = []
    for line in lines:
        if line.pk not in quantities or quantities[line.pk] in (None, ''):
            raise BusinessError(f'Actual released quantity is required for {line.item.name}.')
        try:
            qty = int(quantities[line.pk])
        except (TypeError, ValueError):
            raise BusinessError(f'Invalid released quantity for {line.item.name}.')
        item = items[line.item_id]
        if qty < 0:
            raise BusinessError(f'Released quantity for {item.name} cannot be negative.')
        if qty > line.requested_quantity:
            raise BusinessError(f'Cannot release more {item.name} than requested ({line.requested_quantity}).')
        if qty > item.available_quantity:
            raise BusinessError(f'Insufficient stock for {item.name}: requested release {qty}, '
                                f'available {item.available_quantity}.')
        plan.append((line, item, qty))
    if sum(q for _, _, q in plan) == 0:
        raise BusinessError('At least one item must have a released quantity greater than zero.')

    when = released_at or timezone.now()
    recipient = f'{req.requester} ({req.department})'
    for line, item, qty in plan:
        line.released_quantity = qty
        line.save(update_fields=['released_quantity'])
        if qty == 0:
            continue
        prev = item.available_quantity
        item.available_quantity = prev - qty
        item.save(update_fields=['available_quantity', 'updated_at'])
        StockTransaction.objects.create(
            reference_no=StockTransaction.next_reference_no(StockTransaction.OUT),
            item=item, type=StockTransaction.OUT, quantity=qty,
            previous_quantity=prev, updated_quantity=item.available_quantity,
            source_or_recipient=recipient, responsible_person=user,
            related_request=req, date=when, remarks=f'Released for {req.request_no}',
        )

    ReleaseVerification.objects.create(
        request=req, id_type_presented=id_type.strip(), id_number=id_number.strip(), verified_by=user,
        requester_signature=requester_signature, releasing_signature=releasing_signature,
        released_at=when, confirmed=True,
    )
    req.status = SupplyRequest.RELEASED
    req.save(update_fields=['status'])
    log(user, 'Request Released', f'{req.request_no} released to {recipient}')
    return req
