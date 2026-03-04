// SOCKET RELATED

export const SOCKET_NAMESPACES = {
  DEMO: '/demo',
  WALLET: '/wallet',
  CRASH_GAME: '/crash-game',
  BLACKJACK_GAME: '/blackJack-game',
  ROULETTE_GAME: '/roulette-game',
  DICE_GAME: '/dice-game',
  LIVE_CHATS: '/live-chat',
  ANNOUNCEMENT: '/announcement',
  ATOMIC_ROULETTE: '/atomic-roulette',
  HOST_WALLET: '/host-wallet',
  TRANSACTION: '/transaction',
  LIVE_WINS: '/live-wins',
  SYSTEM: '/system',
  BONUS: '/bonus',
  BET_BEHIND: '/bet-behind'
}

export const SOCKET_EMITTERS = {
  DEMO_HELLO_WORLD: SOCKET_NAMESPACES.DEMO + '/helloWorld',
  WALLET_USER_WALLET_BALANCE: SOCKET_NAMESPACES.WALLET + '/userWalletBalance',
  CRASH_GAME_PLACED_BETS: SOCKET_NAMESPACES.CRASH_GAME + '/placedBets',
  BLACKJACK_GAME_BET: SOCKET_NAMESPACES.BLACKJACK_GAME + '/getBets',
  ROULETTE_GAME_BET: SOCKET_NAMESPACES.ROULETTE_GAME + '/getBets',
  DICE_GAME_BET: SOCKET_NAMESPACES.DICE_GAME + '/getBets',
  LIVE_CHATS_VIEW: SOCKET_NAMESPACES.LIVE_CHATS + '/viewLiveChats',
  LIVE_ANNOUNCEMENT: SOCKET_NAMESPACES.ANNOUNCEMENT + '/liveAnnouncement',
  ATOMIC_ROULETTE_PLACED_BETS: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/placedBets',
  ATOMIC_ROULETTE_HOST_PLACED_BETS: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/hostPlacedBets',
  HOST_WALLET_USER_WALLET_BALANCE: SOCKET_NAMESPACES.HOST_WALLET + '/hostWalletBalance',
  TRANSACTION: SOCKET_NAMESPACES.TRANSACTION + '/tipTransaction',
  HOST_CURRENT_PLACED_BETS: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/hostCurrentPlacedBets',
  ATOMIC_ROULETTE_TOP_BETS: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/topBets',
  ATOMIC_ROULETTE_STREAM_ENDED: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/streamEnded',
  ATOMIC_ROULETTE_GAME_SELECTED: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/gameSelected',
  ATOMIC_ROULETTE_GAME_DESELECTED: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/gameDeselected',
  LIVE_WINS_VIEW: SOCKET_NAMESPACES.LIVE_WINS + '/viewLiveWins',
  LEADERBOARD_VIEW: SOCKET_NAMESPACES.SYSTEM + '/leaderboardByGame',
  BONUS_USER_BONUS_AMOUNT: SOCKET_NAMESPACES.BONUS + '/userBonusAmount',
  BET_BEHIND_ROUND_STARTED: SOCKET_NAMESPACES.BET_BEHIND + '/roundStarted',
  BET_BEHIND_ROUND_RESOLVED: SOCKET_NAMESPACES.BET_BEHIND + '/roundResolved',
  BET_BEHIND_ROUND_REFUNDED: SOCKET_NAMESPACES.BET_BEHIND + '/roundRefunded',
  BET_BEHIND_VIEWER_JOINED: SOCKET_NAMESPACES.BET_BEHIND + '/viewerJoined',
  BET_BEHIND_VIEWER_LEFT: SOCKET_NAMESPACES.BET_BEHIND + '/viewerLeft',
  BET_BEHIND_GAME_SELECTED: SOCKET_NAMESPACES.BET_BEHIND + '/gameSelected',
  BET_BEHIND_GAME_DESELECTED: SOCKET_NAMESPACES.BET_BEHIND + '/gameDeselected',
  BET_BEHIND_INSUFFICIENT_FUNDS: SOCKET_NAMESPACES.BET_BEHIND + '/insufficientFunds',
  BET_BEHIND_AUTO_OPTED_OUT: SOCKET_NAMESPACES.BET_BEHIND + '/autoOptedOut'
}

export const SOCKET_LISTENERS = {
  DEMO_HELLO_WORLD: SOCKET_NAMESPACES.DEMO + '/helloWorld',
  HOST_CURRENT_PLACED_BETS: SOCKET_NAMESPACES.ATOMIC_ROULETTE + '/hostCurrentPlacedBets',
  LIVE_CHAT_DATA: SOCKET_NAMESPACES.LIVE_CHATS + '/sendLiveChat'
}

export const SOCKET_ROOMS = {
  WALLET_USER: SOCKET_NAMESPACES.WALLET + '/user', // append id of the user like this /user:1 for one to one,
  HOST_WALLET_USER: SOCKET_NAMESPACES.HOST_WALLET + '/host',
  DEMO_USER: SOCKET_NAMESPACES.DEMO + '/demo', // append id of the demo like this /demo:1 for one to one
  BONUS_USER: SOCKET_NAMESPACES.BONUS + '/user', // append id of the user like this /user:1 for one to one
  BET_BEHIND_USER: SOCKET_NAMESPACES.BET_BEHIND + '/user'
}
// SOCKET RELATED

// Perf: reduced from 15 to 10 — at 15 rounds bcrypt.compare takes ~3.5s, at 10 it takes ~100ms
export const SALT_ROUNDS = 10
export const MAX_CHAT_CHARACTERS = 200

export const TRANSACTION_TYPES = {
  DEPOSIT: 'deposit',
  WITHDRAW: 'withdraw',
  REFUND: 'refund',
  BET: 'bet',
  WIN: 'win',
  ROLLBACK: 'rollback',
  INSURANCE_BET: 'insurance_bet',
  INSURANCE_WIN: 'insurance_win',
  CREDIT: 'credit',
  DEBIT: 'debit',
  BONUS_DEPOSIT: 'bonusDeposit',
  TIP_CREDIT: 'tip_credit',
  TIP_DEBIT: 'tip_debit',
  USER_BET_ON_HOST_BOARD: 'user_bet_on_host_board',
  DEPOSIT_MONEY_TO_WALLET: 'deposit_money_to_wallet',
  ENTRY_FEE: 'entry_fee',
  HOST_COMPENSATION: 'host_compensation',
  REDEMPTION: 'redemption',
  CREATED: 'created',
  REFERRAL_COMMISSION: 'referral_commission',
  TIP_TRANSACTION: 'tip_transaction',
  CREATOR_MODE_BET: 'creator_mode_bet',
  CREATOR_MODE_WIN: 'creator_mode_win',
  CREATOR_MODE_BET_ROLLBACK: 'creator_mode_bet_rollback',
  STREAMER_REFERRAL_COMMISSION: 'streamer_referral_commission'
}

export const VENDORS = {
  MAILGUN: 'MAILGUN',
  SENDGRID: 'SENDGRID'
}

export const BONUS_TYPES = {
  REGISTRATION: 'registration',
  DEPOSIT: 'deposit',
  FREESPINS: 'freespins',
  REFERRAL: 'referral',
  CASHBACK: 'cashback',
  FESTIVE: 'festive',
  OTHER: 'other',
  PURCHASE: 'purchase'
}

export const SOURCE_TYPES = {
  WELCOME: 'welcome',
  CASHBACK: 'cashback',
  FESTIVE: 'festive',
  REFERRAL: 'referral',
  DEPOSIT: 'deposit'
}

export const TURNAROUND_MULTIPLIERS = {
  WELCOME: 3,
  CASHBACK: 5,
  FESTIVE: 3,
  REFERRAL: 3,
  DEPOSIT: 1
}

export const WALLET_SOURCE_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  REDEEMED: 'redeemed',
  EXPIRED: 'expired'
}

export const MINIMUM_REDEMPTION_AMOUNT = 100
export const MAX_DAILY_REDEMPTION_AMOUNT = 5000
export const MINIMUM_STREAMER_WITHDRAWAL_AMOUNT = 100

export const BONUS_STATUS = {
  ACTIVE: 'active',
  CLAIMED: 'claimed',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
  FORFEIT: 'forfeit',
  READY_TO_CLAIM: 'readyToClaim'
}

export const WITHDRAW_REQUEST_STATUS = {
  PENDING: 'pending',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  APPROVED: 'approved'
}

export const DEPOSIT_BONUS_TRANSACTION_STATUS = {
  SUCCESS: 'success',
  FAILED: 'failed',
  PENDING: 'pending'
}

export const USER_TYPES = {
  BOT: 'BOT',
  USER: 'USER',
  ADMIN: 'ADMIN',
  HOST: 'HOST'
}

export const GAMES = {
  DICE: 'dice',
  CRASH: 'crash',
  BLACKJACK: 'blackjack',
  ROULETTE: 'roulette'
}

export const BET_RESULT = {
  WON: 'won',
  LOST: 'lost',
  PUSH: 'push',
  CANCELLED: 'cancelled',
  PENDING: 'pending'
}

export const CRASH_GAME_STATE = {
  STARTED: '1',
  ON_HOLD: '2',
  GRAPH_FINISHED: '3',
  STOPPED: '0'
}

export const ROULETTE_GAME_STATE = {
  STOPPED: '0',
  STARTED: '1',
  ON_HOLD: '2'
}

export const TRANSACTION_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  ON_HOLD: 'on_hold',
  REFUNDED: 'refunded',
  FAILED: 'failed',
  SENT: 'sent',
  PROCESSING: 'processing',
  NEW: 'new',
  EXPIRED: 'expired',
  UNPAID: 'unpaid',
  PAID: 'paid',
  CREATED: 'created',
  PROCESSED: 'processed',
  SUCCESS: 'success'
}

export const WALLET_EMIT_TYPES = {
  CREDIT: 'credit',
  DEBIT: 'debit',
  RESOLVE: 'resolve',
  DEFAULT: 'default'
}

export const PAYMENT_METHODS = {
  GAME: 'game',
  BONUS: 'bonus',
  COIN_PAYMENT: 'coinPayment',
  CRYPTO_PAY: 'cryptoPay',
  BREEZE_CASH: 'breezeCash'
}

export const AUTO_RATE = 1.01

export const ALLOWED_FILE_TYPES = ['png', 'tiff', 'tif', 'jpg', 'jpeg']

export const DEFAULT_GAME_ID = {
  CRASH: 1,
  DICE: 2,
  BLACKJACK: 3,
  ROULETTE: 4,
  ATOMIC_ROULETTE: 5
}

export const EMAIL_TEMPLATE = {
  VERIFY_URL: 'verify/'
}

export const AFFILIATE_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE'
}

export const TOP_BET_TYPE = {
  BIGGEST_WIN: 'BIGGEST_WIN',
  HUGE_WIN: 'HUGE_WIN',
  MULTIPLIER: 'MULTIPLIER'
}

export const EMAIL_TEMPLATE_CATEGORY = {
  WELCOME_ONBOARD: 'WELCOME_ONBOARD',
  WELCOME_AND_VERIFY_EMAIL: 'WELCOME_AND_VERIFY_EMAIL',
  RESET_PASSWORD: 'RESET_PASSWORD',
  WITHDRAW_REQUEST_REJECTED: 'WITHDRAW_REQUEST_REJECTED',
  WITHDRAW_REQUEST_INITIATED: 'WITHDRAW_REQUEST_INITIATED',
  WITHDRAW_REQUEST_SUCCESS: 'WITHDRAW_REQUEST_SUCCESS',
  WITHDRAW_REQUEST_FAILED: 'WITHDRAW_REQUEST_FAILED'
}

export const JOINING_BONUS_STATUS = {
  TRUE: true,
  FALSE: false
}

// Blackjack Game Constant

export const BLACKJACK = 21

export const BLACKJACK_DECK_SIZE = 34

export const BLACKJACK_TOTAL_DECKS = 8

export const BLACKJACK_RESULT = {
  PLAYER_BUST: 'player_bust',
  DEALER_BUST: 'dealer_bust',
  PLAYER_WIN: 'player_win',
  DEALER_WIN: 'dealer_win',
  PUSH: 'push',
  PLAYERS_BLACKJACK: 'players_blackjack',
  DEALERS_BLACKJACK: 'dealers_blackjack'
}

export const WAGERING_STATUS = {
  APPROVED: 'APPROVED',
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
  REQUESTED: 'REQUESTED',
  RE_REQUESTED: 'RE-REQUESTED',
  ACTIVE: 'ACTIVE',
  COMPLETE: 'COMPLETE'
}

export const BLACKJACK_ODDS = {
  BLACKJACK: 2.5,
  WIN: 2,
  INSURANCE_WIN: 3
}

export const BLACK_JACK_DOUBLE_POINTS = [9, 10, 11]

export const CARD_DECK = {
  1: [1, 'spade', 'Ace of spade'],
  2: [2, 'spade', '2 of spade'],
  3: [3, 'spade', '3 of spade'],
  4: [4, 'spade', '4 of spade'],
  5: [5, 'spade', '5 of spade'],
  6: [6, 'spade', '6 of spade'],
  7: [7, 'spade', '7 of spade'],
  8: [8, 'spade', '8 of spade'],
  9: [9, 'spade', '9 of spade'],
  10: [10, 'spade', '10 of spade'],
  11: [10, 'spade', 'Jack of spade'],
  12: [10, 'spade', 'Queen of spade'],
  13: [10, 'spade', 'King of spade'],
  14: [1, 'club', 'Ace of club'],
  15: [2, 'club', '2 of club'],
  16: [3, 'club', '3 of club'],
  17: [4, 'club', '4 of club'],
  18: [5, 'club', '5 of club'],
  19: [6, 'club', '6 of club'],
  20: [7, 'club', '7 of club'],
  21: [8, 'club', '8 of club'],
  22: [9, 'club', '9 of club'],
  23: [10, 'club', '10 of club'],
  24: [10, 'club', 'Jack of club'],
  25: [10, 'club', 'Queen of club'],
  26: [10, 'club', 'King of club'],
  27: [1, 'heart', 'Ace of heart'],
  28: [2, 'heart', '2 of heart'],
  29: [3, 'heart', '3 of heart'],
  30: [4, 'heart', '4 of heart'],
  31: [5, 'heart', '5 of heart'],
  32: [6, 'heart', '6 of heart'],
  33: [7, 'heart', '7 of heart'],
  34: [8, 'heart', '8 of heart'],
  35: [9, 'heart', '9 of heart'],
  36: [10, 'heart', '10 of heart'],
  37: [10, 'heart', 'Jack of heart'],
  38: [10, 'heart', 'Queen of heart'],
  39: [10, 'heart', 'King of heart'],
  40: [1, 'diamond', 'Ace of diamond'],
  41: [2, 'diamond', '2 of diamond'],
  42: [3, 'diamond', '3 of diamond'],
  43: [4, 'diamond', '4 of diamond'],
  44: [5, 'diamond', '5 of diamond'],
  45: [6, 'diamond', '6 of diamond'],
  46: [7, 'diamond', '7 of diamond'],
  47: [8, 'diamond', '8 of diamond'],
  48: [9, 'diamond', '9 of diamond'],
  49: [10, 'diamond', '10 of diamond'],
  50: [10, 'diamond', 'Jack of diamond'],
  51: [10, 'diamond', 'Queen of diamond'],
  52: [10, 'diamond', 'King of diamond']
}

export const GAME_ROUTE_ENDPOINTS = [
  'dice-game/place-bet'
]

export const CRASH_GAME = {
  CLIENT_SEED: '0000000000000000004d6ec16dafe9d8370958664c1dc422f452892264c59526'
}

export const ROULETTE_ACCEPTED_BET_TYPES = [1, 6, 7, 8, 9, 10]

export const PAYMENT_GATEWAY = {
  COIN_PAYMENT: 'coinPayment',
  CRYPTO_PAY: 'cryptoPay',
  BREEZE_CASH: 'breezeCash'
}

export const CASINO_ACTION_TYPE = {
  BET: 'BET',
  WIN: 'WIN',
  CANCELLED: 'CANCELLED',
  BUYIN: 'BUYIN',
  PAYOUT: 'PAYOUT'
}

export const REGISTRATION_BONUS_STATUS = {
  TRUE: true,
  FALSE: false
}

export const DEPOSIT_BONUS_STATUS = {
  TRUE: true,
  FALSE: false
}

export const NO_OF_DEPOSITS = {
  DEPOSIT_1: 'deposit1',
  DEPOSIT_2: 'deposit2',
  DEPOSIT_3: 'deposit3'
}

export const CONVERT_CURRENCY_FROM = 'btc'
export const CONVERT_CURRENCY_TO = 'usd'

/// Atomic-Roulette-Constants ////
export const REMARK = {
  USER_BET_ON_HOST_BOARD: 'user_bet_on_host_board'
}

export const ATOMIC_ROULETTE_BET_TYPES = {
  USER_BET: 'USER_BET', // A bet placed by a user
  HOST_BET: 'HOST_BET', // A bet placed by a host
  USER_BET_ON_HOST_BOARD: 'USER_BET_ON_HOST_BOARD', // A bet placed by a user on a host's board
  HOST_BET_CREATOR_MODE: 'HOST_BET_CREATOR_MODE' // A bet placed by a host in creator mode
}

export const ATOMIC_ROULETTE_GAME = {
  CLIENT_SEED: '0000000000000000004d6ec16dafe9d8370958664c1dc422f45289fq2264c59526000000121'
}

export const DATE_OPTION = {
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month'
}

// Deposit events
export const DEPOSIT_EVENTS = {
  PAYMENT_SUCCEEDED: 'PAYMENT_SUCCEEDED',
  PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
  PAYMENT_CREATED: 'PAYMENT_CREATED'
}

// Withdrawal events
export const WITHDRAWAL_EVENTS = {
  PAYOUT_PAGE_STATUS_UPDATE: 'PAYOUT_PAGE_STATUS_UPDATE',
  PAYOUT_PAGE_PENDING_STATUS_UPDATE: 'PAYOUT_PAGE_PENDING_STATUS_UPDATE'
}

export const STREAM_COMMISSIONS = {
  TOTAL_PLAY: 0.015, // 1.5% previously 0.5%
  TIP_COMMISSION: 0.20 // 20%
}

export const STREAM_CURRENCY_MAP = {
  LIVE_CASH: 1, // or your LiveCash currencyId
  BLUE_CHIPS: 2 // or your BlueChips currencyId
}

export const REFERRAL_COMMISSIONS = {
  DEPOSIT: 5 // 5% commission on referred user's deposit
}

export const STREAMER_REFERRAL_COMMISSIONS = {
  LEVEL_1: 5, // Direct referrer gets 5% of streamer's compensation
  LEVEL_2: 3, // Referrer's referrer gets 3% of streamer's compensation
  LEVEL_3: 1  // Referrer's referrer's referrer gets 1% of streamer's compensation
}

export const REFERRAL_COMMISSION_STATUS = {
  PENDING: 'pending',
  CREDITED: 'credited',
  REVOKED: 'revoked'
}

export const REFERRAL_COMMISSION_TYPE = {
  DEPOSIT: 'deposit',
  STREAMER_DEPOSIT: 'streamer_deposit'
}

export const TEQUITY_GAMES_RTP = 95


export const providerType = [
  {
    id: 1,
    name: 'slots',
    rtp: '96%' // RTP can be a string or a number depending on how you want to represent it
  },
  {
    id: 2,
    name: 'roulette',
    rtp: '96%' // RTP can be a string or a number depending on how you want to represent it
  },
  {
    id: 3,
    name: 'blackjack',
    rtp: '96%' // RTP can be a string or a number depending on how you want to represent it
  },
  {
    id: 4,
    name: 'baccarat',
    rtp: '96%' // RTP can be a string or a number depending on how you want to represent it
  },
  {
    id: 5,
    name: 'game-shows',
    rtp: '96%' // RTP can be a string or a number depending on how you want to represent it
  }
]