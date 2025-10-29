import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      fields: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          geometry: any;
          area: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          geometry: any;
          area?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          geometry?: any;
          area?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      sensors: {
        Row: {
          id: string;
          sensor_code: string;
          sensor_type: string;
          device_eui: string | null;
          metadata: any;
          status: string;
          name: string | null;
          location_lat: number | null;
          location_lng: number | null;
          user_id: number | null;
          node_type_id: number | null;
          lora_identifier: string | null;
          battery: number | null;
          field_id_external: string | null;
          field_name: string | null;
          import_source: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sensor_code: string;
          sensor_type?: string;
          device_eui?: string | null;
          metadata?: any;
          status?: string;
          name?: string | null;
          location_lat?: number | null;
          location_lng?: number | null;
          user_id?: number | null;
          node_type_id?: number | null;
          lora_identifier?: string | null;
          battery?: number | null;
          field_id_external?: string | null;
          field_name?: string | null;
          import_source?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sensor_code?: string;
          sensor_type?: string;
          device_eui?: string | null;
          metadata?: any;
          status?: string;
          name?: string | null;
          location_lat?: number | null;
          location_lng?: number | null;
          user_id?: number | null;
          node_type_id?: number | null;
          lora_identifier?: string | null;
          battery?: number | null;
          field_id_external?: string | null;
          field_name?: string | null;
          import_source?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      sensor_types: {
        Row: {
          id: number;
          name: string;
          created_at: string;
        };
        Insert: {
          id: number;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: number;
          name?: string;
          created_at?: string;
        };
      };
      users: {
        Row: {
          id: number;
          email: string;
          name: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          email: string;
          name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          email?: string;
          name?: string | null;
          created_at?: string;
        };
      };
      import_sessions: {
        Row: {
          id: string;
          status: string;
          sensors_imported: number;
          current_page: number;
          error_message: string | null;
          started_at: string;
          completed_at: string | null;
          last_url_called: string | null;
          last_payload_sent: any;
          last_response_status: number | null;
          last_response_body: any;
          authorization_header_masked: string | null;
          request_headers: any;
          debug_timestamp: string | null;
        };
        Insert: {
          id?: string;
          status?: string;
          sensors_imported?: number;
          current_page?: number;
          error_message?: string | null;
          started_at?: string;
          completed_at?: string | null;
          last_url_called?: string | null;
          last_payload_sent?: any;
          last_response_status?: number | null;
          last_response_body?: any;
          authorization_header_masked?: string | null;
          request_headers?: any;
          debug_timestamp?: string | null;
        };
        Update: {
          id?: string;
          status?: string;
          sensors_imported?: number;
          current_page?: number;
          error_message?: string | null;
          started_at?: string;
          completed_at?: string | null;
          last_url_called?: string | null;
          last_payload_sent?: any;
          last_response_status?: number | null;
          last_response_body?: any;
          authorization_header_masked?: string | null;
          request_headers?: any;
          debug_timestamp?: string | null;
        };
      };
      sensor_measurements: {
        Row: {
          id: string;
          sensor_id: string;
          timestamp: string;
          soil_temperature: number | null;
          soil_moisture: number | null;
          soil_conductivity: number | null;
          air_temperature: number | null;
          air_humidity: number | null;
          battery_voltage: number | null;
          sensor_type: string | null;
          source_application: string;
          raw_payload: any;
          created_at: string;
        };
        Insert: {
          id?: string;
          sensor_id: string;
          timestamp: string;
          soil_temperature?: number | null;
          soil_moisture?: number | null;
          soil_conductivity?: number | null;
          air_temperature?: number | null;
          air_humidity?: number | null;
          battery_voltage?: number | null;
          sensor_type?: string | null;
          source_application: string;
          raw_payload?: any;
          created_at?: string;
        };
        Update: {
          id?: string;
          sensor_id?: string;
          timestamp?: string;
          soil_temperature?: number | null;
          soil_moisture?: number | null;
          soil_conductivity?: number | null;
          air_temperature?: number | null;
          air_humidity?: number | null;
          battery_voltage?: number | null;
          sensor_type?: string | null;
          source_application?: string;
          raw_payload?: any;
          created_at?: string;
        };
      };
      measurement_import_sessions: {
        Row: {
          id: string;
          status: string;
          applications_processed: any;
          total_parsed: number;
          total_persisted: number;
          started_at: string;
          completed_at: string | null;
          error_message: string | null;
          last_timestamp_by_app: any;
          request_logs: any;
        };
        Insert: {
          id?: string;
          status?: string;
          applications_processed?: any;
          total_parsed?: number;
          total_persisted?: number;
          started_at?: string;
          completed_at?: string | null;
          error_message?: string | null;
          last_timestamp_by_app?: any;
          request_logs?: any;
        };
        Update: {
          id?: string;
          status?: string;
          applications_processed?: any;
          total_parsed?: number;
          total_persisted?: number;
          started_at?: string;
          completed_at?: string | null;
          error_message?: string | null;
          last_timestamp_by_app?: any;
          request_logs?: any;
        };
      };
      field_sensors: {
        Row: {
          id: string;
          field_id: string;
          sensor_id: string;
          assigned_at: string;
          assigned_by: string;
        };
        Insert: {
          id?: string;
          field_id: string;
          sensor_id: string;
          assigned_at?: string;
          assigned_by: string;
        };
        Update: {
          id?: string;
          field_id?: string;
          sensor_id?: string;
          assigned_at?: string;
          assigned_by?: string;
        };
      };
      sensor_readings: {
        Row: {
          id: string;
          sensor_id: string;
          reading_data: any;
          temperature: number | null;
          humidity: number | null;
          soil_moisture: number | null;
          received_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          sensor_id: string;
          reading_data: any;
          temperature?: number | null;
          humidity?: number | null;
          soil_moisture?: number | null;
          received_at: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          sensor_id?: string;
          reading_data?: any;
          temperature?: number | null;
          humidity?: number | null;
          soil_moisture?: number | null;
          received_at?: string;
          created_at?: string;
        };
      };
      alarm_rules: {
        Row: {
          id: string;
          sensor_id: string;
          user_id: string;
          parameter_name: string;
          operator: 'greater_than' | 'less_than' | 'equals';
          threshold_value: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sensor_id: string;
          user_id: string;
          parameter_name: string;
          operator: 'greater_than' | 'less_than' | 'equals';
          threshold_value: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sensor_id?: string;
          user_id?: string;
          parameter_name?: string;
          operator?: 'greater_than' | 'less_than' | 'equals';
          threshold_value?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      alarms: {
        Row: {
          id: string;
          alarm_rule_id: string;
          sensor_reading_id: string;
          actual_value: number;
          is_acknowledged: boolean;
          acknowledged_at: string | null;
          acknowledged_by: string | null;
          triggered_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          alarm_rule_id: string;
          sensor_reading_id: string;
          actual_value: number;
          is_acknowledged?: boolean;
          acknowledged_at?: string | null;
          acknowledged_by?: string | null;
          triggered_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          alarm_rule_id?: string;
          sensor_reading_id?: string;
          actual_value?: number;
          is_acknowledged?: boolean;
          acknowledged_at?: string | null;
          acknowledged_by?: string | null;
          triggered_at?: string;
          created_at?: string;
        };
      };
    };
  };
};
