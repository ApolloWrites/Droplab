# DropLab: User Flows & Logic

This document outlines the detailed interaction paths for Kids and Parents within the DropLab platform.

## 1. Onboarding & Subscription
1. **Parent Registration:** Parent creates an account and selects a plan (e.g., "Pro Family").
2. **Included Seats:** Base plan includes 1 Parent + 1 Kid (Secondary User).
3. **Expansion:** Parent can add "Additional Seats" for a fee.
4. **API Limits:** Subscriptions include a monthly "AI Credit" pool shared across users, upgradeable in settings.
5. **Kid Profile Creation:** Parent creates unique accounts for each secondary user.

## 2. The Creative & Social Loop
### Step A: The Concept Lab
- **Individual Libraries:** Each user has a private library of AI assets.
- **Shared Libraries:** Users can "Publish to Group" or "Share with Friend" to collaborate.
- **Co-op Groups:** Multiple kids (or adults) can join a group to build a single brand together.

### Step B: The Merch Drop
- **Product Selection:** Kid chooses a "Blank" (T-shirt, Mug, Sticker, Hoodie).
- **Design Placement:** Kid drags their AI art onto the product preview.
- **The "Drop":** Kid clicks "Drop to Shop." This triggers a notification to the Parent.

## 3. The Approval Loop (Configurable)
1. **Adult Mode:** Parents can toggle "Require Approval" off in settings. In this mode, actions (like listing to Etsy) are executed immediately. This supports adult-only usage (e.g., husband and wife).
2. **Review Notification (if enabled):** Parent sees the new "Drop" in their dashboard.
3. **Financial Review:** Both Kid and Parent see the "Base Cost" (synced from POD). The Kid sees a "Cost Breakdown" as they design to learn about margins.
4. **Final Approval:** Parent (or Adult user) clicks "Launch Drop."

## 4. The Commerce Loop (Orchestration)
1. **Direct Platform Linking:** Parents link their existing Etsy, Amazon KDP, or Printify accounts directly to DropLab. Financial transactions (payouts, billing for POD) happen on those external platforms.
2. **Marketplace Listing:** DropLab API pushes the design and product metadata to the parent's linked accounts.
3. **Analytics Sync:** DropLab pulls sales and cost figures from the external APIs to show a unified "Profit" view in the dashboards.
4. **Fulfillment:** DropLab ensures the "Design to Print" connection is maintained via the POD partner (e.g., Printify).

## 5. The Learning Loop
- **Sales Report:** Kids see a simplified chart of how many items they sold.
- **Customer Feedback:** Kids see (parent-filtered) positive reviews to encourage them.
