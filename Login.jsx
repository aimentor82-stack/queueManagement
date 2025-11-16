// src/components/Login.jsx
import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
// import { getFunctions } from 'firebase/functions'; // Not needed
// --- FIX: Reverting to the extension-less import path ---
import { functions } from '../firebase'; 

function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const loginHotelUser = httpsCallable(functions, 'loginHotelUser');
    try {
      const result = await loginHotelUser({
        username: username,
        password: password
      });

      const hotelId = result.data.hotelId;
      
      if (hotelId) {
        // [MODIFIED] onLogin now handles saving to localStorage
        // This is passed from App.jsx
        onLogin(hotelId); 
      } else {
        throw new Error("Login failed, no hotelId returned.");
      }

    } catch (err) {
      setLoading(false);
      setError(err.message);
      console.error("Login error:", err);
    }
  };

  return (
    <div className="login-box">
      <form onSubmit={handleSubmit} className="login-form">
        <h2 className="module-title">Admin Login</h2>

        <div className="form-group">
          <label className="form-label">Username:</label>
          <input
            className="form-input"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Password:</label>
          <input
            className="form-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {loading && <p>Logging in...</p>}
        {error && <p className="error-body">Error: {error}</p>}

        <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
          {loading ? 'Please wait...' : 'Login'}
        </button>
      </form>
    </div>
  );
}

export default Login;