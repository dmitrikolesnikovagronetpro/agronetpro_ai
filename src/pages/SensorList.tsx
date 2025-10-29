import { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { fetchSensors, SensorRecord } from '../lib/api';

export default function SensorList() {
  const [sensors, setSensors] = useState<SensorRecord[]>([]);
  const [page, setPage] = useState(1);
  const [numberOnPage, setNumberOnPage] = useState(50);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSensors();
  }, [page, numberOnPage]);

  const loadSensors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSensors(page, numberOnPage);
      setSensors(data.records);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sensors');
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(total / numberOnPage);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Sensor List</h1>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Number on page
              </label>
              <input
                type="number"
                min="10"
                max="200"
                value={numberOnPage}
                onChange={(e) => {
                  setNumberOnPage(Number(e.target.value));
                  setPage(1);
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Page
              </label>
              <input
                type="number"
                min="1"
                max={totalPages || 1}
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={loadSensors}
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading...
                </>
              ) : (
                'Refresh'
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="text-red-800">{error}</div>
          </div>
        )}

        <div className="space-y-3">
          {sensors.map((sensor) => (
            <div
              key={sensor.id}
              className="bg-white rounded-lg shadow-sm p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {sensor.name || sensor.sensor_code}
                  </h3>
                  <div className="mt-2 space-y-1 text-sm text-gray-600">
                    {sensor.field_name && (
                      <div>
                        <span className="font-medium">Field:</span> {sensor.field_name}
                      </div>
                    )}
                    <div>
                      <span className="font-medium">Type:</span> {sensor.sensor_type}
                    </div>
                    {sensor.lora_identifier && (
                      <div>
                        <span className="font-medium">LoRa ID:</span> {sensor.lora_identifier}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                      sensor.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {sensor.status}
                  </span>
                  {sensor.battery !== null && (
                    <div className="mt-2 text-sm text-gray-600">
                      Battery: {sensor.battery.toFixed(2)}V
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {sensors.length === 0 && !loading && (
          <div className="text-center py-12 text-gray-500">
            No sensors found
          </div>
        )}

        <div className="mt-6 text-center text-sm text-gray-600 bg-white rounded-lg shadow-sm p-4">
          <div>
            Page <span className="font-semibold">{page}</span> of{' '}
            <span className="font-semibold">{totalPages}</span>
          </div>
          <div className="mt-1">
            Showing <span className="font-semibold">{sensors.length}</span> of{' '}
            <span className="font-semibold">{total}</span> sensors
          </div>
        </div>
      </div>
    </div>
  );
}
