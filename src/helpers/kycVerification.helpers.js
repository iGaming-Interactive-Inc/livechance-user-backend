import axios from 'axios';
import crypto from 'crypto';
import config from '../configs/app.config'
// Sign the request based on Sumsub’s guidelines
export const createSignature = ({ method, path, body, secretKey }) => {
  const timeStamp = Math.floor(Date.now() / 1000).toString();
  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(timeStamp + method.toUpperCase() + path + body)
    .digest('hex');

  return { timeStamp, signature };
};

export const createAccessToken = async ({
  externalUserId,
  levelName,
  ttlInSecs = 600,
  secretKey,
  appToken
}) => {
  const method = 'POST';
  const path = '/resources/accessTokens/sdk';
  const bodyObj = {
    ttlInSecs,
    userId: externalUserId,
    levelName
    // you can optionally add applicantIdentifiers here
  };
  const body = JSON.stringify(bodyObj);
  const { timeStamp, signature } = createSignature({
    method,
    path,
    body,
    secretKey
  });

  try {
    const response = await axios({
      method,
      // url: `https://api.sumsub.com${path}`,
      url: `${config.get('kyc_verification.base_api_url')}${path}`,
      headers: {
        'Content-Type': 'application/json',
        'X-App-Token': appToken,
        'X-App-Access-Sig': signature,
        'X-App-Access-Ts': timeStamp
      },
      data: body
    });

    return response.data; // { token, userId }
  } catch (error) {
    console.error('Error generating access token:', error.response?.data || error);
    throw error;
  }
};
