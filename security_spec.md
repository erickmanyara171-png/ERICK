# VODGE TRINITY® Security Specification

## 1. Data Invariants
1. Only verified administrators (`email_verified == true` and bootstrapped admin email or presence in `/admins/{uid}`) may create, edit, or delete catalog products, collections, discount codes, or homepage site settings.
2. Customers may never read or list another customer's orders, shipping addresses, phone numbers, or newsletter emails.
3. Order creation requires strict field validation (`hasAll`/`hasOnly`), valid Kenyan checkout details, non-negative pricing, bounded item arrays (`<= 25`), `status == 'pending'`, and server-enforced `request.time` timestamps. Clients cannot mark their own order `'paid'` or `'delivered'`.
4. User cart/wishlist documents at `/users/{userId}` can only be read or modified by that verified `userId`.
5. Every document ID path parameter passes `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and all strings enforce explicit `.size()` bounds.

## 2. Adversarial Payloads Blocked by Rules
1. **Shadow Field Injection on Order Create**: `{ ..., isAdmin: true }` -> Blocked by `hasOnly(...)`.
2. **Client Self-Marking Order Paid**: `{ ..., paymentStatus: 'paid', status: 'delivered' }` -> Blocked by `status == 'pending'` & `paymentStatus in ['awaiting_mpesa', 'awaiting_card_gateway', 'cod_pending']`.
3. **Unverified Admin Email Spoof**: JWT with `email == 'moraadorcas13@gmail.com'` and `email_verified: false` -> Blocked by `request.auth.token.email_verified == true`.
4. **Cross-User Order Read**: User B calling `get` or `list` on User A's order -> Blocked by `resource.data.userId == request.auth.uid`.
5. **Promo Code Enumeration**: Unauthenticated or standard user calling `list` on `/discountCodes` -> Blocked by `allow list: if isAdmin()`.
6. **Non-Admin Product Price Tampering**: Shopper calling `update` on `/products/{id}` with `priceKsh: 1` -> Blocked by `allow write: if isAdmin()`.
7. **Newsletter PII Scraping**: Non-admin calling `get` or `list` on `/newsletter` -> Blocked by `allow read: if isAdmin()`.
8. **1MB String Exhaustion on Product Description**: Payload with `description` > 2000 chars -> Blocked by `.size() <= 2000`.
9. **ID Poisoning**: Document path `/orders/../../etc/passwd` or 500-char ID -> Blocked by `isValidId()`.
10. **Forged Timestamp**: Client sending `createdAt: Timestamp(2020-01-01)` -> Blocked by `incoming().createdAt == request.time`.
11. **Privilege Escalation in `/users/{uid}`**: User writing `role: 'admin'` to `/users/{uid}` -> Blocked by `hasOnly(['uid', 'wishlistIds', 'cartItems', 'updatedAt'])`.
12. **Unbounded Array Bomb**: `items` with 200 elements -> Blocked by `items.size() <= 25`.
