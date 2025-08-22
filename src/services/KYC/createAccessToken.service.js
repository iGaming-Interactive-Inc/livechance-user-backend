import { createAccessToken } from '../../helpers/kycVerification.helpers';
import ServiceBase from '../../libs/serviceBase';
import config from '../../configs/app.config';

export default class CreateAccessToken extends ServiceBase {
  async run() {
    const {
      dbModels: { User: UserModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context;

    const user = await UserModel.findOne({
      where: { id: userId },
      transaction: sequelizeTransaction
    });
    console.log('USER ID:', user.id);

    try {
      const secretKey = config.get('kyc_verification.sumsub_secret_key');
      const appToken = config.get('kyc_verification.sumsub_app_token');

      const response = await createAccessToken({
        externalUserId: String(user.id),
        levelName: 'basic-kyc-level',
        ttlInSecs: 600,
        secretKey,
        appToken
      });

      console.log('Access Token Response:', response);
      return response;
    } catch (error) {
      console.error('Error in createAccessToken service:', error);
      this.addError('InternalServerErrorType', error);
    }
  }
}
