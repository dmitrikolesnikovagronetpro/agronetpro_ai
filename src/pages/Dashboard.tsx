import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import SensorCreateQR from '../components/sensors/SensorCreateQR';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { TrendingUp, AlertTriangle, Droplet, Thermometer, Plus, X } from 'lucide-react';

interface FieldWithSensors {
  id: string;
  name: string;
  sensorCount: number;
  latestReading?: {
    temperature: number | null;
    humidity: number | null;
    soil_moisture: number | null;
    received_at: string;
  };
}

export default function Dashboard() {
  const { user } = useAuth();
  const [fields, setFields] = useState<FieldWithSensors[]>([]);
  const [alarmCount, setAlarmCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showCreateSensorModal, setShowCreateSensorModal] = useState(false);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const loadDashboardData = async () => {
    if (!user) return;

    try {
      let { data: fieldsData } = await supabase
        .from('fields')
        .select('id, name')
        .eq('user_id', user.id);

      const { data: orphanedSensors } = await supabase
        .from('sensors')
        .select('id, sensor_code')
        .not('sensor_code', 'is', null)
        .not('id', 'in', `(SELECT sensor_id FROM field_sensors)`);

      if (orphanedSensors && orphanedSensors.length > 0 && fieldsData && fieldsData.length > 0) {
        const firstField = fieldsData[0];
        await Promise.all(
          orphanedSensors.map(sensor =>
            supabase.from('field_sensors').insert({
              field_id: firstField.id,
              sensor_id: sensor.id,
              assigned_by: user.id,
            }).select()
          )
        );
      }

      if (!fieldsData || fieldsData.length === 0) {
        fieldsData = [];
      }

      if (fieldsData) {
        const fieldsWithData = await Promise.all(
          fieldsData.map(async (field) => {
            const { count } = await supabase
              .from('field_sensors')
              .select('*', { count: 'exact', head: true })
              .eq('field_id', field.id);

            const { data: fieldSensors } = await supabase
              .from('field_sensors')
              .select('sensor_id, sensors(lora_identifier, device_eui, sensor_code)')
              .eq('field_id', field.id)
              .limit(1)
              .maybeSingle();

            let latestReading;
            if (fieldSensors) {
              const sensor = fieldSensors.sensors as any;
              const deviceId = sensor?.lora_identifier || sensor?.device_eui || sensor?.sensor_code;

              const { data: tempHumReading } = await supabase
                .from('measurements_temp_hum')
                .select('temperature_1, humidity, battery_voltage, timestamp')
                .ilike('device_id', deviceId)
                .order('timestamp', { ascending: false })
                .limit(1)
                .maybeSingle();

              const { data: soilReading } = await supabase
                .from('sensor_measurements')
                .select('air_temperature, air_humidity, soil_moisture, timestamp')
                .or(`sensor_id.eq.${fieldSensors.sensor_id},device_id.ilike.${deviceId}`)
                .order('timestamp', { ascending: false })
                .limit(1)
                .maybeSingle();

              if (tempHumReading) {
                latestReading = {
                  temperature: tempHumReading.temperature_1,
                  humidity: tempHumReading.humidity,
                  soil_moisture: null,
                  received_at: tempHumReading.timestamp,
                };
              } else if (soilReading) {
                latestReading = {
                  temperature: soilReading.air_temperature,
                  humidity: soilReading.air_humidity,
                  soil_moisture: soilReading.soil_moisture,
                  received_at: soilReading.timestamp,
                };
              }
            }

            return {
              id: field.id,
              name: field.name,
              sensorCount: count || 0,
              latestReading,
            };
          })
        );

        setFields(fieldsWithData);
      }

      const { count: unacknowledgedAlarms } = await supabase
        .from('alarms')
        .select('*', { count: 'exact', head: true })
        .eq('is_acknowledged', false)
        .in('alarm_rule_id',
          (await supabase
            .from('alarm_rules')
            .select('id')
            .eq('user_id', user.id)
          ).data?.map(r => r.id) || []
        );

      setAlarmCount(unacknowledgedAlarms || 0);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600">Welcome back!</p>
          </div>
          <button
            onClick={() => setShowCreateSensorModal(true)}
            className="bg-green-600 hover:bg-green-700 text-white p-3 rounded-full transition-colors shadow-lg"
            title="Add Sensor (QR)"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {alarmCount > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center">
            <AlertTriangle className="w-6 h-6 text-red-600 mr-3" />
            <div>
              <h3 className="font-semibold text-red-900">Active Alarms</h3>
              <p className="text-sm text-red-700">{alarmCount} alarm{alarmCount > 1 ? 's' : ''} need attention</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">Fields</span>
              <Map className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{fields.length}</p>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600 text-sm">Sensors</span>
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {fields.reduce((acc, f) => acc + f.sensorCount, 0)}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Your Fields</h2>
          {fields.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center shadow-sm">
              <Map className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">No fields yet</h3>
              <p className="text-gray-600 text-sm mb-4">Start by creating your first field</p>
              <a
                href="/fields"
                className="inline-block bg-green-600 text-white px-6 py-2 rounded-lg font-medium"
              >
                Add Field
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              {fields.map((field) => (
                <div key={field.id} className="bg-white rounded-xl p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-gray-900">{field.name}</h3>
                    <span className="text-sm text-gray-600">{field.sensorCount} sensor{field.sensorCount !== 1 ? 's' : ''}</span>
                  </div>

                  {field.latestReading ? (
                    <div className="grid grid-cols-3 gap-2">
                      {field.latestReading.temperature !== null && (
                        <div className="bg-orange-50 rounded-lg p-2">
                          <div className="flex items-center mb-1">
                            <Thermometer className="w-4 h-4 text-orange-600 mr-1" />
                            <span className="text-xs text-gray-600">Temp</span>
                          </div>
                          <p className="text-sm font-semibold text-gray-900">
                            {field.latestReading.temperature.toFixed(1)}°C
                          </p>
                        </div>
                      )}
                      {field.latestReading.humidity !== null && (
                        <div className="bg-blue-50 rounded-lg p-2">
                          <div className="flex items-center mb-1">
                            <Droplet className="w-4 h-4 text-blue-600 mr-1" />
                            <span className="text-xs text-gray-600">Humid</span>
                          </div>
                          <p className="text-sm font-semibold text-gray-900">
                            {field.latestReading.humidity.toFixed(0)}%
                          </p>
                        </div>
                      )}
                      {field.latestReading.soil_moisture !== null && (
                        <div className="bg-green-50 rounded-lg p-2">
                          <div className="flex items-center mb-1">
                            <Droplet className="w-4 h-4 text-green-600 mr-1" />
                            <span className="text-xs text-gray-600">Soil</span>
                          </div>
                          <p className="text-sm font-semibold text-gray-900">
                            {field.latestReading.soil_moisture.toFixed(0)}%
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">No sensor data yet</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {showCreateSensorModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Add Sensor (QR)</h2>
                <button
                  onClick={() => setShowCreateSensorModal(false)}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                <SensorCreateQR
                  showTypePicker
                  showFieldPicker
                  onSuccess={() => {
                    loadDashboardData();
                    setShowCreateSensorModal(false);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

import { Map } from 'lucide-react';
