import models, { sequelize } from '../../db/models'
import { InvalidTokenErrorType } from '../../libs/errorTypes';
import SystemSettings from '../../db/models/systemSetting.model'; // A

export default async function databaseFieldCheckMiddleware(req, res, next) {
  try {
    const systemSetting = await models.SystemSettings.findOne();

    if (!systemSetting) {
      return res.status(500).json({
        error: "ConfigurationError",
        message: "System settings not found. Please check the configuration.",
      });
    }

    if (systemSetting.isShutdown === true) {
      return res.status(403).json({
        error: "AccessDenied",
        message: "The system is currently shut down. Access is restricted.",
      });
    }

    next();
  } catch (err) {
    console.error("Error in databaseFieldCheckMiddleware:", err);
    return res.status(500).json({
      error: "ServerError",
      message: "An error occurred while verifying system settings.",
    });
  }
}
  