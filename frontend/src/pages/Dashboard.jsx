import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, PieChart, Pie, Cell
} from 'recharts';

const API = 'http://localhost:4000/api';

const ALL_COLUMNS = [
  { key: 'patient_id',         label: 'Patient ID' },
  { key: 'patient_name',       label: 'Name' },
  { key: 'age',                label: 'Age' },
  { key: 'gender',             label: 'Gender' },
  { key: 'doctor_name',        label: 'Doctor' },
  { key: 'diagnosis',          label: 'Diagnosis' },
  { key: 'icd_code',           label: 'ICD Code' },
  { key: 'city',               label: 'City' },
  { key: 'pincode',            label: 'Pincode' },
  { key: 'date_of_admission',  label: 'Admitted' },
  { key: 'date_of_discharge',  label: 'Discharged' },
];

const COLORS = ['#00d2b4','#3d8bff','#ff6b6b','#f0a500','#a78bfa','#34d399','#f472b6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background:'#0d1117', border:'1px solid rgba(255,255,255,0.08)',
      borderRadius:8, padding:'10px 14px', fontSize:13
    }}>
      <div style={{color:'#7a8a99',marginBottom:4}}>{label}</div>
      {payload.map((p,i) => (
        <div key={i} style={{color: p.color || '#00d2b4', fontWeight:600}}>
          {p.name}: {p.value}
        </div>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [kpi, setKpi]           = useState(null);
  const [patients, setPatients] = useState([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(false);

  // Search
  const [searchVal, setSearchVal]         = useState('');
  const [suggestions, setSuggestions]     = useState([]);
  const [showSuggest, setShowSuggest]     = useState(false);
  const searchRef = useRef(null);

  // Filters
  const [filterOptions, setFilterOptions] = useState({});
  const [filters, setFilters]             = useState({ gender:'', city:'', doctor_name:'', date_from:'', date_to:'', age_min:'', age_max:'' });
  const [showFilters, setShowFilters]     = useState(false);

  // Table
  const [visibleCols, setVisibleCols]   = useState(ALL_COLUMNS.map(c => c.key));
  const [showColMenu, setShowColMenu]   = useState(false);
  const [sortBy, setSortBy]             = useState('patient_id');
  const [sortDir, setSortDir]           = useState('ASC');
  const [page, setPage]                 = useState(1);
  const PAGE_SIZE = 10;

  // Custom graph
  const [xAxis, setXAxis]         = useState('gender');
  const [yAxis, setYAxis]         = useState('count');
  const [aggr, setAggr]           = useState('count');
  const [chartType, setChartType] = useState('bar');
  const [graphData, setGraphData] = useState([]);

  // Time series
  const [tsFrom, setTsFrom]       = useState('2024-01-01');
  const [tsTo, setTsTo]           = useState('2024-12-31');
  const [tsMetric, setTsMetric]   = useState('count');
  const [tsGroupBy, setTsGroupBy] = useState('month');
  const [tsData, setTsData]       = useState([]);

  // ── Fetch KPIs ──
  useEffect(() => {
    fetch(`${API}/kpi`).then(r=>r.json()).then(setKpi);
    fetch(`${API}/filters/options`).then(r=>r.json()).then(setFilterOptions);
  }, []);

  // ── Fetch patients ──
  const fetchPatients = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({
      search: searchVal,
      sort_by: sortBy,
      sort_dir: sortDir,
      ...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))
    });
    fetch(`${API}/patients?${params}`)
      .then(r=>r.json())
      .then(d=>{ setPatients(d.data); setTotal(d.total); setPage(1); })
      .finally(()=>setLoading(false));
  }, [searchVal, sortBy, sortDir, filters]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  // ── Typeahead ──
  useEffect(() => {
    if (!searchVal.trim()) { setSuggestions([]); return; }
    const t = setTimeout(() => {
      fetch(`${API}/search/suggestions?q=${encodeURIComponent(searchVal)}`)
        .then(r=>r.json()).then(setSuggestions);
    }, 200);
    return () => clearTimeout(t);
  }, [searchVal]);

  // ── Custom graph ──
  useEffect(() => {
    fetch(`${API}/graph/custom?x_axis=${xAxis}&y_axis=${yAxis}&aggregate=${aggr}`)
      .then(r=>r.json()).then(setGraphData);
  }, [xAxis, yAxis, aggr]);

  // ── Time series ──
  useEffect(() => {
    fetch(`${API}/graph/timeseries?date_from=${tsFrom}&date_to=${tsTo}&metric=${tsMetric}&group_by=${tsGroupBy}`)
      .then(r=>r.json()).then(setTsData);
  }, [tsFrom, tsTo, tsMetric, tsGroupBy]);

  // ── Click outside search ──
  useEffect(() => {
    const h = (e) => { if (!searchRef.current?.contains(e.target)) setShowSuggest(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const handleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === 'ASC' ? 'DESC' : 'ASC');
    else { setSortBy(col); setSortDir('ASC'); }
  };

  const paginated = patients.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
  const totalPages = Math.ceil(patients.length / PAGE_SIZE);

  const genderSplit = kpi?.gender_split || [];
  const maleCount   = genderSplit.find(g=>g.gender==='Male')?.cnt || 0;
  const femaleCount = genderSplit.find(g=>g.gender==='Female')?.cnt || 0;

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Patient Dashboard</div>
        <div className="page-subtitle">Real-time clinical data intelligence</div>
      </div>

      {/* KPI CARDS */}
      <div className="kpi-grid">
        <div className="kpi-card teal">
          <div className="kpi-label">Total Patients</div>
          <div className="kpi-value">{kpi?.total_patients ?? '—'}</div>
          <div className="kpi-sub">All records</div>
        </div>
        <div className="kpi-card blue">
          <div className="kpi-label">Avg Age</div>
          <div className="kpi-value">{kpi?.avg_age ?? '—'}</div>
          <div className="kpi-sub">Years</div>
        </div>
        <div className="kpi-card red">
          <div className="kpi-label">Male / Female</div>
          <div className="kpi-value" style={{fontSize:22}}>{maleCount} / {femaleCount}</div>
          <div className="kpi-sub">Gender split</div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-label">Avg Stay</div>
          <div className="kpi-value">{kpi?.avg_stay_days ?? '—'}</div>
          <div className="kpi-sub">Days</div>
        </div>
        <div className="kpi-card purple">
          <div className="kpi-label">Top Diagnosis</div>
          <div className="kpi-value" style={{fontSize:14,lineHeight:1.4,marginTop:4}}>
            {kpi?.top_diagnosis?.diagnosis ?? '—'}
          </div>
          <div className="kpi-sub">{kpi?.top_diagnosis?.cnt} cases</div>
        </div>
      </div>

      {/* ── PATIENT TABLE PANEL ── */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">Patient Records</div>
            <div className="panel-subtitle">{total} records found</div>
          </div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
            {/* Search */}
            <div className="search-wrap" ref={searchRef}>
              <span className="search-icon">⌕</span>
              <input
                className="search-input"
                placeholder="Search name, diagnosis, ICD..."
                value={searchVal}
                onChange={e => { setSearchVal(e.target.value); setShowSuggest(true); }}
                onFocus={() => setShowSuggest(true)}
              />
              {showSuggest && suggestions.length > 0 && (
                <div className="search-dropdown">
                  {suggestions.map((s,i) => (
                    <div key={i} className="search-suggestion"
                      onClick={() => { setSearchVal(s.value); setShowSuggest(false); }}>
                      <span>{s.value}</span>
                      <span className={`suggestion-type ${s.type}`}>{s.type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Column visibility */}
            <div className="col-toggle-wrap">
              <button className="btn btn-ghost" onClick={()=>setShowColMenu(v=>!v)}>
                ⊞ Columns
              </button>
              {showColMenu && (
                <div className="col-toggle-dropdown">
                  {ALL_COLUMNS.map(col => (
                    <label key={col.key} className="col-toggle-item">
                      <input type="checkbox"
                        checked={visibleCols.includes(col.key)}
                        onChange={e => {
                          setVisibleCols(prev =>
                            e.target.checked ? [...prev, col.key] : prev.filter(k => k !== col.key)
                          );
                        }}
                      />
                      {col.label}
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button className="btn btn-ghost" onClick={()=>setShowFilters(v=>!v)}>
              ⧉ Filters {showFilters ? '▲' : '▼'}
            </button>
          </div>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="filter-bar" style={{padding:'12px 0',borderTop:'1px solid var(--border)',marginBottom:16}}>
            <select className="filter-select" value={filters.gender}
              onChange={e=>setFilters(f=>({...f,gender:e.target.value}))}>
              <option value="">All Genders</option>
              {filterOptions.genders?.map(g=><option key={g}>{g}</option>)}
            </select>
            <select className="filter-select" value={filters.city}
              onChange={e=>setFilters(f=>({...f,city:e.target.value}))}>
              <option value="">All Cities</option>
              {filterOptions.cities?.map(c=><option key={c}>{c}</option>)}
            </select>
            <select className="filter-select" value={filters.doctor_name}
              onChange={e=>setFilters(f=>({...f,doctor_name:e.target.value}))}>
              <option value="">All Doctors</option>
              {filterOptions.doctors?.map(d=><option key={d}>{d}</option>)}
            </select>
            <input className="filter-input" type="number" placeholder="Min Age"
              value={filters.age_min} style={{width:90}}
              onChange={e=>setFilters(f=>({...f,age_min:e.target.value}))} />
            <input className="filter-input" type="number" placeholder="Max Age"
              value={filters.age_max} style={{width:90}}
              onChange={e=>setFilters(f=>({...f,age_max:e.target.value}))} />
            <input className="filter-input" type="date" value={filters.date_from}
              onChange={e=>setFilters(f=>({...f,date_from:e.target.value}))} />
            <input className="filter-input" type="date" value={filters.date_to}
              onChange={e=>setFilters(f=>({...f,date_to:e.target.value}))} />
            <button className="btn btn-danger"
              onClick={()=>setFilters({ gender:'',city:'',doctor_name:'',date_from:'',date_to:'',age_min:'',age_max:'' })}>
              ✕ Clear
            </button>
          </div>
        )}

        {/* Table */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {ALL_COLUMNS.filter(c => visibleCols.includes(c.key)).map(col => (
                  <th key={col.key} className="sortable" onClick={() => handleSort(col.key)}>
                    {col.label}
                    <span className="sort-arrow">
                      {sortBy === col.key ? (sortDir === 'ASC' ? ' ↑' : ' ↓') : ' ↕'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({length:8}).map((_,i) => (
                  <tr key={i}>
                    {ALL_COLUMNS.filter(c=>visibleCols.includes(c.key)).map(c=>(
                      <td key={c.key}><div className="loading-shimmer" style={{width:'80%'}}/></td>
                    ))}
                  </tr>
                ))
              ) : paginated.length === 0 ? (
                <tr><td colSpan={visibleCols.length}>
                  <div className="empty-state">
                    <div className="empty-icon">◎</div>
                    <div className="empty-text">No patients found</div>
                  </div>
                </td></tr>
              ) : (
                paginated.map(row => (
                  <tr key={row.patient_id}>
                    {ALL_COLUMNS.filter(c => visibleCols.includes(c.key)).map(col => (
                      <td key={col.key}>
                        {col.key === 'gender' ? (
                          <span className={`badge ${row.gender === 'Male' ? 'badge-male' : 'badge-female'}`}>
                            {row.gender}
                          </span>
                        ) : col.key === 'icd_code' ? (
                          <span className="badge badge-icd">{row.icd_code}</span>
                        ) : col.key === 'patient_id' ? (
                          <span style={{color:'var(--text-muted)',fontFamily:'var(--font-mono)',fontSize:12}}>{row.patient_id}</span>
                        ) : (
                          row[col.key]
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="pagination">
          <div className="pagination-info">
            Showing {Math.min((page-1)*PAGE_SIZE+1, total)}–{Math.min(page*PAGE_SIZE, total)} of {total}
          </div>
          <div className="pagination-controls">
            <button className="page-btn" onClick={()=>setPage(1)} disabled={page===1}>«</button>
            <button className="page-btn" onClick={()=>setPage(p=>p-1)} disabled={page===1}>‹</button>
            {Array.from({length:Math.min(totalPages,5)}).map((_,i) => {
              const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
              return p <= totalPages ? (
                <button key={p} className={`page-btn ${page===p?'active':''}`} onClick={()=>setPage(p)}>{p}</button>
              ) : null;
            })}
            <button className="page-btn" onClick={()=>setPage(p=>p+1)} disabled={page>=totalPages}>›</button>
            <button className="page-btn" onClick={()=>setPage(totalPages)} disabled={page>=totalPages}>»</button>
          </div>
        </div>
      </div>

      {/* ── GRAPHS ── */}
      <div className="graph-grid">
        {/* Custom Graph */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Custom Chart</div>
              <div className="panel-subtitle">Configure your axes</div>
            </div>
            <div style={{display:'flex',gap:6}}>
              {['bar','line','pie'].map(t=>(
                <button key={t} className={`btn ${chartType===t?'btn-primary':'btn-ghost'}`}
                  style={{padding:'5px 10px',fontSize:12}}
                  onClick={()=>setChartType(t)}>
                  {t==='bar'?'▐▌':t==='line'?'～':'◉'} {t}
                </button>
              ))}
            </div>
          </div>

          <div className="axis-selectors">
            <span className="axis-label">X Axis:</span>
            <select className="filter-select" value={xAxis} onChange={e=>setXAxis(e.target.value)} style={{minWidth:120}}>
              <option value="gender">Gender</option>
              <option value="city">City</option>
              <option value="doctor_name">Doctor</option>
              <option value="diagnosis">Diagnosis</option>
              <option value="icd_code">ICD Code</option>
            </select>
            <span className="axis-label">Y Axis:</span>
            <select className="filter-select" value={yAxis} onChange={e=>setYAxis(e.target.value)} style={{minWidth:120}}>
              <option value="count">Count</option>
              <option value="age">Age</option>
            </select>
            {yAxis === 'age' && (
              <select className="filter-select" value={aggr} onChange={e=>setAggr(e.target.value)} style={{minWidth:100}}>
                <option value="avg">Average</option>
                <option value="max">Maximum</option>
                <option value="sum">Sum</option>
              </select>
            )}
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height={280}>
              {chartType === 'pie' ? (
                <PieChart>
                  <Pie data={graphData} dataKey="y_value" nameKey="x_label"
                    cx="50%" cy="50%" outerRadius={100} label={({x_label,y_value})=>`${x_label}: ${y_value}`}>
                    {graphData.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Pie>
                  <Tooltip content={<CustomTooltip/>}/>
                </PieChart>
              ) : chartType === 'line' ? (
                <LineChart data={graphData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="x_label" tick={{fill:'#7a8a99',fontSize:11}} />
                  <YAxis tick={{fill:'#7a8a99',fontSize:11}}/>
                  <Tooltip content={<CustomTooltip/>}/>
                  <Line type="monotone" dataKey="y_value" stroke="#00d2b4" strokeWidth={2}
                    dot={{fill:'#00d2b4',r:4}} name={yAxis}/>
                </LineChart>
              ) : (
                <BarChart data={graphData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="x_label" tick={{fill:'#7a8a99',fontSize:11}}/>
                  <YAxis tick={{fill:'#7a8a99',fontSize:11}}/>
                  <Tooltip content={<CustomTooltip/>}/>
                  <Bar dataKey="y_value" name={yAxis} radius={[4,4,0,0]}>
                    {graphData.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Time Series Graph */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Time Series</div>
              <div className="panel-subtitle">Admissions over time</div>
            </div>
          </div>

          <div className="date-range-row">
            <span className="axis-label">From:</span>
            <input type="date" value={tsFrom} onChange={e=>setTsFrom(e.target.value)}/>
            <span className="axis-label">To:</span>
            <input type="date" value={tsTo} onChange={e=>setTsTo(e.target.value)}/>
          </div>

          <div className="axis-selectors" style={{marginBottom:16}}>
            <span className="axis-label">Metric:</span>
            <select className="filter-select" value={tsMetric} onChange={e=>setTsMetric(e.target.value)}>
              <option value="count">Admission Count</option>
              <option value="avg_age">Average Age</option>
              <option value="male_count">Male Admissions</option>
              <option value="female_count">Female Admissions</option>
            </select>
            <span className="axis-label">Group by:</span>
            <select className="filter-select" value={tsGroupBy} onChange={e=>setTsGroupBy(e.target.value)}>
              <option value="month">Month</option>
              <option value="week">Week</option>
              <option value="day">Day</option>
            </select>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={tsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                <XAxis dataKey="period" tick={{fill:'#7a8a99',fontSize:10}}/>
                <YAxis tick={{fill:'#7a8a99',fontSize:11}}/>
                <Tooltip content={<CustomTooltip/>}/>
                <Line type="monotone" dataKey="value" stroke="#3d8bff" strokeWidth={2.5}
                  dot={{fill:'#3d8bff',r:3}} name={tsMetric}
                  activeDot={{r:6,fill:'#3d8bff',stroke:'#080c10',strokeWidth:2}}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
