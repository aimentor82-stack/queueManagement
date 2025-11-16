// src/components/ActivityLog.jsx
import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';

const formatTime = (timestamp) => {
  if (!timestamp) return '--:--';
  const date = timestamp.toDate();
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (timestamp) => {
  if (!timestamp) return '';
  const date = timestamp.toDate();
  return date.toLocaleDateString();
};

const ActivityLog = ({ hotelId }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all', 'seated', 'removed', 'reserved'

  useEffect(() => {
    if (!hotelId) return;

    // 1. Define "Start of Today" to filter relevant history
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const queueRef = collection(db, `hotels/${hotelId}/queue`);
    
    // Query all customers who joined or were modified today
    // Note: We filter by 'joinedAt' > today as a baseline to get the active batch.
    // For strict historical accuracy of *actions* done today on *old* customers, 
    // you might need a separate 'audit' collection, but querying the queue is sufficient for daily ops.
    const q = query(
      queueRef,
      where("joinedAt", ">=", startOfToday)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rawDocs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // 2. Transform Docs into "Activities"
      const activities = [];

      rawDocs.forEach(doc => {
        // A. Vacated / Removed Logs
        if (doc.status === 'removed') {
          activities.push({
            id: doc.id + '_rm',
            type: 'removed',
            customerName: doc.name,
            action: doc.reasonForRemoval === 'vacated' ? 'Vacated Table' : 'Removed/Kicked',
            actor: doc.lastModifiedBy || 'System/Admin', // The "Who"
            timestamp: doc.removedAt, // The "When"
            details: doc.reasonForRemoval
          });
        }

        // B. Seated / Assigned Logs
        if (doc.status === 'seated') {
          activities.push({
            id: doc.id + '_st',
            type: 'seated',
            customerName: doc.name,
            action: 'Seated',
            actor: doc.lastModifiedBy || 'System', // "System" if auto-assigned
            timestamp: doc.seatedAt,
            details: `Table: ${doc.finalTableNames?.join(', ') || 'Unknown'}`
          });
        }

        // C. Pre-Reservation Logs
        if (doc.status === 'oversize-reserved') {
          activities.push({
            id: doc.id + '_res',
            type: 'reserved',
            customerName: doc.name,
            action: 'Pre-Reserved',
            actor: doc.lastModifiedBy || 'Admin',
            timestamp: doc.preReservation?.createdAt || doc.joinedAt,
            details: `Tables: ${doc.preReservation?.tableIds?.join(', ')}`
          });
        }
      });

      // 3. Sort by Time (Newest First)
      activities.sort((a, b) => {
        const timeA = a.timestamp?.toMillis() || 0;
        const timeB = b.timestamp?.toMillis() || 0;
        return timeB - timeA;
      });

      setLogs(activities);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [hotelId]);

  // Filter Logic
  const filteredLogs = logs.filter(log => {
    if (filter === 'all') return true;
    return log.type === filter;
  });

  if (loading) return <div className="admin-container"><div className="spinner"></div></div>;

  return (
    <div className="admin-container">
      <div className="admin-page-header">
        <h1 className="page-title">Today's Activity Log</h1>
        <div className="header-controls">
          <select 
            className="form-input" 
            style={{width: 'auto'}}
            value={filter} 
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All Activity</option>
            <option value="seated">Seated / Assigned</option>
            <option value="removed">Vacated / Removed</option>
            <option value="reserved">Reservations</option>
          </select>
        </div>
      </div>

      <div className="activity-table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Customer</th>
              <th>Action</th>
              <th>Performed By</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.length === 0 && (
              <tr>
                <td colSpan="5" style={{textAlign: 'center', padding: '20px'}}>
                  No activity recorded today.
                </td>
              </tr>
            )}
            {filteredLogs.map((log) => (
              <tr key={log.id} className={`row-${log.type}`}>
                <td className="timestamp-cell">
                  <span className="time-part">{formatTime(log.timestamp)}</span>
                  <span className="date-part">{formatDate(log.timestamp)}</span>
                </td>
                <td className="font-medium">{log.customerName}</td>
                <td>
                  <span className={`badge ${getBadgeColor(log.type, log.details)}`}>
                    {log.action}
                  </span>
                </td>
                <td className="actor-cell">
                   {/* This answers "Who freed/reserved/assigned" */}
                   {log.actor}
                </td>
                <td className="details-text">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Helper for badge colors
const getBadgeColor = (type, details) => {
  if (type === 'seated') return 'green';
  if (type === 'reserved') return 'orange';
  if (type === 'removed') {
    return details === 'vacated' ? 'blue' : 'red';
  }
  return 'gray';
};

export default ActivityLog;