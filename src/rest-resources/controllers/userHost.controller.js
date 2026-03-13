import { sendResponse } from '../../helpers/response.helpers'
import GetHostDetailsService from '../../services/userHost/getHostDetails.service'
import GetLiveStreamDetailsService from '../../services/userHost/getLiveStreamDetails.service'
import EndLiveStreamService from '../../services/userHost/endLiveStream.service'
import GetAllChatService from '../../services/userHost/getAllChat.service'
import getRatingInfoService from '../../services/userHost/getRatingInfo.service'
import DeleteLiveStreamService from '../../services/userHost/getAllDeletedLiveStream.service'
import EnableHostLiveStreamingService from '../../services/userHost/enableHostLiveStream.service'
import PublishUserHostLiveStreamService from '../../services/userHost/publishLiveStream.service'
import UserHostChatService from '../../services/userHost/hostChat.service'
import GetUserHostTipTransactionService from '../../services/userHost/getHostTipTransaction.service'
import UploadStreamProfileService from '../../services/userHost/uploadStreamImage.service'
import GetZegoCloudTokenService from '../../services/userHost/getZegoCloudToken.service'
import LiveStreamFeedbackService from '../../services/userHost/liveStreamFeedback.service'
import GetLiveStreamIsLikeStatusService from '../../services/userHost/liveStreamIsLikeStatus.service'
import GetLikeCount from '../../services/userHost/isLikeCount.service'
import GetBetDetails from '../../services/userHost/getBetDetails.service'
import GetTotalLikeCount from '../../services/userHost/getTotalLikeCount.service'
import UpdateLiveStreamDetailsService from '../../services/userHost/UpdateLiveStreamDetails.service'
import SelectGameService from '../../services/userHost/selectGame.service'
import DeselectGameService from '../../services/userHost/deselectGame.service'
import GetStreamByUsernameService from '../../services/userHost/getStreamByUsername.service'
import GetStreamStateService from '../../services/userHost/getStreamState.service'
import GetGuestZegoCloudTokenService from '../../services/userHost/getGuestZegoCloudToken.service'
import GuestPublishLiveStreamService from '../../services/userHost/guestPublishLiveStream.service'
import GuestSelectGameService from '../../services/userHost/guestSelectGame.service'
import GuestEndLiveStreamService from '../../services/userHost/guestEndLiveStream.service'
import GuestUpdateLiveStreamDetailsService from '../../services/userHost/guestUpdateLiveStreamDetails.service'
import GuestStreamHeartbeatService from '../../services/userHost/guestStreamHeartbeat.service'

export default class UserHostController {
  static async endLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await EndLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getAllChat (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllChatService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async enableHost (req, res, next) {
    try {
      const { result, successful, errors } = await EnableHostLiveStreamingService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getRatingInfo (req, res, next) {
    try {
      const { result, successful, errors } = await getRatingInfoService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async liveStreamFeedback (req, res, next) {
    try {
      const { result, successful, errors } = await LiveStreamFeedbackService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async deleteLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await DeleteLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getHostDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetHostDetailsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getLiveStreamDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetLiveStreamDetailsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async publishLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await PublishUserHostLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createChat (req, res, next) {
    try {
      const { result, successful, errors } = await UserHostChatService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getHostTipTransaction (req, res, next) {
    try {
      const { result, successful, errors } = await GetUserHostTipTransactionService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async uploadStreamProfile (req, res, next) {
    try {
      const { result, successful, errors } = await UploadStreamProfileService.execute({ ...req.body, imageFile: req.files[0] }, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getZegoToken (req, res, next) {
    try {
      const { result, successful, errors } = await GetZegoCloudTokenService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getIsLikeStatus (req, res, next) {
    try {
      const { result, successful, errors } = await GetLiveStreamIsLikeStatusService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async isLikeCount (req, res, next) {
    try {
      const { result, successful, errors } = await GetLikeCount.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async betDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetBetDetails.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async totalLikeCount (req, res, next) {
    try {
      const { result, successful, errors } = await GetTotalLikeCount.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async updateLiveStreamDetails (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateLiveStreamDetailsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async selectGame (req, res, next) {
    try {
      const { result, successful, errors } = await SelectGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async deselectGame (req, res, next) {
    try {
      const { result, successful, errors } = await DeselectGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getStreamByUsername (req, res, next) {
    try {
      const { result, successful, errors } = await GetStreamByUsernameService.execute(req.params, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getStreamState (req, res, next) {
    try {
      const { result, successful, errors } = await GetStreamStateService.execute(req.params, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getGuestZegoToken (req, res, next) {
    try {
      const { result, successful, errors } = await GetGuestZegoCloudTokenService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async guestPublishStream (req, res, next) {
    try {
      const { result, successful, errors } = await GuestPublishLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async guestSelectGame (req, res, next) {
    try {
      const { result, successful, errors } = await GuestSelectGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async guestEndStream (req, res, next) {
    try {
      const { result, successful, errors } = await GuestEndLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async guestUpdateLiveStreamDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GuestUpdateLiveStreamDetailsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async guestStreamHeartbeat (req, res, next) {
    try {
      const { result, successful, errors } = await GuestStreamHeartbeatService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
