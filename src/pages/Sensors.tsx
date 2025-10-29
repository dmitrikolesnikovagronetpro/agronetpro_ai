import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Activity, Filter, ArrowLeft, QrCode } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface SensorType {
  id: number;
  name: string;
}

interface Sensor {
  id: string;
  name: string;
  lora_identifier: string;
  device_eui: string;
  sensor_code: string;
  sensor_type: string;
  node_type_id: number | null;
  field_id_external?: string;
  field_name?: string;
  measurement_count: number;
}

interface Measurement {
  id: string;
  timestamp: string;
  battery_voltage: number;
  soil_temperature: number;
  soil_moisture: number;
  soil_conductivity: number;
  air_temperature: number;
  air_humidity: number;
  sensor_type: string;
}

export default function Sensors() {
  const navigate = useNavigate();
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [sensorTypes, setSensorTypes] = useState<SensorType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedSensor, setExpandedSensor] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<Record<string, Measurement[]>>({});
  const [loadingMeasurements, setLoadingMeasurements] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState<Record<string, number>>({});
  const [hasMore, setHasMore] = useState<Record<string, boolean>>({});
  const [sensorPage, setSensorPage] = useState(1);
  const [sensorsPerPage, setSensorsPerPage] = useState(50);
  const [totalSensors, setTotalSensors] = useState(0);

  const PAGE_SIZE = 20;

  useEffect(() => {
    loadSensorTypes();
    loadSensors();
  }, []);

  useEffect(() => {
    loadSensors();
  }, [selectedTypeId, sensorPage, sensorsPerPage]);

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

  async function loadSensors() {
    try {
      setLoading(true);

      const from = (sensorPage - 1) * sensorsPerPage;
      const to = from + sensorsPerPage - 1;

      let query = supabase
        .from('sensors')
        .select('id, name, lora_identifier, device_eui, sensor_code, sensor_type, node_type_id, field_id_external, field_name', { count: 'exact' });

      if (selectedTypeId !== null) {
        query = query.eq('node_type_id', selectedTypeId);
      }

      const { data: sensorsData, error: sensorsError, count } = await query
        .order('name')
        .range(from, to);

      if (sensorsError) throw sensorsError;

      setTotalSensors(count || 0);

      const sensorsWithCounts = await Promise.all(
        (sensorsData || []).map(async (sensor) => {
          const deviceId = sensor.lora_identifier || sensor.device_eui || sensor.sensor_code;

          const { count: sensorMeasurementCount } = await supabase
            .from('sensor_measurements')
            .select('*', { count: 'exact', head: true })
            .or(`sensor_id.eq.${sensor.id},device_id.ilike.${deviceId}`);

          const { count: tempHumCount } = await supabase
            .from('measurements_temp_hum')
            .select('*', { count: 'exact', head: true })
            .ilike('device_id', deviceId);

          const { count: soilCount } = await supabase
            .from('sensor_measurements_soil')
            .select('*', { count: 'exact', head: true })
            .ilike('device_id', deviceId);

          const { count: countMeasurements } = await supabase
            .from('sensor_measurements_count')
            .select('*', { count: 'exact', head: true })
            .ilike('device_id', deviceId);

          return {
            ...sensor,
            measurement_count: (sensorMeasurementCount || 0) + (tempHumCount || 0) + (soilCount || 0) + (countMeasurements || 0),
          };
        })
      );

      sensorsWithCounts.sort((a, b) => {
        if (a.measurement_count === 0 && b.measurement_count === 0) {
          return a.name.localeCompare(b.name);
        }
        if (a.measurement_count === 0) return 1;
        if (b.measurement_count === 0) return -1;
        return b.measurement_count - a.measurement_count;
      });

      setSensors(sensorsWithCounts);
    } catch (error) {
      console.error('Error loading sensors:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadMeasurements(sensorId: string, pageNum: number = 1) {
    try {
      setLoadingMeasurements(prev => ({ ...prev, [sensorId]: true }));

      const sensor = sensors.find(s => s.id === sensorId);
      if (!sensor) return;

      const deviceId = sensor.lora_identifier || sensor.device_eui || sensor.sensor_code;

      const from = (pageNum - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data: sensorMeasurements } = await supabase
        .from('sensor_measurements')
        .select('*')
        .or(`sensor_id.eq.${sensorId},device_id.ilike.${deviceId}`)
        .order('timestamp', { ascending: false })
        .range(from, to);

      const { data: tempHumMeasurements } = await supabase
        .from('measurements_temp_hum')
        .select('*')
        .ilike('device_id', deviceId)
        .order('timestamp', { ascending: false })
        .range(from, to);

      const { data: soilMeasurements } = await supabase
        .from('sensor_measurements_soil')
        .select('*')
        .ilike('device_id', deviceId)
        .order('timestamp', { ascending: false })
        .range(from, to);

      const { data: countMeasurements } = await supabase
        .from('sensor_measurements_count')
        .select('*')
        .ilike('device_id', deviceId)
        .order('timestamp', { ascending: false })
        .range(from, to);

      const tempHumConverted = (tempHumMeasurements || []).map(m => ({
        id: m.id.toString(),
        timestamp: m.timestamp,
        battery_voltage: m.battery_voltage,
        soil_temperature: null,
        soil_moisture: null,
        soil_conductivity: null,
        air_temperature: m.temperature_1,
        air_humidity: m.humidity,
        sensor_type: 'temp_hum',
      }));

      const soilConverted = (soilMeasurements || []).map(m => ({
        id: m.id.toString(),
        timestamp: m.timestamp,
        battery_voltage: m.battery_voltage,
        soil_temperature: m.soil_temperature,
        soil_moisture: m.soil_moisture,
        soil_conductivity: m.soil_conductivity,
        air_temperature: null,
        air_humidity: null,
        sensor_type: 'soil',
      }));

      const countConverted = (countMeasurements || []).map(m => ({
        id: m.id.toString(),
        timestamp: m.timestamp,
        battery_voltage: m.battery_voltage,
        soil_temperature: null,
        soil_moisture: null,
        soil_conductivity: null,
        air_temperature: null,
        air_humidity: null,
        sensor_type: 'count',
      }));

      const allMeasurements = [...(sensorMeasurements || []), ...tempHumConverted, ...soilConverted, ...countConverted]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, PAGE_SIZE);

      setMeasurements(prev => ({
        ...prev,
        [sensorId]: pageNum === 1 ? allMeasurements : [...(prev[sensorId] || []), ...allMeasurements]
      }));

      setHasMore(prev => ({
        ...prev,
        [sensorId]: allMeasurements.length === PAGE_SIZE
      }));

      setPage(prev => ({ ...prev, [sensorId]: pageNum }));
    } catch (error) {
      console.error('Error loading measurements:', error);
    } finally {
      setLoadingMeasurements(prev => ({ ...prev, [sensorId]: false }));
    }
  }

  function toggleSensor(sensorId: string) {
    if (expandedSensor === sensorId) {
      setExpandedSensor(null);
    } else {
      setExpandedSensor(sensorId);
      if (!measurements[sensorId]) {
        loadMeasurements(sensorId, 1);
      }
    }
  }

  function loadMore(sensorId: string) {
    const currentPage = page[sensorId] || 1;
    loadMeasurements(sensorId, currentPage + 1);
  }

  function formatTimestamp(timestamp: string) {
    return new Date(timestamp).toLocaleString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  function formatValue(value: number | null, unit: string = '') {
    if (value === null || value === undefined) return '-';
    return `${value.toFixed(2)}${unit}`;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading sensors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Back</span>
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Sensors Overview</h1>
            <p className="text-gray-600 mt-1">View all sensors and their measurements</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/scan')}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors"
          >
            <QrCode className="w-5 h-5" />
            <span>Scan QR</span>
          </button>
          <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-lg">
            <Activity className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-blue-900">
              {sensors.length} Sensor{sensors.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg border border-gray-200 space-y-4">
        <div className="flex items-center gap-3">
          <Filter className="w-5 h-5 text-gray-500" />
          <label htmlFor="sensor-type-filter" className="text-sm font-medium text-gray-700">
            Sensor Type:
          </label>
          <select
            id="sensor-type-filter"
            value={selectedTypeId === null ? '' : selectedTypeId}
            onChange={(e) => {
              setSelectedTypeId(e.target.value === '' ? null : Number(e.target.value));
              setSensorPage(1);
            }}
            className="flex-1 max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Types</option>
            {sensorTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-2">
            <label htmlFor="sensors-per-page" className="text-sm font-medium text-gray-700">
              Number on page:
            </label>
            <input
              id="sensors-per-page"
              type="number"
              min="10"
              max="200"
              value={sensorsPerPage}
              onChange={(e) => {
                setSensorsPerPage(Number(e.target.value));
                setSensorPage(1);
              }}
              className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="page-number" className="text-sm font-medium text-gray-700">
              Page:
            </label>
            <input
              id="page-number"
              type="number"
              min="1"
              max={Math.max(1, Math.ceil(totalSensors / sensorsPerPage))}
              value={sensorPage}
              onChange={(e) => setSensorPage(Number(e.target.value))}
              className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="text-sm text-gray-600">
            Showing {sensors.length > 0 ? ((sensorPage - 1) * sensorsPerPage) + 1 : 0}-{Math.min(sensorPage * sensorsPerPage, totalSensors)} of {totalSensors} sensors
          </div>
        </div>
      </div>

      {sensors.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
          <Activity className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Sensors Found</h3>
          <p className="text-gray-600">Add sensors to start tracking measurements</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="w-10 px-4 py-3"></th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Sensor Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Device ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Field
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Measurements
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sensors.map((sensor) => (
                  <>
                    <tr
                      key={sensor.id}
                      className="hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => toggleSensor(sensor.id)}
                    >
                      <td className="px-4 py-4">
                        {expandedSensor === sensor.id ? (
                          <ChevronDown className="w-5 h-5 text-gray-500" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-gray-500" />
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-gray-900">{sensor.name || 'Unnamed Sensor'}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm font-mono text-gray-600">
                          {sensor.lora_identifier || sensor.device_eui || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                          {sensor.sensor_type || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm text-gray-900">{sensor.field_name || '-'}</div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center justify-center w-16 h-8 rounded-full bg-gray-100 text-gray-900 font-semibold text-sm">
                          {sensor.measurement_count}
                        </span>
                      </td>
                    </tr>

                    {expandedSensor === sensor.id && (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 bg-gray-50">
                          <div className="max-w-full overflow-x-auto">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">
                              Measurements for {sensor.name || 'Unnamed Sensor'}
                            </h3>

                            {loadingMeasurements[sensor.id] && !measurements[sensor.id]?.length ? (
                              <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                              </div>
                            ) : measurements[sensor.id]?.length > 0 ? (
                              <>
                                {(() => {
                                  const sampleMeasurement = measurements[sensor.id][0];
                                  const isTemperatureSensor = sampleMeasurement.sensor_type === 'temp_hum' ||
                                    sensor.sensor_type?.toLowerCase().includes('temp') ||
                                    sensor.sensor_type?.toLowerCase().includes('hum') ||
                                    (sampleMeasurement.air_temperature !== null && sampleMeasurement.soil_temperature === null);

                                  return (
                                    <div className="overflow-x-auto">
                                      <table className="min-w-full bg-white rounded-lg overflow-hidden">
                                        <thead className="bg-gray-100">
                                          <tr>
                                            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                              Timestamp
                                            </th>
                                            {isTemperatureSensor ? (
                                              <>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Air Temp
                                                </th>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Humidity
                                                </th>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Battery
                                                </th>
                                              </>
                                            ) : (
                                              <>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Moisture
                                                </th>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Conductivity
                                                </th>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Soil Temp
                                                </th>
                                                <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">
                                                  Battery
                                                </th>
                                              </>
                                            )}
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                          {measurements[sensor.id].map((measurement) => (
                                            <tr key={measurement.id} className="hover:bg-gray-50">
                                              <td className="px-4 py-2 text-sm text-gray-900 whitespace-nowrap">
                                                {formatTimestamp(measurement.timestamp)}
                                              </td>
                                              {isTemperatureSensor ? (
                                                <>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.air_temperature, ' °C')}
                                                  </td>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.air_humidity, ' %')}
                                                  </td>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.battery_voltage, ' V')}
                                                  </td>
                                                </>
                                              ) : (
                                                <>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.soil_moisture, ' %')}
                                                  </td>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.soil_conductivity)}
                                                  </td>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.soil_temperature, ' °C')}
                                                  </td>
                                                  <td className="px-4 py-2 text-sm text-gray-900">
                                                    {formatValue(measurement.battery_voltage, ' V')}
                                                  </td>
                                                </>
                                              )}
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  );
                                })()}

                                {hasMore[sensor.id] && (
                                  <div className="mt-4 text-center">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        loadMore(sensor.id);
                                      }}
                                      disabled={loadingMeasurements[sensor.id]}
                                      className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                      {loadingMeasurements[sensor.id] ? 'Loading...' : 'Load More'}
                                    </button>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-center py-8 text-gray-600">
                                No measurements found for this sensor
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
