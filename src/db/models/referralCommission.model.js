'use strict'

export default (sequelize, DataTypes) => {
  const ReferralCommission = sequelize.define('ReferralCommission', {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      allowNull: false,
      primaryKey: true
    },
    referrerId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    referredUserId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    walletSourceId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: 'wallet_sources',
        key: 'id'
      }
    },
    commissionType: {
      type: DataTypes.STRING,
      allowNull: false
    },
    commissionPercentage: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0
    },
    commissionAmount: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0.0
    },
    transactionId: {
      type: DataTypes.UUID,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'pending'
    },
    creditedAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'referral_commissions',
    schema: 'public',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        name: 'index_referral_commissions_on_referrer_id',
        fields: [{ name: 'referrer_id' }]
      },
      {
        name: 'index_referral_commissions_on_referred_user_id',
        fields: [{ name: 'referred_user_id' }]
      },
      {
        name: 'index_referral_commissions_unique_pair',
        unique: true,
        fields: [{ name: 'referrer_id' }, { name: 'referred_user_id' }]
      }
    ]
  })

  ReferralCommission.associate = models => {
    ReferralCommission.belongsTo(models.User, {
      foreignKey: 'referrerId',
      as: 'referrer'
    })
    ReferralCommission.belongsTo(models.User, {
      foreignKey: 'referredUserId',
      as: 'referredUser'
    })
  }

  return ReferralCommission
}
