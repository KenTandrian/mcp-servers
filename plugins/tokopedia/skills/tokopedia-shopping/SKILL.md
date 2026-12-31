---
name: tokopedia-shopping
description: >-
  Research, filter, and vet products on Tokopedia using the Tokopedia MCP tools.
  Use when the user asks to find, compare, or verify products, prices, official stores,
  or customer reviews on Tokopedia / Tokped.
---

# Tokopedia Shopping Research

Follow this workflow to get trustworthy recommendations with minimal wasted tool calls.

## 1. Search with targeted filters first
- Start with 1–3 focused `search_products` calls rather than brute-force keyword sweeps.
- Apply `priceMin` / `priceMax`, `orderBy` (`23` relevance, `8` most sold, `3` lowest price), and `filters` early when known — e.g. `{"shop_tier": "2"}` for Official Store or `{"rt": "4,5"}` for 4–5★ products.
- If you need category-specific filter keys (brand, warranty, city, condition), call `get_filters_and_sorts` once for that query instead of guessing filter keys.

## 2. Never guess shop domains or IDs
- Only pass `shopDomain` or `shopId` to `get_shop_info` and `get_shop_products` using exact values extracted from `search_products` output.
- Guessing a brand slug (e.g. `"rayban-official"`) frequently fails with `Shop Not Found`.
- When browsing a confirmed store's catalog, pass `keyword` and `sort` (`3` best selling, `4` price low→high) to `get_shop_products`.

## 3. Vet the top 2–3 finalists before recommending
Do not recommend a listing based solely on its headline star rating or search snippet. For the top 2–3 candidates:
1. Call `get_product_rating_summary` with the numeric `productId` to inspect the 1★–5★ distribution, total ratings, and review topics.
2. Call `get_product_reviews` with `sort: "lowest_rating"` (or `filter: "rating_1"` / `"rating_2"`) and/or `sort: "newest"` to check for recurring red flags: counterfeit items, missing accessories, wrong variants, poor packaging, or unresponsive sellers.
3. Call `get_shop_info` if store trustworthiness, location, or open status is unclear.

## 4. Present a clear comparison
- Summarize finalists in a concise table: **Product**, **Price (IDR)**, **Shop (tier & city)**, **Rating & review count**, **Key pros/cons from reviews**, and **Direct Tokopedia URL**.
- Explicitly call out any trade-offs (e.g. cheaper non-official seller vs. Official Store warranty, or variant-specific complaints found in reviews).
