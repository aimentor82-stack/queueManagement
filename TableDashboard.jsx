// src/components/TableDashboard.jsx
import React, { useState, useEffect } from 'react';
import { db, functions } from '../firebase.js'; 
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
  getDocs,
  getDoc,
  where,
  query,
  deleteField 
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

const freeAllTables = httpsCallable(functions, 'freeAllTables');
const occupyAllTables = httpsCallable(functions, 'occupyAllTables'); // [NEW]
const freePartyFromTable = httpsCallable(functions, 'freePartyFromTable');

// --- COMPONENT 1: AddTableFormModal ---
// ... (This component is unchanged) ...
const AddTableFormModal = ({ hotelId, onClose, operatorName }) => {
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [floor, setFloor] = useState('Ground Floor');
  const [tableType, setTableType] = useState('Normal'); 
  const [roomType, setRoomType] = useState('AC'); 
  const [isShareable, setIsShareable] = useState(true);
  
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState(null);

  const hotelConfig = {
    supportedPreferences: {
      "tableType": ["Normal", "Majlis"],
      "roomType": ["AC", "Non-AC", "Standard"],
      "floor": ["Ground Floor", "Rooftop", "Patio"]
    }
  };
  
  useEffect(() => {
    if (tableType === 'Majlis') {
      setIsShareable(false);
    } else {
      setIsShareable(true);
    }
  }, [tableType]);


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || capacity <= 0) {
      setError("Please enter a valid name and capacity.");
      return;
    }
    setIsAdding(true);
    setError(null);
    const tablesPath = `hotels/${hotelId}/tables`;
    const tablesCollection = collection(db, tablesPath);
    
    const newTable = {
      status: "free",
      lastOccupiedAt: null,
      attributes: {
        name: name,
        capacity: Number(capacity),
        floor: floor,
        tableType: tableType, 
        roomType: roomType,   
        isShareable: isShareable
      },
      capacity: Number(capacity),
      lastModifiedBy: operatorName || "Admin" // [NEW] Log who added the table
    };
    
    try {
      await addDoc(tablesCollection, newTable);
      setIsAdding(false);
      onClose(); 
    } catch (err) {
      setError("Failed to add table. Check console.");
      console.error("Error adding new table: ", err);
      setIsAdding(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="module-title">Add a New Table</h2>
          <button onClick={onClose} className="modal-close-btn">&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          {/* ... (rest of form is unchanged) ... */}
          <div className="form-group">
            <label className="form-label" htmlFor="table-name">Table Name</label>
            <input
              id="table-name"
              className="form-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Patio 1"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="table-capacity">Capacity</label>
            <input
              id="table-capacity"
              className="form-input"
              type="number"
              min="1"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="table-floor">Floor</label>
            <select
              id="table-floor"
              className="form-input"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
            >
              {hotelConfig.supportedPreferences.floor.map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="table-type">Table Type</label>
            <select
              id="table-type"
              className="form-input"
              value={tableType}
              onChange={(e) => setTableType(e.target.value)}
            >
              {hotelConfig.supportedPreferences.tableType.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="room-type">Room Type</label>
            <select
              id="room-type"
              className="form-input"
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
            >
              {hotelConfig.supportedPreferences.roomType.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="form-group-checkbox">
            <input
              id="table-shareable"
              type="checkbox"
              checked={isShareable}
              onChange={(e) => setIsShareable(e.target.checked)}
              disabled={tableType === 'Majlis'}
            />
            <label className="form-label" htmlFor="table-shareable">
              Allow Sharing
            </label>
          </div>
          
          {error && <p className="error-message">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isAdding}>
              {isAdding ? "Adding..." : "Add Table"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- ConfirmationModal ---
// ... (This component is unchanged) ...
const ConfirmationModal = ({ isOpen, title, message, onConfirm, onCancel, isProcessing, confirmText, confirmButtonStyle }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={!isProcessing ? onCancel : undefined}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
        <div className="modal-header">
          <h2 className="module-title">{title}</h2>
          {!isProcessing && (
            <button onClick={onCancel} className="modal-close-btn">&times;</button>
          )}
        </div>
        <div className="modal-body" style={{ padding: '1rem 0' }}>
          <p>{message}</p>
        </div>
        <div className="modal-actions">
          <button 
            className="btn btn-secondary" 
            onClick={onCancel}
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button 
            className={`btn btn-primary ${confirmButtonStyle ? confirmButtonStyle.className : ''}`} 
            style={confirmButtonStyle ? confirmButtonStyle.style : {}}
            onClick={onConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? "Processing..." : confirmText ? confirmText : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Helper function: formatElapsedTime ---
// ... (This component is unchanged) ...
const formatElapsedTime = (now, startTime) => {
  const diffMs = now.getTime() - startTime.getTime();
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const paddedHours = String(hours).padStart(2, '0');
  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(seconds).padStart(2, '0');

  return {
    text: `${paddedHours}:${paddedMinutes}:${paddedSeconds}`,
    totalSeconds: totalSeconds
  };
};

// --- Helper function: getTimerColorClass ---
// ... (This component is unchanged) ...
const getTimerColorClass = (totalSeconds) => {
  if (totalSeconds >= 1800) return 'timer-red';
  if (totalSeconds >= 900) return 'timer-orange';
  return 'timer-green'; 
};


// --- COMPONENT 2: TableDashboard ---
function TableDashboard({ hotelId, isAddTableModalOpen, onCloseAddTableModal, operatorName }) { // [MODIFIED] Added operatorName
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isFreeingAll, setIsFreeingAll] = useState(false);
  const [isOccupyingAll, setIsOccupyingAll] = useState(false); // [NEW]
  const [customerNames, setCustomerNames] = useState(new Map());

  const [floorOptions, setFloorOptions] = useState(["All Floors"]);
  const [selectedFloor, setSelectedFloor] = useState("All Floors");

  const [confirmConfig, setConfirmConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    processing: false
  });

  const [deleteConfig, setDeleteConfig] = useState({ isOpen: false, tableId: null, tableName: '', processing: false });
  const [freePartyConfig, setFreePartyConfig] = useState({ isOpen: false, tableId: null, tableName: '', partyId: null, partyName: '', processing: false });

  // [MODIFIED] Set activeUser from prop
  const activeUser = operatorName || "Admin";

  // --- AUTO-FIX SHARD ID ---
  // ... (This hook is unchanged) ...
  useEffect(() => {
    const fixHotelShardId = async () => {
      if (!hotelId) return;
      try {
        const hotelRef = doc(db, 'hotels', hotelId);
        const hotelSnap = await getDoc(hotelRef);
        
        if (hotelSnap.exists()) {
          const data = hotelSnap.data();
          if (data.shardId === undefined) {
            const randomShard = Math.floor(Math.random() * 10);
            await updateDoc(hotelRef, { shardId: randomShard });
          }
        }
      } catch (err) {
        console.error("Error auto-fixing shard ID:", err);
      }
    };
    fixHotelShardId();
  }, [hotelId]);

  // --- fetchCustomerNames ---
  // ... (This hook is unchanged) ...
  const fetchCustomerNames = async (tablesData) => {
    const newNames = new Map(customerNames);
    let needsUpdate = false;

    const occupiedTables = tablesData.filter(t => t.status === 'occupied' && t.occupiedBy && !newNames.has(t.occupiedBy));
    const groupIdsToFetch = occupiedTables.map(t => t.occupiedBy);

    if (groupIdsToFetch.length === 0) return; 

    try {
      const q = query(collection(db, `hotels/${hotelId}/queue`), where('__name__', 'in', groupIdsToFetch));
      const querySnapshot = await getDocs(q);
      
      querySnapshot.forEach(doc => {
        newNames.set(doc.id, doc.data().name || 'Guest');
        needsUpdate = true;
      });

    } catch (err) {
      console.error("Error fetching customer names:", err);
    }
    
    if (needsUpdate) {
      setCustomerNames(newNames);
    }
  };

  // ... (Main useEffect listener is unchanged) ...
  useEffect(() => {
    if (!hotelId) return;
    const tablesPath = `hotels/${hotelId}/tables`;
    const tablesCollection = collection(db, tablesPath);
    
    const unsubscribe = onSnapshot(tablesCollection, (snapshot) => {
      const tablesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setTables(tablesData);
      setLoading(false);
      
      fetchCustomerNames(tablesData);

      const floors = new Set(tablesData.map(t => t.attributes?.floor || 'N/A'));
      setFloorOptions(["All Floors", ...Array.from(floors).sort()]);

    }, (err) => {
      setError("Failed to load tables. Check console and security rules.");
      console.error(err);
      setLoading(false);
    });

    const timerId = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(timerId);
    };
  }, [hotelId]);


  // --- Status Change Executor ---
  const executeStatusChange = async (tableId, newStatus) => {
    setConfirmConfig(prev => ({ ...prev, processing: true }));
    const tableRef = doc(db, `hotels/${hotelId}/tables`, tableId);
    
    let updateData = { 
      status: newStatus,
      lastModifiedBy: activeUser // [MODIFIED] Log who clicked
    };
    
    if (newStatus === 'free') {
      updateData = {
        ...updateData,
        lastOccupiedAt: null,
        occupiedBy: deleteField(),
        parties: deleteField(),
        remainingCapacity: deleteField(),
        preReservationFor: deleteField()
      };
    } else if (newStatus === 'occupied') {
      updateData.lastOccupiedAt = serverTimestamp();
    }
    
    try {
      await updateDoc(tableRef, updateData);
      setConfirmConfig({ isOpen: false, processing: false }); 
    } catch (err) {
      console.error("Error updating table status: ", err);
      alert("Failed to update status. Please check your connection.");
      setConfirmConfig({ isOpen: false, processing: false });
    }
  };

  // --- Modal Opener ---
  // ... (This function is unchanged) ...
  const initiateStatusChange = (tableId, tableName, newStatus) => {
    let title = 'Confirm Change';
    let message = `Are you sure you want to mark "${tableName}" as ${newStatus.toUpperCase()}?`;
    
    if (newStatus === 'reserved') {
      title = 'Reserve Table';
      message = `Reserve "${tableName}"? This will make it unavailable for automatic assignment.`;
    } else if (newStatus === 'free') {
      title = 'Free Table';
      message = `Are you sure you want to free "${tableName}"?`; 
    }

    setConfirmConfig({
      isOpen: true,
      title,
      message,
      onConfirm: () => executeStatusChange(tableId, newStatus),
      processing: false
    });
  };

  // --- Delete Table ---
  // ... (This function is unchanged) ...
  const handleDeleteTable = async () => {
    const { tableId } = deleteConfig;
    if (!tableId) return;
    setDeleteConfig(prev => ({ ...prev, processing: true }));
    try {
      const tableRef = doc(db, `hotels/${hotelId}/tables`, tableId);
      await deleteDoc(tableRef);
      setDeleteConfig({ isOpen: false, tableId: null, tableName: '', processing: false });
    } catch (err) {
      console.error("Error deleting table: ", err);
      alert("Failed to delete table. Please check your connection.");
      setDeleteConfig(prev => ({ ...prev, processing: false }));
    }
  };

  // --- Initiate Delete ---
  // ... (This function is unchanged) ...
  const initiateDeleteTable = (tableId, tableName) => {
    setDeleteConfig({
      isOpen: true,
      tableId,
      tableName,
      processing: false
    });
  };

  // --- Initiate Free Party ---
  // ... (This function is unchanged) ...
  const initiateFreeParty = (tableId, tableName, partyId, partyName) => {
    if (!partyId) {
      // This is a manual walk-in, use the simple status change
      initiateStatusChange(tableId, tableName, 'free');
      return;
    }
    setFreePartyConfig({
      isOpen: true,
      tableId,
      tableName,
      partyId,
      partyName: partyName || 'Guest',
      processing: false,
    });
  };

  // --- Execute Free Party ---
  const executeFreeParty = async () => {
    const { tableId, partyId } = freePartyConfig;
    if (!hotelId || !tableId || !partyId) {
      console.error("Missing data for freePartyFromTable", freePartyConfig);
      return;
    }

    setFreePartyConfig(prev => ({ ...prev, processing: true }));

    try {
      // [MODIFIED] Pass operatorName
      await freePartyFromTable({ hotelId, tableId, partyId, operatorName: activeUser });
      setFreePartyConfig({ isOpen: false, tableId: null, tableName: '', partyId: null, partyName: '', processing: false });
    } catch (err) {
      console.error("Error freeing party:", err);
      alert(`Failed to free party: ${err.message}`);
      setFreePartyConfig(prev => ({ ...prev, processing: false }));
    }
  };


  // --- "Free All" Logic ---
  const handleFreeAll = async () => {
    const tablesToFree = tables.filter(t => t.status.toLowerCase().trim() !== 'free');
    if (tablesToFree.length === 0) {
      alert("All tables are already free.");
      return;
    }
    
    if (window.confirm(`Are you sure you want to free all ${tablesToFree.length} occupied/pending/partial/reserved tables? This cannot be undone.`)) {
      setIsFreeingAll(true);
      try {
        // [MODIFIED] Pass operatorName
        await freeAllTables({ hotelId: hotelId, operatorName: activeUser });
      } catch (err) {
        console.error("Error freeing all tables: ", err);
        alert("An error occurred while freeing tables. Please try again.");
      } finally {
        setIsFreeingAll(false);
      }
    }
  };

  // --- [NEW] "Occupy All" Logic ---
  const handleOccupyAll = async () => {
    const tablesToOccupy = tables.filter(t => t.status.toLowerCase().trim() === 'free');
    if (tablesToOccupy.length === 0) {
      alert("No free tables available to occupy.");
      return;
    }
    
    if (window.confirm(`Are you sure you want to mark all ${tablesToOccupy.length} FREE tables as OCCUPIED?`)) {
      setIsOccupyingAll(true);
      try {
        await occupyAllTables({ hotelId: hotelId, operatorName: activeUser });
      } catch (err) {
        console.error("Error occupying all tables: ", err);
        alert("An error occurred while occupying tables. Please try again.");
      } finally {
        setIsOccupyingAll(false);
      }
    }
  };

  // ... (Loading/Error rendering is unchanged) ...
  if (loading) {
    return (
      <div className="admin-container loading-view">
        <div className="spinner"></div>
        <p>Loading tables...</p>
      </div>
    );
  }

  if (error) {
     return (
      <div className="admin-container loading-view">
        <h2 className="error-title">Error</h2>
        <p className="error-body">{error}</p>
      </div>
    );
  }

  const sortedTables = tables.sort((a, b) =>
    (a.attributes?.name || a.id).localeCompare(b.attributes?.name || b.id, undefined, { numeric: true })
  );

  const filteredTables = sortedTables.filter(table => {
    if (selectedFloor === "All Floors") {
      return true;
    }
    return (table.attributes?.floor || 'N/A') === selectedFloor;
  });


  return (
    <div className="admin-container">
      <div className="admin-page-header">
        <h1 className="page-title">Table Management</h1>
        <div className="header-controls" style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ margin: 0, minWidth: '150px' }}>
            <label className="form-label" htmlFor="floor-filter" style={{ marginBottom: '4px' }}>Filter by Floor</label>
            <select
              id="floor-filter"
              className="form-input"
              value={selectedFloor}
              onChange={(e) => setSelectedFloor(e.target.value)}
            >
              {floorOptions.map(floor => (
                <option key={floor} value={floor}>{floor}</option>
              ))}
            </select>
          </div>

          {/* [NEW] Occupy All Button */}
          <button
            className="btn btn-secondary"
            onClick={handleOccupyAll}
            disabled={isOccupyingAll}
            style={{backgroundColor: 'var(--color-status-free-light)', color: 'var(--color-status-free)', borderColor: 'var(--color-status-free-light)', alignSelf: 'flex-end'}}
          >
            {isOccupyingAll ? "Occupying..." : "Occupy All Free"}
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleFreeAll}
            disabled={isFreeingAll}
            style={{backgroundColor: 'var(--color-status-occupied-light)', color: 'var(--color-status-occupied)', borderColor: 'var(--color-status-occupied-light)', alignSelf: 'flex-end'}}
          >
            {isFreeingAll ? "Freeing..." : "Free All Tables"}
          </button>
        </div>
      </div>

      <div className="table-grid-horizontal">
        {/* ... (rest of table grid mapping is unchanged) ... */}
        {tables.length > 0 && filteredTables.length === 0 && (
          <p>No tables found for floor "{selectedFloor}".</p>
        )}
        
        {tables.length === 0 && (
           <p>No tables found. Add one by clicking the button in the header.</p>
        )}

        {filteredTables.map(table => {
          const attrs = table.attributes || {};
          const capacity = attrs.capacity || table.capacity || 0;
          const tableName = attrs.name || table.id;
          
          const normalizedStatus = (table.status || '').toLowerCase().trim();
          
          const isPartial = normalizedStatus === 'partial';
          const isOccupied = normalizedStatus === 'occupied';
          const isFree = normalizedStatus === 'free';
          const isReserved = normalizedStatus === 'reserved' || normalizedStatus === 'reserved-ready' || normalizedStatus === 'oversize-reserved';
          
          const isSystemLocked = normalizedStatus === 'pending' || normalizedStatus === 'holding';

          const disableDelete = isPartial || isOccupied || isSystemLocked || isReserved;
          
          let timerInfo = null;
          let timerColorClass = '';
          if (isOccupied && table.lastOccupiedAt) {
            timerInfo = formatElapsedTime(currentTime, table.lastOccupiedAt.toDate());
            timerColorClass = getTimerColorClass(timerInfo.totalSeconds);
          }
          
          const parties = table.parties || [];
          
          let occupiedLabel = 'Guest';
          if (isOccupied) {
             if (table.occupiedBy) {
                 occupiedLabel = customerNames.get(table.occupiedBy) || 'Guest';
             } else {
                 occupiedLabel = 'Walk-In / Manual';
             }
          }

          return (
            <div key={table.id} className={`table-box ${table.status}`}>
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 className="card-title" style={{ margin: 0 }}>{tableName}</h3>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!disableDelete) {
                        initiateDeleteTable(table.id, tableName);
                      }
                    }}
                    disabled={disableDelete}
                    style={{
                      background: disableDelete ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 69, 58, 0.1)',
                      border: disableDelete ? '1px solid rgba(0, 0, 0, 0.1)' : '1px solid rgba(255, 69, 58, 0.3)',
                      color: disableDelete ? 'rgba(0, 0, 0, 0.3)' : 'var(--color-status-occupied)',
                      cursor: disableDelete ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      padding: '2px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '4px',
                      transition: 'all 0.2s ease',
                      width: '24px',
                      height: '24px',
                      boxSizing: 'border-box',
                      opacity: disableDelete ? 0.6 : 1
                    }}
                    onMouseOver={(e) => {
                      if (!disableDelete) {
                        e.currentTarget.style.background = 'rgba(255, 69, 58, 0.2)';
                        e.currentTarget.style.borderColor = 'var(--color-status-occupied)';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!disableDelete) {
                        e.currentTarget.style.background = 'rgba(255, 69, 58, 0.1)';
                        e.currentTarget.style.borderColor = 'rgba(255, 69, 58, 0.3)';
                      }
                    }}
                    title={disableDelete ? "Cannot delete table in this status" : "Delete Table"}
                  >
                    🗑️
                  </button>
                </div>
                <span className="card-status-tag">{table.status.toUpperCase()}</span>
              </div>
              
              <div className="card-attributes">
                <span className="attr-tag">Cap: {capacity}</span>
                <span className="attr-tag">{attrs.floor || 'N/A'}</span>
                <span className="attr-tag">{attrs.tableType || 'N/A'}</span>
                <span className="attr-tag">{attrs.roomType || 'N/A'}</span>
                <span className={`attr-tag ${attrs.isShareable ? 'share-yes' : 'share-no'}`}>
                  {attrs.isShareable ? 'Sharable' : 'Private'}
                </span>
              </div>

              <div className="card-content-area">
                {(isFree || isSystemLocked) && (
                   <p className="card-detail-placeholder">Table is {table.status}.</p>
                )}
                
                {isReserved && (
                   <p className="card-detail-placeholder" style={{fontWeight: 600}}>
                     {table.preReservationFor 
                       ? (normalizedStatus === 'reserved-ready' ? "Ready for Oversize" : "Pre-reserved (Waiting)") 
                       : (normalizedStatus === 'oversize-reserved' ? "Oversize Reserved" : "Reserved Manual")}
                   </p>
                )}

                {isOccupied && (
                  <div className="card-occupied-info">
                    <p className="card-detail" style={{ flexGrow: 0, marginBottom: '8px' }}>
                      Occupied by: <strong>{occupiedLabel}</strong>
                    </p>
                    {timerInfo && (
                      <p className={`card-detail card-timer ${timerColorClass}`}>
                        Occupied since: {timerInfo.text}
                      </p>
                    )}
                  </div>
                )}

                {isPartial && (
                  <div className="card-partial-info">
                    <p className="card-detail" style={{marginBottom: '8px'}}>
                      Remaining Capacity: <strong>{table.remainingCapacity || 0}</strong> / {capacity}
                    </p>
                    <ul className="parties-list">
                      {parties.map((party) => (
                        <li key={party.partyId} className="party-item">
                          <span className="party-details">
                            {party.name || 'Guest'} (Size: {party.partySize})
                            {party.isPending && <span style={{color: 'var(--color-status-waiting)', fontWeight: 'bold', marginLeft: '6px'}}>(Pending)</span>}
                          </span>
                          {!party.isPending && (
                              <button 
                                className="btn-free-party"
                                onClick={() => initiateFreeParty(table.id, tableName, party.partyId, party.name)}
                              >
                                Free
                              </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              
              <div className="card-actions">
                {isFree && !isSystemLocked && (
                  <>
                    <button
                      className="btn btn-secondary btn-full"
                      onClick={() => initiateStatusChange(table.id, tableName, 'occupied')}
                    >
                      Occupy
                    </button>
                    <button
                      className="btn btn-secondary btn-full btn-reserve"
                      onClick={() => initiateStatusChange(table.id, tableName, 'reserved')}
                    >
                      Reserve
                    </button>
                  </>
                )}
                
                {isReserved && (
                  <button
                    className="btn btn-secondary btn-full"
                    onClick={() => initiateStatusChange(table.id, tableName, 'free')}
                  >
                    {table.preReservationFor ? "Cancel Pre-Res" : "Un-reserve"}
                  </button>
                )}

                {isOccupied && (
                  <button
                    className="btn btn-secondary btn-full"
                    onClick={() => {
                      if (table.occupiedBy) {
                        initiateFreeParty(table.id, tableName, table.occupiedBy, occupiedLabel);
                      } else {
                        initiateStatusChange(table.id, tableName, 'free');
                      }
                    }}
                  >
                    Mark Free
                  </button>
                )}
                
              </div>
            </div>
          )
        })}
      </div>

      {isAddTableModalOpen &&
        <AddTableFormModal
          hotelId={hotelId}
          onClose={onCloseAddTableModal}
          operatorName={activeUser} // [MODIFIED] Pass name to modal
        />
      }

      <ConfirmationModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        isProcessing={confirmConfig.processing}
        onConfirm={confirmConfig.onConfirm}
        onCancel={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
      />

      <ConfirmationModal
        isOpen={deleteConfig.isOpen}
        title="Delete Table"
        message={`Are you sure you want to delete table "${deleteConfig.tableName}"? This action cannot be undone.`}
        isProcessing={deleteConfig.processing}
        onConfirm={handleDeleteTable}
        onCancel={() => setDeleteConfig(prev => ({ ...prev, isOpen: false }))}
        confirmText="Delete"
        confirmButtonStyle={{
          backgroundColor: 'var(--color-status-occupied)',
          color: 'white'
        }}
      />
      
      <ConfirmationModal
        isOpen={freePartyConfig.isOpen}
        title="Free Party"
        message={`Are you sure you want to free the party "${freePartyConfig.partyName}" from table "${freePartyConfig.tableName}"?`}
        isProcessing={freePartyConfig.processing}
        onConfirm={executeFreeParty}
        onCancel={() => setFreePartyConfig(prev => ({ ...prev, isOpen: false }))}
        confirmText="Free Party"
      />

    </div>
  );
}

export default TableDashboard;