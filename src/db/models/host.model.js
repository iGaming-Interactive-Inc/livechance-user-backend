  'use strict'
import { USER_TYPES } from '../../libs/constants'

export default (sequelize, DataTypes) => {
  const Host = sequelize.define('Host', {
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
    profileImageUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true
    },
    phoneVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false
    },
    emailVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: true
    },
    encryptedPassword: {
      type: DataTypes.STRING,
      allowNull: false
    },
    dateOfBirth: {
      type: DataTypes.DATE,
      allowNull: true
    },
    countryCode: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isLiveStreamingActive: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    betCount: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0
    }

  }, {
    sequelize,
    underscored: true,
    tableName: 'hosts',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'hosts_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      }
    ]
  })

 // Host.associate = (models) => {
    // Host.hasMany(models.HostWalletTransaction, {
    //   foreignKey: 'hostId',
    //   as: 'tips'
    // })
    // Host.hasMany(models.HostBetTransaction, {
    //   foreignKey: 'actioneeId',
    //   onDelete: 'cascade',
    //   scope: { actioneeType: USER_TYPES.HOST },
    //   as: 'hostTransactions'
    // })
    // Host.hasMany(models.Chat, {
    //   foreignKey: 'hostId',
    //   onDelete: 'cascade'
    // })
    // Host.hasMany(models.HostWallet, {
    //   foreignKey: 'ownerId',
    //   onDelete: 'cascade',
    //   as: 'hostWallets'
    // })
    // Host.hasMany(models.LiveStreamMetadata, {
    //   foreignKey: 'hostId',
    //   as: 'liveStreams',
    //   onDelete: 'CASCADE'
    // })
    // Host.hasMany(models.UserToken, {
    //   foreignKey: 'userId',
    //   onDelete: 'cascade'
    // })
  //}

  return Host
}
