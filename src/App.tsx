import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import AgronetLogin from './pages/AgronetLogin';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Fields from './pages/Fields';
import Sensors from './pages/Sensors';
import ScanSensor from './pages/ScanSensor';
import ImportSensors from './pages/ImportSensors';
import Alarms from './pages/Alarms';
import AlarmRules from './pages/AlarmRules';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import TestScenarios from './pages/TestScenarios';
import SensorList from './pages/SensorList';
import TemperatureMeasurements from './pages/TemperatureMeasurements';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/agronet-login" element={<AgronetLogin />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fields"
            element={
              <ProtectedRoute>
                <Fields />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sensors"
            element={
              <ProtectedRoute>
                <Sensors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scan"
            element={
              <ProtectedRoute>
                <ScanSensor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/import"
            element={
              <ProtectedRoute>
                <ImportSensors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alarms"
            element={
              <ProtectedRoute>
                <Alarms />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alarm-rules"
            element={
              <ProtectedRoute>
                <AlarmRules />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/test-scenarios"
            element={
              <ProtectedRoute>
                <TestScenarios />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sensor-list"
            element={
              <ProtectedRoute>
                <SensorList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/temperature-measurements"
            element={
              <ProtectedRoute>
                <TemperatureMeasurements />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
