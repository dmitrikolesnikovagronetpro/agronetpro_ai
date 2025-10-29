import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Thermometer, Droplets, Battery } from 'lucide-react';
import { fetchTemperatureMeasurements, TemperatureMeasurement } from '../lib/api';

export default function TemperatureMeasurements() {
  const [records, setRecords] = useState<TemperatureMeasurement[]>([]);
  const [page, setPage] = useState(1);
  const [numberOnPage, setNumberOnPage] = useState(50);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [page, numberOnPage]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTemperatureMeasurements(page, numberOnPage);
      setRecords(data.records);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load measurements');
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(total / numberOnPage);

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Temperature Measurements
        </h1>
        <p className="text-gray-600 mb-6">SHTTMP_SHTHUM_BLACK sensors only</p>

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
              onClick={loadData}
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
          {records.map((record) => (
            <div
              key={record.id}
              className="bg-white rounded-lg shadow-sm p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {record.sensor_name || record.device_id}
                  </h3>
                  {record.field_name && (
                    <p className="text-sm text-gray-600 mt-1">
                      Field: {record.field_name}
                    </p>
                  )}
                  <p className="text-sm text-gray-500 mt-2">
                    {formatDate(record.timestamp)}
                  </p>
                </div>

                <div className="flex gap-6">
                  {record.temperature_1 !== null && (
                    <div className="flex items-center gap-2">
                      <Thermometer className="w-5 h-5 text-orange-500" />
                      <div>
                        <div className="text-xs text-gray-500">Temperature</div>
                        <div className="text-lg font-semibold text-gray-900">
                          {record.temperature_1.toFixed(1)}°C
                        </div>
                      </div>
                    </div>
                  )}

                  {record.humidity !== null && (
                    <div className="flex items-center gap-2">
                      <Droplets className="w-5 h-5 text-blue-500" />
                      <div>
                        <div className="text-xs text-gray-500">Humidity</div>
                        <div className="text-lg font-semibold text-gray-900">
                          {record.humidity.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  )}

                  {record.battery_voltage !== null && (
                    <div className="flex items-center gap-2">
                      <Battery className="w-5 h-5 text-green-500" />
                      <div>
                        <div className="text-xs text-gray-500">Battery</div>
                        <div className="text-lg font-semibold text-gray-900">
                          {record.battery_voltage.toFixed(2)}V
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {records.length === 0 && !loading && (
          <div className="text-center py-12 text-gray-500">
            No measurements found
          </div>
        )}

        <div className="mt-6 text-center text-sm text-gray-600 bg-white rounded-lg shadow-sm p-4">
          <div>
            Page <span className="font-semibold">{page}</span> of{' '}
            <span className="font-semibold">{totalPages}</span>
          </div>
          <div className="mt-1">
            Showing <span className="font-semibold">{records.length}</span> of{' '}
            <span className="font-semibold">{total}</span> measurements
          </div>
        </div>
      </div>
    </div>
  );
}
