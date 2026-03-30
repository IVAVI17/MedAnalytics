import React, { useState } from 'react';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import Chatbot from './pages/Chatbot';
import './App.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: '⬛' },
  { id: 'analytics', label: 'Analytics', icon: '◈' },
    { id: 'chatbot',   label: 'AI Chatbot', icon: '◎' },   
];

export default function App() {
  const [page, setPage] = useState('dashboard');

  return (
    <div className="app-root">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-icon">✦</span>
          <div>
            <div className="brand-name">medanalytics</div>
            <div className="brand-sub">Clinical Intelligence</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-footer-dot" />
          <span>System Online</span>
        </div>
      </aside>

      <main className="main-content">
        {page === 'dashboard' && <Dashboard />}
        {page === 'analytics' && <Analytics />}
        {page === 'chatbot'   && <Chatbot />} 
      </main>
    </div>
  );
}
