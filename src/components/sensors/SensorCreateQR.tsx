import { useState, useRef, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import LocationPicker from '../LocationPicker';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { QrCode, CheckCircle, XCircle, Loader, MapPin, Navigation } from 'lucide-react';

type ScanStep = 'initial' | 'confirmation' | 'scanning' | 'form';

interface SensorType {
  id: number;
  name: string;
}

interface Field {
  id: string;
  name: string;
}

export interface SensorCreateQRProps {
  onSuccess?: (createdSensor: any) => void;
  defaultLoraIdentifier?: string;
  showTypePicker?: boolean;
  showFieldPicker?: boolean;
  initialType?: string;
  initialFieldId?: string | null;
}

export default function SensorCreateQR({
  onSuccess,
  defaultLoraIdentifier = '',
  showTypePicker = false,
  showFieldPicker = false,
  initialType,
  initialFieldId,
}: SensorCreateQRProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<ScanStep>(defaultLoraIdentifier ? 'form' : 'initial');
  const [scannedCode, setScannedCode] = useState(defaultLoraIdentifier);
  const [sensorName, setSensorName] = useState('');
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string>(initialFieldId || '');
  const [notes, setNotes] = useState('');
  const [latitude, setLatitude] = useState(40.7128);
  const [longitude, setLongitude] = useState(-74.006);
  const [isMapInteractive, setIsMapInteractive] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [sensorTypes, setSensorTypes] = useState<SensorType[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerInitialized = useRef(false);

  useEffect(() => {
    if (showTypePicker) {
      loadSensorTypes();
    }
    if (showFieldPicker) {
      loadFields();
    }
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [showTypePicker, showFieldPicker]);

  const loadSensorTypes = async () => {
    const { data, error } = await supabase
      .from('sensor_types')
      .select('id, name')
      .order('name');

    if (error) {
      console.error('Error loading sensor types:', error);
    } else {
      setSensorTypes(data || []);
      if (initialType) {
        const type = data?.find(t => t.name === initialType);
        if (type) setSelectedTypeId(type.id);
      }
    }
  };

  const loadFields = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('fields')
      .select('id, name')
      .eq('user_id', user.id)
      .order('name');

    if (error) {
      console.error('Error loading fields:', error);
    } else {
      setFields(data || []);
    }
  };

  const showConfirmation = () => {
    setError('');
    setSuccess('');
    setStep('confirmation');
  };

  const checkCameraPermissions = async (): Promise<boolean> => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera access is not supported by your browser. Please use a modern browser like Chrome or Safari.');
        return false;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (err: any) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Camera access was denied. Please allow camera access in your browser settings and try again.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError('No camera found on your device. Please ensure your device has a camera.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setError('Camera is already in use by another application. Please close other apps using the camera.');
      } else if (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError') {
        setError('Camera does not support the required constraints.');
      } else {
        setError('Failed to access camera: ' + (err.message || 'Unknown error. Please check your camera permissions.'));
      }
      return false;
    }
  };

  const startScanning = async () => {
    if (scannerInitialized.current) return;

    setError('');
    setStep('scanning');

    const hasPermission = await checkCameraPermissions();
    if (!hasPermission) {
      setStep('initial');
      return;
    }

    try {
      const html5QrCode = new Html5Qrcode('qr-reader');
      scannerRef.current = html5QrCode;
      scannerInitialized.current = true;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        async (decodedText) => {
          setScannedCode(decodedText);
          await stopScanning();
          setStep('form');
        },
        () => {}
      );
    } catch (err: any) {
      console.error('QR Scanner error:', err);

      let errorMessage = 'Failed to start camera';

      if (err.message) {
        errorMessage += ': ' + err.message;
      } else if (err.name) {
        errorMessage += ': ' + err.name;
      } else if (typeof err === 'string') {
        errorMessage += ': ' + err;
      } else {
        errorMessage += '. Please ensure your browser has camera permissions and try again.';
      }

      setError(errorMessage);
      setStep('initial');
      scannerInitialized.current = false;

      if (scannerRef.current) {
        try {
          await scannerRef.current.clear();
        } catch (clearErr) {
          console.error('Error clearing scanner:', clearErr);
        }
        scannerRef.current = null;
      }
    }
  };

  const stopScanning = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
      scannerRef.current = null;
      scannerInitialized.current = false;
    }
  };

  const cancelScanning = async () => {
    await stopScanning();
    setStep('initial');
  };

  const getCurrentLocation = () => {
    setGettingLocation(true);
    setError('');

    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      setGettingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude);
        setLongitude(position.coords.longitude);
        setGettingLocation(false);
        setIsMapInteractive(false);
      },
      (error) => {
        setError('Failed to get location: ' + error.message);
        setGettingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const toggleMapInteractive = () => {
    setIsMapInteractive(!isMapInteractive);
  };

  const handleLocationChange = (lat: number, lng: number) => {
    setLatitude(lat);
    setLongitude(lng);
  };

  const validateForm = (): boolean => {
    if (!sensorName.trim()) {
      setError('Please enter a sensor name');
      return false;
    }

    if (!scannedCode.trim()) {
      setError('Please scan a QR code');
      return false;
    }

    if (showTypePicker && !selectedTypeId) {
      setError('Please select a sensor type');
      return false;
    }

    if (latitude < -90 || latitude > 90) {
      setError('Invalid latitude value');
      return false;
    }

    if (longitude < -180 || longitude > 180) {
      setError('Invalid longitude value');
      return false;
    }

    return true;
  };

  const saveSensor = async () => {
    if (!user) return;

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      const normalizedLoraId = scannedCode.toUpperCase();

      const { data: existing } = await supabase
        .from('sensors')
        .select('id')
        .eq('sensor_code', normalizedLoraId)
        .maybeSingle();

      if (existing) {
        setError('A sensor with this QR code already exists');
        setLoading(false);
        return;
      }

      const selectedType = sensorTypes.find(t => t.id === selectedTypeId);

      const sensorData: any = {
        sensor_code: normalizedLoraId,
        lora_identifier: normalizedLoraId.toLowerCase(),
        name: sensorName,
        location_lat: latitude,
        location_lng: longitude,
        sensor_type: selectedType?.name || 'multi-sensor',
        status: 'active',
        is_active: true,
        created_by_auth_user: user.id,
      };

      if (showTypePicker && selectedTypeId) {
        sensorData.node_type_id = selectedTypeId;
        sensorData.node_type_name = selectedType?.name;
      }

      if (notes.trim()) {
        sensorData.metadata = { notes };
      }

      const { data: newSensor, error: insertError } = await supabase
        .from('sensors')
        .insert(sensorData)
        .select()
        .single();

      if (insertError) throw insertError;

      if (showFieldPicker && selectedFieldId && newSensor) {
        await supabase.from('field_sensors').insert({
          field_id: selectedFieldId,
          sensor_id: newSensor.id,
          assigned_by: user.id,
        });
      }

      setSuccess('Sensor created successfully!');

      if (onSuccess) {
        setTimeout(() => {
          onSuccess(newSensor);
        }, 1500);
      }
    } catch (err: any) {
      setError('Error creating sensor: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setScannedCode('');
    setSensorName('');
    setSelectedTypeId(null);
    setSelectedFieldId('');
    setNotes('');
    setLatitude(40.7128);
    setLongitude(-74.006);
    setIsMapInteractive(false);
    setError('');
    setSuccess('');
    setStep('initial');
  };

  return (
    <div className="space-y-4">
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

      {step === 'initial' && (
        <>
          <button
            onClick={showConfirmation}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-4 px-4 rounded-lg transition-colors flex items-center justify-center"
          >
            <QrCode className="w-6 h-6 mr-2" />
            Scan QR Code
          </button>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2">Camera Requirements</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Allow camera access when prompted</li>
              <li>• Use HTTPS or localhost for security</li>
              <li>• Ensure no other app is using the camera</li>
              <li>• Modern browser required (Chrome, Safari, etc.)</li>
            </ul>
          </div>
        </>
      )}

      {step === 'confirmation' && (
        <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-blue-100 p-4 rounded-full">
              <QrCode className="w-12 h-12 text-blue-600" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg">Ready to Scan</h3>
            <p className="text-gray-600">
              The sensor creation process will start by scanning a QR code. The camera will now be opened.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={startScanning}
              className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
            >
              OK
            </button>
            <button
              onClick={() => setStep('initial')}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {step === 'scanning' && (
        <div className="space-y-4">
          <div id="qr-reader" className="rounded-lg overflow-hidden"></div>
          <button
            onClick={cancelScanning}
            className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors"
          >
            Cancel Scanning
          </button>
        </div>
      )}

      {step === 'form' && !success && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              QR Code
            </label>
            <div className="bg-gray-50 px-4 py-3 rounded-lg border border-gray-200">
              <p className="font-mono text-sm text-gray-900 break-all">{scannedCode}</p>
            </div>
          </div>

          {showTypePicker && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sensor Type *
              </label>
              <select
                value={selectedTypeId || ''}
                onChange={(e) => setSelectedTypeId(Number(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                <option value="">Select sensor type</option>
                {sensorTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showFieldPicker && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Field
              </label>
              <select
                value={selectedFieldId}
                onChange={(e) => setSelectedFieldId(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                <option value="">No field (optional)</option>
                {fields.map((field) => (
                  <option key={field.id} value={field.id}>
                    {field.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Sensor Name *
            </label>
            <input
              type="text"
              value={sensorName}
              onChange={(e) => setSensorName(e.target.value)}
              placeholder="Enter sensor name"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Location *
            </label>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={getCurrentLocation}
                  disabled={gettingLocation}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  {gettingLocation ? (
                    <Loader className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Navigation className="w-5 h-5 mr-2" />
                      Use Current
                    </>
                  )}
                </button>
                <button
                  onClick={toggleMapInteractive}
                  className={`font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center ${
                    isMapInteractive
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                  }`}
                >
                  <MapPin className="w-5 h-5 mr-2" />
                  {isMapInteractive ? 'Picking...' : 'Pick from Map'}
                </button>
              </div>

              <LocationPicker
                latitude={latitude}
                longitude={longitude}
                onLocationChange={handleLocationChange}
                interactive={isMapInteractive}
              />

              <div className="bg-gray-50 px-4 py-3 rounded-lg border border-gray-200">
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Latitude:</span>
                    <span className="font-mono text-gray-900">{latitude.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Longitude:</span>
                    <span className="font-mono text-gray-900">{longitude.toFixed(6)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={saveSensor}
              disabled={loading}
              className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
            >
              {loading ? (
                <Loader className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Save Sensor
                </>
              )}
            </button>
            <button
              onClick={resetForm}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
