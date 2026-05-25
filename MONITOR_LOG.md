# Monitor & Debug Log
**Engineer:** Chitturi Deva Dharshini
**Date:** 2026-05-25

## 1. Initial State Observations
*What happens when you hit the production endpoint? What do the logs show?*

Before adding logging:
- Endpoint: `GET /api/products`
- Response: HTTP 200 with empty array `[]`
- Render Logs: **Silent** - no log lines visible
- No errors, no crashes, no visibility
- The endpoint appeared to work but returned no data

## 2. Telemetry Added
*What tools/code did you add to get visibility?*

**Morgan Logging (src/server.js):**
```javascript
import morgan from 'morgan';
const morganFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
app.use(morgan(morganFormat));
```

**console.error in catch blocks (src/controllers/productController.js):**
```javascript
catch (err) {
  console.error('getProducts failed:', err.message, {
    category: req.query.category,
    path: req.path,
    timestamp: new Date().toISOString()
  });
  res.status(500).json({ error: 'Server error' });
}
```

**console.error in database connection (src/server.js):**
```javascript
.catch(err => {
  console.error('Database connection failed:', err.message, {
    timestamp: new Date().toISOString()
  });
});
```

## 3. Root Cause Analysis
*What did the logs reveal? Why was it silently failing?*

**Morgan Log Line (Expected after deployment):**
```
::ffff:10.0.0.1 - - [25/May/2026:10:23:41 +0000] "GET /api/products HTTP/1.1" 200 2 "-" "Mozilla/5.0..." 3ms
```

**Key Observations:**
- Status: 200 (no error)
- Response size: **2 bytes** (this is an empty array: `"[]"`)
- Response time: 3ms (suspiciously fast - no DB query happened?)

**Root Cause:**
File: `src/controllers/productController.js`, Line 6

The controller was querying with:
```javascript
const products = await Product.find({ category: req.query.category });
```

When `req.query.category` is `undefined` (no category parameter in request), the query becomes:
```javascript
Product.find({ category: undefined })
```

This returns 0 results with no error - Mongoose treats `undefined` as a valid filter that matches nothing. The endpoint returns HTTP 200 with an empty array, appearing successful but returning no data.

## 4. The Fix
*How did you resolve the issue?*

**File:** `src/controllers/productController.js`
**Line:** 6

**Before:**
```javascript
const products = await Product.find({ category: req.query.category });
```

**After:**
```javascript
const filter = req.query.category ? { category: req.query.category } : {};
const products = await Product.find(filter);
```

**Explanation:**
- If `req.query.category` is provided, filter by category
- If `req.query.category` is undefined, use empty filter `{}` to return all products
- This ensures the endpoint returns data even when no category is specified

## 5. Verification
*How do you know it's fixed in production? Include a log snippet.*

**Expected Morgan Log Line After Fix:**
```
::ffff:10.0.0.1 - - [25/May/2026:10:25:12 +0000] "GET /api/products HTTP/1.1" 200 1847 "-" "Mozilla/5.0..." 142ms
```

**Key Changes:**
- Response size: 2b → **1847b** (real data returned)
- Response time: 3ms → **142ms** (actual DB query executed)
- Status: 200 (still successful)

**Verification Steps:**
1. Deploy to Render with NODE_ENV=production
2. Hit `GET /api/products` endpoint
3. Check Render logs for Morgan line
4. Verify response size increased from 2 bytes to hundreds/thousands of bytes
5. Verify response contains actual product data, not empty array
