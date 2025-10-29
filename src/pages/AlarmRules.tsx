import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Plus, Trash2, ToggleLeft, ToggleRight, ArrowLeft } from 'lucide-react';

interface AlarmRule {
  id: string;
  parameter_name: string;
  operator: 'greater_than' | 'less_than' | 'equals';
  threshold_value: number;
  is_active: boolean;
  sensor: {
    id: string;
    sensor_code: string;
    sensor_type: string;
  };
}

interface Sensor {
  id: string;
  sensor_code: string;
  sensor_type: string;
}

export default function AlarmRules() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rules, setRules] = useState<AlarmRule[]>([]);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    sensor_id: '',
    parameter_name: 'temperature',
    operator: 'greater_than' as 'greater_than' | 'less_than' | 'equals',
    threshold_value: 0,
  });

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      const { data: userFields } = await supabase
        .from('fields')
        .select('id')
        .eq('user_id', user.id);

      if (!userFields || userFields.length === 0) {
        setLoading(false);
        return;
      }

      const fieldIds = userFields.map(f => f.id);

      const { data: fieldSensors } = await supabase
        .from('field_sensors')
        .select('sensor_id')
        .in('field_id', fieldIds);

      if (!fieldSensors || fieldSensors.length === 0) {
        setLoading(false);
        return;
      }

      const sensorIds = fieldSensors.map(fs => fs.sensor_id);

      const { data: sensorsData } = await supabase
        .from('sensors')
        .select('id, sensor_code, sensor_type')
        .in('id', sensorIds);

      setSensors(sensorsData || []);

      if (sensorsData && sensorsData.length > 0) {
        setFormData(prev => ({ ...prev, sensor_id: sensorsData[0].id }));
      }

      const { data: rulesData } = await supabase
        .from('alarm_rules')
        .select(`
          id,
          parameter_name,
          operator,
          threshold_value,
          is_active,
          sensor:sensors (
            id,
            sensor_code,
            sensor_type
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      setRules((rulesData || []) as unknown as AlarmRule[]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const createRule = async () => {
    if (!user) return;

    try {
      const { error } = await supabase.from('alarm_rules').insert({
        user_id: user.id,
        ...formData,
      });

      if (error) throw error;

      await loadData();
      setShowForm(false);
      resetForm();
    } catch (error: any) {
      alert('Error creating rule: ' + error.message);
    }
  };

  const toggleRule = async (ruleId: string, currentState: boolean) => {
    try {
      const { error } = await supabase
        .from('alarm_rules')
        .update({ is_active: !currentState })
        .eq('id', ruleId);

      if (error) throw error;

      await loadData();
    } catch (error: any) {
      alert('Error updating rule: ' + error.message);
    }
  };

  const deleteRule = async (ruleId: string) => {
    if (!confirm('Delete this alarm rule?')) return;

    try {
      const { error } = await supabase
        .from('alarm_rules')
        .delete()
        .eq('id', ruleId);

      if (error) throw error;

      setRules(rules.filter(r => r.id !== ruleId));
    } catch (error: any) {
      alert('Error deleting rule: ' + error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      sensor_id: sensors.length > 0 ? sensors[0].id : '',
      parameter_name: 'temperature',
      operator: 'greater_than',
      threshold_value: 0,
    });
  };

  const getOperatorText = (operator: string) => {
    switch (operator) {
      case 'greater_than': return 'Greater than';
      case 'less_than': return 'Less than';
      case 'equals': return 'Equals';
      default: return operator;
    }
  };

  if (loading) {
    return (
      <Layout showNav={false}>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout showNav={false}>
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white border-b border-gray-200 p-4">
          <button
            onClick={() => navigate('/alarms')}
            className="flex items-center text-green-600 hover:text-green-700 mb-3"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Alarm Rules</h1>
          <p className="text-gray-600">Configure alerts for your sensors</p>
        </div>

        <div className="p-4 space-y-4">
          {sensors.length === 0 ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800">
                Add sensors to your fields before creating alarm rules.
              </p>
            </div>
          ) : !showForm ? (
            <button
              onClick={() => setShowForm(true)}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create New Rule
            </button>
          ) : (
            <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
              <h2 className="font-semibold text-gray-900">New Alarm Rule</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sensor
                </label>
                <select
                  value={formData.sensor_id}
                  onChange={(e) => setFormData({ ...formData, sensor_id: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                >
                  {sensors.map((sensor) => (
                    <option key={sensor.id} value={sensor.id}>
                      {sensor.sensor_code} ({sensor.sensor_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Parameter
                </label>
                <select
                  value={formData.parameter_name}
                  onChange={(e) => setFormData({ ...formData, parameter_name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                >
                  <option value="temperature">Temperature</option>
                  <option value="humidity">Humidity</option>
                  <option value="soil_moisture">Soil Moisture</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Condition
                </label>
                <select
                  value={formData.operator}
                  onChange={(e) => setFormData({ ...formData, operator: e.target.value as any })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                >
                  <option value="greater_than">Greater than</option>
                  <option value="less_than">Less than</option>
                  <option value="equals">Equals</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Threshold Value
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.threshold_value}
                  onChange={(e) => setFormData({ ...formData, threshold_value: parseFloat(e.target.value) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={createRule}
                  className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
                >
                  Create Rule
                </button>
                <button
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {rules.length > 0 ? (
            <div className="space-y-3">
              <h2 className="font-semibold text-gray-900">Active Rules</h2>
              {rules.map((rule) => (
                <div key={rule.id} className="bg-white rounded-xl p-4 shadow-sm">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {rule.parameter_name.replace('_', ' ').toUpperCase()}
                      </h3>
                      <p className="text-sm text-gray-600">{rule.sensor.sensor_code}</p>
                    </div>
                    <button
                      onClick={() => toggleRule(rule.id, rule.is_active)}
                      className="p-1"
                    >
                      {rule.is_active ? (
                        <ToggleRight className="w-8 h-8 text-green-600" />
                      ) : (
                        <ToggleLeft className="w-8 h-8 text-gray-400" />
                      )}
                    </button>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-3 mb-3">
                    <p className="text-sm text-gray-900">
                      Alert when {getOperatorText(rule.operator).toLowerCase()} <strong>{rule.threshold_value}</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Rule
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl p-8 text-center shadow-sm">
              <p className="text-gray-600">No alarm rules yet. Create one to get started.</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
