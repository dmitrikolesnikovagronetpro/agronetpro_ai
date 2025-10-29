import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Layout from '../components/Layout';
import { Download, TestTube, Hash, Loader, CheckCircle, XCircle } from 'lucide-react';
import { TTNLoaderSection } from '../components/TTNLoader/TTNLoaderSection';

export default function Settings() {
  const navigate = useNavigate();
  const [hashingPasswords, setHashingPasswords] = useState(false);
  const [hashResult, setHashResult] = useState<{ success: boolean; message: string; count?: number } | null>(null);

  const handleHashPasswords = async () => {
    setHashingPasswords(true);
    setHashResult(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/hash-empty-passwords`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        setHashResult({
          success: true,
          message: data.message || `Updated ${data.updated_count} user entries`,
          count: data.updated_count,
        });
      } else {
        setHashResult({
          success: false,
          message: data.error || 'Failed to hash passwords',
        });
      }
    } catch (error: any) {
      setHashResult({
        success: false,
        message: error.message || 'An error occurred',
      });
    } finally {
      setHashingPasswords(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Settings</h1>
          <p className="text-gray-600">Manage application settings</p>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-sm">
          <h2 className="font-semibold text-gray-900 mb-3">Data Management</h2>
          <button
            onClick={() => navigate('/import')}
            className="w-full bg-blue-50 hover:bg-blue-100 text-blue-600 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center mb-3"
          >
            <Download className="w-5 h-5 mr-2" />
            Import Sensors and Measurements
          </button>
          <button
            onClick={() => navigate('/test-scenarios')}
            className="w-full bg-purple-50 hover:bg-purple-100 text-purple-600 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
          >
            <TestTube className="w-5 h-5 mr-2" />
            Open Test Scenarios
          </button>
        </div>

        <div className="bg-white rounded-xl p-4 shadow-sm">
          <h2 className="font-semibold text-gray-900 mb-3">User Management</h2>

          <button
            onClick={handleHashPasswords}
            disabled={hashingPasswords}
            className="w-full bg-green-50 hover:bg-green-100 disabled:bg-gray-100 text-green-600 disabled:text-gray-400 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
          >
            {hashingPasswords ? (
              <>
                <Loader className="w-5 h-5 mr-2 animate-spin" />
                Hashing Passwords...
              </>
            ) : (
              <>
                <Hash className="w-5 h-5 mr-2" />
                Hash Empty Passwords
              </>
            )}
          </button>

          {hashResult && (
            <div className={`mt-3 p-3 rounded-lg flex items-start ${
              hashResult.success
                ? 'bg-green-50 text-green-800'
                : 'bg-red-50 text-red-800'
            }`}>
              {hashResult.success ? (
                <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-medium">
                  {hashResult.success ? 'Success!' : 'Error'}
                </p>
                <p className="text-sm mt-1">{hashResult.message}</p>
                {hashResult.success && hashResult.count !== undefined && (
                  <p className="text-sm mt-1 font-semibold">
                    Updated {hashResult.count} user {hashResult.count === 1 ? 'entry' : 'entries'}
                  </p>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-500 mt-3">
            This will hash passwords for all users where the password field is empty, using their email as the source.
          </p>
        </div>

        <TTNLoaderSection />

        <div className="bg-gray-100 rounded-xl p-4">
          <h3 className="font-semibold text-gray-900 mb-2">Farm Manager</h3>
          <p className="text-sm text-gray-600">Version 1.0.0</p>
          <p className="text-xs text-gray-500 mt-2">
            IoT-powered farm management system
          </p>
        </div>
      </div>
    </Layout>
  );
}
