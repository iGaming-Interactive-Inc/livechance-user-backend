'use strict'

import { DEFAULT_GAME_ID, USER_TYPES } from '../../libs/constants'

export default (sequelize, DataTypes) => {
  const Transaction = sequelize.define('Transaction', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    actioneeType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    actioneeId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    sourceWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    targetWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    comments: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    gameId: {
      allowNull: true,
      type: DataTypes.BIGINT
    },
    betId: {
      allowNull: true,
      type: DataTypes.BIGINT
    },
    debitTransactionId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentMethod: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isNonCashAmount: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    coinPaymentTxnId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    tipHouseEdge: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    currencyId: {
      type: DataTypes.BIGINT,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'transactions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_transactions_on_actionee_type_and_actionee_id',
        fields: [
          { name: 'actionee_type' },
          { name: 'actionee_id' }
        ]
      },
      {
        name: 'index_transactions_on_source_wallet_id',
        fields: [
          { name: 'source_wallet_id' }
        ]
      },
      {
        name: 'index_transactions_on_target_wallet_id',
        fields: [
          { name: 'target_wallet_id' }
        ]
      },
      {
        name: 'index_transactions_on_bet_id',
        fields: [
          { name: 'bet_id' }
        ]
      },
      {
        name: 'index_transactions_on_transaction_type',
        fields: [
          { name: 'transaction_type' }
        ]
      },
      {
        name: 'index_transactions_on_status',
        fields: [
          { name: 'status' }
        ]
      },
      {
        name: 'index_transactions_on_game_id',
        fields: [
          { name: 'game_id' }
        ]
      },
      {
        name: 'transactions_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      }
    ]
  })

  Transaction.associate = models => {
    Transaction.belongsTo(models.User, {
      foreignKey: 'actioneeId',
      as: 'user',
      scope: { actioneeType: USER_TYPES.USER }
    })
    // Transaction.belongsTo(models.Host, {
    //   foreignKey: 'actioneeId',
    //   as: 'hostUser',
    //   scope: { actioneeType: USER_TYPES.HOST }
    // })
    Transaction.belongsTo(models.Wallet, {
      foreignKey: 'sourceWalletId',
      as: 'sourceWallet'
    })
    Transaction.belongsTo(models.Wallet, {
      foreignKey: 'targetWalletId',
      as: 'targetWallet'
    })
    // Transaction.belongsTo(models.HostWallet, {
    //   foreignKey: 'sourceWalletId',
    //   as: 'sourceHostWallet'
    // })
    // Transaction.belongsTo(models.HostWallet, {
    //   foreignKey: 'targetWalletId',
    //   as: 'targetHostWallet'
    // })
    Transaction.belongsTo(models.CrashGameBet, {
      foreignKey: 'betId',
      as: 'crashBet',
      scope: {
        gameId: DEFAULT_GAME_ID.CRASH
      }
    })
    Transaction.belongsTo(models.BlackJackGameBet, {
      foreignKey: 'betId',
      as: 'blackJackBet',
      scope: { gameId: DEFAULT_GAME_ID.BLACKJACK }
    })
    Transaction.belongsTo(models.DiceGameBet, {
      foreignKey: 'betId',
      as: 'diceBet',
      scope: { gameId: DEFAULT_GAME_ID.DICE }
    })
    Transaction.belongsTo(models.RouletteGameBet, {
      foreignKey: 'betId',
      as: 'rouletteBet',
      scope: { gameId: DEFAULT_GAME_ID.ROULETTE }
    })
    Transaction.belongsTo(models.AtomicRouletteBet, {
      foreignKey: 'betId',
      as: 'atomicRouletteBet',
      scope: { gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE }
    })
    Transaction.belongsTo(models.Game, {
      foreignKey: 'gameId',
      as: 'game'
    })
  }

  return Transaction
}
