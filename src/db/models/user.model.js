'use strict'

import { USER_TYPES } from '../../libs/constants'

export default (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    firstName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    lastName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true
    },
    emailVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    encryptedPassword: {
      type: DataTypes.STRING,
      allowNull: true
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true
    },
    phoneCode: {
      type: DataTypes.STRING,
      allowNull: true
    },
    phoneVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    dateOfBirth: {
      type: DataTypes.DATE,
      allowNull: true
    },
    gender: {
      type: DataTypes.STRING,
      allowNull: true
    },
    profileImageUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    locale: {
      type: DataTypes.STRING,
      allowNull: true
    },
    signInCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    signInIp: {
      type: DataTypes.STRING,
      allowNull: true
    },
    parentType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    parentId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    userName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    countryCode: {
      type: DataTypes.STRING,
      allowNull: true
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: true
    },
    whitelisted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    selfExclusion: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deletedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    vipLevel: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    nickName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    disabledAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    disabledByType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    disabledById: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    nonce: {
      type: DataTypes.STRING,
      allowNull: true
    },
    ethereumAddress: {
      type: DataTypes.STRING,
      allowNull: true
    },
    twoFactorSecretKey: {
      type: DataTypes.STRING,
      allowNull: true
    },
    twoFactorEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    referralCode: {
      type: DataTypes.STRING, // This is the unique referral code generated for this user
      allowNull: true
    },
    referrerCode: {
      type: DataTypes.STRING, // This is the referral code of the user who referred this user
      allowNull: true
    },
    affiliatedBy: {
      type: DataTypes.STRING,
      allowNull: true
    },
    lastLogin: {
      type: DataTypes.DATE,
      allowNull: true
    },
    userType: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: USER_TYPES.USER
    },
    country: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userUniqueId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    },
    sumsubKycStatus: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {
        basicKyc: '',
        advancedKyc: ''
      }
    },
    applicantId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isWithdrawEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: true
    },
    betCount: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    isLiveStreamingActive: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    customerId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    level: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1
    },
    currentXp: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0
    },
    nextLevelXp: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 1000 // XP needed to reach level 2
    },
    lifetimeXp: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0
    },
    rakeBackPercentage: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0 // reserved for future feature
    },
    totalRakeBackEarned: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'users',
    schema: 'public',
    timestamps: true,
    paranoid: true,
    indexes: [
      {
        name: 'index_users_on_affiliated_by',
        fields: [
          { name: 'affiliated_by' }
        ]
      },
      {
        name: 'index_users_on_email',
        unique: true,
        fields: [
          { name: 'email' }
        ]
      },
      {
        name: 'index_users_on_user_name',
        unique: true,
        fields: [
          { name: 'user_name' }
        ]
      },
      {
        name: 'index_users_on_user_unique_id',
        unique: true,
        fields: [
          { name: 'user_unique_id' }
        ]
      },
      {
        name: 'users_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      }
    ]
  })

  User.associate = models => {
    User.hasMany(models.UserToken, {
      foreignKey: 'userId',
      onDelete: 'cascade'
    })
    User.hasMany(models.Wallet, {
      foreignKey: 'ownerId',
      onDelete: 'cascade',
      scope: {
        ownerType: USER_TYPES.USER
      },
      as: 'wallets'
    })
    User.hasMany(models.Transaction, {
      foreignKey: 'actioneeId',
      onDelete: 'cascade',
      scope: {
        actioneeType: USER_TYPES.USER
      },
      as: 'transactions'
    })
    User.hasMany(models.CrashGameBet, {
      foreignKey: 'userId',
      onDelete: 'cascade',
      as: 'bet'
    })
    User.hasMany(models.LoginLog, {
      foreignKey: 'userId',
      onDelete: 'cascade'
    })
    User.hasMany(models.SportBettingTransaction, {
      foreignKey: 'actioneeId',
      onDelete: 'cascade',
      scope: {
        actioneeType: USER_TYPES.USER
      },
      as: 'sportBettingTransactions'
    })
    User.hasMany(models.CasinoTransaction, {
      foreignKey: 'actioneeId',
      onDelete: 'cascade',
      scope: {
        actioneeType: USER_TYPES.USER
      },
      as: 'casinoTransactions'
    })
    User.hasMany(models.FavouriteGame, {
      foreignKey: 'userId',
      onDelete: 'cascade'
    })
    User.hasMany(models.CustomFavouriteGame, {
      foreignKey: 'userId',
      onDelete: 'cascade'
    })
    User.hasMany(models.PaymentTransaction, {
      foreignKey: 'actioneeId',
      onDelete: 'cascade',
      scope: {
        actioneeType: USER_TYPES.USER
      },
      as: 'paymentTransactions'
    })
    User.hasMany(models.Feedbacks, {
      foreignKey: 'userId',
      onDelete: 'cascade'
    })
    User.hasMany(models.Chat, {
      foreignKey: 'actioneeId',
      onDelete: 'cascade',
      as: 'chats'
    })
    User.hasMany(models.LiveStreamMetadata, {
      foreignKey: 'userId',
      as: 'liveStreams',
      onDelete: 'CASCADE'
    })
    // User.belongsTo(models.RankingLevel, {
    //   foreignKey: 'rankingLevel',
    //   as: 'userRank'
    // })
  }
  return User
}
