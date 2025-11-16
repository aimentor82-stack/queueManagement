// client-app/src/App.jsx
import React, { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore'; 
import { db } from './firebase'; // Make sure db is exported from firebase.js

// --- Import Components ---
import Login from './components/Login';
import TableDashboard from './components/TableDashboard';
import AnalyticsPage from './components/AnalyticsPage';
import LiveQueue from './components/LiveQueue';
import ActivityLog from './components/ActivityLog'; // [NEW] Import ActivityLog

// --- Import CSS ---
import './Admin.css'; 

// =====================================================================
// --- 1. NEW COMPONENT: RoleSelection (The "PIN Gate") ---
// =====================================================================
const RoleSelection = ({ hotelId, onRoleSelect }) => {
  // [MODIFIED] Added 'admin-name' step
  const [step, setStep] = useState('select'); // 'select', 'admin-pin', 'admin-name', 'waiter-name'
  const [pinInput, setPinInput] = useState('');
  const [operatorName, setOperatorName] = useState(''); // Used for both Admin and Waiter
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminClick = () => {
    setStep('admin-pin');
    setError('');
    setPinInput(''); 
  };

  const handleWaiterClick = () => {
    setStep('waiter-name');
    setError('');
    setOperatorName('');
  };

  const verifyPin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const hotelRef = doc(db, 'hotels', hotelId);
      const snap = await getDoc(hotelRef);
      
      if (snap.exists()) {
        const realPin = snap.data().adminPin || '0000'; 
        if (pinInput === realPin) {
          // [MODIFIED] On success, go to 'admin-name' step
          setStep('admin-name');
        } else {
          setError('Incorrect PIN');
        }
      } else {
        setError('Hotel data not found.');
      }
    } catch (err) {
      console.error("PIN Verification Error:", err);
      setError('Verification failed. Check console.');
    }
    setLoading(false);
  };

  const startSession = (e) => {
    e.preventDefault();
    if (operatorName.trim().length < 2) {
      setError('Please enter a valid name');
      return;
    }
    // This function now handles both roles
    const role = (step === 'admin-name') ? 'admin' : 'waiter';
    onRoleSelect(role, operatorName.trim());
  };

  return (
    <div className="login-container">
      <div className="login-box" style={{ maxWidth: '450px' }}>
        
        {/* --- SCREEN 1: SELECT MODE --- */}
        {step === 'select' && (
          <>
            <h2 className="module-title">Select Mode</h2>
            <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
              <button className="btn btn-primary" onClick={handleWaiterClick} style={{padding: '20px', fontSize: '18px'}}>
                🍽️ Waiter Mode
              </button>
              <button className="btn btn-secondary" onClick={handleAdminClick} style={{padding: '20px', fontSize: '18px'}}>
                ⚙️ Admin Panel
              </button>
            </div>
          </>
        )}

        {/* --- SCREEN 2: ADMIN PIN --- */}
        {step === 'admin-pin' && (
          <form onSubmit={verifyPin} className="login-form">
            <h2 className="module-title">Admin Access</h2>
            <div className="form-group">
              <label className="form-label" htmlFor="pin-input">Enter 4-Digit PIN</label>
              <input 
                id="pin-input"
                type="password" 
                className="form-input" 
                maxLength="4"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
                style={{textAlign: 'center', fontSize: '24px', letterSpacing: '10px'}}
              />
            </div>
            {error && <p className="error-body">{error}</p>}
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Verifying...' : 'Next'}
            </button>
            <button type="button" className="btn btn-secondary btn-full" onClick={() => setStep('select')} style={{marginTop: '10px'}}>
              Back
            </button>
          </form>
        )}

        {/* --- SCREEN 3: WAITER NAME or ADMIN NAME --- */}
        {(step === 'waiter-name' || step === 'admin-name') && (
          <form onSubmit={startSession} className="login-form">
            <h2 className="module-title">{step === 'admin-name' ? 'Admin Login' : 'Waiter Login'}</h2>
            <div className="form-group">
              <label className="form-label" htmlFor="name-input">What is your name?</label>
              <input 
                id="name-input"
                type="text" 
                className="form-input" 
                placeholder={step === 'admin-name' ? "e.g. Manager" : "e.g. Alex"}
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                autoFocus
              />
            </div>
            {error && <p className="error-body">{error}</p>}
            <button type="submit" className="btn btn-primary btn-full">
              {step === 'admin-name' ? 'Access Admin Panel' : 'Start Shift'}
            </button>
            <button 
              type="button" 
              className="btn btn-secondary btn-full" 
              onClick={() => setStep(step === 'admin-name' ? 'admin-pin' : 'select')} 
              style={{marginTop: '10px'}}
            >
              Back
            </button>
          </form>
        )}

      </div>
    </div>
  );
};


// =====================================================================
// --- 2. NEW COMPONENT: WaiterDashboard ---
// =====================================================================
// This is the restricted view for the "waiter" role
const WaiterDashboard = ({ hotelId, operatorName, onLogout }) => {
  const [isAddTableModalOpen, setIsAddTableModalOpen] = useState(false);

  return (
    <div className="admin-app-layout">
      <header className="admin-app-header">
        <div className="header-left">
          <h1 className="header-title" style={{marginLeft: '10px'}}>
            Operator: <strong>{operatorName}</strong>
          </h1>
        </div>
        <div className="header-right">
          <button onClick={() => setIsAddTableModalOpen(true)} className="btn btn-primary">
            + Add Table
          </button>
          <button onClick={onLogout} className="btn btn-secondary" style={{ marginLeft: '16px' }}>
            End Shift
          </button>
        </div>
      </header>
      
      <main className="admin-content-area">
        <TableDashboard 
          hotelId={hotelId} 
          isAddTableModalOpen={isAddTableModalOpen}
          onCloseAddTableModal={() => setIsAddTableModalOpen(false)}
          operatorName={operatorName} // Pass the name for action tracking
        />
      </main>
    </div>
  );
};


// =====================================================================
// --- 3. EXISTING COMPONENTS (Header, Sidebar) ---
// =====================================================================
// This is the header for the FULL Admin Panel
const AdminHeader = ({ onMenuClick, onAddTableClick, onLogout, operatorName }) => {
  return (
    <header className="admin-app-header">
      <div className="header-left">
        <button onClick={onMenuClick} className="menu-button" aria-label="Open menu">
          <span></span>
          <span></span>
          <span></span>
        </button>
        {/* [MODIFIED] Show operator name */}
        <h1 className="header-title">Admin: <strong>{operatorName}</strong></h1>
      </div>
      <div className="header-right">
        <button onClick={onAddTableClick} className="btn btn-primary">
          + Add Table
        </button>
        <button onClick={onLogout} className="btn btn-secondary" style={{ marginLeft: '16px' }}>
          Logout
        </button>
      </div>
    </header>
  );
};

const Sidebar = ({ isOpen, onPageSelect, onClose }) => {
  return (
    <>
      <div 
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={onClose} 
      />
      <nav className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2>Menu</h2>
        </div>
        <ul className="sidebar-menu">
          <li onClick={() => onPageSelect('table')}>Table Dashboard</li>
          <li onClick={() => onPageSelect('queue')}>Live Queue</li>
          <li onClick={() => onPageSelect('activity')}>Activity Log</li> {/* [NEW] Added Menu Item */}
          <li onClick={() => onPageSelect('analytics')}>Analytics</li>
        </ul>
      </nav>
    </>
  );
};


// =====================================================================
// --- 4. Main App Component (UPDATED with Router Logic) ---
// =====================================================================
function App() {
  // Check localStorage on initial load
  const [hotelId, setHotelId] = useState(localStorage.getItem('adminHotelId'));
  const [activeRole, setActiveRole] = useState(localStorage.getItem('activeRole'));
  const [operatorName, setOperatorName] = useState(localStorage.getItem('operatorName'));

  // State for Admin Panel UI
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState('table');
  const [isAddTableModalOpen, setIsAddTableModalOpen] = useState(false);

  // --- Handlers ---
  const handleLogin = (id) => {
    localStorage.setItem('adminHotelId', id);
    setHotelId(id);
  };

  const handleRoleSelect = (role, name) => {
    localStorage.setItem('activeRole', role);
    localStorage.setItem('operatorName', name);
    setActiveRole(role);
    setOperatorName(name);
  };

  const handleLogout = () => {
    // Clear all session data
    localStorage.removeItem('adminHotelId');
    localStorage.removeItem('activeRole');
    localStorage.removeItem('operatorName');
    setHotelId(null);
    setActiveRole(null);
    setOperatorName(null);
  };

  const selectPage = (page) => {
    setCurrentPage(page);
    setIsSidebarOpen(false);
  };

  // --- RENDER LOGIC ---

  // 1. If not logged in at all, show Login page.
  if (!hotelId) {
    return (
      <div className="login-container">
        <Login onLogin={handleLogin} />
      </div>
    );
  }

  // 2. If logged in, but no role selected, show the Role/PIN Gate.
  if (hotelId && !activeRole) {
    return (
      <RoleSelection hotelId={hotelId} onRoleSelect={handleRoleSelect} />
    );
  }

  // 3. If "Waiter" role is active, show the restricted WaiterDashboard.
  if (activeRole === 'waiter') {
    return (
      <WaiterDashboard 
        hotelId={hotelId}
        operatorName={operatorName}
        onLogout={handleLogout} 
      />
    );
  }

  // 4. If "Admin" role is active, show the full Admin Panel.
  if (activeRole === 'admin') {
    return (
      <div className="admin-app-layout">
        <AdminHeader 
          onMenuClick={() => setIsSidebarOpen(true)}
          onAddTableClick={() => setIsAddTableModalOpen(true)}
          onLogout={handleLogout}
          operatorName={operatorName} // Pass name to header
        />
        <Sidebar 
          isOpen={isSidebarOpen} 
          onPageSelect={selectPage}
          onClose={() => setIsSidebarOpen(false)}
        />
        <main className="admin-content-area">
          {currentPage === 'table' && 
            <TableDashboard 
              hotelId={hotelId} 
              isAddTableModalOpen={isAddTableModalOpen}
              onCloseAddTableModal={() => setIsAddTableModalOpen(false)}
              operatorName={operatorName} // Pass "Admin" or "Manager"
            />
          }
          {currentPage === 'queue' && 
            <LiveQueue 
              hotelId={hotelId} 
              operatorName={operatorName} // Pass "Admin" or "Manager"
            />
          }
          {currentPage === 'activity' && // [NEW] Route for ActivityLog
            <ActivityLog 
              hotelId={hotelId} 
            />
          }
          {currentPage === 'analytics' && <AnalyticsPage hotelId={hotelId} />}
        </main>
      </div>
    );
  }

  // Fallback (shouldn't be reached)
  return <div>Loading...</div>;
}

export default App;