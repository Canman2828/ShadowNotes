import { NextResponse } from 'next/server';
import { getDatabaseInfo } from '../../../lib/db-init.js';

/**
 * CORS headers configuration
 */
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

/**
 * Handle OPTIONS requests for CORS preflight
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * Health check endpoint
 * Returns the status of the API and database connection
 */
export async function GET() {
  try {
    const dbInfo = await getDatabaseInfo();
    
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      api: {
        status: 'operational',
        version: '1.0.0',
      },
      database: dbInfo,
      environment: process.env.NODE_ENV || 'development',
    };

    return NextResponse.json(healthStatus, { 
      status: 200, 
      headers: corsHeaders 
    });
  } catch (error) {
    console.error('Health check failed:', error);
    
    const errorStatus = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      api: {
        status: 'operational',
        version: '1.0.0',
      },
      database: {
        status: 'error',
        error: (error as Error).message,
      },
      environment: process.env.NODE_ENV || 'development',
    };

    return NextResponse.json(errorStatus, { 
      status: 503, 
      headers: corsHeaders 
    });
  }
}