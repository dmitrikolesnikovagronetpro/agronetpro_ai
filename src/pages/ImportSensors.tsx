import { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import { Download, CheckCircle, XCircle, Loader, Database, Bug, TestTube, Activity, Clock, ChevronDown, ChevronUp, FileText, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ImportProgress {
  importedInCurrentSession: number;
  sensorsSkipped: number;
  sensorsFailed: number;
  importDetails: any[];
  totalInDatabase: number;
  status: string;
  currentPage: number;
  errorMessage: string | null;
  lastUrlCalled?: string | null;
  lastPayloadSent?: any;
  authorizationHeaderMasked?: string | null;
  lastResponseStatus?: number | null;
  lastResponseBody?: any;
  debugTimestamp?: string | null;
}

interface RequestLog {
  application: string;
  url: string;
  method: string;
  query_params: {
    limit: number;
    after: string;
    field_mask: string;
  };
  timestamp: string;
  status: number;
  status_text: string;
  measurements_received: number;
  error?: string;
}

interface MeasurementProgress {
  status: string;
  totalParsed: number;
  totalPersisted: number;
  skippedDuplicates: number;
  matchedSensors: number;
  unmatchedSensors: number;
  applicationsProcessed: Array<{
    name: string;
    parsed?: number;
    persisted?: number;
    skipped?: number;
    matched?: number;
    unmatched?: number;
    error?: string;
  }>;
  lastTimestampByApp: Record<string, string>;
  totalInDatabase: number | {
    temp_hum: number;
    soil: number;
    count: number;
    total: number;
  };
  errorMessage: string | null;
  fromTimestamp: string | null;
  toTimestamp: string | null;
  requestLogs: RequestLog[];
  requestUrls: string | null;
  requestStatuses: string | null;
  authHeaders: string | null;
  requestTimestamps: string | null;
}

interface SensorType {
  id: number;
  name: string;
}

export default function ImportSensors() {
  const [importing, setImporting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const pollingInterval = useRef<number | null>(null);

  const [page, setPage] = useState(1);
  const [numberOnPage, setNumberOnPage] = useState(50);
  const [sensorType, setSensorType] = useState('ALL');
  const [sensorTypes, setSensorTypes] = useState<SensorType[]>([]);

  const [importingMeasurements, setImportingMeasurements] = useState(false);
  const [measurementProgress, setMeasurementProgress] = useState<MeasurementProgress | null>(null);
  const [measurementError, setMeasurementError] = useState('');
  const [measurementSuccess, setMeasurementSuccess] = useState('');
  const [showRequestLogs, setShowRequestLogs] = useState(false);
  const measurementPollingInterval = useRef<number | null>(null);

  const [provisioningUsers, setProvisioningUsers] = useState(false);
  const [provisionResult, setProvisionResult] = useState<any>(null);

  const [loadingTempMeasurements, setLoadingTempMeasurements] = useState(false);
  const [tempMeasurementResult, setTempMeasurementResult] = useState<any>(null);

  useEffect(() => {
    loadSensorTypes();

    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }
      if (measurementPollingInterval.current) {
        clearInterval(measurementPollingInterval.current);
      }
    };
  }, []);

  async function loadSensorTypes() {
    try {
      const { data, error } = await supabase
        .from('sensor_types')
        .select('id, name')
        .order('name');

      if (error) throw error;
      setSensorTypes(data || []);
    } catch (error) {
      console.error('Error loading sensor types:', error);
    }
  }

  const fetchProgress = async () => {
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agronet-import/progress`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, { headers });

      if (!response.ok) {
        throw new Error('Failed to fetch progress');
      }

      const data = await response.json();
      setProgress(data);

      if (data.status === 'completed') {
        setImporting(false);
        setSuccess(`Import completed! ${data.importedInCurrentSession} sensors imported.`);
        if (pollingInterval.current) {
          clearInterval(pollingInterval.current);
          pollingInterval.current = null;
        }
      } else if (data.status === 'failed') {
        setImporting(false);
        setError(`Import failed: ${data.errorMessage || 'Unknown error'}`);
        if (pollingInterval.current) {
          clearInterval(pollingInterval.current);
          pollingInterval.current = null;
        }
      }
    } catch (err: any) {
      console.error('Error fetching progress:', err);
    }
  };

  const startImport = async () => {
    setError('');
    setSuccess('');
    setImporting(true);
    setProgress(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agronet-import`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          startPage: page,
          endPage: page,
          numberOnPage,
          sensorType: sensorType === 'ALL' ? '' : sensorType,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start import');
      }

      const data = await response.json();
      console.log('Import started:', data);

      await fetchProgress();

      pollingInterval.current = window.setInterval(() => {
        fetchProgress();
      }, 15000);
    } catch (err: any) {
      setError('Failed to start import: ' + err.message);
      setImporting(false);
    }
  };

  const stopPolling = () => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
      pollingInterval.current = null;
    }
    setImporting(false);
  };

  const testConnection = async () => {
    setError('');
    setSuccess('');
    setTesting(true);
    setProgress(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agronet-import/test`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(`Connection test successful! Found ${data.sensorsFound} sensors on first page.`);
      } else {
        setError(`Connection test failed: ${data.error}`);
      }

      await fetchProgress();
    } catch (err: any) {
      setError('Failed to test connection: ' + err.message);
    } finally {
      setTesting(false);
    }
  };

  const fetchMeasurementProgress = async () => {
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tti-measurements-import/progress`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, { headers });

      if (!response.ok) {
        throw new Error('Failed to fetch measurement progress');
      }

      const data = await response.json();
      setMeasurementProgress(data);

      if (data.status === 'completed') {
        setImportingMeasurements(false);
        setMeasurementSuccess(`Import completed! ${data.totalPersisted} measurements imported.`);
        if (measurementPollingInterval.current) {
          clearInterval(measurementPollingInterval.current);
          measurementPollingInterval.current = null;
        }
      } else if (data.status === 'failed') {
        setImportingMeasurements(false);
        setMeasurementError(`Import failed: ${data.errorMessage || 'Unknown error'}`);
        if (measurementPollingInterval.current) {
          clearInterval(measurementPollingInterval.current);
          measurementPollingInterval.current = null;
        }
      }
    } catch (err: any) {
      console.error('Error fetching measurement progress:', err);
    }
  };

  const startMeasurementImport = async (application?: string) => {
    setMeasurementError('');
    setMeasurementSuccess('');
    setImportingMeasurements(true);
    setMeasurementProgress(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tti-measurements-import/start`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const body = application ? JSON.stringify({ application }) : JSON.stringify({});

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body,
      });

      if (!response.ok) {
        throw new Error('Failed to start measurement import');
      }

      const data = await response.json();
      console.log('Measurement import started:', data);

      await fetchMeasurementProgress();

      measurementPollingInterval.current = window.setInterval(() => {
        fetchMeasurementProgress();
      }, 15000);
    } catch (err: any) {
      setMeasurementError('Failed to start measurement import: ' + err.message);
      setImportingMeasurements(false);
    }
  };

  const stopMeasurementPolling = () => {
    if (measurementPollingInterval.current) {
      clearInterval(measurementPollingInterval.current);
      measurementPollingInterval.current = null;
    }
    setImportingMeasurements(false);
  };

  const provisionAuthAccounts = async () => {
    setProvisioningUsers(true);
    setProvisionResult(null);
    setError('');
    setSuccess('');

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/provision-agronet-users`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
      });

      const data = await response.json();

      if (data.success) {
        setProvisionResult(data.results);
        setSuccess(data.message);
      } else {
        setError(`Failed to provision users: ${data.error}`);
      }
    } catch (err: any) {
      setError('Failed to provision auth accounts: ' + err.message);
    } finally {
      setProvisioningUsers(false);
    }
  };

  const loadTemperatureMeasurements = async () => {
    setLoadingTempMeasurements(true);
    setTempMeasurementResult(null);
    setError('');
    setSuccess('');

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/load-temp-humidity-measurements?appName=temp-humidity-sensors`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to load measurements');
      }

      setTempMeasurementResult(data);
      setSuccess(`Loaded ${data.inserted} / ${data.fetched} temperature measurements`);
    } catch (err: any) {
      setError('Failed to load temperature measurements: ' + err.message);
    } finally {
      setLoadingTempMeasurements(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 space-y-4 pb-20">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Import Sensors</h1>
          <p className="text-gray-600">Import sensors from Agronet Pro API</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start">
            <XCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-start">
            <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-blue-100 p-4 rounded-full">
              <Download className="w-12 h-12 text-blue-600" />
            </div>
          </div>

          <div className="text-center space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg">Agronet Pro Integration</h3>
            <p className="text-gray-600">
              Configure and import sensors from Agronet Pro API with custom pagination settings.
            </p>
          </div>

          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-gray-900 text-sm">Import Configuration</h4>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Starting Page
                </label>
                <input
                  type="number"
                  min="1"
                  value={page}
                  onChange={(e) => setPage(Math.max(1, parseInt(e.target.value) || 1))}
                  disabled={importing}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Per Page
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={numberOnPage}
                  onChange={(e) => setNumberOnPage(Math.max(1, Math.min(100, parseInt(e.target.value) || 50)))}
                  disabled={importing}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Sensor Type
                </label>
                <select
                  value={sensorType}
                  onChange={(e) => setSensorType(e.target.value)}
                  disabled={importing}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="ALL">All Types</option>
                  {sensorTypes.map((type) => (
                    <option key={type.id} value={type.name}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs text-gray-600 space-y-1">
              <p>• Import will start from page {page}</p>
              <p>• Fetching {numberOnPage} sensors per page</p>
              <p>• Filtering by: {sensorType === 'ALL' ? 'All sensor types' : sensorType.replace('_', ' ')}</p>
            </div>
          </div>

          <div className="space-y-2">
            {!importing ? (
              <>
                <button
                  onClick={startImport}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
                >
                  <Download className="w-6 h-6 mr-2" />
                  Start Importing
                </button>
                <button
                  onClick={testConnection}
                  disabled={testing}
                  className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  <TestTube className="w-5 h-5 mr-2" />
                  {testing ? 'Testing Connection...' : 'Test API Connection'}
                </button>
              </>
            ) : (
              <button
                onClick={stopPolling}
                className="w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
              >
                <XCircle className="w-6 h-6 mr-2" />
                Stop Polling
              </button>
            )}
          </div>
        </div>

        {progress && (
          <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Import Progress</h3>
              {progress.status === 'in_progress' && (
                <Loader className="w-5 h-5 text-blue-600 animate-spin" />
              )}
              {progress.status === 'completed' && (
                <CheckCircle className="w-5 h-5 text-green-600" />
              )}
              {progress.status === 'failed' && (
                <XCircle className="w-5 h-5 text-red-600" />
              )}
            </div>

            <div className="space-y-3">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600">Status</span>
                  <span className={`text-sm font-medium ${
                    progress.status === 'completed' ? 'text-green-600' :
                    progress.status === 'failed' ? 'text-red-600' :
                    'text-blue-600'
                  }`}>
                    {progress.status === 'in_progress' ? 'Importing...' : progress.status}
                  </span>
                </div>
                {progress.status === 'in_progress' && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Current Page</span>
                    <span className="text-sm font-medium text-gray-900">{progress.currentPage}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      <span className="text-sm font-medium text-green-900">Inserted</span>
                    </div>
                    <span className="text-2xl font-bold text-green-600">
                      {progress.importedInCurrentSession}
                    </span>
                  </div>
                  <p className="text-xs text-green-700">New sensors</p>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <Activity className="w-5 h-5 text-gray-600 mr-2" />
                      <span className="text-sm font-medium text-gray-900">Skipped</span>
                    </div>
                    <span className="text-2xl font-bold text-gray-600">
                      {progress.sensorsSkipped || 0}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700">Already exist</p>
                </div>
              </div>

              {(progress.sensorsFailed || 0) > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <XCircle className="w-5 h-5 text-red-600 mr-2" />
                      <span className="text-sm font-medium text-red-900">Failed</span>
                    </div>
                    <span className="text-2xl font-bold text-red-600">
                      {progress.sensorsFailed}
                    </span>
                  </div>
                  <p className="text-xs text-red-700">Failed to insert</p>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Database className="w-5 h-5 text-blue-600 mr-2" />
                    <span className="text-sm font-medium text-blue-900">Total in Database</span>
                  </div>
                  <span className="text-2xl font-bold text-blue-600">
                    {progress.totalInDatabase}
                  </span>
                </div>
                <p className="text-xs text-blue-700">All sensors</p>
              </div>

              {progress.importDetails && progress.importDetails.length > 0 && (
                <details className="bg-white border border-gray-200 rounded-lg">
                  <summary className="px-4 py-3 cursor-pointer hover:bg-gray-50 font-medium text-gray-900 flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Detailed Import Log ({progress.importDetails.length} sensors)
                  </summary>
                  <div className="border-t border-gray-200 px-4 py-3 max-h-96 overflow-y-auto space-y-2">
                    {progress.importDetails.map((detail, idx) => (
                      <div
                        key={idx}
                        className={`text-sm p-2 rounded ${
                          detail.action === 'inserted'
                            ? 'bg-green-50 border border-green-200'
                            : detail.action === 'skipped'
                            ? 'bg-gray-50 border border-gray-200'
                            : 'bg-red-50 border border-red-200'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono font-medium">{detail.lora_identifier}</span>
                          <span className={`text-xs px-2 py-1 rounded ${
                            detail.action === 'inserted'
                              ? 'bg-green-100 text-green-800'
                              : detail.action === 'skipped'
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {detail.action}
                          </span>
                        </div>
                        <div className="text-xs text-gray-600">{detail.name}</div>
                        <div className="text-xs text-gray-500 mt-1">{detail.reason}</div>
                        {detail.error_code && (
                          <div className="text-xs text-red-600 mt-1">Code: {detail.error_code}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>

            {(progress.status === 'failed' || progress.status === 'test_failed') && (
              <div className="border-t border-gray-200 pt-4">
                <button
                  onClick={() => setShowDebug(!showDebug)}
                  className="flex items-center text-sm font-medium text-gray-700 hover:text-gray-900 mb-3"
                >
                  <Bug className="w-4 h-4 mr-2" />
                  {showDebug ? 'Hide Debug Info' : 'Show Debug Info'}
                </button>

                {showDebug && (
                  <div className="bg-gray-900 text-gray-100 rounded-lg p-4 text-xs font-mono overflow-x-auto space-y-3">
                    {progress.lastUrlCalled && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">URL Called:</div>
                        <div>{progress.lastUrlCalled}</div>
                      </div>
                    )}

                    {progress.authorizationHeaderMasked && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">Authorization Header:</div>
                        <div>{progress.authorizationHeaderMasked}</div>
                      </div>
                    )}

                    {progress.lastPayloadSent && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">Request Payload:</div>
                        <pre className="whitespace-pre-wrap">{JSON.stringify(progress.lastPayloadSent, null, 2)}</pre>
                      </div>
                    )}

                    {progress.lastResponseStatus !== null && progress.lastResponseStatus !== undefined && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">Response Status:</div>
                        <div className="text-red-400">{progress.lastResponseStatus}</div>
                      </div>
                    )}

                    {progress.lastResponseBody && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">Response Body:</div>
                        <pre className="whitespace-pre-wrap">{JSON.stringify(progress.lastResponseBody, null, 2)}</pre>
                      </div>
                    )}

                    {progress.debugTimestamp && (
                      <div>
                        <div className="text-yellow-400 font-semibold mb-1">Timestamp:</div>
                        <div>{new Date(progress.debugTimestamp).toLocaleString()}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-green-100 p-4 rounded-full">
              <UserPlus className="w-12 h-12 text-green-600" />
            </div>
          </div>

          <div className="text-center space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg">Enable User Login</h3>
            <p className="text-gray-600">
              Create Supabase Auth accounts for imported AgroNet users. This allows them to log in using their email as password.
            </p>
          </div>

          <button
            onClick={provisionAuthAccounts}
            disabled={provisioningUsers}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {provisioningUsers ? (
              <>
                <Loader className="w-6 h-6 mr-2 animate-spin" />
                Provisioning Auth Accounts...
              </>
            ) : (
              <>
                <UserPlus className="w-6 h-6 mr-2" />
                Provision Auth Accounts
              </>
            )}
          </button>

          {provisionResult && (
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div className="text-sm font-medium text-gray-900">Results:</div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div className="bg-green-50 border border-green-200 rounded p-2 text-center">
                  <div className="text-green-700 font-semibold">{provisionResult.created}</div>
                  <div className="text-green-600 text-xs">Created</div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded p-2 text-center">
                  <div className="text-blue-700 font-semibold">{provisionResult.already_exists}</div>
                  <div className="text-blue-600 text-xs">Already Exists</div>
                </div>
                <div className="bg-red-50 border border-red-200 rounded p-2 text-center">
                  <div className="text-red-700 font-semibold">{provisionResult.errors.length}</div>
                  <div className="text-red-600 text-xs">Errors</div>
                </div>
              </div>
              {provisionResult.errors.length > 0 && (
                <details className="mt-2">
                  <summary className="text-xs text-gray-600 cursor-pointer hover:text-gray-900">
                    View errors ({provisionResult.errors.length})
                  </summary>
                  <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                    {provisionResult.errors.map((err: any, idx: number) => (
                      <div key={idx} className="text-xs bg-red-50 p-2 rounded">
                        <div className="font-medium text-red-900">{err.email}</div>
                        <div className="text-red-700">{err.error}</div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-2">How It Works</h3>
          <ul className="text-sm text-gray-700 space-y-2">
            <li>• Fetches sensors from Agronet Pro API in pages</li>
            <li>• Imports sensor types and user information</li>
            <li>• Automatically creates Supabase Auth accounts for new users</li>
            <li>• Skips duplicate sensors (by LoRa identifier)</li>
            <li>• Progress updates every 15 seconds automatically</li>
            <li>• Import runs in background until completed</li>
            <li>• Users can login with email as username and email as password</li>
          </ul>
        </div>

        <div className="border-t-4 border-gray-200 my-6"></div>

        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Load Sensor Measurements</h2>
          <p className="text-gray-600">Import measurement data from TTI (The Things Industries) server</p>
        </div>

        {measurementError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start">
            <XCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
            <span>{measurementError}</span>
          </div>
        )}

        {measurementSuccess && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-start">
            <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
            <span>{measurementSuccess}</span>
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-green-100 p-4 rounded-full">
              <Activity className="w-12 h-12 text-green-600" />
            </div>
          </div>

          <div className="text-center space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg">TTI Measurements Import</h3>
            <p className="text-gray-600">
              This will import measurements from TTI applications for the last 3 hours. Only measurements for existing sensors will be saved.
            </p>
          </div>

          {!importingMeasurements ? (
            <div className="space-y-2">
              <button
                onClick={() => startMeasurementImport()}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
              >
                <Activity className="w-6 h-6 mr-2" />
                Load Measurements (All Applications)
              </button>
              <button
                onClick={() => startMeasurementImport('generalnodesv3')}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
              >
                <Download className="w-6 h-6 mr-2" />
                Import from General Nodes App
              </button>
              <button
                onClick={loadTemperatureMeasurements}
                disabled={loadingTempMeasurements}
                className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-gray-400 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
              >
                {loadingTempMeasurements ? (
                  <>
                    <Loader className="w-6 h-6 mr-2 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    <Activity className="w-6 h-6 mr-2" />
                    Load Temperature Measurements
                  </>
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={stopMeasurementPolling}
              className="w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
            >
              <XCircle className="w-6 h-6 mr-2" />
              Stop Polling
            </button>
          )}
        </div>

        {measurementProgress && (
          <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Measurement Import Progress</h3>
              {measurementProgress.status === 'in_progress' && (
                <Loader className="w-5 h-5 text-green-600 animate-spin" />
              )}
              {measurementProgress.status === 'completed' && (
                <CheckCircle className="w-5 h-5 text-green-600" />
              )}
              {measurementProgress.status === 'failed' && (
                <XCircle className="w-5 h-5 text-red-600" />
              )}
            </div>

            <div className="space-y-3">
              {(measurementProgress.fromTimestamp || measurementProgress.toTimestamp) && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center mb-2">
                    <Clock className="w-5 h-5 text-blue-600 mr-2" />
                    <h4 className="font-semibold text-blue-900">Time Range</h4>
                  </div>
                  <div className="text-sm space-y-1">
                    {measurementProgress.fromTimestamp && (
                      <div className="flex justify-between">
                        <span className="text-blue-700">From:</span>
                        <span className="text-blue-900 font-medium">{new Date(measurementProgress.fromTimestamp).toLocaleString()}</span>
                      </div>
                    )}
                    {measurementProgress.toTimestamp && (
                      <div className="flex justify-between">
                        <span className="text-blue-700">To:</span>
                        <span className="text-blue-900 font-medium">{new Date(measurementProgress.toTimestamp).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-sm text-blue-700 mb-1">API Responses</div>
                  <div className="text-2xl font-bold text-blue-600">{measurementProgress.totalParsed}</div>
                  <div className="text-xs text-blue-600 mt-1">Messages parsed from TTI</div>
                </div>
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="text-sm text-green-700 mb-1">Persisted</div>
                  <div className="text-2xl font-bold text-green-600">{measurementProgress.totalPersisted}</div>
                  <div className="text-xs text-green-600 mt-1">Saved to database</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                  <div className="text-xs text-purple-700 mb-1">Matched</div>
                  <div className="text-xl font-bold text-purple-600">{measurementProgress.matchedSensors || 0}</div>
                  <div className="text-xs text-purple-600 mt-1">Known sensors</div>
                </div>
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <div className="text-xs text-orange-700 mb-1">Unmatched</div>
                  <div className="text-xl font-bold text-orange-600">{measurementProgress.unmatchedSensors || 0}</div>
                  <div className="text-xs text-orange-600 mt-1">Unknown sensors</div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <div className="text-xs text-gray-700 mb-1">Skipped</div>
                  <div className="text-xl font-bold text-gray-600">{measurementProgress.skippedDuplicates || 0}</div>
                  <div className="text-xs text-gray-600 mt-1">Duplicates</div>
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center mb-3">
                  <Database className="w-5 h-5 text-gray-600 mr-2" />
                  <span className="text-sm font-medium text-gray-900">Total in Database</span>
                </div>
                {typeof measurementProgress.totalInDatabase === 'object' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Temperature/Humidity</span>
                      <span className="text-lg font-bold text-blue-600">{measurementProgress.totalInDatabase.temp_hum}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Soil Moisture</span>
                      <span className="text-lg font-bold text-green-600">{measurementProgress.totalInDatabase.soil}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Count (Rain/Drain)</span>
                      <span className="text-lg font-bold text-purple-600">{measurementProgress.totalInDatabase.count}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-gray-300">
                      <span className="text-sm font-medium text-gray-900">Total</span>
                      <span className="text-2xl font-bold text-gray-900">{measurementProgress.totalInDatabase.total}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-2xl font-bold text-gray-900">{measurementProgress.totalInDatabase}</div>
                )}
              </div>

              {measurementProgress.applicationsProcessed.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-3">Applications Processed</h4>
                  <div className="space-y-2">
                    {measurementProgress.applicationsProcessed.map((app, index) => (
                      <div key={index} className="bg-white rounded-lg p-3 border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-semibold text-gray-800">{app.name}</span>
                          {app.error && (
                            <span className="text-red-600 text-xs px-2 py-1 bg-red-50 rounded">{app.error}</span>
                          )}
                        </div>
                        {!app.error && (
                          <div className="grid grid-cols-4 gap-2 text-xs">
                            <div className="text-center">
                              <div className="text-gray-500">Parsed</div>
                              <div className="font-bold text-blue-600">{app.parsed || 0}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-gray-500">Matched</div>
                              <div className="font-bold text-purple-600">{app.matched || 0}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-gray-500">Saved</div>
                              <div className="font-bold text-green-600">{app.persisted || 0}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-gray-500">Skipped</div>
                              <div className="font-bold text-gray-600">{app.skipped || 0}</div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Object.keys(measurementProgress.lastTimestampByApp).length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center mb-2">
                    <Clock className="w-4 h-4 text-blue-600 mr-2" />
                    <h4 className="font-medium text-blue-900">Last Retrieved Timestamps</h4>
                  </div>
                  <div className="space-y-1">
                    {Object.entries(measurementProgress.lastTimestampByApp).map(([app, timestamp]) => (
                      <div key={app} className="flex items-center justify-between text-xs">
                        <span className="text-blue-700">{app}</span>
                        <span className="text-blue-600">{new Date(timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {measurementProgress.requestUrls && (
                <div className="bg-white border border-gray-300 rounded-lg p-4 space-y-4">
                  <div>
                    <div className="flex items-center mb-2">
                      <FileText className="w-5 h-5 text-gray-600 mr-2" />
                      <span className="font-semibold text-gray-900">Request URLs</span>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded p-3 max-h-40 overflow-y-auto">
                      <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap break-all">
                        {measurementProgress.requestUrls}
                      </pre>
                    </div>
                  </div>

                  {measurementProgress.requestStatuses && (
                    <div>
                      <div className="flex items-center mb-2">
                        <Activity className="w-5 h-5 text-gray-600 mr-2" />
                        <span className="font-semibold text-gray-900">Response Statuses</span>
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded p-3 max-h-40 overflow-y-auto">
                        <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap">
                          {measurementProgress.requestStatuses}
                        </pre>
                      </div>
                    </div>
                  )}

                  {measurementProgress.authHeaders && (
                    <div>
                      <div className="flex items-center mb-2">
                        <Activity className="w-5 h-5 text-gray-600 mr-2" />
                        <span className="font-semibold text-gray-900">Authorization Headers</span>
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded p-3 max-h-40 overflow-y-auto">
                        <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap">
                          {measurementProgress.authHeaders}
                        </pre>
                      </div>
                    </div>
                  )}

                  {measurementProgress.requestTimestamps && (
                    <div>
                      <div className="flex items-center mb-2">
                        <Clock className="w-5 h-5 text-gray-600 mr-2" />
                        <span className="font-semibold text-gray-900">Request Timestamps</span>
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded p-3 max-h-40 overflow-y-auto">
                        <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap">
                          {measurementProgress.requestTimestamps}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {measurementProgress.requestLogs && measurementProgress.requestLogs.length > 0 && (
                <div className="bg-white border border-gray-300 rounded-lg">
                  <button
                    onClick={() => setShowRequestLogs(!showRequestLogs)}
                    className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center">
                      <FileText className="w-5 h-5 text-gray-600 mr-2" />
                      <span className="font-semibold text-gray-900">Detailed TTI API Call Log</span>
                      <span className="ml-2 text-sm text-gray-500">({measurementProgress.requestLogs.length} requests)</span>
                    </div>
                    {showRequestLogs ? (
                      <ChevronUp className="w-5 h-5 text-gray-600" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-600" />
                    )}
                  </button>

                  {showRequestLogs && (
                    <div className="border-t border-gray-300 p-4 space-y-3 max-h-96 overflow-y-auto">
                      {measurementProgress.requestLogs.map((log, index) => (
                        <div key={index} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center">
                              <span className="font-semibold text-gray-900">{log.application}</span>
                              <span className={`ml-3 px-2 py-1 text-xs font-medium rounded ${
                                log.status >= 200 && log.status < 300
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {log.status} {log.status_text}
                              </span>
                            </div>
                            <span className="text-xs text-gray-600">{new Date(log.timestamp).toLocaleString()}</span>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div className="grid grid-cols-[100px_1fr] gap-2">
                              <span className="text-gray-600 font-medium">Method:</span>
                              <span className="text-gray-900 font-mono">{log.method}</span>
                            </div>

                            <div className="grid grid-cols-[100px_1fr] gap-2">
                              <span className="text-gray-600 font-medium">URL:</span>
                              <span className="text-gray-900 font-mono text-xs break-all">{log.url}</span>
                            </div>

                            <div className="grid grid-cols-[100px_1fr] gap-2">
                              <span className="text-gray-600 font-medium">Query Params:</span>
                              <div className="text-gray-900">
                                <div className="font-mono text-xs">limit: {log.query_params.limit}</div>
                                <div className="font-mono text-xs">after: {log.query_params.after}</div>
                                <div className="font-mono text-xs">field_mask: {log.query_params.field_mask}</div>
                              </div>
                            </div>

                            <div className="grid grid-cols-[100px_1fr] gap-2">
                              <span className="text-gray-600 font-medium">Measurements:</span>
                              <span className={`font-bold ${
                                log.measurements_received > 0 ? 'text-green-600' : 'text-gray-600'
                              }`}>
                                {log.measurements_received} received
                              </span>
                            </div>

                            {log.error && (
                              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                                <span className="text-xs text-red-700 font-medium">Error: </span>
                                <span className="text-xs text-red-600">{log.error}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tempMeasurementResult && (
          <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Temperature Measurement Import Results</h3>
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>

            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center mb-2">
                  <Clock className="w-5 h-5 text-blue-600 mr-2" />
                  <h4 className="font-semibold text-blue-900">Import Details</h4>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-700">Application:</span>
                    <span className="text-blue-900 font-medium">{tempMeasurementResult.appName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Time Range (After):</span>
                    <span className="text-blue-900 font-medium">{new Date(tempMeasurementResult.after).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-sm text-blue-700 mb-1">Fetched</div>
                  <div className="text-2xl font-bold text-blue-600">{tempMeasurementResult.fetched}</div>
                  <div className="text-xs text-blue-600 mt-1">From TTN</div>
                </div>
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="text-sm text-green-700 mb-1">Inserted</div>
                  <div className="text-2xl font-bold text-green-600">{tempMeasurementResult.inserted}</div>
                  <div className="text-xs text-green-600 mt-1">New records</div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <div className="text-sm text-gray-700 mb-1">Skipped</div>
                  <div className="text-2xl font-bold text-gray-600">{tempMeasurementResult.skipped || 0}</div>
                  <div className="text-xs text-gray-600 mt-1">Duplicates</div>
                </div>
              </div>

              {tempMeasurementResult.errors && tempMeasurementResult.errors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <h4 className="font-medium text-red-900 mb-2">Errors ({tempMeasurementResult.errors.length})</h4>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {tempMeasurementResult.errors.map((err: any, idx: number) => (
                      <div key={idx} className="text-xs bg-white p-2 rounded">
                        <div className="font-medium text-red-900">{err.device_id || 'Unknown'}</div>
                        <div className="text-red-700">{err.error || JSON.stringify(err)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-2">How Measurement Import Works</h3>
          <ul className="text-sm text-gray-700 space-y-2">
            <li>• Fetches measurements from TTI for the last 3 hours</li>
            <li>• Processes applications sequentially (queue-based, not parallel)</li>
            <li>• Routes measurements to type-specific tables based on sensor type</li>
            <li>• Temperature/Humidity → sensor_measurements_temp_hum</li>
            <li>• Soil Moisture → sensor_measurements_soil</li>
            <li>• Count Sensors (Rain/Drain) → sensor_measurements_count</li>
            <li>• Only saves measurements for sensors that exist in the system</li>
            <li>• Timestamps are rounded to the minute</li>
            <li>• Duplicate measurements (same sensor + timestamp) are skipped</li>
            <li>• Progress updates every 15 seconds automatically</li>
          </ul>
        </div>
      </div>
    </Layout>
  );
}
