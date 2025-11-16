// src/components/RoleSelection.jsx
import React, { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

function RoleSelection({ hotelId, onSelectRole }) {
  const [step, setStep] = useState('select'); // 'select', 'admin-pin', 'waiter-name'
  const [pinInput, setPinInput] = useState('');
  const [waiterName, setWaiterName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminClick = () => {
    setStep('admin-pin');
    setError('');
  };

  const handleWaiterClick = () => {
    setStep('waiter-name');
    setError('');
  };

  const verifyPin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Fetch the PIN from Firestore to verify
      const hotelRef = doc(db, 'hotels', hotelId);
      const snap = await getDoc(hotelRef);
      
      if (snap.exists()) {
        const realPin = snap.data().adminPin || '0000'; // Default fallback
        if (pinInput === realPin) {
          onSelectRole('admin', 'Admin'); // Success!
        } else {
          setError('Incorrect PIN');
        }
      }
    } catch (err) {
      setError('Verification failed');
    }
    setLoading(false);
  };

  const startWaiterSession = (e) => {
    e.preventDefault();
    if (waiterName.trim().length < 2) {
      setError('Please enter a valid name');
      return;
    }
    onSelectRole('waiter', waiterName);
  };

  return (
    <div className="login-container">
      <div className="login-box">
        
        {/* --- SCREEN 1: SELECT MODE --- */}
        {step === 'select' && (
          <>
            <h2 className="module-title">Select Mode</h2>
            <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
              <button className="btn btn-primary" onClick={handleWaiterClick} style={{padding: '20px', fontSize: '18px'}}>
                🍽️ Waiter Mode
              </button>
              <button className="btn btn-secondary" onClick={handleAdminClick}>
                ⚙️ Admin Panel
              </button>
            </div>
          </>
        )}

        {/* --- SCREEN 2: ADMIN PIN --- */}
        {step === 'admin-pin' && (
          <form onSubmit={verifyPin}>
            <h2 className="module-title">Admin Access</h2>
            <div className="form-group">
              <label className="form-label">Enter Admin PIN</label>
              <input 
                type="password" 
                className="form-input" 
                maxLength="6"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
              />
            </div>
            {error && <p className="error-body">{error}</p>}
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Verifying...' : 'Unlock Admin Panel'}
            </button>
            <button type="button" className="btn btn-secondary btn-full" onClick={() => setStep('select')} style={{marginTop: '10px'}}>
              Back
            </button>
          </form>
        )}

        {/* --- SCREEN 3: WAITER NAME --- */}
        {step === 'waiter-name' && (
          <form onSubmit={startWaiterSession}>
            <h2 className="module-title">Waiter Login</h2>
            <div className="form-group">
              <label className="form-label">What is your name?</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. Alex"
                value={waiterName}
                onChange={(e) => setWaiterName(e.target.value)}
                autoFocus
              />
            </div>
            {error && <p className="error-body">{error}</p>}
            <button type="submit" className="btn btn-primary btn-full">Start Shift</button>
            <button type="button" className="btn btn-secondary btn-full" onClick={() => setStep('select')} style={{marginTop: '10px'}}>
              Back
            </button>
          </form>
        )}

      </div>
    </div>
  );
}

export default RoleSelection;