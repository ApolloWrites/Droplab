# Architecture & Standards

## 1. Core Principles
- **Safety First:** Default to parent-approved interactions for Kid accounts, but allow an "Adult Mode" toggle for mature users.
- **Financial Transparency:** Real-time "Base Cost" data must be visible to both Kids and Parents to encourage business literacy.
- **Kid-Friendly UX:** The Creator UI must be intuitive, visual, and educational.
- **Modular Design:** Keep AI engines, print-on-demand integrations, and marketplace connectors separate.

## 2. Data Flow
1. **Design:** Kid uses AI tools in `creator-ui` to generate assets.
2. **Review:** Assets are sent to `api`, which notifies the `parent-ui` for approval.
3. **Productization:** Once approved, assets are mapped to POD templates (e.g., a shirt).
4. **Listing:** `api` pushes the product to a marketplace (Etsy) using the parent's credentials.
5. **Sales:** Revenue is tracked in the `api` and displayed in both dashboards.

## 3. Development Standards
- **API First:** Define OpenAPI/Swagger specs before implementing features.
- **Type Safety:** Use Pydantic (Python) and TypeScript for all data structures.
- **Testing:** Mandatory unit tests for payment/listing logic.
