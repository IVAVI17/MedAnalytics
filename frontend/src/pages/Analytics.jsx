import React, { useState, useEffect } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
  AreaChart, Area, Legend
} from 'recharts';

const API = 'http://localhost:4000/api';
const COLORS = ['#00d2b4','#3d8bff','#ff6b6b','#f0a500','#a78bfa','#34d399'];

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
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
        </div>
      ))}
    </div>
  );
};

export default function Analytics() {
  const [cityData, setCityData]       = useState([]);
  const [doctorData, setDoctorData]   = useState([]);
  const [diagnosisData, setDiagData]  = useState([]);
  const [genderAgeData, setGaData]    = useState([]);
  const [kpi, setKpi]                 = useState(null);
  const [tsData, setTsData]           = useState([]);

  useEffect(() => {
    fetch(`${API}/kpi`).then(r=>r.json()).then(setKpi);

    fetch(`${API}/graph/custom?x_axis=city&y_axis=count`)
      .then(r=>r.json()).then(setCityData);

    fetch(`${API}/graph/custom?x_axis=doctor_name&y_axis=count`)
      .then(r=>r.json()).then(d => setDoctorData(d.slice(0,6)));

    fetch(`${API}/graph/custom?x_axis=diagnosis&y_axis=count`)
      .then(r=>r.json()).then(d => setDiagData(d.slice(0,8)));

    fetch(`${API}/graph/custom?x_axis=gender&y_axis=age&aggregate=avg`)
      .then(r=>r.json()).then(setGaData);

    fetch(`${API}/graph/timeseries?date_from=2024-01-01&date_to=2024-12-31&metric=count&group_by=month`)
      .then(r=>r.json()).then(setTsData);
  }, []);

  const genderSplit = kpi?.gender_split || [];
  const maleCount = genderSplit.find(g=>g.gender==='Male')?.cnt || 0;
  const femaleCount = genderSplit.find(g=>g.gender==='Female')?.cnt || 0;
  const totalGender = maleCount + femaleCount;

  return (
    <div className="page">
      {/* Hero Banner */}
      <div className="analytics-hero">
        <div>
          <div className="tag">Analytics Overview</div>
          <div className="page-title" style={{marginBottom:4}}>Clinical Insights</div>
          <div className="page-subtitle">
            Aggregated metrics across {kpi?.total_patients || '—'} patient records
          </div>
        </div>
        <div style={{display:'flex',gap:24,flexWrap:'wrap'}}>
          <div style={{textAlign:'center'}}>
            <div style={{fontFamily:'var(--font-display)',fontSize:32,fontWeight:800,color:'var(--accent)'}}>
              {kpi?.avg_stay_days ?? '—'}
            </div>
            <div style={{fontSize:11,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.08em'}}>
              Avg Stay Days
            </div>
          </div>
          <div style={{textAlign:'center'}}>
            <div style={{fontFamily:'var(--font-display)',fontSize:32,fontWeight:800,color:'var(--accent2)'}}>
              {kpi?.avg_age ?? '—'}
            </div>
            <div style={{fontSize:11,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.08em'}}>
              Avg Age
            </div>
          </div>
        </div>
      </div>

      {/* Gender Split Bar */}
      <div className="panel" style={{marginBottom:20}}>
        <div className="panel-header">
          <div className="panel-title">Gender Distribution</div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}}>
          <div style={{flex:1,minWidth:200}}>
            <div style={{display:'flex',gap:4,height:20,borderRadius:10,overflow:'hidden'}}>
              <div style={{
                width:`${(maleCount/totalGender*100).toFixed(1)}%`,
                background:'var(--accent2)',
                borderRadius:'10px 0 0 10px',
                transition:'width 0.5s ease'
              }}/>
              <div style={{
                flex:1,
                background:'#ff9c9c',
                borderRadius:'0 10px 10px 0'
              }}/>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',marginTop:6,fontSize:12,color:'var(--text-muted)'}}>
              <span style={{color:'var(--accent2)'}}>♂ Male — {maleCount} ({totalGender ? (maleCount/totalGender*100).toFixed(1) : 0}%)</span>
              <span style={{color:'#ff9c9c'}}>♀ Female — {femaleCount} ({totalGender ? (femaleCount/totalGender*100).toFixed(1) : 0}%)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="graph-grid">
        {/* City Distribution */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Patients by City</div>
              <div className="panel-subtitle">Geographic spread</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={cityData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false}/>
              <XAxis type="number" tick={{fill:'#7a8a99',fontSize:11}}/>
              <YAxis type="category" dataKey="x_label" width={80} tick={{fill:'#7a8a99',fontSize:11}}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Bar dataKey="y_value" name="Patients" radius={[0,4,4,0]}>
                {cityData.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Doctor Workload */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Doctor Workload</div>
              <div className="panel-subtitle">Patients per doctor</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <RadarChart data={doctorData.map(d=>({...d, subject: d.x_label.replace('Dr. ','')}))}>
              <PolarGrid stroke="rgba(255,255,255,0.06)"/>
              <PolarAngleAxis dataKey="subject" tick={{fill:'#7a8a99',fontSize:10}}/>
              <Radar name="Patients" dataKey="y_value" stroke="#00d2b4" fill="#00d2b4" fillOpacity={0.15} strokeWidth={2}/>
              <Tooltip content={<CustomTooltip/>}/>
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Top Diagnoses */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Top Diagnoses</div>
              <div className="panel-subtitle">Most common conditions</div>
            </div>
          </div>
          <div style={{overflowY:'auto',maxHeight:260}}>
            {diagnosisData.map((d,i) => {
              const max = diagnosisData[0]?.y_value || 1;
              return (
                <div key={i} style={{marginBottom:12}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:4,fontSize:12}}>
                    <span style={{color:'var(--text-secondary)'}}>{d.x_label}</span>
                    <span style={{color:COLORS[i%COLORS.length],fontWeight:600,fontFamily:'var(--font-mono)'}}>{d.y_value}</span>
                  </div>
                  <div style={{height:5,borderRadius:3,background:'rgba(255,255,255,0.05)',overflow:'hidden'}}>
                    <div style={{
                      height:'100%',
                      width:`${(d.y_value/max*100).toFixed(1)}%`,
                      background:COLORS[i%COLORS.length],
                      borderRadius:3,
                      transition:'width 0.6s ease'
                    }}/>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Trend */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Monthly Admissions</div>
              <div className="panel-subtitle">2024 trend overview</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={tsData}>
              <defs>
                <linearGradient id="tsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3d8bff" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3d8bff" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="period" tick={{fill:'#7a8a99',fontSize:10}}/>
              <YAxis tick={{fill:'#7a8a99',fontSize:11}}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Area type="monotone" dataKey="value" name="Admissions"
                stroke="#3d8bff" strokeWidth={2.5} fill="url(#tsGrad)"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Insight Cards */}
      <div className="panel">
        <div className="panel-title" style={{marginBottom:16}}>Quick Insights</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:16}}>
          {[
            { icon:'◈', label:'Most Patients', value: cityData[0]?.x_label || '—', sub:`${cityData[0]?.y_value || 0} patients`, color:'var(--accent)' },
            { icon:'⬡', label:'Busiest Doctor', value: doctorData[0]?.x_label || '—', sub:`${doctorData[0]?.y_value || 0} patients`, color:'var(--accent2)' },
            { icon:'◉', label:'Top Condition', value: diagnosisData[0]?.x_label || '—', sub:`${diagnosisData[0]?.y_value || 0} cases`, color:'var(--accent3)' },
            { icon:'◫', label:'Avg Age M/F', value: `${genderAgeData.find(g=>g.x_label==='Male')?.y_value || '—'} / ${genderAgeData.find(g=>g.x_label==='Female')?.y_value || '—'}`, sub:'Male / Female', color:'var(--accent4)' },
          ].map((c,i) => (
            <div key={i} style={{
              background:'var(--bg-panel)',
              border:'1px solid var(--border)',
              borderRadius:10,
              padding:'16px',
              display:'flex',
              alignItems:'center',
              gap:14
            }}>
              <div style={{fontSize:24,color:c.color,opacity:0.8}}>{c.icon}</div>
              <div>
                <div style={{fontSize:11,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.07em',marginBottom:2}}>{c.label}</div>
                <div style={{fontWeight:600,fontSize:13,color:'var(--text-primary)',lineHeight:1.3}}>{c.value}</div>
                <div style={{fontSize:11,color:'var(--text-muted)'}}>{c.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
