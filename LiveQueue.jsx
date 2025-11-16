// src/components/LiveQueue.jsx
import React, { useState, useEffect } from 'react';
import { db, functions } from '../firebase';
import {
  collection, onSnapshot, query, where, orderBy, limit, getDocs
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

// --- Callable Functions ---
const manuallyAssignOversizeCustomer = httpsCallable(functions, 'manuallyAssignOversizeCustomer');
const createPreReservation = httpsCallable(functions, 'createPreReservation');
const vacateCustomer = httpsCallable(functions, 'vacateCustomer');
const prioritizeCustomer = httpsCallable(functions, 'prioritizeCustomer');
const removeCustomer = httpsCallable(functions, 'removeCustomer');

// --- Helper Components ---
const formatElapsedTime = (now, startTime) => {
  if (!startTime) return '00:00:00';
  const diffMs = now.getTime() - startTime.getTime();
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(seconds).padStart(2, '0');
  
  if (hours > 0) return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  return `${paddedMinutes}:${paddedSeconds}`;
};

// --- Modal Component (Kept functional but simple) ---
const AssignReserveModal = ({ hotelId, customer, onClose, onAssign, operatorName }) => {
  const [allTables, setAllTables] = useState([]);
  const [selectedTableIds, setSelectedTableIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchTables = async () => {
      try {
        const tablesRef = collection(db, `hotels/${hotelId}/tables`);
        const snapshot = await getDocs(tablesRef);
        const tables = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAllTables(tables);
      } catch (err) {
        console.error(err);
        setError("Could not load tables.");
      }
      setLoading(false);
    };
    fetchTables();
  }, [hotelId]);

  const handleSelect = (tableId) => {
    setSelectedTableIds(prev =>
      prev.includes(tableId) ? prev.filter(id => id !== tableId) : [...prev, tableId]
    );
  };

  const handleSubmit = async () => {
    if (selectedTableIds.length === 0) return;
    setIsProcessing(true);
    
    const selectedTables = allTables.filter(t => selectedTableIds.includes(t.id));
    const freeTableIds = selectedTables.filter(t => t.status === 'free' || t.status === 'reserved').map(t => t.id);
    const occupiedTableIds = selectedTables.filter(t => t.status === 'occupied' || t.status === 'partial').map(t => t.id);

    try {
      // [MODIFIED] Pass operatorName
      const payload = { hotelId, groupId: customer.id, tableIds: selectedTableIds, operatorName };

      if (occupiedTableIds.length > 0) {
        await createPreReservation(payload);
      } else if (freeTableIds.length > 0) {
        await manuallyAssignOversizeCustomer(payload);
      }
      onAssign(); 
      onClose();  
    } catch (err) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  // Filter tables logic
  const freeTables = allTables.filter(t => (t.status === 'free' || t.status === 'reserved') && !t.preReservationFor);
  const occupiedTables = allTables.filter(t => (t.status === 'occupied' || t.status === 'partial') && !t.preReservationFor);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="module-title">Assign {customer.name}</h2>
          <button onClick={onClose} className="modal-close-btn">&times;</button>
        </div>
        {loading && <div className="spinner"></div>}
        
        <div className="table-checklist-container">
             <h4 style={{margin: '10px 0 5px'}}>Free Tables</h4>
             {freeTables.map(t => (
                 <label key={t.id} className="table-check-item">
                    <input type="checkbox" checked={selectedTableIds.includes(t.id)} onChange={() => handleSelect(t.id)}/>
                    {t.attributes?.name || t.id} (Cap: {t.attributes?.capacity})
                 </label>
             ))}
             <h4 style={{margin: '15px 0 5px'}}>Occupied (Pre-Reserve)</h4>
             {occupiedTables.map(t => (
                 <label key={t.id} className="table-check-item">
                    <input type="checkbox" checked={selectedTableIds.includes(t.id)} onChange={() => handleSelect(t.id)}/>
                    {t.attributes?.name || t.id} (Cap: {t.attributes?.capacity})
                 </label>
             ))}
        </div>

        {error && <p className="error-message">{error}</p>}
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={isProcessing || selectedTableIds.length===0} onClick={handleSubmit}>
            {isProcessing ? "Processing..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
};


// --- MAIN COMPONENT ---
function LiveQueue({ hotelId, operatorName }) { // [MODIFIED] Accept operatorName
  const [liveQueue, setLiveQueue] = useState([]);
  const [seatedGuests, setSeatedGuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const [assignModalCustomer, setAssignModalCustomer] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {
    if (!hotelId) return;
    setLoading(true);
    const queuePath = `hotels/${hotelId}/queue`;
    
    // Listener 1: Live Queue
    const liveQuery = query(
      collection(db, queuePath),
      where("status", "in", ["waiting", "oversize", "oversize-reserved", "notified"]),
      orderBy("queuePriority", "asc"), 
      orderBy("joinedAt", "asc")
    );

    const unsubscribeLive = onSnapshot(liveQuery, (snapshot) => {
      setLiveQueue(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false); 
    }, (err) => {
      setError(err.message.includes("index") ? "Missing Index" : err.message);
      setLoading(false);
    });

    // Listener 2: Seated
    const seatedQuery = query(
      collection(db, queuePath),
      where("status", "==", "seated"),
      orderBy("seatedAt", "desc"), 
      limit(50) 
    );

    const unsubscribeSeated = onSnapshot(seatedQuery, (snapshot) => {
      setSeatedGuests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const timerId = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => { unsubscribeLive(); unsubscribeSeated(); clearInterval(timerId); };
  }, [hotelId]);

  // --- Actions ---
  const handlePrioritize = async (customer) => {
    if (customer.queuePriority === 1) return;
    setActionLoading(customer.id);
    try { 
      // [MODIFIED] Pass operatorName
      await prioritizeCustomer({ hotelId, groupId: customer.id, operatorName }); 
    } 
    catch (err) { alert(err.message); } 
    finally { setActionLoading(null); }
  };

  const handleKick = async (customer) => {
    if (!window.confirm(`Remove ${customer.name}?`)) return;
    setActionLoading(customer.id);
    try { 
      // [MODIFIED] Pass operatorName
      await removeCustomer({ hotelId, groupId: customer.id, operatorName }); 
    } 
    catch (err) { alert(err.message); } 
    finally { setActionLoading(null); }
  };

  const handleVacate = async (customer) => {
    if (!window.confirm(`Vacate ${customer.name}?`)) return;
    try { 
      // [MODIFIED] Pass operatorName
      await vacateCustomer({ 
        hotelId, 
        groupId: customer.id, 
        tableIds: customer.finalTableIds || [],
        operatorName 
      }); 
    }
    catch (err) { alert(err.message); }
  };

  if (loading) return <div className="admin-container"><div className="spinner"></div></div>;
  if (error) return <div className="admin-container"><p className="error-body">{error}</p></div>;

  const oversizeCount = liveQueue.filter(c => c.status.includes('oversize')).length;

  return (
    <div className="queue-dashboard-container">
      
      {/* --- LEFT COLUMN: Live Queue --- */}
      <div className="dashboard-column">
        <div className="column-header">
          <div className="header-icon-wrapper red">
            <span className="header-icon">☰</span>
          </div>
          <div>
            <h2 className="column-title">Live Queue ({liveQueue.length})</h2>
            <span className="column-subtitle">
               <span className="dot red"></span> High Priority: {liveQueue.filter(c=>c.queuePriority===1).length}
            </span>
          </div>
        </div>

        <div className="cards-list">
          {liveQueue.map((customer, index) => {
             const waitTime = customer.joinedAt ? formatElapsedTime(currentTime, customer.joinedAt.toDate()) : '--';
             const isOversize = customer.status.includes('oversize');
             const isNotified = customer.status === 'notified';
             const isVIP = customer.queuePriority === 1;
             const isProcessing = actionLoading === customer.id;
             const position = isOversize ? '!' : (isNotified ? '🔔' : index + 1 - oversizeCount);
             
             return (
               <div key={customer.id} className="queue-card">
                  <div className="card-main-row">
                     <div className={`position-circle ${isOversize ? 'oversize' : 'red'}`}>
                        {position}
                     </div>
                     <div className="card-info">
                        <div className="card-name-row">
                           <h3 className="customer-name">{customer.name}</h3>
                           {isVIP && <span className="badge vip"></span>}
                        </div>
                        <p className="party-size">Party of {customer.partySize}</p>
                     </div>
                     <div className="card-tags">
                        {customer.status === 'oversize-reserved' && <span className="badge orange">Reserved</span>}
                        {customer.status === 'notified' && <span className="badge green">Assigned</span>}
                        {customer.declineCount > 0 && <span className="badge orange">Requeued</span>}
                     </div>
                  </div>

                  <div className="card-meta-row">
                     <div className="wait-time-block">
                        <span className="wait-label">Wait:</span>
                        <span className="wait-value">{waitTime}</span>
                     </div>
                     <div className="preference-tag">
                        {customer.wantsToShare ? 'WILL SHARE' : 'NOT SHARING'}
                     </div>
                  </div>
                  
                  {/* Progress Bar Visual */}
                  <div className="wait-progress-bar">
                      <div className="progress-fill red" style={{width: '30%'}}></div>
                  </div>

                  <div className="card-actions-row">
                      {/* Left: Admin Tools (Kick/VIP) */}
                      <div className="admin-tools">
                          {!isOversize && !isNotified && (
                            <>
                              <button 
                                className={`tool-btn ${isVIP ? 'active' : ''}`} 
                                onClick={() => handlePrioritize(customer)} 
                                disabled={isVIP || isProcessing}
                                title="Prioritize (Make First)"
                              >
                                 ⬆
                              </button>
                              <button 
                                className="tool-btn danger" 
                                onClick={() => handleKick(customer)}
                                disabled={isProcessing}
                                title="Remove"
                              >
                                 ✕
                              </button>
                            </>
                          )}
                          {isOversize && (
                             <button className="tool-btn danger" onClick={() => handleKick(customer)}>✕</button>
                          )}
                      </div>

                      {/* Right: Assignment Action */}
                      <div className="main-action">
                         {isOversize ? (
                            <button 
                              className="action-btn-link"
                              onClick={() => setAssignModalCustomer(customer)}
                              disabled={!!customer.preReservation}
                            >
                               {customer.preReservation ? 'Pending...' : 'Assign Table ›'}
                            </button>
                         ) : (
                            <span className="status-text">
                               {isNotified ? 'Waiting for user...' : 'Auto-Assigning...'}
                            </span>
                         )}
                      </div>
                  </div>
               </div>
             );
          })}
          {liveQueue.length === 0 && <p className="empty-state">Queue is empty.</p>}
        </div>
      </div>

      {/* --- RIGHT COLUMN: Seated Guests --- */}
      <div className="dashboard-column">
        <div className="column-header">
          <div className="header-icon-wrapper green">
             <span className="header-icon">HTH</span>
          </div>
          <div>
            <h2 className="column-title">Seated Guests ({seatedGuests.length})</h2>
            <span className="column-subtitle">
               <span className="dot green"></span> Active: {seatedGuests.length}
            </span>
          </div>
        </div>

        <div className="cards-list">
           {seatedGuests.map((customer, index) => {
              const seatedTime = customer.seatedAt ? formatElapsedTime(currentTime, customer.seatedAt.toDate()) : '--';
              const isShared = customer.isSharedAssignment === true;
              const tableNames = customer.finalTableNames?.join(', ') || 'Table ?';

              return (
                <div key={customer.id} className="seated-card">
                   <div className="card-main-row">
                      <div className="position-circle green">
                         {index + 1}
                      </div>
                      <div className="card-info">
                         <h3 className="customer-name">{customer.name}</h3>
                         <p className="party-size">Party of {customer.partySize}</p>
                      </div>
                      <div className="table-badge">
                         {tableNames}
                      </div>
                   </div>

                   <div className="card-meta-row">
                      <div className="wait-time-block">
                         <span className="wait-label">Seated:</span>
                         <span className="wait-value">{seatedTime}</span>
                      </div>
                      <div className="preference-tag">
                         {isShared ? 'SHARED TABLE' : 'PRIVATE'}
                      </div>
                   </div>

                   {/* Progress Bar Visual */}
                   <div className="wait-progress-bar">
                      <div className="progress-fill green" style={{width: '100%'}}></div>
                   </div>

                   <div className="card-actions-row right-align">
                      <button 
                         className="action-btn-link danger"
                         onClick={() => handleVacate(customer)}
                      >
                         Vacate Table ›
                      </button>
                   </div>
                </div>
              );
           })}
           {seatedGuests.length === 0 && <p className="empty-state">No guests seated.</p>}
        </div>
      </div>

      {assignModalCustomer && (
        <AssignReserveModal 
           hotelId={hotelId} 
           customer={assignModalCustomer} 
           onClose={() => setAssignModalCustomer(null)} 
           onAssign={() => {}} 
           operatorName={operatorName} // [MODIFIED] Pass to modal
        />
      )}
    </div>
  );
}

export default LiveQueue;