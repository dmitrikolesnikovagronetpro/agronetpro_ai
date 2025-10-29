import { useState } from 'react';
import { loadTTN, loadAllTTN, TTNLoadResponse, TTNLoadAllResponse } from '../../lib/api';
import { Thermometer, Droplet, Leaf, Cloud } from 'lucide-react';

interface LoadingState {
  isLoading: boolean;
  app: string | null;
}

interface ResultState {
  response: TTNLoadResponse | TTNLoadAllResponse | null;
  error: string | null;
  timestamp: string;
}

export function TTNLoaderSection() {
  const [loadingState, setLoadingState] = useState<LoadingState>({
    isLoading: false,
    app: null,
  });
  const [result, setResult] = useState<ResultState | null>(null);

  const handleLoad = async (app: string, displayName: string) => {
    setLoadingState({ isLoading: true, app });
    setResult(null);

    try {
      const response = await loadTTN(app);
      setResult({
        response,
        error: null,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      setResult({
        response: null,
        error: error.message || 'Unknown error occurred',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoadingState({ isLoading: false, app: null });
    }
  };

  const handleLoadAll = async () => {
    setLoadingState({ isLoading: true, app: 'all' });
    setResult(null);

    try {
      const response = await loadAllTTN();
      setResult({
        response,
        error: null,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      setResult({
        response: null,
        error: error.message || 'Unknown error occurred',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoadingState({ isLoading: false, app: null });
    }
  };

  const isLoadingApp = (app: string) => loadingState.isLoading && loadingState.app === app;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-gray-900">Load Measurements from TTN</h2>
        <p className="text-sm text-gray-600 mt-1">
          Manually trigger measurement loading from TTN for a specific application.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <button
          onClick={() => handleLoad('temp-humidity-sensors', 'Temperature/Humidity')}
          disabled={loadingState.isLoading}
          className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoadingApp('temp-humidity-sensors') ? (
            <div className="w-5 h-5 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
          ) : (
            <Thermometer className="w-5 h-5 text-blue-600" />
          )}
          Load Temperature/Humidity
        </button>

        <button
          onClick={() => handleLoad('soilnodesv3', 'Soil')}
          disabled={loadingState.isLoading}
          className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoadingApp('soilnodesv3') ? (
            <div className="w-5 h-5 border-2 border-gray-300 border-t-green-600 rounded-full animate-spin" />
          ) : (
            <Leaf className="w-5 h-5 text-green-600" />
          )}
          Load Soil Sensors
        </button>

        <button
          onClick={() => handleLoad('wetleaf', 'Wet Leaf')}
          disabled={loadingState.isLoading}
          className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoadingApp('wetleaf') ? (
            <div className="w-5 h-5 border-2 border-gray-300 border-t-emerald-600 rounded-full animate-spin" />
          ) : (
            <Leaf className="w-5 h-5 text-emerald-600" />
          )}
          Load Wet Leaf Sensors
        </button>

        <button
          onClick={() => handleLoad('drain-rain-sensors', 'Drain/Rain')}
          disabled={loadingState.isLoading}
          className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoadingApp('drain-rain-sensors') ? (
            <div className="w-5 h-5 border-2 border-gray-300 border-t-cyan-600 rounded-full animate-spin" />
          ) : (
            <Droplet className="w-5 h-5 text-cyan-600" />
          )}
          Load Drain/Rain Sensors
        </button>
      </div>

      <button
        onClick={handleLoadAll}
        disabled={loadingState.isLoading}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-gray-400 rounded-md text-sm font-medium text-gray-900 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoadingApp('all') ? (
          <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
        ) : (
          <Cloud className="w-5 h-5 text-gray-700" />
        )}
        Load All Sensors
      </button>

      {result && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-900">Result</h3>
            <span className="text-xs text-gray-500">
              {new Date(result.timestamp).toLocaleString()}
            </span>
          </div>

          {result.error ? (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">Error</h3>
                  <div className="mt-2 text-sm text-red-700">
                    <p>{result.error}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : result.response && 'results' in result.response ? (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                <h4 className="text-sm font-medium text-blue-900 mb-2">
                  {result.response.message}
                </h4>
                <div className="space-y-3">
                  {result.response.results.map((appResult, idx) => (
                    <div key={idx} className="bg-white rounded p-3 border border-blue-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm text-gray-900">
                          {appResult.appName}
                        </span>
                        <span className={`px-2 py-1 text-xs font-medium rounded ${
                          appResult.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {appResult.success ? 'Success' : 'Failed'}
                        </span>
                      </div>
                      {appResult.success && (
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-gray-500">Fetched:</span>
                            <span className="ml-1 font-medium">{appResult.fetched}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Inserted:</span>
                            <span className="ml-1 font-medium text-green-600">{appResult.inserted}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Skipped:</span>
                            <span className="ml-1 font-medium text-yellow-600">{appResult.skipped}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : result.response && 'appName' in result.response ? (
            <div className="bg-green-50 border border-green-200 rounded-md p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3 flex-1">
                  <h3 className="text-sm font-medium text-green-800">
                    Successfully loaded from {result.response.appName}
                  </h3>
                  <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-green-700 font-medium">Fetched:</span>
                      <span className="ml-2 text-green-900 font-semibold">{result.response.fetched}</span>
                    </div>
                    <div>
                      <span className="text-green-700 font-medium">Inserted:</span>
                      <span className="ml-2 text-green-900 font-semibold">{result.response.inserted}</span>
                    </div>
                    <div>
                      <span className="text-green-700 font-medium">Skipped:</span>
                      <span className="ml-2 text-green-900 font-semibold">{result.response.skipped}</span>
                    </div>
                  </div>
                  {result.response.errors && result.response.errors.length > 0 && (
                    <div className="mt-3">
                      <span className="text-sm font-medium text-orange-800">
                        Errors: {result.response.errors.length}
                      </span>
                    </div>
                  )}
                  <details className="mt-3">
                    <summary className="text-xs text-green-700 cursor-pointer hover:text-green-800">
                      View detailed logs
                    </summary>
                    <pre className="mt-2 text-xs bg-white border border-green-200 rounded p-2 overflow-x-auto max-h-60 overflow-y-auto">
                      {JSON.stringify(result.response, null, 2)}
                    </pre>
                  </details>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
