# medanalytics — Clinical Intelligence Dashboard

A professional full-stack medical analytics dashboard with a dark, clinical UI.

---

## Project Structure

```
medanalytics/
├── backend/
│   ├── server.js        ← Express API + SQLite
│   └── package.json
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── App.jsx          ← Root layout + sidebar navigation
    │   ├── App.css          ← Global design system
    │   ├── index.js         ← React entry point
    │   └── pages/
    │       ├── Dashboard.jsx  ← Main data page
    │       └── Analytics.jsx  ← Second insights page
    └── package.json
```

---

## Tech Stack

| Layer     | Technology |
|-----------|-----------|
| Backend   | Node.js + Express |
| Database  | SQLite (in-memory, swap for PostgreSQL/MySQL in prod) |
| Frontend  | React 18 |
| Charts    | Recharts |
| Fonts     | DM Sans + Syne + DM Mono (Google Fonts) |

---

## Setup & Run

### 1. Backend

```bash
cd backend
npm install
npm start
# API runs on http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm start
# UI runs on http://localhost:3000
```

---

## Features

### Dashboard Page
- **KPI Cards** — Total patients, average age, gender split, avg stay, top diagnosis
- **Live Typeahead Search** — Type `a` → see all options with `a`; type `ab` → refines to `ab`; searches across patient names, diagnoses, and ICD codes
- **Column Visibility Toggle** — Show/hide any column from the table
- **Excel-style Filters** — Filter by gender, city, doctor, age range, date range; clear all at once
- **Sortable Table** — Click any column header to sort ascending/descending
- **Pagination** — 10 rows per page with page controls
- **Custom Chart** — Pick X axis (gender/city/doctor/diagnosis/ICD) and Y axis (count or avg/max age); switch between Bar, Line, and Pie charts
- **Time Series Chart** — Set a date range, pick a metric (admission count, avg age, male/female count), group by month/week/day

### Analytics Page
- City distribution (horizontal bar chart)
- Doctor workload (radar chart)
- Top diagnoses (progress bars)
- Monthly admissions trend (area chart)
- Gender split bar
- Quick insight cards

### Navigation
- Sidebar with 2 pages: Dashboard and Analytics
- Easily add more pages — just add to `NAV_ITEMS` in `App.jsx` and create a new `pages/YourPage.jsx`

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/kpi` | KPI summary cards |
| GET | `/api/patients` | Patient records with search/filter/sort |
| GET | `/api/search/suggestions?q=` | Typeahead suggestions |
| GET | `/api/filters/options` | Dropdown options (cities, doctors, etc.) |
| GET | `/api/graph/custom` | Custom bar/line/pie data |
| GET | `/api/graph/timeseries` | Time-series admission data |

### Patient query params
- `search` — name/diagnosis/ICD
- `gender`, `city`, `doctor_name` — exact match filters
- `age_min`, `age_max` — age range
- `date_from`, `date_to` — admission date range
- `sort_by`, `sort_dir` — column sorting

---

## Connecting to a Real SQL Database

Replace the SQLite in-memory setup in `server.js` with your DB driver:

```js
// PostgreSQL example
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Replace the `query` helper:
const query = (sql, params) => pool.query(sql, params).then(r => r.rows);
```

Make sure your table has the same column names as defined in the `CREATE TABLE` statement.

---

## Adding a New Page

1. Create `frontend/src/pages/MyPage.jsx`
2. Import it in `App.jsx`
3. Add to `NAV_ITEMS`:
   ```js
   { id: 'mypage', label: 'My Page', icon: '◆' }
   ```
4. Add a render condition:
   ```jsx
   {page === 'mypage' && <MyPage />}
   ```
