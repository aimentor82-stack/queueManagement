// src/components/AnalyticsPage.jsx
import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase'; // Adjust path if needed

// 1. Import Chart.js components
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

// 2. Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

// 3. Get our new cloud function
const getAnalyticsSummary = httpsCallable(functions, 'getAnalyticsSummary');

// 4. A component for the "Stat Cards"
const StatCard = ({ title, value, unit }) => {
  return (
    <div className="stat-card">
      <h3 className="stat-card-title">{title}</h3>
      <p className="stat-card-value">
        {value}
        {unit && <span className="stat-card-unit">{unit}</span>}
      </p>
    </div>
  );
};

// 5. The Main Analytics Page Component
const AnalyticsPage = ({ hotelId }) => {
  const [timeRange, setTimeRange] = useState('weekly');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!hotelId) return;
      setLoading(true);
      setError(null);
      try {
        const result = await getAnalyticsSummary({ hotelId, timeRange });
        setAnalyticsData(result.data);
      } catch (err) {
        console.error("Error fetching analytics:", err);
        setError("Could not load analytics data.");
      }
      setLoading(false);
    };
    fetchData();
  }, [hotelId, timeRange]);

  // 6. Chart data and options
  const chartLabels = [
    '12AM', '1AM', '2AM', '3AM', '4AM', '5AM', '6AM', '7AM', '8AM', '9AM', '10AM', '11AM',
    '12PM', '1PM', '2PM', '3PM', '4PM', '5PM', '6PM', '7PM', '8PM', '9PM', '10PM', '11PM'
  ];

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Customers Joined',
        data: analyticsData?.hourlyJoinCounts || [],
        backgroundColor: 'rgba(0, 87, 255, 0.6)',
        borderColor: 'rgba(0, 87, 255, 1)',
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: true,
        text: 'Hourly Customer Join Rate',
        font: { size: 18, family: 'Inter' },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Number of Customers'
        }
      },
      x: {
        title: {
          display: true,
          text: 'Time of Day'
        }
      }
    }
  };
  
  const formatPeakHour = (hour) => {
    if (hour === -1) return "N/A";
    if (hour === 0) return "12 AM (Midnight)";
    if (hour === 12) return "12 PM (Noon)";
    if (hour < 12) return `${hour} AM`;
    return `${hour - 12} PM`;
  };

  // 7. Render logic
  if (loading) {
    return (
      <div className="admin-container loading-view">
        <div className="spinner"></div>
        <p>Loading analytics...</p>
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

  return (
    <div className="admin-container">
      <div className="admin-page-header">
        <h1 className="page-title">Analytics</h1>
        <div className="time-range-selector">
          <button
            className={`btn ${timeRange === 'daily' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTimeRange('daily')}
          >
            Today
          </button>
          <button
            className={`btn ${timeRange === 'weekly' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTimeRange('weekly')}
          >
            Last 7 Days
          </button>
          <button
            className={`btn ${timeRange === 'monthly' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTimeRange('monthly')}
          >
            Last 30 Days
          </button>
        </div>
      </div>
      
      {/* Stat Cards Grid */}
      <div className="stats-grid">
        <StatCard 
          title="Avg. Wait Time" 
          value={analyticsData.avgWaitTimeMinutes} 
          unit="min" 
        />
        <StatCard 
          title="Walk-Away Rate" 
          value={(analyticsData.walkAwayRate * 100).toFixed(1)} 
          unit="%" 
        />
        <StatCard 
          title="Peak Hour" 
          value={formatPeakHour(analyticsData.peakHour)}
        />
        <StatCard 
          title="Total Customers" 
          value={analyticsData.totalCustomers}
        />
      </div>

      {/* Bar Chart */}
      <div className="chart-container">
        <Bar options={chartOptions} data={chartData} />
      </div>
    </div>
  );
};

export default AnalyticsPage;