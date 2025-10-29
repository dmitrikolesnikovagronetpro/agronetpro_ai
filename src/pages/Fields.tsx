import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, useMapEvents, Marker, Popup, useMap } from 'react-leaflet';
import Layout from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Plus, Check, X, Trash2 } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface Field {
  id: string;
  name: string;
  geometry: {
    type: string;
    coordinates: number[][][];
  };
  area: number;
}

interface Sensor {
  id: string;
  name: string | null;
  sensor_code: string;
  location_lat: number | null;
  location_lng: number | null;
  status: string;
}

interface LatLng {
  lat: number;
  lng: number;
}

const sensorIcon = L.divIcon({
  html: '<div style="background-color: #2563eb; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"></circle><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"></path></svg></div>',
  className: 'custom-sensor-icon',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12],
});

function MapBoundsUpdater({ fields, sensors }: { fields: Field[]; sensors: Sensor[] }) {
  const map = useMap();

  useEffect(() => {
    if (fields.length === 0 && sensors.length === 0) return;

    const bounds = L.latLngBounds([]);
    let hasValidBounds = false;

    fields.forEach((field) => {
      field.geometry.coordinates[0].forEach((coord: number[]) => {
        bounds.extend([coord[1], coord[0]]);
        hasValidBounds = true;
      });
    });

    sensors.forEach((sensor) => {
      if (sensor.location_lat && sensor.location_lng) {
        bounds.extend([sensor.location_lat, sensor.location_lng]);
        hasValidBounds = true;
      }
    });

    if (hasValidBounds) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [fields, sensors, map]);

  return null;
}

function DrawingTools({ onPointAdded, points }: { onPointAdded: (latlng: LatLng) => void; points: LatLng[] }) {
  useMapEvents({
    click: (e) => {
      onPointAdded(e.latlng);
    },
  });

  return (
    <>
      {points.map((point, idx) => (
        <Marker key={idx} position={point} />
      ))}
      {points.length >= 2 && <Polygon positions={points} pathOptions={{ color: 'green' }} />}
    </>
  );
}

export default function Fields() {
  const { user } = useAuth();
  const [fields, setFields] = useState<Field[]>([]);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingPoints, setDrawingPoints] = useState<LatLng[]>([]);
  const [newFieldName, setNewFieldName] = useState('');
  const [showNameInput, setShowNameInput] = useState(false);
  const [loading, setLoading] = useState(true);
  const [center] = useState<[number, number]>([40.7128, -74.006]);

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      const { data: fieldsData } = await supabase
        .from('fields')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fieldsData) {
        setFields(fieldsData);
      }

      const { data: sensorsData } = await supabase
        .from('sensors')
        .select('*')
        .not('location_lat', 'is', null)
        .not('location_lng', 'is', null);

      if (sensorsData) {
        setSensors(sensorsData);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMapClick = (latlng: LatLng) => {
    if (isDrawing) {
      setDrawingPoints([...drawingPoints, latlng]);
    }
  };

  const startDrawing = () => {
    setIsDrawing(true);
    setDrawingPoints([]);
    setShowNameInput(false);
  };

  const cancelDrawing = () => {
    setIsDrawing(false);
    setDrawingPoints([]);
    setShowNameInput(false);
    setNewFieldName('');
  };

  const completeDrawing = () => {
    if (drawingPoints.length < 3) {
      alert('Please add at least 3 points to create a field');
      return;
    }
    setShowNameInput(true);
  };

  const saveField = async () => {
    if (!user || !newFieldName.trim()) {
      alert('Please enter a field name');
      return;
    }

    const closedPoints = [...drawingPoints, drawingPoints[0]];
    const coordinates = closedPoints.map(p => [p.lng, p.lat]);

    const area = calculateArea(drawingPoints);

    try {
      const { error } = await supabase.from('fields').insert({
        user_id: user.id,
        name: newFieldName,
        geometry: {
          type: 'Polygon',
          coordinates: [coordinates],
        },
        area,
      });

      if (error) throw error;

      await loadData();
      cancelDrawing();
    } catch (error: any) {
      alert('Error saving field: ' + error.message);
    }
  };

  const deleteField = async (fieldId: string) => {
    if (!confirm('Delete this field?')) return;

    try {
      const { error } = await supabase.from('fields').delete().eq('id', fieldId);

      if (error) throw error;

      setFields(fields.filter(f => f.id !== fieldId));
    } catch (error: any) {
      alert('Error deleting field: ' + error.message);
    }
  };

  const calculateArea = (points: LatLng[]): number => {
    if (points.length < 3) return 0;

    let area = 0;
    const R = 6371000;

    for (let i = 0; i < points.length; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];

      const lat1 = (p1.lat * Math.PI) / 180;
      const lat2 = (p2.lat * Math.PI) / 180;
      const lng1 = (p1.lng * Math.PI) / 180;
      const lng2 = (p2.lng * Math.PI) / 180;

      area += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2));
    }

    area = Math.abs((area * R * R) / 2);
    return area;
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
      <div className="h-screen flex flex-col">
        <div className="bg-white border-b border-gray-200 p-4">
          <h1 className="text-xl font-bold text-gray-900 mb-3">Fields</h1>

          {!isDrawing ? (
            <button
              onClick={startDrawing}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create New Field
            </button>
          ) : showNameInput ? (
            <div className="space-y-2">
              <input
                type="text"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                placeholder="Field name"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={saveField}
                  className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
                >
                  <Check className="w-5 h-5 mr-2" />
                  Save
                </button>
                <button
                  onClick={cancelDrawing}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
                >
                  <X className="w-5 h-5 mr-2" />
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-900">
                  Tap on the map to add points ({drawingPoints.length} added)
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={completeDrawing}
                  disabled={drawingPoints.length < 3}
                  className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Check className="w-5 h-5 mr-2" />
                  Complete
                </button>
                <button
                  onClick={cancelDrawing}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
                >
                  <X className="w-5 h-5 mr-2" />
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 relative">
          <MapContainer
            center={center}
            zoom={13}
            className="h-full w-full"
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {isDrawing && <DrawingTools onPointAdded={handleMapClick} points={drawingPoints} />}
            {!isDrawing && (
              <>
                <MapBoundsUpdater fields={fields} sensors={sensors} />
                {fields.map((field) => {
                  const coords = field.geometry.coordinates[0].map((c: number[]) => [c[1], c[0]] as [number, number]);
                  return (
                    <Polygon
                      key={field.id}
                      positions={coords}
                      pathOptions={{ color: 'green', fillColor: 'lightgreen', fillOpacity: 0.4 }}
                    />
                  );
                })}
                {sensors.map((sensor) => {
                  if (!sensor.location_lat || !sensor.location_lng) return null;
                  return (
                    <Marker
                      key={sensor.id}
                      position={[sensor.location_lat, sensor.location_lng]}
                      icon={sensorIcon}
                    >
                      <Popup>
                        <div className="text-sm">
                          <div className="font-semibold text-gray-900 mb-1">
                            {sensor.name || 'Unnamed Sensor'}
                          </div>
                          <div className="text-gray-600 space-y-1">
                            <div>Code: {sensor.sensor_code}</div>
                            <div>Status: <span className={sensor.status === 'active' ? 'text-green-600' : 'text-gray-500'}>{sensor.status}</span></div>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </>
            )}
          </MapContainer>
        </div>

        {!isDrawing && fields.length > 0 && (
          <div className="bg-white border-t border-gray-200 p-4 max-h-48 overflow-y-auto">
            <h2 className="font-semibold text-gray-900 mb-2">Your Fields</h2>
            <div className="space-y-2">
              {fields.map((field) => (
                <div key={field.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                  <div>
                    <h3 className="font-medium text-gray-900">{field.name}</h3>
                    <p className="text-sm text-gray-600">
                      {field.area > 10000
                        ? `${(field.area / 10000).toFixed(2)} ha`
                        : `${field.area.toFixed(0)} m²`}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteField(field.id)}
                    className="text-red-600 hover:text-red-700 p-2"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
