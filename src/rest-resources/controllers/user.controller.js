import { sendResponse } from '../../helpers/response.helpers'
import AuthenticateTokenFirstTimeService from '../../services/user/authenticateTokenFirstTime.service'
import ChangePasswordService from '../../services/user/changePassword.service'
import CheckAuthenticatedUserAddressService from '../../services/user/checkAuthenticatedUserAddress.service'
import CheckUserAddressService from '../../services/user/checkUserAddress.service'
import DeactivateService from '../../services/user/deactivate.service'
import DeactivateTwoFactorAuthenticationService from '../../services/user/deactivateTwoFactorAuthentication.service'
import ForgotPasswordService from '../../services/user/forgotPassword.service'
import GenerateReferralCodeService from '../../services/user/generateReferralCode.service'
import GenerateSecretCodeService from '../../services/user/generateSecretCode.service'
import GetUserDetailService from '../../services/user/getUserDetail.service'
import LoginService from '../../services/user/login.service'
// import LoginAuthenticatedUserWithMetaMaskService from '../../services/user/loginAuthenticatedUserWithMetaMask.service'
// import LoginWithMetaMaskService from '../../services/user/loginWithMetaMask.service'
import LogoutService from '../../services/user/logout.service'
import SendVerifyEmailService from '../../services/user/sendVerifyEmail.service'
import SetPrimaryWalletService from '../../services/user/setPrimaryWallet.service'
import SignupService from '../../services/user/signup.service'
import UpdateEmailService from '../../services/user/updateEmail.service'
import UpdatePhoneService from '../../services/user/updatePhone.service'
import UpdateProfileService from '../../services/user/updateProfile.service'
import UploadProfilePhotoService from '../../services/user/uploadProfilePhoto.service'
import VerifyEmailTokenService from '../../services/user/verifyEmailToken.service'
import VerifyPasswordTokenService from '../../services/user/verifyPasswordToken.service'
import VerifyPhoneNumberService from '../../services/user/verifyPhoneNumber.service'
import TransactionListService from '../../services/user/transactionList.service'
import CreateVisitedUserDetailsService from '../../services/user/createVisitedUserDetails.service'
import CreateFeedbackService from '../../services/user/createFeedback.service'
import CreatePartnerService from '../../services/user/createPartner.service'
import GenerateZegoTokenService from '../../services/user/generateZegoToken.service'
import DefaultBetService from '../../services/user/createDefaultBet.service'
import GetDefaultBetSettingsService from '../../services/user/getAllDefaultBetSettings.service'
import ToggleCurrencyService from '../../services/user/toggleCurrency.service'
import JoinAStreamService from '../../services/user/joinAStream.service'
import CreatePlayerDefaultBetSettingsService from '../../services/user/createPlayerDefaultBetSettings.service'
import GetPlayerDefaultDetailsService from '../../services/user/getPlayerDefaultDetails.service'
import GetReferralCommissionService from '../../services/user/getReferralCommissions.service'
/**
 * User Controller for handling all the request of /user path
 *
 * @export
 * @class UserController
 */
export default class UserController {
  /**
 * This resolver is responsible to fetch current logged in user's detail
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async getUserDetail (req, res, next) {
    try {
      const { result, successful, errors } = await GetUserDetailService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /signup path
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
   */
  static async signup (req, res, next) {
    try {
      const { result, successful, errors } = await SignupService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It will allow a user to login
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async login (req, res, next) {
    try {
      const { result, successful, errors } = await LoginService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It will allow a user to login
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async checkUserAddress (req, res, next) {
    try {
      const { result, successful, errors } = await CheckUserAddressService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It will allow a user to login
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async checkAuthenticatedUserAddress (req, res, next) {
    try {
      const { result, successful, errors } = await CheckAuthenticatedUserAddressService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
//  * It will allow a user to login with meta mask
//   * @static
//   * @param {object} req - object contains all the request params sent from the client
//   * @param {object} res - object contains all the response params sent to the client
//   * @param {function} next - function to execute next middleware
//   * @memberof UserController
//  */
//   static async loginWithMetaMask (req, res, next) {
//     try {
//       const { result, successful, errors } = await LoginWithMetaMaskService.execute(req.body, req.context)
//       sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
//     } catch (error) {
//       next(error)
//     }
//   }

//   /**
//  * It will allow a user to login with meta mask
//   * @static
//   * @param {object} req - object contains all the request params sent from the client
//   * @param {object} res - object contains all the response params sent to the client
//   * @param {function} next - function to execute next middleware
//   * @memberof UserController
//  */
//   static async loginAuthenticatedUserWithMetaMask (req, res, next) {
//     try {
//       const { result, successful, errors } = await LoginAuthenticatedUserWithMetaMaskService.execute(req.body, req.context)
//       sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
//     } catch (error) {
//       next(error)
//     }
//   }

  /**
   * This will change password of the authenticated user.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
   */
  static async changePassword (req, res, next) {
    try {
      const { result, successful, errors } = await ChangePasswordService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * It is responsible for updating the user's email of the authenticated user, and will
   * send email verification token on the user's new email.
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof UserController
   */
  static async updateEmail (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateEmailService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for updating the user's phone of the authenticated user, and will
 * send otp on the user's new phone number.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async updatePhone (req, res, next) {
    try {
      const { result, successful, errors } = await UpdatePhoneService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for updating the user's profile of the authenticated user
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async updateProfile (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateProfileService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for verifying user's email, if the given token and userId
 * matches the original one.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async verifyEmailToken (req, res, next) {
    try {
      const { result, successful, errors } = await VerifyEmailTokenService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for verifying user's email, if the given token and userId
 * matches the original one.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async sendVerifyEmail (req, res, next) {
    try {
      const { result, successful, errors } = await SendVerifyEmailService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for verifying user's phone number, if the
 * given otp matches the original one.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async verifyPhoneNumber (req, res, next) {
    try {
      const { result, successful, errors } = await VerifyPhoneNumberService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for soft deleting a user
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async deactivate (req, res, next) {
    try {
      const { result, successful, errors } = await DeactivateService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for sending reset password token to the user's email
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async forgotPassword (req, res, next) {
    try {
      const { result, successful, errors } = await ForgotPasswordService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for verifying user's password token, if the given token and userId
 * matches the original one.
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async verifyPasswordToken (req, res, next) {
    try {
      const { result, successful, errors } = await VerifyPasswordTokenService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async uploadProfilePhoto (req, res, next) {
    try {
      const { result, successful, errors } = await UploadProfilePhotoService.execute(req.files, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's the user logout
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async logout (req, res, next) {
    try {
      const { result, successful, errors } = await LogoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's the user generate secret code and qr code for 2 factor authentication
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async generateSecretCode (req, res, next) {
    try {
      const { result, successful, errors } = await GenerateSecretCodeService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's the user to authenticate token for the first time when user enable the 2 factor authentication
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async authenticateTokenFirstTime (req, res, next) {
    try {
      const { result, successful, errors } = await AuthenticateTokenFirstTimeService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's deactivate two factor authentication for user
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async deactivateTwoFactorAuthentication (req, res, next) {
    try {
      const { result, successful, errors } = await DeactivateTwoFactorAuthenticationService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's the user to set primay wallet
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async setPrimaryWallet (req, res, next) {
    try {
      const { result, successful, errors } = await SetPrimaryWalletService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's the user to generate referral code
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async generateReferral (req, res, next) {
    try {
      const { result, successful, errors } = await GenerateReferralCodeService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's get user transaction list
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async transactionList (req, res, next) {
    try {
      const { result, successful, errors } = await TransactionListService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Let's get user email or promoCode details
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async createVisitedUserDetails (req, res, next) {
    try {
      const { result, successful, errors } = await CreateVisitedUserDetailsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /create-feedback path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof UserController
   */
  static async createUserFeedback (req, res, next) {
    try {
      const { result, successful, errors } = await CreateFeedbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for /create-partner path
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof UserController
   */
  static async createPartner (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePartnerService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to generate the request for zego token
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof UserController
   */
  static async getZegoToken (req, res, next) {
    try {
      const { result, successful, errors } = await GenerateZegoTokenService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createDefaultBetSettings (req, res, next) {
    try {
      const { result, successful, errors } = await DefaultBetService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getDefaultBetSettings (req, res, next) {
    try {
      const { result, successful, errors } = await GetDefaultBetSettingsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * It is responsible for updating the user's profile of the authenticated user
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof UserController
 */
  static async updateCoin (req, res, next) {
    try {
      const { result, successful, errors } = await ToggleCurrencyService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async joinAStream (req, res, next) {
    try {
      const { result, successful, errors } = await JoinAStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createPlayerDefaultBetSettings (req, res, next) {
    try {
      const { result, successful, errors } = await CreatePlayerDefaultBetSettingsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async playerBetDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetPlayerDefaultDetailsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * This controller is responsible for fetching referral commission details
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof UserController
   */
  static async getUserCommissionDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetReferralCommissionService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
