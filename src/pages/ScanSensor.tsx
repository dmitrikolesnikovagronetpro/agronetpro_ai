import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import SensorCreateQR from '../components/sensors/SensorCreateQR';

export default function ScanSensor() {
  const navigate = useNavigate();

  return (
    <Layout>
      <div className="p-4 space-y-4 pb-20">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Add Sensor</h1>
          <p className="text-gray-600">Create a new sensor by scanning its QR code</p>
        </div>

        <SensorCreateQR
          onSuccess={() => {
            navigate('/');
          }}
        />
      </div>
    </Layout>
  );
}
