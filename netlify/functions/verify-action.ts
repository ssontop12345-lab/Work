interface HandlerEvent {
  httpMethod: string;
  body: string | null;
  headers: Record<string, string>;
}

interface HandlerResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

export const handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    const data = event.body ? JSON.parse(event.body) : {};
    const { action, code } = data;

    // Action validation
    if (action === 'validate-management-code') {
      const isValidFormat = typeof code === 'string' && /^SQ-[A-Z0-9]{8}$/i.test(code.trim());
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          isValidFormat,
          code: code ? code.trim().toUpperCase() : null,
          timestamp: Date.now()
        })
      };
    }

    if (action === 'validate-publish-code') {
      const isValidFormat = typeof code === 'string' && /^PUB-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code.trim());
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          isValidFormat,
          code: code ? code.trim().toUpperCase() : null,
          timestamp: Date.now()
        })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'سوق الشغل — وظائف وفرص عمل في العراق Netlify Serverless Gateway',
        timestamp: Date.now()
      })
    };
  } catch (err: any) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: err.message || 'Invalid request' })
    };
  }
};
