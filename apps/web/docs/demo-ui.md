# Waypoint UI Walkthrough (`docs/demo-ui.md`)

1. **Landing (`/`)**: Inspect the hero (`Agents can pay. They can't shop.`), live stat row, problem cards (`01`–`03`), attribution rule and false-positive callout (`f99a5c12…eec1303`), 6 verified seller cards, 6-row settlement ticker, value props, and limitations. Click **Browse the registry**.
2. **Registry (`/registry`)**: Toggle `Testnet` / `Mainnet` in the header (`?network=`), filter by category chip or search (`?q=`), and click **Soroban Footprint Estimator**.
3. **Seller Detail (`/registry/soroban-footprint-estimator`)**: Click **Show the 402 challenge** to inspect the raw HTTP 402 JSON proof and copy button; close with `Escape` or the close button; inspect the Recharts price history chart and attributed settlements table.
4. **Settlements (`/settlements`)**: Inspect the 4-cell stats strip, click any settlement row to open the attribution evidence sheet, close the sheet, then switch to the **Rejected** tab to view filtered non-payment facilitator transactions.
5. **Docs (`/docs`) & States (`/dev-states`)**: Review API endpoints, MCP configuration, and copyable snippets, then visit `/dev-states` to inspect loading, empty, error, stale, unreachable, and partial states.
