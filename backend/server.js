const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

// ─── DATABASE CONNECTION ──────────────────────────────────────────────────────
const pool = mysql.createPool({
  host:     'localhost',
  port:     3307,
  user:     'purpledocs',         // ← your MySQL username
  password: 'purplebits1', // ← your MySQL password
  database: 'medanalytics',
  waitForConnections: true,
  connectionLimit: 10,
});

// ─── HELPER ───────────────────────────────────────────────────────────────────
const query = async (sql, params = []) => {
  const [rows] = await pool.execute(sql, params);
  return rows;
};

// ─── ROUTES ───────────────────────────────────────────────────────────────────

// Search suggestions (typeahead)
app.get('/api/search/suggestions', async (req, res) => {
  const { q = '' } = req.query;
  if (!q.trim()) return res.json([]);
  const like = `%${q}%`;
  try {
    const rows = await query(
      `SELECT DISTINCT patient_name AS value, 'Patient' AS type FROM patients WHERE patient_name LIKE ?
       UNION
       SELECT DISTINCT diagnosis AS value, 'Diagnosis' AS type FROM patients WHERE diagnosis LIKE ?
       UNION
       SELECT DISTINCT icd_code AS value, 'ICD Code' AS type FROM patients WHERE icd_code LIKE ?
       LIMIT 15`,
      [like, like, like]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Main patient data with search + filters
app.get('/api/patients', async (req, res) => {
  const {
    search, gender, city, doctor_name, diagnosis,
    date_from, date_to, age_min, age_max,
    sort_by = 'patient_id', sort_dir = 'ASC'
  } = req.query;

  let where = [];
  let params = [];

  if (search) {
    where.push(`(patient_name LIKE ? OR diagnosis LIKE ? OR icd_code LIKE ?)`);
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (gender)      { where.push(`gender = ?`);             params.push(gender); }
  if (city)        { where.push(`city = ?`);               params.push(city); }
  if (doctor_name) { where.push(`doctor_name = ?`);        params.push(doctor_name); }
  if (diagnosis)   { where.push(`diagnosis LIKE ?`);       params.push(`%${diagnosis}%`); }
  if (date_from)   { where.push(`date_of_admission >= ?`); params.push(date_from); }
  if (date_to)     { where.push(`date_of_admission <= ?`); params.push(date_to); }
  if (age_min)     { where.push(`age >= ?`);               params.push(Number(age_min)); }
  if (age_max)     { where.push(`age <= ?`);               params.push(Number(age_max)); }

  const allowed = ['patient_id','patient_name','age','gender','doctor_name','diagnosis','icd_code','city','date_of_admission','date_of_discharge'];
  const col = allowed.includes(sort_by) ? sort_by : 'patient_id';
  const dir = sort_dir === 'DESC' ? 'DESC' : 'ASC';

  const sql = `SELECT * FROM patients ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${col} ${dir}`;
  try {
    const rows = await query(sql, params);
    res.json({ total: rows.length, data: rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Filter options (for dropdowns)
app.get('/api/filters/options', async (req, res) => {
  try {
    const [cities, genders, doctors, diagnoses] = await Promise.all([
      query(`SELECT DISTINCT city FROM patients ORDER BY city`),
      query(`SELECT DISTINCT gender FROM patients`),
      query(`SELECT DISTINCT doctor_name FROM patients ORDER BY doctor_name`),
      query(`SELECT DISTINCT diagnosis FROM patients ORDER BY diagnosis`),
    ]);
    res.json({
      cities:    cities.map(r => r.city),
      genders:   genders.map(r => r.gender),
      doctors:   doctors.map(r => r.doctor_name),
      diagnoses: diagnoses.map(r => r.diagnosis),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Graph data — flexible X/Y axis
app.get('/api/graph/custom', async (req, res) => {
  const { x_axis, y_axis, aggregate = 'count' } = req.query;

  const categoricalCols = ['gender','city','doctor_name','diagnosis','icd_code','pincode'];
  const numericCols     = ['age'];

  if (!categoricalCols.includes(x_axis)) return res.status(400).json({ error: 'Invalid x_axis' });

  let selectY;
  if (y_axis === 'count' || aggregate === 'count') {
    selectY = `COUNT(*) AS y_value`;
  } else if (numericCols.includes(y_axis)) {
    const fn = aggregate === 'avg' ? 'AVG' : aggregate === 'sum' ? 'SUM' : aggregate === 'max' ? 'MAX' : 'AVG';
    selectY = `ROUND(${fn}(${y_axis}), 1) AS y_value`;
  } else {
    selectY = `COUNT(*) AS y_value`;
  }

  const sql = `SELECT ${x_axis} AS x_label, ${selectY} FROM patients GROUP BY ${x_axis} ORDER BY y_value DESC`;
  try {
    const rows = await query(sql);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Time-series graph
app.get('/api/graph/timeseries', async (req, res) => {
  const { date_from, date_to, metric = 'count', group_by = 'month' } = req.query;

  let dateFilter = '';
  let params = [];
  if (date_from) { dateFilter += ` AND date_of_admission >= ?`; params.push(date_from); }
  if (date_to)   { dateFilter += ` AND date_of_admission <= ?`; params.push(date_to); }

  let dateExpr;
  if (group_by === 'month')      dateExpr = `DATE_FORMAT(date_of_admission, '%Y-%m')`;
  else if (group_by === 'week')  dateExpr = `DATE_FORMAT(date_of_admission, '%Y-W%u')`;
  else                           dateExpr = `DATE_FORMAT(date_of_admission, '%Y-%m-%d')`;

  let metricExpr = `COUNT(*) AS value`;
  if (metric === 'avg_age')        metricExpr = `ROUND(AVG(age), 1) AS value`;
  else if (metric === 'male_count')   metricExpr = `SUM(CASE WHEN gender='Male' THEN 1 ELSE 0 END) AS value`;
  else if (metric === 'female_count') metricExpr = `SUM(CASE WHEN gender='Female' THEN 1 ELSE 0 END) AS value`;

  const sql = `
    SELECT ${dateExpr} AS period, ${metricExpr}
    FROM patients
    WHERE 1=1 ${dateFilter}
    GROUP BY period
    ORDER BY period
  `;
  try {
    const rows = await query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// KPI summary cards
app.get('/api/kpi', async (req, res) => {
  try {
    const [total, avgAge, genderSplit, topDiag, avgStay] = await Promise.all([
      query(`SELECT COUNT(*) AS total FROM patients`),
      query(`SELECT ROUND(AVG(age), 1) AS avg_age FROM patients`),
      query(`SELECT gender, COUNT(*) AS cnt FROM patients GROUP BY gender`),
      query(`SELECT diagnosis, COUNT(*) AS cnt FROM patients GROUP BY diagnosis ORDER BY cnt DESC LIMIT 1`),
      query(`SELECT ROUND(AVG(DATEDIFF(date_of_discharge, date_of_admission)), 1) AS avg_stay FROM patients`),
    ]);
    res.json({
      total_patients: total[0].total,
      avg_age:        avgAge[0].avg_age,
      gender_split:   genderSplit,
      top_diagnosis:  topDiag[0],
      avg_stay_days:  avgStay[0].avg_stay,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

const PORT = 4000;
app.listen(PORT, () => console.log(`✅  MedAnalytics API running on http://localhost:${PORT}`));