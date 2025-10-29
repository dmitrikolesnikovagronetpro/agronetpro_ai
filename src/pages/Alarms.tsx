import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { AlertTriangle, CheckCircle, Clock, TrendingUp, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface AlarmWithDetails {
  id: string;
  actual_value: number;
  is_acknowledged: boolean;
  triggered_at: string;
  alarm_rule: {
    parameter_name: string;
    operator: string;
    threshold_value: number;
    sensor: {
      sensor_code: string;
      sensor_type: string;
    };
  };
}

export default function Alarms() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [alarms, setAlarms] = useState<AlarmWithDetails[]>([]);
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAlarms();
    const interval = setInterval(loadAlarms, 30000);
    return () => clearInterval(interval);
  }, [user, filter]);

  const loadAlarms = async () => {
    if (!user) return;

    try {
      const { data: userRules } = await supabase
        .from('alarm_rules')
        .select('id')
        .eq('user_id', user.id);

      if (!userRules || userRules.length === 0) {
        setAlarms([]);
        setLoading(false);
        return;
      }

      const ruleIds = userRules.map(r => r.id);

      let query = supabase
        .from('alarms')
        .select(`
          id,
          actual_value,
          is_acknowledged,
          triggered_at,
          alarm_rule:alarm_rules (
            parameter_name,
            operator,
            threshold_value,
            sensor:sensors (
              sensor_code,
              sensor_type
            )
          )
        `)
        .in('alarm_rule_id', ruleIds)
        .order('triggered_at', { ascending: false });

      if (filter === 'active') {
        query = query.eq('is_acknowledged', false);
      }

      const { data, error } = await query;

      if (error) throw error;

      setAlarms((data || []) as unknown as AlarmWithDetails[]);
    } catch (error) {
      console.error('Error loading alarms:', error);
    } finally {
      setLoading(false);
    }
  };

  const acknowledgeAlarm = async (alarmId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('alarms')
        .update({
          is_acknowledged: true,
          acknowledged_at: new Date().toISOString(),
          acknowledged_by: user.id,
        })
        .eq('id', alarmId);

      if (error) throw error;

      await loadAlarms();
    } catch (error: any) {
      alert('Error acknowledging alarm: ' + error.message);
    }
  };

  const getOperatorText = (operator: string) => {
    switch (operator) {
      case 'greater_than': return '>';
      case 'less_than': return '<';
      case 'equals': return '=';
      default: return operator;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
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

  const activeCount = alarms.filter(a => !a.is_acknowledged).length;

  return (
    <Layout>
      <div className="p-4 space-y-4 pb-20">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Alarms</h1>
            <p className="text-gray-600">
              {activeCount} active alarm{activeCount !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => navigate('/alarm-rules')}
            className="bg-green-600 hover:bg-green-700 text-white p-3 rounded-full transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setFilter('active')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              filter === 'active'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              filter === 'all'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600'
            }`}
          >
            All ({alarms.length})
          </button>
        </div>

        {alarms.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center shadow-sm">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-900 mb-2">
              {filter === 'active' ? 'No Active Alarms' : 'No Alarms Yet'}
            </h3>
            <p className="text-gray-600 text-sm mb-4">
              {filter === 'active'
                ? 'All your sensors are operating normally'
                : 'Create alarm rules to get notified about sensor conditions'}
            </p>
            <button
              onClick={() => navigate('/alarm-rules')}
              className="inline-block bg-green-600 text-white px-6 py-2 rounded-lg font-medium"
            >
              Manage Rules
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {alarms.map((alarm) => (
              <div
                key={alarm.id}
                className={`bg-white rounded-xl p-4 shadow-sm ${
                  alarm.is_acknowledged ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start">
                    <div className={`p-2 rounded-full mr-3 ${
                      alarm.is_acknowledged ? 'bg-gray-100' : 'bg-red-100'
                    }`}>
                      {alarm.is_acknowledged ? (
                        <CheckCircle className="w-5 h-5 text-gray-600" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">
                        {alarm.alarm_rule.parameter_name.replace('_', ' ').toUpperCase()}
                      </h3>
                      <p className="text-sm text-gray-600 mb-2">
                        {alarm.alarm_rule.sensor.sensor_code}
                      </p>
                      <div className="flex items-center text-sm text-gray-500">
                        <Clock className="w-4 h-4 mr-1" />
                        {formatDate(alarm.triggered_at)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Threshold:</span>
                    <span className="font-medium text-gray-900">
                      {getOperatorText(alarm.alarm_rule.operator)} {alarm.alarm_rule.threshold_value}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm mt-1">
                    <span className="text-gray-600">Actual Value:</span>
                    <span className="font-bold text-red-600 flex items-center">
                      <TrendingUp className="w-4 h-4 mr-1" />
                      {alarm.actual_value.toFixed(2)}
                    </span>
                  </div>
                </div>

                {!alarm.is_acknowledged && (
                  <button
                    onClick={() => acknowledgeAlarm(alarm.id)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
