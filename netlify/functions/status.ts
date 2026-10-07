export const handler = async () => {
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    },
    body: JSON.stringify({
      app: 'سوق الشغل',
      status: 'operational',
      environment: 'Netlify Serverless',
      time: new Date().toISOString()
    })
  };
};
