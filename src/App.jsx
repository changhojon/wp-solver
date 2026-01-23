import { useState, useEffect } from 'react';
import { parseCoordinate, calculateMercator, formatDMM, solveIntermediate, ddToDmmFloat } from './utils/navUtils';

function App() {
  // Always start with 2 waypoints for WP Solver
  const [waypoints, setWaypoints] = useState([
    { id: 1, lat: '', lon: '', speed: '10', date: '', time: '' },
    { id: 2, lat: '', lon: '', speed: '10', date: '', time: '' },
  ]);

  // Solver Inputs
  const [solverLat, setSolverLat] = useState('');
  const [solverLon, setSolverLon] = useState('');

  const [calculations, setCalculations] = useState([]);

  // Calculate whenever waypoints change
  useEffect(() => {
    const getStartDate = () => {
      const wp1 = waypoints[0];
      if (!wp1.date || !wp1.time) return null;
      return new Date(`${wp1.date}T${wp1.time}`);
    };

    let currentDateTime = getStartDate();

    const newCalcs = waypoints.map((wp, index) => {
      const result = {
        course: null,
        dist: 0,
        toDist: 0,
        fmDist: 0,
        eta: null
      };

      if (index > 0) {
        const prevWp = waypoints[index - 1];
        const prevParsedLat = parseCoordinate(prevWp.lat);
        const prevParsedLon = parseCoordinate(prevWp.lon);
        const currParsedLat = parseCoordinate(wp.lat);
        const currParsedLon = parseCoordinate(wp.lon);

        if (prevParsedLat && prevParsedLon && currParsedLat && currParsedLon) {
          const navData = calculateMercator(
            prevParsedLat.decimalDegrees,
            prevParsedLon.decimalDegrees,
            currParsedLat.decimalDegrees,
            currParsedLon.decimalDegrees
          );

          result.course = navData.course;
          result.dist = navData.distance;
        }

        const speed = parseFloat(wp.speed);
        if (currentDateTime && speed > 0 && result.dist > 0) {
          const hours = result.dist / speed;
          currentDateTime = new Date(currentDateTime.getTime() + hours * 3600000);
          result.eta = new Date(currentDateTime);
        } else {
          currentDateTime = null;
        }
      } else {
        result.eta = currentDateTime;
      }
      return result;
    });

    let totalDist = 0;
    newCalcs.forEach(calc => {
      totalDist += calc.dist;
      calc.fmDist = totalDist;
    });
    newCalcs.forEach(calc => {
      calc.toDist = totalDist - calc.fmDist;
    });

    setCalculations(newCalcs);

  }, [waypoints]);

  const handleInputChange = (id, field, value) => {
    setWaypoints(waypoints.map(wp =>
      wp.id === id ? { ...wp, [field]: value } : wp
    ));
  };

  const addWaypoint = (index) => {
    const newId = Math.max(...waypoints.map(w => w.id), 0) + 1;
    const currentSpeed = waypoints[index] ? waypoints[index].speed : '10';
    const newWp = { id: newId, lat: '', lon: '', speed: currentSpeed, date: '', time: '' };
    const newWaypoints = [...waypoints];
    newWaypoints.splice(index + 1, 0, newWp);
    setWaypoints(newWaypoints);
  };

  const deleteWaypoint = (id) => {
    // Ensure always at least 2 waypoints? User said "Starts with 2".
    // Let's keep minimum 2 for Solver context
    if (waypoints.length <= 2) {
      alert("WP Solver requires at least 2 waypoints.");
      return;
    }
    setWaypoints(waypoints.filter(wp => wp.id !== id));
  };

  // Solver Handlers
  const handleSolveLon = () => {
    // Given Lat -> Find Lon
    const wp1 = parseCoordinate(waypoints[0].lat);
    const wp2 = parseCoordinate(waypoints[1].lat ? waypoints[1].lat : ''); // Use first 2 WPs
    // Wait, need full coord object
    const wp1Obj = { lat: parseCoordinate(waypoints[0].lat)?.decimalDegrees, lon: parseCoordinate(waypoints[0].lon)?.decimalDegrees };
    const wp2Obj = { lat: parseCoordinate(waypoints[1].lat)?.decimalDegrees, lon: parseCoordinate(waypoints[1].lon)?.decimalDegrees };

    if (wp1Obj.lat === undefined || wp1Obj.lon === undefined || wp2Obj.lat === undefined || wp2Obj.lon === undefined) {
      alert("Please define WP1 and WP2 first.");
      return;
    }

    // Solve
    const result = solveIntermediate(wp1Obj, wp2Obj, 'lat', solverLat);
    if (result) {
      // User expects DMM-like output (e.g. -67.5508)
      // Result.lon is DD (-67.9179). Convert to DMM float.
      const dmmLon = ddToDmmFloat(result.lon);
      setSolverLon(dmmLon ? dmmLon.toFixed(4) : '');
    } else {
      alert("Calculation failed (Point may not be on line or parallel sailing not supported for this input).");
    }
  };

  const handleSolveLat = () => {
    // Given Lon -> Find Lat
    const wp1Obj = { lat: parseCoordinate(waypoints[0].lat)?.decimalDegrees, lon: parseCoordinate(waypoints[0].lon)?.decimalDegrees };
    const wp2Obj = { lat: parseCoordinate(waypoints[1].lat)?.decimalDegrees, lon: parseCoordinate(waypoints[1].lon)?.decimalDegrees };

    if (wp1Obj.lat === undefined || wp1Obj.lon === undefined || wp2Obj.lat === undefined || wp2Obj.lon === undefined) {
      alert("Please define WP1 and WP2 first.");
      return;
    }

    const result = solveIntermediate(wp1Obj, wp2Obj, 'lon', solverLon);
    if (result) {
      // Convert result Lat to DMM float
      const dmmLat = ddToDmmFloat(result.lat);
      setSolverLat(dmmLat ? dmmLat.toFixed(4) : '');
    } else {
      alert("Calculation failed.");
    }
  };


  return (
    <div className="container">
      <header>
        <h1>WP Solver</h1>
        <p>Intermediate Point Calculator</p>
      </header>

      {/* Solver Panel */}
      <div className="solver-panel" style={{ background: '#f0f0f0', padding: '1rem', marginBottom: '1rem', borderRadius: '8px', display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <label style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Latitude (Input/Result)</label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={solverLat}
              onChange={(e) => setSolverLat(e.target.value)}
              placeholder="Enter Lat"
              style={{ padding: '0.5rem', width: '120px' }}
            />
            <button className="btn btn-add-inline" style={{ width: 'auto', padding: '0 1rem' }} onClick={handleSolveLon}>
              Solve Lon &rarr;
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <label style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>Longitude (Input/Result)</label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-add-inline" style={{ width: 'auto', padding: '0 1rem' }} onClick={handleSolveLat}>
              &larr; Solve Lat
            </button>
            <input
              type="text"
              value={solverLon}
              onChange={(e) => setSolverLon(e.target.value)}
              placeholder="Enter Lon"
              style={{ padding: '0.5rem', width: '120px' }}
            />
          </div>
        </div>
      </div>

      <div className="calc-panel">
        <table>
          <thead>
            <tr>
              <th className="col-action"></th>
              <th className="col-coord">Lat (DMM)</th>
              <th className="col-coord">Lon (DMM)</th>
              <th className="col-result">Course (°)</th>
              <th className="col-result">Dist (NM)</th>
              <th className="col-result">Fm.Dist</th>
              <th className="col-result">To.Dist</th>
              <th className="col-speed">Spd (kts)</th>
              <th className="col-time">Date (ETD/ETA)</th>
              <th className="col-time">Time</th>
            </tr>
          </thead>
          <tbody>
            {waypoints.map((wp, index) => {
              const calc = calculations[index] || {};
              const latDisplay = parseCoordinate(wp.lat);
              const lonDisplay = parseCoordinate(wp.lon);
              const etaDateStr = calc.eta ? `${calc.eta.getFullYear()}-${(calc.eta.getMonth() + 1).toString().padStart(2, '0')}-${calc.eta.getDate().toString().padStart(2, '0')}` : '';
              const etaTimeStr = calc.eta ? `${calc.eta.getHours().toString().padStart(2, '0')}:${calc.eta.getMinutes().toString().padStart(2, '0')}` : '';

              return (
                <tr key={wp.id}>
                  <td>
                    <div style={{ display: 'flex', gap: '0.25rem' }}>
                      {index > 0 && (
                        <button className="btn btn-delete" onClick={() => deleteWaypoint(wp.id)} title="Delete Waypoint">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                          </svg>
                        </button>
                      )}

                      <button className="btn btn-add-inline" onClick={() => addWaypoint(index)} title="Insert Waypoint Below">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="12" y1="8" x2="12" y2="16"></line>
                          <line x1="8" y1="12" x2="16" y2="12"></line>
                        </svg>
                      </button>
                    </div>
                  </td>
                  <td>
                    <input
                      type="text"
                      value={wp.lat}
                      onChange={(e) => handleInputChange(wp.id, 'lat', e.target.value)}
                      placeholder="35.06"
                    />
                    {latDisplay && <div className="result-text" style={{ fontSize: '0.75rem', color: '#666' }}>{formatDMM(latDisplay.decimalDegrees, true)}</div>}
                  </td>
                  <td>
                    <input
                      type="text"
                      value={wp.lon}
                      onChange={(e) => handleInputChange(wp.id, 'lon', e.target.value)}
                      placeholder="129.03"
                    />
                    {lonDisplay && <div className="result-text" style={{ fontSize: '0.75rem', color: '#666' }}>{formatDMM(lonDisplay.decimalDegrees, false)}</div>}
                  </td>
                  <td className="col-result">{calc.course?.toFixed(1) + '°' || '-'}</td>
                  <td className="col-result">{calc.dist !== undefined ? calc.dist.toFixed(1) : '-'}</td>
                  <td className="col-result">{calc.fmDist?.toFixed(1)}</td>
                  <td className="col-result">{calc.toDist?.toFixed(1)}</td>
                  <td>
                    {index > 0 ? <input type="text" value={wp.speed} onChange={(e) => handleInputChange(wp.id, 'speed', e.target.value)} /> : '-'}
                  </td>
                  <td>
                    {index === 0 ? <input type="date" value={wp.date} onChange={(e) => handleInputChange(wp.id, 'date', e.target.value)} /> : etaDateStr}
                  </td>
                  <td>
                    {index === 0 ? <input type="time" value={wp.time} onChange={(e) => handleInputChange(wp.id, 'time', e.target.value)} /> : etaTimeStr}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <footer style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.8rem', color: '#888', borderTop: '1px solid #eee', paddingTop: '1rem' }}>
        <p>Created by changhojon</p>
        <p>
          Email: <a href="mailto:changhojon@gmail.com" style={{ color: '#666', textDecoration: 'none' }}>changhojon@gmail.com</a> |
          Website: <a href="https://changhojon.github.io" target="_blank" rel="noreferrer" style={{ color: '#666', textDecoration: 'none' }}>changhojon.github.io</a> <br />
          <a href="https://amzn.to/4qEvXOC" target="_blank" rel="noreferrer" style={{ color: '#666', textDecoration: 'none', marginTop: '0.5rem', display: 'inline-block' }}>[Ad] Amazon Books: Seamanship Secrets</a> <br />
          <a href="https://facebook.com/changho.jon" target="_blank" rel="noreferrer" style={{ color: '#666', textDecoration: 'none', marginTop: '0.2rem', display: 'inline-block' }}>Facebook Profile</a>
        </p>
      </footer>
    </div>
  );
}

export default App;
