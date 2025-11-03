'use strict'

export default (sequelize, DataTypes) => {
  const WalletSource = sequelize.define('WalletSource', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    walletId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'wallets',
        key: 'id'
      }
    },
    sourceType: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'deposit, welcome, cashback, festive, referral'
    },
    initialAmount: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0,
      comment: 'FIXED - Original amount used for playthrough calculation only'
    },
    currentBalance: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0,
      comment: 'DYNAMIC - Tracks actual remaining balance after wins/losses'
    },
    turnaroundMultiplier: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      comment: '1x for deposit, 1x for welcome/festive, 5x for cashback'
    },
    requiredPlaythrough: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0,
      comment: 'initialAmount * turnaroundMultiplier'
    },
    completedPlaythrough: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0
    },
    redeemableAmount: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'active',
      comment: 'active, completed, redeemed, expired'
    },
    bonusId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: 'bonuses',
        key: 'id'
      }
    },
    transactionId: {
      type: DataTypes.UUID,
      allowNull: true
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'wallet_sources',
    underscored: true,
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_wallet_sources_on_user_id',
        fields: [{ name: 'user_id' }]
      },
      {
        name: 'index_wallet_sources_on_wallet_id',
        fields: [{ name: 'wallet_id' }]
      },
      {
        name: 'index_wallet_sources_on_status',
        fields: [{ name: 'status' }]
      },
      {
        name: 'index_wallet_sources_on_source_type',
        fields: [{ name: 'source_type' }]
      },
      {
        name: 'index_wallet_sources_on_user_id_and_status',
        fields: [{ name: 'user_id' }, { name: 'status' }]
      },
      {
        name: 'wallet_sources_pkey',
        unique: true,
        fields: [{ name: 'id' }]
      }
    ]
  })

  WalletSource.associate = models => {
    WalletSource.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    })
    WalletSource.belongsTo(models.Wallet, {
      foreignKey: 'walletId',
      as: 'wallet'
    })
    WalletSource.belongsTo(models.Bonus, {
      foreignKey: 'bonusId',
      as: 'bonus'
    })
  }

  return WalletSource
}
