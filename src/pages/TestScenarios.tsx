import { useState } from 'react';
import Layout from '../components/Layout';
import { Play, ArrowLeft, CheckCircle, XCircle, AlertCircle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TestResult {
  device: string;
  status: string;
  details?: any;
  reason?: string;
}

interface TestReport {
  scenario: string;
  description: string;
  parsed: number;
  persisted: number;
  failed: number;
  skipped: number;
  results: TestResult[];
}

export default function TestScenarios() {
  const navigate = useNavigate();
  const [testResult, setTestResult] = useState<TestReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTemperatureTest = async () => {
    setLoading(true);
    setError(null);
    setTestResult(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/temperature-import-test`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const json = await response.json();
      setTestResult(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    if (status.includes('✅') || status.includes('Inserted')) {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    } else if (status.includes('❌') || status.includes('Failed')) {
      return <XCircle className="w-5 h-5 text-red-600" />;
    } else if (status.includes('⚠️') || status.includes('Skipped')) {
      return <AlertCircle className="w-5 h-5 text-yellow-600" />;
    }
    return <Clock className="w-5 h-5 text-gray-400" />;
  };

  const getStatusColor = (status: string) => {
    if (status.includes('✅') || status.includes('Inserted')) {
      return 'bg-green-50 border-green-200';
    } else if (status.includes('❌') || status.includes('Failed')) {
      return 'bg-red-50 border-red-200';
    } else if (status.includes('⚠️') || status.includes('Skipped')) {
      return 'bg-yellow-50 border-yellow-200';
    }
    return 'bg-gray-50 border-gray-200';
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex items-center gap-4">
          <button
            onClick={() => navigate('/profile')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Test Scenarios</h1>
            <p className="text-sm text-gray-600 mt-1">
              Run backend import logic tests and view results
            </p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">
                Temperature Import Logic Test
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Verifies JSON parsing and persistence of TTN temperature/humidity sensor data.
                Tests sensor lookup, data transformation, and database insertion.
              </p>
              <div className="text-xs text-gray-500 space-y-1">
                <p><strong>Test Data:</strong> 2 simulated TTN uplink messages</p>
                <p><strong>Validates:</strong> Sensor resolution, payload parsing, duplicate detection</p>
                <p><strong>Target Table:</strong> sensor_measurements_temp_hum</p>
              </div>
            </div>
            <button
              onClick={runTemperatureTest}
              disabled={loading}
              className="ml-4 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-4 h-4" />
              {loading ? 'Running...' : 'Run Test'}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900 mb-1">Test Failed</h3>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {testResult && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Test Summary</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-900">{testResult.parsed}</div>
                  <div className="text-sm text-blue-700 mt-1">Parsed</div>
                </div>
                <div className="bg-green-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-green-900">{testResult.persisted}</div>
                  <div className="text-sm text-green-700 mt-1">Persisted</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-yellow-900">{testResult.skipped}</div>
                  <div className="text-sm text-yellow-700 mt-1">Skipped</div>
                </div>
                <div className="bg-red-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-red-900">{testResult.failed}</div>
                  <div className="text-sm text-red-700 mt-1">Failed</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Detailed Results</h3>
              <div className="space-y-3">
                {testResult.results.map((result, index) => (
                  <div
                    key={index}
                    className={`border rounded-lg p-4 ${getStatusColor(result.status)}`}
                  >
                    <div className="flex items-start gap-3">
                      {getStatusIcon(result.status)}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-mono text-sm font-semibold text-gray-900">
                            {result.device}
                          </h4>
                          <span className="text-xs font-medium text-gray-700">
                            {result.status}
                          </span>
                        </div>

                        {result.reason && (
                          <div className="text-sm text-red-700 bg-red-100 rounded px-2 py-1 mb-2">
                            <strong>Error:</strong> {result.reason}
                          </div>
                        )}

                        {result.details && (
                          <div className="text-xs space-y-1 text-gray-700">
                            {result.details.timestamp && (
                              <div><strong>Timestamp:</strong> {result.details.timestamp}</div>
                            )}
                            {result.details.temperature_1 !== undefined && (
                              <div><strong>Temperature 1:</strong> {result.details.temperature_1}°C</div>
                            )}
                            {result.details.temperature_2 !== undefined && (
                              <div><strong>Temperature 2:</strong> {result.details.temperature_2}°C</div>
                            )}
                            {result.details.humidity !== undefined && (
                              <div><strong>Humidity:</strong> {result.details.humidity}%</div>
                            )}
                            {result.details.battery_voltage !== undefined && (
                              <div><strong>Battery:</strong> {result.details.battery_voltage}V</div>
                            )}
                            {result.details.wetness_status && (
                              <div><strong>Wetness:</strong> {result.details.wetness_status}</div>
                            )}
                            {result.details.reason && (
                              <div><strong>Reason:</strong> {result.details.reason}</div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <details>
                <summary className="cursor-pointer font-semibold text-gray-900 hover:text-gray-700">
                  View Raw JSON Output
                </summary>
                <pre className="mt-3 text-xs overflow-auto bg-white p-3 rounded border border-gray-200">
                  {JSON.stringify(testResult, null, 2)}
                </pre>
              </details>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
