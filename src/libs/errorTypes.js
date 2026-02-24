import { StatusCodes } from 'http-status-codes'

// common errors for all the backend services

export const RequestInputValidationErrorType = {
  name: 'RequestInputValidationError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Please check the request data',
  errorCode: 3001
}

export const ResponseValidationErrorType = {
  name: 'ResponseInputValidationError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: false,
  description: 'Response validation failed please refer json schema of response',
  errorCode: 3002
}

export const SocketRequestInputValidationErrorType = {
  name: 'SocketRequestInputValidationError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Please check the request data',
  errorCode: 3003
}

export const SocketResponseValidationErrorType = {
  name: 'SocketResponseValidationError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: false,
  description: 'Response validation of socket failed please refer json schema of response',
  errorCode: 3004
}

export const InternalServerErrorType = {
  name: 'InternalServerError',
  statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  isOperational: true,
  description: 'Internal Server Error',
  errorCode: 3005
}

export const InvalidSocketArgumentErrorType = {
  name: 'InvalidSocketArgumentError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Please provide, proper arguments eventName, [payloadObject], and [callback]',
  errorCode: 3006
}

export const InvalidCredentialsErrorType = {
  name: 'InvalidCredentials',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Credentials does not match',
  errorCode: 3007
}

export const InvalidTokenErrorType = {
  name: 'InvalidToken',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Either access token not passed or it is expired',
  errorCode: 3008
}

export const InvalidSessionErrorType = {
  name: 'InvalidSession',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'User session is not valid, please re-login',
  errorCode: 3009
}

export const InvalidAccessErrorType = {
  name: 'InvalidAccess',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Permission denied',
  errorCode: 3010
}

export const NonOperationalErrorType = {
  name: 'NonOperationalError',
  statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
  isOperational: false,
  description: 'Error occurred on server',
  errorCode: 3011
}

export const UserNotExistsErrorType = {
  name: 'UserNotExists',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'User does not exists',
  errorCode: 3012
}

export const InvalidActionErrorType = {
  name: 'InvalidAction',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid action',
  errorCode: 3013
}

export const SessionAlreadyStartedErrorType = {
  name: 'SessionAlreadyStarted',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Session already started',
  errorCode: 3014
}

export const SessionNotStartedErrorType = {
  name: 'SessionNotStarted',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Session not started',
  errorCode: 3015
}

export const EmailNotVerifiedErrorType = {
  name: 'EmailNotVerified',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Email not verified',
  errorCode: 3016
}

export const InvalidGameTypeErrorType = {
  name: 'InvalidGameTypeError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'No settings found for the provided game type',
  errorCode: 3017
}

export const InvalidGameRoundErrorType = {
  name: 'InvalidGameRoundError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'No game found for the provided game details',
  errorCode: 3018
}

export const NoRoundRunningErrorType = {
  name: 'NoRoundRunningError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'No round is running as of now',
  errorCode: 3019
}

export const NoPlacedBetFoundErrorType = {
  name: 'NoPlacedBetFoundError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'No placed bet found',
  errorCode: 3020
}

export const AllReadyInsuranceFoundType = {
  name: 'AllReadyInsuranceFound',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Insurance found for this bet',
  errorCode: 3020
}

export const NoWalletFoundErrorType = {
  name: 'NoWalletFoundErrorr',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Wallet not found with the specified data',
  errorCode: 3021
}
export const NotEnoughBalanceErrorType = {
  name: 'NotEnoughBalanceError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'insufficient balance',
  errorCode: 3022
}
export const AutoRateIsInvalidErrorType = {
  name: 'AutoRateIsInvalidError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Auto Rate is not in the limit',
  errorCode: 3023
}
export const BetAmountIsNotInLimitErrorType = {
  name: 'BetAmountIsNotInLimitError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Bet Amount is not in the limits',
  errorCode: 3024
}
export const EmailNotFoundErrorType = {
  name: 'EmailNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Email not Found',
  errorCode: 3025
}

export const UserNotAbove18YearsErrorType = {
  name: 'UserNotAbove18YearsError',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'UserNotAbove18YearsError',
  errorCode: 3026
}

export const InvalidBlockchainAddressErrorType = {
  name: 'InvalidBlockchainAddress',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Blockchain Address',
  errorCode: 3027
}

export const AddressMismatchErrorType = {
  name: 'AddressMismatch',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Given Address And Recovered Address Mismatch',
  errorCode: 3028
}

export const NonceLifetimeExpiredErrorType = {
  name: 'NonceLifetimeExpired',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Nonce Life time Expired',
  errorCode: 3029
}

export const SomethingWentWrongErrorType = {
  name: 'SomethingWentWrong',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Something Went Wrong',
  errorCode: 3030
}

export const AccountNotActiveErrorType = {
  name: 'AccountNotActive',
  statusCode: StatusCodes.UNAUTHORIZED,
  isOperational: true,
  description: 'Account is not active',
  errorCode: 3031
}

export const LoginTokenRequireErrorType = {
  name: 'LoginTokenRequire',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'otp required',
  errorCode: 3032
}

export const UserAlreadyExistsErrorType = {
  name: 'UserAlreadyExists',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'User already exists',
  errorCode: 3033
}

export const PartnerAlreadyExistsErrorType = {
  name: 'PartnerAlreadyExists',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Partner already exists',
  errorCode: 3033
}

export const InvalidVerificationTokenErrorType = {
  name: 'InvalidVerificationToken',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid verification token',
  errorCode: 3034
}

export const UserNotActiveErrorType = {
  name: 'UserNotActive',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'User is blocked, please contact admin.',
  errorCode: 3035
}

export const FileUploadFailedErrorType = {
  name: 'FileUploadFailed',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Image upload failed',
  errorCode: 3036
}

export const EmailAlreadyVerifiedErrorType = {
  name: 'EmailAlreadyVerified',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Email Already verified',
  errorCode: 3037
}

export const InvalidReferralCodeErrorType = {
  name: 'InvalidReferralCode',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Referral Code',
  errorCode: 3038
}

export const InvalidAffiliateCodeErrorType = {
  name: 'InvalidAffiliateCode',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Affiliate Code',
  errorCode: 3039
}

export const RecordNotFoundErrorType = {
  name: 'RecordNotFound',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Record Not Found',
  errorCode: 3040
}

export const WithdrawalRequestAlreadyPendingErrorType = {
  name: 'WithdrawalRequestAlreadyPending',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Withdraw request is already pending',
  errorCode: 3040
}

export const WalletDoesNotBelongToUserErrorType = {
  name: 'WalletDoesNotBelongToUser',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Wallet does not belong to this user',
  errorCode: 3041
}

export const BetAlreadyInProgressErrorType = {
  name: 'BetAlreadyInProgress',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Bet already in progress',
  errorCode: 3042
}

export const ServerSeedNotFoundErrorType = {
  name: 'ServerSeedNotFoundErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Server seed not found, login again',
  errorCode: 3043
}

export const InvalidMineCountErrorType = {
  name: 'InvalidMineCountErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Mine count must be in range 1 to 24',
  errorCode: 3044
}

export const InvalidTileErrorType = {
  name: 'InvalidTileErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Tile must be in range 1 to 25',
  errorCode: 3045
}

export const MineTileAlreadyOpenedErrorType = {
  name: 'MineTileAlreadyOpenedErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Select another tile',
  errorCode: 3046
}

export const NoOpenedTileFoundErrorType = {
  name: 'NoOpenedTileFoundErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'No Opened tile found for this bet',
  errorCode: 3047
}

export const BlackJackPreviousRoundNotCompletedErrorType = {
  name: 'BlackJackPreviousRoundNotCompletedErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Black Jack Game Previous round not completed',
  errorCode: 3049
}

export const BlackJackGameDoubleBetErrorType = {
  name: 'BlackJackGameDoubleBetErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Black Jack Game unable to double the bet',
  errorCode: 3050
}

export const BlackJackGameSplitBetErrorType = {
  name: 'BlackJackGameSplitBetErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Black Jack Game unable to split the bet',
  errorCode: 3051
}

export const BlackJackGameSplitHitErrorType = {
  name: 'BlackJackGameSplitHitErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Black Jack Game unable to draw a card',
  errorCode: 3052
}

export const FavoriteGameExistsErrorType = {
  name: 'FavoriteGameExistsErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Favorite Game Already Exists',
  errorCode: 3053
}

export const FavoriteGameNotFoundErrorType = {
  name: 'FavoriteGameNotFoundErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Favorite Game Not Found',
  errorCode: 3054
}

export const TransactionAlreadyPendingErrorType = {
  name: 'TransactionAlreadyPendingErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Transaction Already Pending',
  errorCode: 3055
}

export const BlackJackGameInsuranceBetAlreadyPlacedErrorType = {
  name: 'BlackJackGameInsuranceBetAlreadyPlacedErrorType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Insurance Bet Already Placed',
  errorCode: 3056
}

export const BlackJackGameInsuranceBetErrorType = {
  name: 'BlackJackGameInsuranceBetErrorType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Black Jack Game unable to place insurance bet',
  errorCode: 3057
}

export const BlackJackGameSplitBetAlreadyPlacedErrorType = {
  name: 'BlackJackGameSplitBetAlreadyPlacedErrorType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Insurance Bet Already Placed',
  errorCode: 3058
}

export const InvalidRoundHashErrorType = {
  name: 'InvalidRoundHashErrorType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Invalid Round Hash',
  errorCode: 3059
}

export const InvalidDiceNumberErrorType = {
  name: 'InvalidDiceNumberError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid dice number provided',
  errorCode: 3052
}

export const InvalidRouletteBetTypeErrorType = {
  name: 'InvalidRouletteBetType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid Roulette Bet Type',
  errorCode: 3053
}

export const BonusNotExistsErrorType = {
  name: 'BonusNotExistsErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Bonus Not Found',
  errorCode: 3063
}
// PrimaryWalletNotFoundErrorType
export const PrimaryWalletNotFoundErrorType = {
  name: 'PrimaryWalletNotFoundErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Primary Wallet Not Found',
  errorCode: 3064
}

export const EmailValidationErrorType = {
  name: 'EmailValidationErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid email address',
  errorCode: 3064
}

export const TryAgainAfterSomeTime = {
  name: 'TryAgainAfterSomeTime',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Please wait. Feedback can be submitted once every 2 hours.',
  errorCode: 3064
}

export const AmountTooLowErrorType = {
  name: 'AmountTooLowErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'The amount is greater than wallet amount',
  errorCode: 3065
}

export const InvalidHostErrorType = {
  name: 'InvalidHostErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Host does not exists',
  errorCode: 3066
}

export const HostNotFoundErrorType = {
  name: 'HostNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Host not found.',
  errorCode: 3067
}

export const UserNotFoundErrorType = {
  name: 'UserNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'User not found.',
  errorCode: 3080
}

export const BetAmountBelowMinimumRangeErrorType = {
  name: 'BetAmountBelowMinimumRange',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'bet amount is below minimum range',
  errorCode: 3066
}

export const BetAmountExceedsMaximumRangeErrorType = {
  name: 'BetAmountExceedsMaximumRange',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'bet amount exceeds maximum range',
  errorCode: 3067
}

export const LiveStreamNotFoundErrorType = {
  name: 'LiveStreamNotFoundErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Live Stream not found for corresponding host',
  errorCode: 3068
}

export const HostIsNotActiveErrorType = {
  name: 'HostIsNotActiveErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Host is not active',
  errorCode: 3069
}
export const LiveStreamAlreadyExistErrorType = {
  name: 'LiveStreamAlreadyExistErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'MeetingId must be unique',
  errorCode: 3070
}
export const RegionNotFoundErrorType = {
  name: 'RegionNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Game is not available for this region.',
  errorCode: 3071
}

export const ChatNotFoundErrorType = {
  name: 'ChatNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Chats not found.',
  errorCode: 3072
}

export const WithdrawIsNotEnableErrorType = {
  name: 'WithdrawIsNotEnableErrorType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Withdraw is not enable',
  errorCode: 3073
}
export const WebSiteDownErrorType = {
  name: 'WebSiteDownFromAdminEnd',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Website is disabled from admin end',
  errorCode: 3074
}
export const InvalidRatingErrorType = {
  name: 'InvalidRating',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Invalid rating code provided',
  errorCode: 3075
}
export const RatingNotFound = {
  name: 'RatingNotFound',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'rating not found',
  errorCode: 3076
}
export const InvalidReactionType = {
  name: 'InvalidReactionType',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'invalid reaction type provided',
  errorCode: 3076
}
export const AccessDenied = {
  name: 'AccessDenied',
  statusCode: StatusCodes.FORBIDDEN,
  isOperational: true,
  description: 'Access denied: Only US users are allowed',
  errorCode: 3077
}

export const InvalidMeetingErrorType = {
  name: 'InvalidMeetingErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'MeetingId not found',
  errorCode: 3078
}

export const InvalidPasswordErrorType = {
  name: 'InvalidPasswordErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Invalid meeting Password',
  errorCode: 3079
}

export const NotEligibleForRedemption = {
  name: 'NotEligibleForRedemption',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'User is not eligible for redemption',
  errorCode: 3080
}

export const RedemptionCallbackError = {
  name: 'RedemptionCallbackError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Failed to process redemption callback',
  errorCode: 3081
}

export const InvalidSignatureError = {
  name: 'InvalidSignatureError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Webhook signature verification failed',
  errorCode: 3082
}

export const MissingRawBodyError = {
  name: 'MissingRawBodyError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Raw body is required for signature verification',
  errorCode: 3083
}

export const DailyRedemptionLimitExceededError = {
  name: 'DailyRedemptionLimitExceededError',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'User has exceeded the daily redemption limit',
  errorCode: 3084
}

export const MinimumAmountNotMetErrorType = {
  name: 'MinimumAmountNotMet',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Minimum withdrawal amount not met',
  errorCode: 3085
}

export const GameNotFoundErrorType = {
  name: 'GameNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Game not found or not available',
  errorCode: 3086
}

export const HostLiveStreamingIsNotActiveErrorType = {
  name: 'HostLiveStreamingIsNotActiveErrorType',
  statusCode: StatusCodes.BAD_REQUEST,
  isOperational: true,
  description: 'Host live streaming is not active',
  errorCode: 3087
}

export const ActiveLiveStreamNotFoundErrorType = {
  name: 'ActiveLiveStreamNotFoundErrorType',
  statusCode: StatusCodes.NOT_FOUND,
  isOperational: true,
  description: 'Active live stream not found',
  errorCode: 3088
}
