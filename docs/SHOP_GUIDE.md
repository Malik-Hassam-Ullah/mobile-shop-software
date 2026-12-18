# Try a complete cash sale with fictional data

Use the login combinations in README.md. The development database is shared by all shops. Transactions persist across restarts. Use fictional details only. There is no tax calculation or external payment verification in this build.

1. Choose **All branches**, **Administrator (Owner)** and sign in. Select B01 in the top branch selector. On a phone open **Menu** to navigate.
2. In **Inventory → Add product**, enter a unique SKU, product name, brand, category, tracking type, retail price and reorder threshold. Example accessory: USB cable, SKU CABLE-1, price 500. Confirm. The product is shared. Stock is local.
3. In **Cash register** open a shift with a counted float. Only the cashier who opened it can spend or collect drawer cash. The float is a count, excluded from revenue. Use zero if starting from an empty drawer.
4. In **Purchases → Receive stock**, select the cable, receive 3 units at 300 each and provide a fictional supplier and unique invoice reference. Paid amount 0 leaves 900 due. A phone receipt requires a single device and one or two unique 15-digit IMEIs. Use synthetic test identifiers only. Do not use a real device.
5. In **Point of sale** search by SKU or scan an available IMEI. Add a cable, enter cash received and review the total. Blank tender means exact cash. Extra tender is change. Confirm once. The printable invoice opens after commit. Refresh to verify persistence. Two cables remain, the drawer has 500 more and gross profit is 200.
6. To test credit, use a named fictional customer and lower the cash tender as owner. Find the bill under **Customers**, open it and collect part or all of the balance. Use **Suppliers** to make a payment against an unpaid purchase. Documents are matched individually by their original reference.
7. To undo a sale as owner, open **Sales & returns**, select an invoice, inspect every item and enter a reason. The current flow returns the whole sale, clears the unpaid portion and refunds cash already collected. Only use this for inspected, resale-ready items. Insufficient drawer cash blocks a refund.
8. Under **Transfers**, select a product and another branch. Dispatch reduces availability. Select the destination branch, open Transfers and receive the shipment. A phone must match the original IMEI. Both sides appear in History.
9. Use **Expenses** for a cash payment with description. Review **Accounts** across all branches for posted debits, credits and profit. Review **Cash register** and enter the counted total. A mismatch leaves the shift open for investigation. No automatic variance adjustment is made.
10. **Team & access** requires an owner session signed in to All branches. Create a branch or assign a new manager to an active shop. Share a temporary password securely outside this repository. The first sign-in forces a different password and revokes existing sessions. Disable accounts or revoke individual sessions from this page.

If the connection drops, avoid starting a second transaction. Check History after reconnecting. Retry in the original review dialog to preserve the operation key. Do not use this build to operate a real shop. See PROGRESS.md for release gates.

